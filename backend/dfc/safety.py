"""Original-data protection (master prompt §2.1). Pure read-only by default; outputs never land on the source disk."""
import os
import stat
from pathlib import Path


class SafetyError(Exception):
    pass


def is_block_device(path) -> bool:
    try:
        return stat.S_ISBLK(os.stat(path).st_mode)
    except OSError:
        return False


def _disk_of_devnum(dev: int) -> str | None:
    """Map a major:minor to its whole-disk name via sysfs (partition -> parent disk)."""
    p = Path(f"/sys/dev/block/{os.major(dev)}:{os.minor(dev)}")
    if not p.exists():
        return None
    real = p.resolve()
    return real.parent.name if (real / "partition").exists() else real.name


def disk_of_source(path) -> str | None:
    """Physical disk that holds `path`: the device itself for block devices, else the disk the file lives on."""
    st = os.stat(path)
    return _disk_of_devnum(st.st_rdev if stat.S_ISBLK(st.st_mode) else st.st_dev)


def check_output_dir(out_dir, source_path):
    """Refuse recovery output on the same physical disk as a block-device source, or inside the evidence itself."""
    out = Path(out_dir).resolve()
    src = Path(source_path).resolve()
    if out == src or src in out.parents:
        raise SafetyError("출력 경로가 원본 증거 경로와 겹칩니다 / output overlaps the evidence path")
    probe = out if out.exists() else next(p for p in out.parents if p.exists())
    if is_block_device(src):
        src_disk = disk_of_source(src)
        out_disk = _disk_of_devnum(os.stat(probe).st_dev)
        if src_disk and out_disk and src_disk == out_disk:
            raise SafetyError(f"원본 디바이스({src_disk})에 복구 결과를 저장할 수 없습니다 / "
                              "refusing to write results onto the source device")
    return out


def check_output_file(path, source_path):
    """Check the actual write target, including links and special files."""
    target = Path(path).absolute()
    check_output_dir(target.parent, source_path)
    if target.is_symlink():
        raise SafetyError("refusing to write through an output symlink")
    if target.exists():
        st = target.stat()
        if not stat.S_ISREG(st.st_mode) or st.st_nlink > 1 or target.samefile(source_path):
            raise SafetyError("refusing to write to evidence, a shared inode, or a special file")
    return target


def safe_join(base, name: str) -> Path:
    """Join an untrusted (evidence-derived) filename under base, defeating ../ and absolute paths."""
    clean = "".join(c if c.isprintable() and c not in "/\\\0" else "_" for c in name).strip(". ") or "_unnamed"
    p = Path(base) / clean[:200]
    resolved = p.resolve()
    if p.is_symlink() or Path(base).resolve() not in resolved.parents:
        raise SafetyError("path traversal blocked")
    return resolved
