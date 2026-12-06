"""Windows artifacts: registry (regipy), EVTX (python-evtx), LNK (pylnk), Prefetch (pyscca), Recycle Bin $I,
NTFS $SI vs $FN timestamps (timestomping). Inputs are files extracted from evidence or standalone artifact files."""
import datetime as dt
import logging
import struct
from collections import Counter

logging.getLogger("regipy").setLevel(logging.ERROR)

EPOCH = dt.datetime(1601, 1, 1, tzinfo=dt.timezone.utc)


def filetime(v):
    if not v:
        return None
    try:
        return (EPOCH + dt.timedelta(microseconds=v // 10)).timestamp()
    except OverflowError:
        return None


# ---------------- registry ----------------
def registry(path):
    from regipy.plugins.utils import run_relevant_plugins
    from regipy.registry import RegistryHive
    hive = RegistryHive(str(path))
    try:
        plugins = run_relevant_plugins(hive, as_json=True)
    except Exception as e:  # a single broken plugin must not hide the hive
        plugins = {"_error": str(e)}
    return {"hive_type": hive.hive_type, "root": hive.root.name,
            "plugins": {k: v for k, v in plugins.items() if v}}


def registry_key(path, key_path="\\"):
    """Key browser: values + subkeys (with last-write time) of one key."""
    from regipy.registry import RegistryHive
    hive = RegistryHive(str(path))
    k = hive.get_key(key_path) if key_path not in ("", "\\") else hive.root
    vals = []
    for v in k.iter_values(as_json=True):
        val = v.value
        if isinstance(val, bytes):
            val = val[:64].hex() + ("…" if len(val) > 64 else "")
        vals.append({"name": v.name, "type": v.value_type, "value": val})
    return {"path": key_path, "last_write": k.header.last_modified and filetime(k.header.last_modified),
            "values": vals, "subkeys": [s.name for s in k.iter_subkeys()][:2000]}


# ---------------- EVTX ----------------
EVENT_MEANING = {
    4624: "로그온 성공", 4625: "로그온 실패", 4634: "로그오프", 4648: "명시적 자격 증명 로그온", 4672: "특수 권한 로그온",
    4688: "프로세스 생성", 4697: "서비스 설치", 4698: "예약 작업 생성", 4720: "사용자 계정 생성", 4722: "계정 활성화",
    4724: "암호 재설정 시도", 4728: "전역 그룹에 구성원 추가", 4732: "로컬 그룹에 구성원 추가", 4738: "계정 변경",
    4740: "계정 잠김", 4768: "Kerberos TGT 요청", 4769: "Kerberos 서비스 티켓 요청", 4776: "NTLM 자격 증명 검증",
    1102: "보안 로그 삭제", 104: "이벤트 로그 삭제", 7045: "서비스 설치(System)", 7036: "서비스 상태 변경",
    6005: "이벤트 로그 서비스 시작(부팅)", 6006: "이벤트 로그 서비스 중지(종료)", 1074: "시스템 종료/재시작 요청",
}
SUSPICIOUS = {1102, 104, 4720, 4732, 4728, 7045, 4697, 4698}


def evtx(path, limit=50_000):
    from defusedxml import ElementTree as ET  # record XML is derived from untrusted evidence

    import Evtx.Evtx as E
    ns = "{http://schemas.microsoft.com/win/2004/08/events/event}"
    out, ids, errors = [], Counter(), 0
    with E.Evtx(str(path)) as log:
        for i, rec in enumerate(log.records()):
            if i >= limit:
                break
            try:
                root = ET.fromstring(rec.xml())
            except Exception:
                errors += 1
                continue
            sysn = root.find(f"{ns}System")
            eid = int(sysn.findtext(f"{ns}EventID") or 0)
            tc = sysn.find(f"{ns}TimeCreated")
            ts = tc.get("SystemTime") if tc is not None else None
            data = {d.get("Name") or f"_{j}": (d.text or "") for j, d in enumerate(root.iter(f"{ns}Data"))}
            ids[eid] += 1
            out.append({"record": rec.record_num(), "event_id": eid, "time": ts, "ts": _iso(ts),
                        "provider": (sysn.find(f"{ns}Provider").get("Name") if sysn.find(f"{ns}Provider") is not None
                                     else None), "computer": sysn.findtext(f"{ns}Computer"),
                        "meaning": EVENT_MEANING.get(eid), "suspicious": eid in SUSPICIOUS,
                        "user": data.get("TargetUserName") or data.get("SubjectUserName"),
                        "logon_type": data.get("LogonType"), "ip": data.get("IpAddress"),
                        "process": data.get("NewProcessName") or data.get("ImagePath") or data.get("ServiceName"),
                        "data": data})
    return {"records": out, "count": len(out), "by_event_id": ids.most_common(), "parse_errors": errors}


def _iso(s):
    if not s:
        return None
    try:
        return dt.datetime.fromisoformat(s.replace("Z", "+00:00").split(".")[0] + "+00:00"
                                         if "+" not in s[19:] else s).timestamp()
    except ValueError:
        return None


# ---------------- LNK / Prefetch (libyal) ----------------
def lnk(path):
    import pylnk
    f = pylnk.file()
    f.open(str(path))
    try:
        r = {"local_path": f.local_path, "network_path": f.network_path, "relative_path": f.relative_path,
             "working_directory": f.working_directory, "arguments": f.command_line_arguments,
             "target_size": f.file_size, "target_created": _d(f.file_creation_time),
             "target_modified": _d(f.file_modification_time), "target_accessed": _d(f.file_access_time),
             "drive_serial": f.drive_serial_number, "volume_label": f.volume_label,
             "machine_id": getattr(f, "machine_identifier", None)}
    finally:
        f.close()
    return r


def prefetch(path):
    import pyscca
    f = pyscca.file()
    f.open(str(path))
    try:
        runs = []
        for i in range(8):  # v17/v23 (XP/Vista/7) store 1 last-run time, v26/v30 (8/10) store 8
            try:
                runs.append(_d(f.get_last_run_time(i)))
            except OSError:
                break
        return {"executable": f.executable_filename, "run_count": f.run_count, "hash": f"{f.prefetch_hash:08X}",
                "format_version": f.format_version, "last_runs": [r for r in runs if r],
                "files": [f.get_filename(i) for i in range(f.number_of_filenames)][:500],
                "volumes": [{"device": v.device_path, "serial": f"{v.serial_number:08X}"} for v in f.volumes]}
    finally:
        f.close()


def _d(x):
    return x.replace(tzinfo=dt.timezone.utc).timestamp() if x and x.year > 1601 else None


# ---------------- Recycle Bin $I ----------------
def recycle_i(data: bytes):
    """$I file (Vista+): version 1 = fixed 520-byte UTF-16 path, version 2 = length-prefixed path."""
    ver, size, deleted = struct.unpack_from("<QQQ", data, 0)
    if ver == 1:
        path = data[24:24 + 520].decode("utf-16le").split("\0")[0]
    elif ver == 2:
        n = struct.unpack_from("<I", data, 24)[0]
        path = data[28:28 + 2 * n].decode("utf-16le").rstrip("\0")
    else:
        raise ValueError(f"unknown $I version {ver}")
    return {"version": ver, "original_size": size, "deleted": filetime(deleted), "original_path": path}


def make_recycle_i(path, size, deleted_ts, version=2):
    """Build a $I record (for labs/tests) exactly per the documented layout."""
    ft = int((deleted_ts - EPOCH.timestamp()) * 10_000_000)
    u = (path + "\0").encode("utf-16le")
    if version == 1:
        return struct.pack("<QQQ", 1, size, ft) + u.ljust(520, b"\0")
    return struct.pack("<QQQI", 2, size, ft, len(u) // 2) + u


# ---------------- NTFS $SI vs $FN (timestomping) ----------------
def si_fn_times(img, offset):
    """For every NTFS file: $STANDARD_INFORMATION and $FILE_NAME times; flag $SI earlier than $FN creation
    (classic timestomp tell) and $SI times with zero sub-second part (tools often write whole seconds)."""
    import pytsk3

    from .. import disk
    fs = pytsk3.FS_Info(img, offset=offset)
    out = []
    for path, f in disk.walk(fs):
        m = f.info.meta
        if not m or m.type != pytsk3.TSK_FS_META_TYPE_REG or m.addr < 24:  # 0-23: reserved NTFS metadata files
            continue
        si = fn = None
        for attr in f:
            t = attr.info.type
            if t in (pytsk3.TSK_FS_ATTR_TYPE_NTFS_SI, pytsk3.TSK_FS_ATTR_TYPE_NTFS_FNAME):
                raw = f.read_random(0, attr.info.size, t, attr.info.id)
                if t == pytsk3.TSK_FS_ATTR_TYPE_NTFS_SI and len(raw) >= 32:
                    si = struct.unpack_from("<QQQQ", raw, 0)
                elif t == pytsk3.TSK_FS_ATTR_TYPE_NTFS_FNAME and len(raw) >= 40 and fn is None:
                    fn = struct.unpack_from("<QQQQ", raw, 8)
        if not si or not fn:
            continue
        flags = []
        if si[0] < fn[0]:
            flags.append("$SI 생성 시각이 $FN 생성 시각보다 이전(타임스탬프 조작 의심)")
        if all(x % 10_000_000 == 0 for x in si) and not all(x % 10_000_000 == 0 for x in fn):
            flags.append("$SI 시각의 소수부가 모두 0(도구로 설정된 시각 의심)")
        names = ("created", "modified", "mft_modified", "accessed")
        out.append({"path": path, "inode": m.addr, "si": dict(zip(names, map(filetime, si))),
                    "fn": dict(zip(names, map(filetime, fn))), "flags": flags})
    return out
