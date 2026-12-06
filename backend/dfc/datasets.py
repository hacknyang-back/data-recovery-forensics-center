"""Public sample datasets fetched on demand (never committed). Each entry pins SHA-256 and records source + license."""
import hashlib
import lzma
import os
import urllib.request
from pathlib import Path

from . import config

_RG = "https://raw.githubusercontent.com/mkorman90/regipy/master/regipy_tests/data/"
_EV = "https://raw.githubusercontent.com/williballenthin/python-evtx/master/tests/data/"
REGIPY = ("regipy test data", "MIT", "https://github.com/mkorman90/regipy")
PYEVTX = ("python-evtx test data", "Apache-2.0", "https://github.com/williballenthin/python-evtx")

DATASETS = {
    # id: (url, sha256 of download, (source, license, home), unpack xz?)
    "NTUSER.DAT": (_RG + "NTUSER.DAT.xz", "4de0403ce4e1361db9a3f489262d8f48614223440cabe65b64f508e05c8e1aeb", REGIPY, True),
    "NTUSER_BAGMRU.DAT": (_RG + "NTUSER_BAGMRU.DAT.xz",
                          "53ee3905ba84da92034f2c430cb353fd7574a89e8c40e67f62211895b0559637", REGIPY, True),
    "SYSTEM": (_RG + "SYSTEM.xz", "e19c910ff457a4ef81a3b4d7f6206ec8a7e8fa82b6e40a6c93e40699b02a52bb", REGIPY, True),
    "SOFTWARE": (_RG + "SOFTWARE.xz", "e0db74a30c97c86c025255d5c12f3f1865c1df82cfb28484617c89c7c2793018", REGIPY, True),
    "SAM": (_RG + "SAM.xz", "b58974c3162992e5c435fec426fc503ca506e954679399e6d0d539bb35669448", REGIPY, True),
    "UsrClass.dat": (_RG + "UsrClass.dat.xz", "e8963dc88aa7dfca034d00c7c94adbaaca10739b0f767717cd82cf1196a46abe",
                     REGIPY, True),
    "Amcache.hve": (_RG + "amcache.hve.xz", "68b2df6983e48e9143c4154a16c3804515033e77eb88ec006afd49a12b3382ae",
                    REGIPY, True),
    "security.evtx": (_EV + "security.evtx", "5f29a03cf8c1b4bfbd82c4074ccc81ecfe85d7ee15375afc352ed5025c9a4d8d",
                      PYEVTX, False),
    "system.evtx": (_EV + "system.evtx", "ccb83cfefc9038017224cd97b800b66e248fe14529649ddf47907e5a2021449e",
                    PYEVTX, False),
    # Digital Corpora M57-Patents scenario RAM (Windows XP), published for research and education.
    "m57-pat-2009-12-05.mem": ("https://digitalcorpora.s3.amazonaws.com/corpora/scenarios/2009-m57-patents/ram/"
                               "pat-2009-12-05.winddramimage.zip",
                               "797d24a4025b52465aa1d332019355e5bcb7c7fda55f6b30c4085d6b36f10e78",
                               ("Digital Corpora 2009-M57-Patents", "Digital Corpora terms (research/education use)",
                                "https://digitalcorpora.org/corpora/scenarios/m57-patents-scenario/"), "zip"),
}


def root():
    # shared read-only reference data, independent of the (per-instance) DFC_DATA_DIR
    return Path(os.environ.get("DFC_DATASETS_DIR", config.ROOT / "data" / "datasets"))


def path(name):
    return root() / name


def available(name):
    return path(name).exists()


def fetch(name):
    """Download, verify the pinned hash, unpack. Refuses anything whose hash differs."""
    url, sha, (src, lic, home), xz = DATASETS[name]
    dst = path(name)
    if dst.exists():
        return dst
    root().mkdir(parents=True, exist_ok=True)
    tmp = dst.with_suffix(".part")
    h = hashlib.sha256()
    with urllib.request.urlopen(url, timeout=120) as r, open(tmp, "wb") as out:  # noqa: S310 - fixed URL above
        while b := r.read(4 << 20):  # streamed: memory samples are hundreds of MB
            h.update(b)
            out.write(b)
    if h.hexdigest() != sha:
        tmp.unlink()
        raise ValueError(f"{name}: hash mismatch {h.hexdigest()} (expected {sha}) — refusing")
    if xz == "zip":
        import zipfile
        with zipfile.ZipFile(tmp) as z:
            member = max(z.infolist(), key=lambda i: i.file_size)  # the single RAM image inside
            if member.file_size > 8 << 30:
                raise ValueError("archive member too large")
            with z.open(member) as src, open(dst, "wb") as out:
                while b := src.read(4 << 20):
                    out.write(b)
        tmp.unlink()
    elif xz:
        dst.write_bytes(lzma.decompress(tmp.read_bytes()))
        tmp.unlink()
    else:
        tmp.rename(dst)
    (root() / f"{name}.SOURCE.txt").write_text(f"{src}\n{home}\nlicense: {lic}\nurl: {url}\nsha256: {sha}\n")
    return dst


def listing():
    return [{"name": n, "source": s[2][0], "license": s[2][1], "home": s[2][2], "available": available(n)}
            for n, s in DATASETS.items()]
