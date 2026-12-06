"""Damaged-disk imaging in the GNU ddrescue style: fast pass skipping errors, then sector retries, with a
resumable JSON map. Uses ddrescue itself when installed (adapter), else this built-in imager."""
import hashlib
import json
import os
from pathlib import Path

from . import safety

SECTOR = 512


class SimulatedBadReader:
    """Lab-only source that fails reads touching the manifest's bad sectors (no real hardware needed)."""

    def __init__(self, path, bad):
        self.f = open(path, "rb")
        self.size = os.path.getsize(path)
        self.bad = [(b["lba"] * SECTOR, (b["lba"] + b["count"]) * SECTOR) for b in bad]

    def pread(self, off, n):
        for lo, hi in self.bad:
            if off < hi and off + n > lo:
                raise OSError(5, "simulated I/O error")
        self.f.seek(off)
        return self.f.read(n)


class FileReader:
    def __init__(self, path):
        self.fd = os.open(path, os.O_RDONLY)  # never anything but read-only on the source
        self.size = os.lseek(self.fd, 0, os.SEEK_END)

    def pread(self, off, n):
        return os.pread(self.fd, n, off)


def _merge(m):
    m.sort()
    out = []
    for a, b, s in m:
        if out and out[-1][2] == s and out[-1][1] == a:
            out[-1][1] = b
        else:
            out.append([a, b, s])
    return out


def image(reader, dest, source_path, block=64 * 1024, progress=None, should_stop=None):
    """Image `reader` to `dest` with map `dest.map.json`. Resumes if the map exists. Returns summary."""
    dest = safety.check_output_file(dest, source_path)
    mpath = safety.check_output_file(dest.with_suffix(dest.suffix + ".map.json"), source_path)
    size = reader.size
    if mpath.exists():
        state = json.loads(mpath.read_text())
    else:
        state = {"size": size, "phase": 1, "map": [[0, size, "?"]]}
    mode = "r+b" if dest.exists() else "wb"
    with open(dest, mode) as out:
        out.truncate(size)

        def save():
            state["map"] = _merge(state["map"])
            mpath.write_text(json.dumps(state))

        def mark(a, b, s):
            new = []
            for x, y, t in state["map"]:
                if y <= a or x >= b:
                    new.append([x, y, t])
                    continue
                if x < a:
                    new.append([x, a, t])
                if y > b:
                    new.append([b, y, t])
            new.append([a, b, s])
            state["map"] = _merge(new)

        def done_bytes():
            return sum(y - x for x, y, t in state["map"] if t != "?")

        # Phase 1: copy untried areas in big blocks; on error mark block '-' (to retry) and skip ahead
        if state["phase"] == 1:
            for x, y, t in [r[:] for r in state["map"] if r[2] == "?"]:
                off = x
                while off < y:
                    if should_stop and should_stop():
                        save()
                        return {"status": "paused", **summary(state)}
                    n = min(block, y - off)
                    try:
                        out.seek(off)
                        out.write(reader.pread(off, n))
                        mark(off, off + n, "+")
                    except OSError:
                        mark(off, off + n, "-")
                    off += n
                    if progress:
                        progress(0.9 * done_bytes() / size)
                save()
            state["phase"] = 2
            save()
        # Phase 2: retry failed blocks sector by sector to shrink the unreadable area
        for x, y, t in [r[:] for r in state["map"] if r[2] == "-"]:
            for off in range(x, y, SECTOR):
                if should_stop and should_stop():
                    save()
                    return {"status": "paused", **summary(state)}
                try:
                    out.seek(off)
                    out.write(reader.pread(off, SECTOR))
                    mark(off, off + SECTOR, "+")
                except OSError:
                    mark(off, off + SECTOR, "B")  # confirmed bad sector, left zero-filled in the image
            save()
        state["phase"] = 3
        save()
    h = hashlib.sha256()
    with open(dest, "rb") as f:
        while b := f.read(4 << 20):
            h.update(b)
    if progress:
        progress(1.0)
    return {"status": "done", "sha256": h.hexdigest(), "map_file": str(mpath), **summary(state)}


def summary(state):
    bad = [(x, y) for x, y, t in state["map"] if t in "B-"]
    return {"size": state["size"], "rescued": sum(y - x for x, y, t in state["map"] if t == "+"),
            "bad_bytes": sum(y - x for x, y in bad), "bad_sectors": [[x // SECTOR, (y - x) // SECTOR] for x, y in bad],
            "map": state["map"]}
