"""Structure templates for the Hex viewer overlay. Data-driven: (name, offset, size, kind) per structure."""
import struct
import uuid

T = {
    "mbr": [("Bootstrap code", 0, 440, "bytes"), ("Disk signature", 440, 4, "u32"), ("Reserved", 444, 2, "u16"),
            *[(f"Partition {i + 1}: {n}", 446 + 16 * i + o, s, k) for i in range(4) for n, o, s, k in
              [("status", 0, 1, "u8"), ("CHS first", 1, 3, "bytes"), ("type", 4, 1, "u8"), ("CHS last", 5, 3, "bytes"),
               ("LBA start", 8, 4, "u32"), ("sectors", 12, 4, "u32")]],
            ("Boot signature", 510, 2, "hex")],
    "gpt": [("Signature", 0, 8, "ascii"), ("Revision", 8, 4, "u32"), ("Header size", 12, 4, "u32"),
            ("Header CRC32", 16, 4, "u32"), ("Current LBA", 24, 8, "u64"), ("Backup LBA", 32, 8, "u64"),
            ("First usable LBA", 40, 8, "u64"), ("Last usable LBA", 48, 8, "u64"), ("Disk GUID", 56, 16, "guid"),
            ("Entries LBA", 72, 8, "u64"), ("Entry count", 80, 4, "u32"), ("Entry size", 84, 4, "u32"),
            ("Entries CRC32", 88, 4, "u32")],
    "fat_boot": [("Jump", 0, 3, "hex"), ("OEM", 3, 8, "ascii"), ("Bytes/sector", 11, 2, "u16"),
                 ("Sectors/cluster", 13, 1, "u8"), ("Reserved sectors", 14, 2, "u16"), ("FAT count", 16, 1, "u8"),
                 ("Root entries", 17, 2, "u16"), ("Total sectors16", 19, 2, "u16"), ("Media", 21, 1, "hex"),
                 ("Sectors/FAT", 22, 2, "u16"), ("Hidden sectors", 28, 4, "u32"), ("Total sectors32", 32, 4, "u32"),
                 ("Volume ID", 39, 4, "hex"), ("Label", 43, 11, "ascii"), ("FS type", 54, 8, "ascii"),
                 ("Signature", 510, 2, "hex")],
    "fat_dirent": [("Name (0xE5 = deleted)", 0, 8, "ascii"), ("Ext", 8, 3, "ascii"), ("Attr", 11, 1, "hex"),
                   ("Create time", 14, 2, "u16"), ("Create date", 16, 2, "u16"), ("Cluster hi", 20, 2, "u16"),
                   ("Mod time", 22, 2, "u16"), ("Mod date", 24, 2, "u16"), ("First cluster", 26, 2, "u16"),
                   ("Size", 28, 4, "u32")],
    "ntfs_boot": [("Jump", 0, 3, "hex"), ("OEM", 3, 8, "ascii"), ("Bytes/sector", 11, 2, "u16"),
                  ("Sectors/cluster", 13, 1, "u8"), ("Total sectors", 40, 8, "u64"), ("$MFT cluster", 48, 8, "u64"),
                  ("$MFTMirr cluster", 56, 8, "u64"), ("Clusters/MFT record", 64, 1, "i8"), ("Serial", 72, 8, "hex"),
                  ("Signature", 510, 2, "hex")],
    "mft_record": [("Signature FILE", 0, 4, "ascii"), ("USA offset", 4, 2, "u16"), ("USA count", 6, 2, "u16"),
                   ("$LogFile LSN", 8, 8, "u64"), ("Sequence", 16, 2, "u16"), ("Hard links", 18, 2, "u16"),
                   ("First attr offset", 20, 2, "u16"), ("Flags (1=in use, 2=dir)", 22, 2, "u16"),
                   ("Used size", 24, 4, "u32"), ("Allocated size", 28, 4, "u32"), ("Record #", 44, 4, "u32")],
    "ext_super": [("Inodes", 0, 4, "u32"), ("Blocks", 4, 4, "u32"), ("Free blocks", 12, 4, "u32"),
                  ("Free inodes", 16, 4, "u32"), ("First data block", 20, 4, "u32"),
                  ("log2(block)-10", 24, 4, "u32"), ("Blocks/group", 32, 4, "u32"), ("Inodes/group", 40, 4, "u32"),
                  ("Mount time", 44, 4, "time"), ("Write time", 48, 4, "time"), ("Magic 0xEF53", 56, 2, "hex"),
                  ("State", 58, 2, "u16"), ("Inode size", 88, 2, "u16"), ("UUID", 104, 16, "guid"),
                  ("Volume name", 120, 16, "ascii"), ("Feature incompat", 96, 4, "hex")],
}
_FMT = {"u8": "<B", "i8": "<b", "u16": "<H", "u32": "<I", "u64": "<Q", "time": "<I"}


def apply(name, data, base=0):
    out = []
    for fname, off, size, kind in T[name]:
        raw = data[off:off + size]
        if len(raw) < size:
            break
        if kind in _FMT:
            v = struct.unpack(_FMT[kind], raw)[0]
        elif kind == "ascii":
            v = raw.decode("latin-1").rstrip("\0 ")
        elif kind == "guid":
            v = str(uuid.UUID(bytes_le=raw))
        else:
            v = raw.hex() if size <= 16 else f"{size} bytes"
        out.append({"name": fname, "offset": base + off, "size": size, "kind": kind, "value": v})
    return out


def guess(data):
    """Pick a template for a sector by its signatures."""
    if data[:8] == b"EFI PART":
        return "gpt"
    if data[3:11] == b"NTFS    ":
        return "ntfs_boot"
    if data[:4] == b"FILE":
        return "mft_record"
    if data[510:512] == b"\x55\xaa" and data[54:59] in (b"FAT16", b"FAT12"):
        return "fat_boot"
    if data[510:512] == b"\x55\xaa":
        return "mbr"
    if data[56:58] == b"\x53\xef":
        return "ext_super"
    return None
