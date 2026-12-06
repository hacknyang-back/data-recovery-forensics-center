"""Case workspace + evidence center + job kinds. Shared by professional UI, Easy Center and labs."""
import getpass
import json
import os
import time
from pathlib import Path

from . import carve, config, db, disk, engines, imaging, jobs, labfactory, safety
from .engines import adapters


# ---------------- cases ----------------
def create_case(name, description="", kind="real"):
    cid = db.ex("INSERT INTO cases(name, description, kind, created) VALUES(?,?,?,?)",
                (name, description, kind, time.time()))
    case_dir(cid).mkdir(parents=True, exist_ok=True)
    db.audit(cid, "case.create", name=name, kind=kind)
    return cid


def case_dir(cid):
    return config.DATA_DIR / "cases" / str(int(cid))


# ---------------- evidence ----------------
def add_evidence(case_id, path, label=None):
    p = Path(path).resolve()
    if not p.exists():
        raise FileNotFoundError(p)
    is_dev = safety.is_block_device(p)
    kind = disk.image_kind(p)
    size = p.stat().st_size if not is_dev else disk.open_image(p).get_size()
    eid = db.ex("INSERT INTO evidence(case_id,label,path,kind,size,is_device,added) VALUES(?,?,?,?,?,?,?)",
                (case_id, label or p.name, str(p), kind, size, int(is_dev), time.time()))
    custody(eid, "acquire/register", f"registered {p} ({kind}, {size} bytes)")
    db.audit(case_id, "evidence.add", evidence=eid, path=str(p))
    jid = jobs.submit("hash_evidence", {"evidence_id": eid}, case_id)
    return eid, jid


def custody(eid, action, detail=""):
    db.ex("INSERT INTO custody(evidence_id, ts, actor, action, detail) VALUES(?,?,?,?,?)",
          (eid, time.time(), getpass.getuser(), action, detail))


def evidence(eid):
    e = db.one("SELECT * FROM evidence WHERE id=?", (eid,))
    if not e:
        raise KeyError(f"evidence {eid}")
    return e


def check_integrity(eid, current: dict):
    """Compare fresh hashes against the registered ones; any change is recorded, never hidden."""
    e = evidence(eid)
    ok = all(current[a] == e[a] for a in ("md5", "sha1", "sha256") if e[a])
    db.ex("UPDATE evidence SET last_verified=?, verify_ok=? WHERE id=?", (time.time(), int(ok), eid))
    custody(eid, "verify", "hash match" if ok else f"HASH MISMATCH {current}")
    return ok


# ---------------- job kinds ----------------
@jobs.kind("hash_evidence")
def _hash(params, ctx):
    e = evidence(params["evidence_id"])
    h = disk.hash_file(e["path"], progress=lambda p: ctx.progress(p, "hashing"))
    if e["sha256"]:
        ok = check_integrity(e["id"], h)
        return {"verify": ok, **h}, engines.provenance("sleuthkit", "hashlib md5/sha1/sha256", h["sha256"])
    db.ex("UPDATE evidence SET md5=?, sha1=?, sha256=?, last_verified=?, verify_ok=1 WHERE id=?",
          (h["md5"], h["sha1"], h["sha256"], time.time(), e["id"]))
    custody(e["id"], "hash", json.dumps(h))
    return h, {"engine": "python hashlib", "command": "md5+sha1+sha256 streaming", "input_sha256": h["sha256"]}


@jobs.kind("recover_deleted")
def _recover(params, ctx):
    e = evidence(params["evidence_id"])
    img = disk.open_image(e["path"])
    off = params["offset"]
    inodes = params.get("inodes") or [d["inode"] for d in disk.deleted_with_recoverability(img, off)
                                      if d["inode"] and d["grade"] in params.get("grades", ["A", "B"])]
    ctx.progress(0.1, f"{len(inodes)} files")
    out = Path(params.get("out_dir") or case_dir(e["case_id"]) / "recovered" / f"job{ctx.id}")
    res = disk.recover(img, off, inodes, out, e["path"])
    for r in res:
        db.ex("INSERT INTO events(case_id, ts, source, type, description, evidence_id, ref) VALUES(?,?,?,?,?,?,?)",
              (e["case_id"], time.time(), "recovery", "file.recovered", f"recovered {r['path']}", e["id"], r["out"]))
    return {"files": res, "out_dir": str(out)}, engines.provenance(
        "sleuthkit", f"pytsk3 FS_Info(offset={off}).open_meta(inode).read_random for inodes {inodes}", e["sha256"])


@jobs.kind("carve")
def _carve(params, ctx):
    e = evidence(params["evidence_id"])
    out = Path(params.get("out_dir") or case_dir(e["case_id"]) / "carved" / f"job{ctx.id}")
    if params.get("engine") == "photorec":
        safety.check_output_dir(out, e["path"])
        ctx.progress(0.05, "PhotoRec running")
        res, cmd = adapters.photorec_carve(e["path"], out, params.get("types"))
        prov = engines.provenance("photorec", " ".join(cmd), e["sha256"])
    else:
        res = carve.carve_to_dir(e["path"], out, types=params.get("types"), custom=params.get("custom"),
                                 progress=lambda p: ctx.progress(p, "carving"), should_stop=ctx.should_stop)
        prov = {"engine": "DFC carver", "version": config.VERSION,
                "command": f"carve types={params.get('types') or 'all'}", "input_sha256": e["sha256"]}
    stats = {}
    for r in res:
        stats.setdefault(r["type"], {"count": 0, "valid": 0})
        stats[r["type"]]["count"] += 1
        stats[r["type"]]["valid"] += bool(r["valid"]["ok"])
    return {"files": res, "stats": stats, "out_dir": str(out)}, prov


@jobs.kind("image")
def _image(params, ctx):
    e = evidence(params["evidence_id"])
    dest = Path(params.get("dest") or case_dir(e["case_id"]) / "images" / f"ev{e['id']}.dd")
    dest.parent.mkdir(parents=True, exist_ok=True)
    if params.get("engine") == "ddrescue" and not params.get("simulate_lab"):
        ctx.progress(0.05, "GNU ddrescue running")
        rmap, cmds, mapf = adapters.ddrescue_image(e["path"], dest)
        h = disk.hash_file(dest)
        st = {"size": os.path.getsize(dest), "map": rmap}
        return {"status": "done", "sha256": h["sha256"], "map_file": mapf, **imaging.summary(st)}, \
            engines.provenance("ddrescue", " && ".join(" ".join(c) for c in cmds), e["sha256"])
    reader = imaging.FileReader(e["path"])
    if params.get("simulate_lab"):  # lab images may carry simulated bad sectors from their manifest
        m = json.loads(Path(e["path"]).with_suffix("").with_suffix(".manifest.json").read_text()) \
            if Path(e["path"]).suffix == ".img" else {}
        reader = imaging.SimulatedBadReader(e["path"], m.get("bad_sectors", []))
    res = imaging.image(reader, dest, e["path"], progress=lambda p: ctx.progress(p, "imaging"),
                        should_stop=ctx.should_stop)
    return res, {"engine": "DFC imager (ddrescue-style)", "version": config.VERSION,
                 "command": f"image {e['path']} -> {dest} (map {dest}.map.json)", "input_sha256": e["sha256"]}


@jobs.kind("partition_scan")
def _pscan(params, ctx):
    e = evidence(params["evidence_id"])
    img = disk.open_image(e["path"])
    found = carve.scan_partitions(img.read, img.get_size())
    for c in found:  # verify each candidate by actually opening it through an overlay (nothing written)
        fix = disk.PatchedImg(img, {0: disk.mbr_with_partition(img, c["start_lba"], c["sectors"])})
        try:
            c["preview_files"] = len(disk.list_files(fix, c["offset"]))
            c["opens"] = True
        except OSError:
            c["opens"] = False
    cross, cmd = None, None
    if engines.detect("testdisk")["available"]:  # independent second opinion from TestDisk (analyze only, no write)
        ctx.progress(0.5, "TestDisk cross-check")
        try:
            cross, cmd, _ = adapters.testdisk_analyze(e["path"])
            for c in found:
                c["testdisk_agrees"] = any(t["start_lba"] == c["start_lba"] and t["sectors"] == c["sectors"]
                                           for t in cross)
        except Exception as x:  # cross-check failure must not hide our own result
            cross = [{"error": str(x)}]
    return {"candidates": found, "testdisk": cross}, {
        "engine": "DFC partition scanner" + (" + TestDisk" if cmd else ""), "version": config.VERSION,
        "command": "boot-sector/superblock scan per sector" + (f"; {' '.join(cmd)}" if cmd else ""),
        "input_sha256": e["sha256"]}


@jobs.kind("build_lab")
def _build_lab(params, ctx):
    path, m = labfactory.build(labfactory.load_recipe(params["recipe"]))
    return {"image": str(path), "sha256": m["image_sha256"]}, {"engine": "DFC Lab Image Factory",
                                                                 "version": config.VERSION,
                                                                 "command": f"build {params['recipe']} seed={m['seed']}"}


def lab_image(recipe_id):
    """Path of a lab image, building it on first use (deterministic, so caching is safe)."""
    p = config.DATA_DIR / "labs" / f"{recipe_id}.img"
    if not p.exists():
        labfactory.build(labfactory.load_recipe(recipe_id))
    return p


def lab_manifest(recipe_id):
    lab_image(recipe_id)
    return json.loads((config.DATA_DIR / "labs" / f"{recipe_id}.manifest.json").read_text())


def disk_free():
    st = os.statvfs(config.DATA_DIR)
    return {"free": st.f_bavail * st.f_frsize, "total": st.f_blocks * st.f_frsize}


def start_scenario(sid):
    """Investigation Lab: a scenario becomes a normal (training) case with real evidence files."""
    from . import edu
    from .labfactory.pcaps import PCAPS
    s = edu.content()[sid]
    cid = create_case(f"[훈련] {s['title']['ko']}", s["briefing"], kind="training")
    out = []
    for ev in s["evidence"]:
        if ev["kind"] == "disk":
            p = lab_image(ev["lab"])
        else:
            p = config.DATA_DIR / "labs" / f"{ev['generator']}.pcap"
            if not p.exists():
                PCAPS[ev["generator"]](p)
        eid, _ = add_evidence(cid, p, label=ev["id"])
        out.append(eid)
    db.ex("UPDATE cases SET description=? WHERE id=?", (json.dumps({"scenario": sid, "briefing": s["briefing"]},
                                                                   ensure_ascii=False), cid))
    return cid, out
