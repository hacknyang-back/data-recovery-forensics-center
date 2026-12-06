"""Artifact parsers checked against real public samples (skipped if not fetched) and generated labs with known truth."""
import json
import subprocess
from pathlib import Path

import pytest
import pytsk3

from dfc import datasets, disk, labfactory
from dfc.artifacts import browser, linux, memory, windows

OFF = 1 << 20


def need(name):
    if not datasets.available(name):
        pytest.skip(f"dataset {name} not fetched")
    return datasets.path(name)


@pytest.fixture(scope="module")
def labs(tmp_path_factory):
    d = tmp_path_factory.mktemp("labs")
    return {r: disk.open_image(labfactory.build(labfactory.load_recipe(r), d)[0])
            for r in ("lab-windows-user", "lab-linux-server", "lab-linux-desktop")}


def test_evtx_real_samples():
    assert len(windows.evtx(need("security.evtx"))["records"]) == 2261
    assert len(windows.evtx(need("system.evtx"))["records"]) == 1601


def test_registry_real_hive():
    r = windows.registry(need("NTUSER.DAT"))
    assert r["plugins"], "regipy plugins produced nothing"


def test_recycle_i_roundtrip():
    for v in (1, 2):
        raw = windows.make_recycle_i("C:\\Users\\a\\x.pdf", 1234, 1735779800, v)
        r = windows.recycle_i(raw)
        assert (r["version"], r["original_size"], r["deleted"], r["original_path"]) == \
               (v, 1234, 1735779800.0, "C:\\Users\\a\\x.pdf")


def test_windows_lab(labs):
    img = labs["lab-windows-user"]
    flagged = {t["path"] for t in windows.si_fn_times(img, OFF) if t["flags"]}
    assert flagged == {"/INVOICE.PDF"}  # only the timestomped file; no NTFS system files
    h = browser.find_browser_dbs(img, OFF)[0]
    assert h["browser"] == "Chromium" and [v["typed"] for v in h["visits"]] == [False, True, False]
    assert h["downloads"][0]["url"].endswith("sdelete64.zip")
    meta = {m["path"]: m for m in browser.scan_metadata(img, OFF)}
    assert meta["/SITE.JPG"]["exif"]["gps"] == {"lat": 37.5665, "lon": 126.978}
    assert meta["/PLAN.DOCX"]["ooxml"]["last_modified_by"] == "kim"


def test_linux_server_lab(labs):
    r = linux.analyze(labs["lab-linux-server"], OFF, year=2025)
    acc = {a["user"]: a["flags"] for a in r["accounts"]}
    assert "UID 0 백도어 계정 의심" in acc["sysupd"] and acc["root"] == []
    bf = r["brute_force"][0]
    assert (bf["ip"], bf["failures"], bf["then_success"]) == ("198.51.100.23", 6, ["deploy"])
    sus = {p["file"] for p in r["persistence"] if p["suspicious"]}
    assert sus == {"/etc/cron.d/sysupd", "/etc/systemd/system/sysupdate.service"}
    sus_cmds = [h["command"] for h in r["history"] if h["suspicious"]]
    assert any("wget" in c for c in sus_cmds) and "history -c" in sus_cmds and any("-u 0" in c for c in sus_cmds)


def test_linux_desktop_firefox(labs):
    h = browser.find_browser_dbs(labs["lab-linux-desktop"], OFF)[0]
    assert h["browser"] == "Firefox" and h["visits"][1]["url"].startswith("https://paste.example.net")


def test_journal_matches_journalctl():
    # archived system@ files are immutable; the live system.journal changes mid-test
    jd = Path("/var/log/journal")
    js = sorted(jd.glob("*/system@*.journal")) if jd.exists() else []
    try:
        data = js[0].read_bytes() if js else None
    except PermissionError:
        data = None
    if not data:
        pytest.skip("no readable system journal")
    mine = linux.journal_entries(data)
    out = subprocess.run(["journalctl", "--file", str(js[0]), "-o", "json", "--no-pager"],
                         capture_output=True, text=True).stdout.splitlines()
    ref = sorted(int(json.loads(l)["__REALTIME_TIMESTAMP"]) for l in out)
    assert sorted(m["ts_us"] for m in mine) == ref  # every entry, exact µs timestamps


def test_memory_volatility_real_sample():
    d = need("m57-pat-2009-12-05.mem")
    r = memory.analyze(d, plugins=["windows.pslist", "windows.psscan"])
    names = {p["ImageFileName"] for p in r["results"]["windows.pslist"]}
    assert {"explorer.exe", "lsass.exe", "win32dd2.exe"} <= names
    assert len(r["results"]["windows.pslist"]) == 33


def test_ioc_scan_window_boundary(tmp_path):
    p = tmp_path / "m.bin"
    url = b"http://evil.example/payload"
    p.write_bytes(b"\0" * (1024 - 10) + url + b"\0" * 100)
    r = memory.ioc_scan(p, chunk=1024)  # URL straddles the 1 KiB chunk boundary
    assert r["urls"] == [(url.decode(), 1)]


def test_ioc_ip_noise_filtered(tmp_path):
    p = tmp_path / "m.bin"
    p.write_bytes(b" 6.0.0.0 2.5.29.17 1.3.6.1 198.51.100.7 ")
    assert memory.ioc_scan(p)["ipv4"] == [("198.51.100.7", 1)]
