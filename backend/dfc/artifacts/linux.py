"""Linux artifacts read straight from an ext image through TSK (no mounting): accounts, auth logs, shell history,
cron/systemd persistence, package history, systemd journal (own parser of the documented file format)."""
import re
import struct
import time

import pytsk3

from .. import disk


def read_path(fs, path, limit=64 << 20):
    try:
        f = fs.open(path)
    except OSError:
        return None
    size = min(f.info.meta.size, limit)
    return f.read_random(0, size) if size else b""


def list_dir(fs, path):
    try:
        d = fs.open_dir(path)
    except OSError:
        return []
    return [x.info.name.name.decode(errors="replace") for x in d
            if x.info.name.name not in (b".", b"..") and x.info.meta
            and not x.info.name.flags & pytsk3.TSK_FS_NAME_FLAG_UNALLOC]


def accounts(fs):
    passwd = (read_path(fs, "/etc/passwd") or b"").decode(errors="replace")
    shadow = {l.split(":")[0]: l.split(":") for l in (read_path(fs, "/etc/shadow") or b"").decode(errors="replace").splitlines()
              if l.count(":") >= 2}
    group = (read_path(fs, "/etc/group") or b"").decode(errors="replace")
    sudoers = set()
    for l in group.splitlines():
        p = l.split(":")
        if len(p) >= 4 and p[0] in ("sudo", "wheel", "admin"):
            sudoers |= {u for u in p[3].split(",") if u}
    out = []
    for l in passwd.splitlines():
        p = l.split(":")
        if len(p) < 7:
            continue
        sh = shadow.get(p[0])
        flags = []
        if p[2] == "0" and p[0] != "root":
            flags.append("UID 0 백도어 계정 의심")
        if sh and sh[1] not in ("*", "!", "!!", "", "!*") and p[6].endswith(("nologin", "false")):
            flags.append("로그인 불가 셸인데 암호가 설정됨")
        if p[0] in sudoers:
            flags.append("sudo 권한")
        out.append({"user": p[0], "uid": int(p[2]) if p[2].isdigit() else p[2], "gid": p[3], "home": p[5],
                    "shell": p[6], "has_password": bool(sh and sh[1] not in ("*", "!", "!!", "", "!*")),
                    "last_change_days": sh[2] if sh and len(sh) > 2 else None, "flags": flags})
    return out


_SYSLOG = re.compile(r"^(?P<mon>\w{3})\s+(?P<day>\d+) (?P<t>\d\d:\d\d:\d\d) (?P<host>\S+) (?P<prog>[^\[:]+)(?:\[(?P<pid>\d+)\])?: (?P<msg>.*)$")
_ISO = re.compile(r"^(?P<ts>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:[+-]\d\d:\d\d|Z)?) (?P<host>\S+) (?P<prog>[^\[:]+)(?:\[(?P<pid>\d+)\])?: (?P<msg>.*)$")
_MONTHS = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}


def _syslog_ts(m, year):
    if "ts" in m.groupdict() and m.group("ts"):
        import datetime as dt
        s = m.group("ts").replace("Z", "+00:00")
        return dt.datetime.fromisoformat(s).timestamp()
    import calendar
    h, mi, se = map(int, m.group("t").split(":"))
    # classic syslog has no year/zone: assume the given year and UTC (shown as an assumption in the UI)
    return calendar.timegm((year, _MONTHS[m.group("mon")], int(m.group("day")), h, mi, se))


def auth_events(text, year):
    ev = []
    for line in text.splitlines():
        m = _ISO.match(line) or _SYSLOG.match(line)
        if not m:
            continue
        msg, prog = m.group("msg"), m.group("prog").strip()
        kind = None
        if r := re.search(r"Accepted (\w+) for (\S+) from (\S+) port (\d+)", msg):
            kind = {"type": "ssh.login", "method": r.group(1), "user": r.group(2), "ip": r.group(3)}
        elif r := re.search(r"Failed (\w+) for (invalid user )?(\S+) from (\S+) port", msg):
            kind = {"type": "ssh.fail", "method": r.group(1), "user": r.group(3), "ip": r.group(4),
                    "invalid_user": bool(r.group(2))}
        elif prog == "sudo" and (r := re.search(r"^\s*(\S+) : .*?COMMAND=(.*)$", msg)):
            kind = {"type": "sudo", "user": r.group(1), "command": r.group(2)}
        elif r := re.search(r"new user: name=([^,]+), UID=(\d+)", msg):
            kind = {"type": "user.add", "user": r.group(1), "uid": int(r.group(2))}
        elif r := re.search(r"session opened for user (\S+)", msg):
            kind = {"type": "session.open", "user": r.group(1).split("(")[0]}
        if kind:
            ev.append({"ts": _syslog_ts(m, year), "prog": prog, "raw": line, **kind})
    return ev


def brute_force(events, threshold=5):
    """IPs with >= threshold failures; flags success after failures from the same IP (likely compromise)."""
    from collections import defaultdict
    fails, out = defaultdict(list), []
    for e in events:
        if e["type"] == "ssh.fail":
            fails[e["ip"]].append(e)
    for ip, lst in fails.items():
        if len(lst) >= threshold:
            ok = [e for e in events if e["type"] == "ssh.login" and e["ip"] == ip and e["ts"] >= lst[0]["ts"]]
            out.append({"ip": ip, "failures": len(lst), "users_tried": sorted({e["user"] for e in lst}),
                        "first": lst[0]["ts"], "last": lst[-1]["ts"], "then_success": [e["user"] for e in ok]})
    return out


def persistence(fs):
    items = []
    for p in ["/etc/crontab"] + [f"/etc/cron.d/{n}" for n in list_dir(fs, "/etc/cron.d")] + \
             [f"/var/spool/cron/crontabs/{n}" for n in list_dir(fs, "/var/spool/cron/crontabs")]:
        txt = (read_path(fs, p) or b"").decode(errors="replace")
        for l in txt.splitlines():
            if l.strip() and not l.lstrip().startswith("#") and not re.match(r"^\s*\w+=", l):
                items.append({"kind": "cron", "file": p, "entry": l.strip(), "suspicious": _sus(l)})
    for d in ("/etc/systemd/system", "/lib/systemd/system", "/usr/lib/systemd/system"):
        for n in list_dir(fs, d):
            if not n.endswith((".service", ".timer")):
                continue
            txt = (read_path(fs, f"{d}/{n}") or b"").decode(errors="replace")
            ex = re.findall(r"^ExecStart=(.*)$", txt, re.M)
            if ex:
                items.append({"kind": "systemd", "file": f"{d}/{n}", "entry": ex[0], "suspicious": _sus(ex[0])})
    for p in ("/etc/rc.local", "/etc/profile", "/root/.bashrc"):
        txt = (read_path(fs, p) or b"").decode(errors="replace")
        for l in txt.splitlines():
            if _sus(l):
                items.append({"kind": "startup", "file": p, "entry": l.strip(), "suspicious": True})
    return items


_SUS = re.compile(r"(/tmp/|/dev/shm/|/var/tmp/|curl .*\|\s*(ba)?sh|wget .*\|\s*(ba)?sh|base64 -d|nc -e|bash -i|"
                  r"/dev/tcp/|\.(x|hidden)/|xmrig|miner|history -c|unset HISTFILE|useradd .*-u 0\b|-o -u 0\b|chattr \+i)", re.I)


def _sus(s):
    return bool(_SUS.search(s))


def shell_history(fs):
    homes = ["/root"] + [f"/home/{u}" for u in list_dir(fs, "/home")]
    out = []
    for h in homes:
        for name in (".bash_history", ".zsh_history", ".ash_history"):
            txt = read_path(fs, f"{h}/{name}")
            if txt is None:
                continue
            for i, l in enumerate(txt.decode(errors="replace").splitlines()):
                l = l.split(";", 1)[1] if l.startswith(": ") and ";" in l else l  # zsh extended format
                if l.strip():
                    out.append({"file": f"{h}/{name}", "n": i + 1, "command": l, "suspicious": _sus(l)})
    return out


def dpkg_log(fs):
    out = []
    for name in ("dpkg.log", "dpkg.log.1"):
        for l in (read_path(fs, f"/var/log/{name}") or b"").decode(errors="replace").splitlines():
            m = re.match(r"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) (install|upgrade|remove|purge) (\S+) (\S+) (\S+)", l)
            if m:
                out.append({"ts": _utc(m.group(1)), "action": m.group(2), "package": m.group(3),
                            "version": m.group(5)})
    return out


def _utc(s):
    import calendar
    return calendar.timegm(time.strptime(s, "%Y-%m-%d %H:%M:%S"))


def analyze(img, offset, year=None):
    fs = pytsk3.FS_Info(img, offset=offset)
    year = year or time.gmtime().tm_year
    auth = []
    for name in ("auth.log", "auth.log.1", "secure"):
        t = read_path(fs, f"/var/log/{name}")
        if t:
            auth += auth_events(t.decode(errors="replace"), year)
    auth.sort(key=lambda e: e["ts"])
    journals = []
    for d in list_dir(fs, "/var/log/journal"):
        for n in list_dir(fs, f"/var/log/journal/{d}"):
            if n.endswith(".journal"):
                data = read_path(fs, f"/var/log/journal/{d}/{n}", limit=256 << 20)
                try:
                    journals += journal_entries(data, limit=20000)
                except ValueError:
                    pass
    host = (read_path(fs, "/etc/hostname") or b"").decode(errors="replace").strip()
    return {"hostname": host, "os_release": (read_path(fs, "/etc/os-release") or b"").decode(errors="replace")[:400],
            "accounts": accounts(fs), "auth": auth, "brute_force": brute_force(auth),
            "persistence": persistence(fs), "history": shell_history(fs), "packages": dpkg_log(fs),
            "journal": journals, "assumptions": [f"syslog 형식 로그는 연도·시간대가 없어 {year}년, UTC로 가정"]}


# ---------------- systemd journal (format: systemd/docs JOURNAL_FILE_FORMAT.md) ----------------
OBJ_DATA, OBJ_ENTRY = 1, 3
INCOMPAT_COMPRESSED_XZ, INCOMPAT_COMPRESSED_LZ4, INCOMPAT_KEYED_HASH, INCOMPAT_COMPRESSED_ZSTD, INCOMPAT_COMPACT = \
    1, 2, 4, 8, 16


def journal_entries(data: bytes, limit=100_000):
    """Parse entries -> [{ts, fields}] walking ENTRY objects; compressed DATA payloads are decoded when the codec
    is available (xz via stdlib, zstd/lz4 if their modules exist) else marked."""
    if data[:8] != b"LPKSHHRH":
        raise ValueError("not a journal file")
    incompat = struct.unpack_from("<I", data, 12)[0]
    compact = bool(incompat & INCOMPAT_COMPACT)
    header_size = struct.unpack_from("<Q", data, 88)[0]
    arena = struct.unpack_from("<Q", data, 96)[0]
    end = min(len(data), header_size + arena)
    out, off = [], header_size
    while off + 16 <= end and len(out) < limit:
        typ, flags = data[off], data[off + 1]
        size = struct.unpack_from("<Q", data, off + 8)[0]
        if size < 16 or off + size > len(data):
            break
        if typ == OBJ_ENTRY:
            realtime = struct.unpack_from("<Q", data, off + 24)[0]
            items_off = off + 64
            step = 4 if compact else 16
            fields = {}
            for p in range(items_off, off + size, step):
                ref = struct.unpack_from("<I" if compact else "<Q", data, p)[0]
                if not ref:
                    continue
                kv = _journal_data(data, ref, compact)
                if kv and b"=" in kv:
                    k, v = kv.split(b"=", 1)
                    fields[k.decode(errors="replace")] = v.decode(errors="replace")
            out.append({"ts": realtime / 1e6, "ts_us": realtime, "fields": fields})
        off += (size + 7) & ~7
    return out


def _journal_data(data, off, compact):
    if data[off] != OBJ_DATA:
        return None
    flags = data[off + 1]
    size = struct.unpack_from("<Q", data, off + 8)[0]
    payload_off = off + 64 + (8 if compact else 0)
    raw = data[payload_off:off + size]
    if flags & 1:  # xz
        import lzma
        return lzma.decompress(raw)
    if flags & 4:  # zstd
        try:
            import zstandard
            return zstandard.ZstdDecompressor().decompress(raw, max_output_size=1 << 20)
        except ImportError:
            return b"_COMPRESSED=zstd"
    if flags & 2:  # lz4: 8-byte size prefix + block
        try:
            import lz4.block
            n = struct.unpack_from("<Q", raw, 0)[0]
            return lz4.block.decompress(raw[8:], uncompressed_size=n)
        except ImportError:
            return b"_COMPRESSED=lz4"
    return bytes(raw)
