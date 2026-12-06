import json
"""Third-party filesystem implementations + external engines, checked against answer manifests."""
import hashlib

import pytest

from dfc import disk, engines, labfactory
from dfc.engines import adapters

need = lambda e: pytest.mark.skipif(not engines.detect(e)["available"], reason=f"{e} not installed")


@pytest.fixture(scope="module")
def built(tmp_path_factory):
    d = tmp_path_factory.mktemp("mf")
    cache = {}

    def get(rid):
        if rid not in cache:
            cache[rid] = labfactory.build(labfactory.load_recipe(rid), d)
        return cache[rid]
    return get


GRADE = {"recoverable": "A", "resident": "A", "carve_only": "D", "partially_overwritten": "B", "overwritten": "C"}


@need("mtools")
@pytest.mark.parametrize("rid", ["lab-fat32-lfn", "lab-ntfs-basic", "lab-ext4-basic"])
def test_grades_and_recovery_match_manifest(built, rid, tmp_path):
    path, m = built(rid)
    img = disk.open_image(path)
    off = disk.filesystems(img)["filesystems"][0]["offset"]
    dl = disk.deleted_with_recoverability(img, off)
    by_inode = {d["inode"]: d for d in dl}
    for f in m["files"]:
        if f["deleted"] and f["expected"] in GRADE:
            assert by_inode[f["inode"]]["grade"] == GRADE[f["expected"]], (f, by_inode.get(f["inode"]))
    good = [f for f in m["files"] if f["expected"] in ("recoverable", "resident")]
    res = disk.recover(img, off, [f["inode"] for f in good], tmp_path / "o", path)
    assert {r["sha256"] for r in res} == {f["sha256"] for f in good}


def test_multifs_is_deterministic(tmp_path):
    r = labfactory.load_recipe("lab-ntfs-basic")
    a = labfactory.build(r, tmp_path / "a")[1]["image_sha256"]
    b = labfactory.build(r, tmp_path / "b")[1]["image_sha256"]
    assert a == b


@need("tsk_cli")
def test_ntfs_deletion_is_seen_by_independent_tools(built):
    """Our NTFS deleter must produce what TSK's CLI (a different TSK build) reads as deleted-but-recoverable."""
    path, m = built("lab-ntfs-basic")
    out = engines.run([engines.which("fls"), "-o", "2048", "-rd", str(path)]).stdout
    for f in m["files"]:
        if f["expected"] == "recoverable":
            assert f["name"] in out


@need("photorec")
def test_photorec_recovers_carvable_files(built, tmp_path):
    path, m = built("lab-ext4-basic")
    files, cmd = adapters.photorec_carve(path, tmp_path / "pr", ["jpg", "png", "pdf"])
    got = {f["sha256"] for f in files}
    for f in m["files"]:
        if f["expected"] == "carve_only":
            assert f["sha256"] in got  # ext4 metadata is wiped but the data is carvable


@need("testdisk")
def test_testdisk_finds_wiped_partition(tmp_path):
    path, m = labfactory.build(labfactory.load_recipe("lab-fat-partition"), tmp_path)
    found, cmd, _ = adapters.testdisk_analyze(path)
    assert any(c["start_lba"] == m["partition_damage"]["true_start_lba"] for c in found)


@need("ddrescue")
def test_ddrescue_image_is_exact(built, tmp_path):
    path, m = built("lab-fat32-lfn")
    rows, cmds, mapf = adapters.ddrescue_image(path, tmp_path / "x.dd")
    assert rows == [[0, path.stat().st_size, "+"]]
    assert hashlib.sha256((tmp_path / "x.dd").read_bytes()).hexdigest() == m["image_sha256"]


@pytest.mark.parametrize("rid", ["lab-ntfs-basic", "lab-fat32-lfn", "lab-windows-user"])
def test_screen_equals_engine_equals_icat(rid, tmp_path):
    """What the Deleted screen shows (API) == DFC engine output == TSK icat (independent CLI) byte for byte."""
    from fastapi.testclient import TestClient

    from dfc import api, engines, services
    if not engines.detect("tsk_cli")["available"]:
        pytest.skip("TSK CLI not available")
    img_path, man = labfactory.build(labfactory.load_recipe(rid), tmp_path)
    c = TestClient(api.app, base_url="http://127.0.0.1")
    cid = c.post("/api/cases", json={"name": rid}).json()["id"]
    eid = c.post(f"/api/cases/{cid}/evidence", json={"path": str(img_path)}).json()["id"]
    off = 2048 * 512
    shown = c.get(f"/api/evidence/{eid}/deleted?offset={off}").json()
    img = disk.open_image(img_path)
    assert shown == json.loads(json.dumps(disk.deleted_with_recoverability(img, off)))
    icat = str(engines.which("icat"))
    checked = 0
    for d in shown:
        if d["grade"] != "A":
            continue
        mine = disk.read_file(img, off, d["inode"])
        theirs = engines.run([icat, "-r", "-o", "2048", str(img_path), str(d["inode"])], timeout=60,
                             text=False).stdout
        assert mine == theirs, d["path"]
        checked += 1
    assert checked >= 1


def test_blockmap_matches_grades(tmp_path):
    """Disk Lens counts come from the same engine output as the Deleted list (no second classifier)."""
    img_path, man = labfactory.build(labfactory.load_recipe("lab-fat32-lfn"), tmp_path)
    img = disk.open_image(img_path)
    m = disk.block_map(img, 2048 * 512, 128, img_path)
    tot = {c: sum(cell[i] for cell in m["cells"]) for i, c in enumerate(m["classes"])}
    assert sum(tot.values()) - tot["overwritten"] == m["block_count"]  # every block counted once
    want_a = sum(ln for d in m["deleted"] if d["grade"] == "A" for _, ln in d["runs"])
    assert tot["A"] == want_a > 0
    if engines.detect("tsk_cli")["available"]:
        assert m["source"].startswith("TSK blkls") and tot["meta"] > 0
    # zoomed to the used extent: same deleted/live counts, finer cells
    z = disk.block_map(img, 2048 * 512, 128, img_path, start=0, end=m["used_end"])
    zt = {c: sum(cell[i] for cell in z["cells"]) for i, c in enumerate(z["classes"])}
    assert z["block_count"] == m["used_end"] and z["blocks_per_cell"] <= m["blocks_per_cell"]
    assert sum(zt.values()) - zt["overwritten"] == z["block_count"]
    assert zt["A"] == tot["A"] and zt["file"] == tot["file"]
