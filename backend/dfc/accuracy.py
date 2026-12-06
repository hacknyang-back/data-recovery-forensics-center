"""Engine accuracy against Lab Image Factory manifests: recovery rate, false positives, grade agreement."""
import hashlib
import tempfile

from . import carve, disk, labfactory

GRADE_OK = {"recoverable": {"A"}, "partially_overwritten": {"B"}, "overwritten": {"C"}, "fragmented": {"B"}}


def run():
    rows = []
    with tempfile.TemporaryDirectory() as td:
        for r in labfactory.list_recipes():
            path, m = labfactory.build(r, td)
            img = disk.open_image(path)
            fss = [f for f in disk.filesystems(img)["filesystems"] if f["fs"]]
            deleted_truth = [f for f in m["files"] if f["deleted"]]
            exact = {f["sha256"] for f in deleted_truth if f["expected"] == "recoverable"}
            meta_hashes, grade_agree, graded = set(), 0, 0
            for fs in fss:
                dl = disk.deleted_with_recoverability(img, fs["offset"])
                for d in dl:
                    if d["inode"]:
                        meta_hashes.add(hashlib.sha256(disk.read_file(img, fs["offset"], d["inode"])).hexdigest())
                    truth = next((f for f in deleted_truth if f["name"][1:] == d["name"][1:]), None)
                    if truth:
                        graded += 1
                        grade_agree += d["grade"] in GRADE_OK.get(truth["expected"], set())
            carved = {h["sha256"] for h in carve.carve(img.read, img.get_size())}
            all_hashes = {f["sha256"] for f in m["files"]}
            rows.append({
                "lab": r["id"], "deleted": len(deleted_truth), "recoverable_truth": len(exact),
                "meta_recovered_exact": len(exact & meta_hashes),
                "meta_false_outputs": len(meta_hashes - all_hashes),
                "carved_exact_deleted": len({f["sha256"] for f in deleted_truth} & carved),
                "carved_total": len(carved), "carved_unmatched": len(carved - all_hashes),
                "grade_agreement": f"{grade_agree}/{graded}"})
    return rows
