"""Delete a file inside an NTFS image the way the NTFS driver does, without mounting (no root needed):
clear the MFT record's in-use flag, free its clusters in $Bitmap, free the record in $MFT:$BITMAP and remove the
$I30 index entry from the parent directory (the old entry bytes remain in index slack, as on real volumes).
Limits (raise, never silently corrupt): parent must be the root dir; entry must sit in a leaf index node.
"""
import struct


class Ntfs:
    def __init__(self, path):
        self.f = open(path, "r+b")
        b = self._read(0, 512)
        assert b[3:11] == b"NTFS    ", "not NTFS"
        self.bps = struct.unpack_from("<H", b, 11)[0]
        self.cs = self.bps * b[13]
        self.mft_lcn = struct.unpack_from("<Q", b, 48)[0]
        v = struct.unpack_from("<b", b, 64)[0]
        self.rec = self.cs * v if v > 0 else 1 << -v
        v = struct.unpack_from("<b", b, 68)[0]
        self.idx = self.cs * v if v > 0 else 1 << -v
        rec0 = self._fixup(self._read(self.mft_lcn * self.cs, self.rec))
        self.mft_runs = self._runs_of(rec0, 0x80)

    def _read(self, off, n):
        self.f.seek(off)
        return bytearray(self.f.read(n))

    def _write(self, off, data):
        self.f.seek(off)
        self.f.write(data)

    def _fixup(self, buf):
        ofs, cnt = struct.unpack_from("<HH", buf, 4)
        usn = buf[ofs:ofs + 2]
        for i in range(1, cnt):
            end = i * self.bps - 2
            assert buf[end:end + 2] == usn, "torn record"
            buf[end:end + 2] = buf[ofs + 2 * i:ofs + 2 * i + 2]
        return buf

    def _unfixup(self, buf):
        ofs, cnt = struct.unpack_from("<HH", buf, 4)
        usn = buf[ofs:ofs + 2]
        for i in range(1, cnt):
            end = i * self.bps - 2
            buf[ofs + 2 * i:ofs + 2 * i + 2] = buf[end:end + 2]
            buf[end:end + 2] = usn
        return buf

    @staticmethod
    def _attrs(rec):
        off = struct.unpack_from("<H", rec, 20)[0]
        while off + 8 <= len(rec):
            t, ln = struct.unpack_from("<II", rec, off)
            if t == 0xFFFFFFFF or ln == 0:
                return
            yield t, off, ln
            off += ln

    def _attr(self, rec, typ, name=None):
        for t, off, ln in self._attrs(rec):
            if t == typ:
                nlen, noff = rec[off + 9], struct.unpack_from("<H", rec, off + 10)[0]
                nm = rec[off + noff:off + noff + 2 * nlen].decode("utf-16le")
                if name is None or nm == name:
                    return off
        return None

    @staticmethod
    def _decode_runs(buf, p):
        runs, lcn = [], 0
        while buf[p]:
            h = buf[p]
            ls, os_ = h & 0xF, h >> 4
            length = int.from_bytes(buf[p + 1:p + 1 + ls], "little")
            delta = int.from_bytes(buf[p + 1 + ls:p + 1 + ls + os_], "little", signed=True) if os_ else None
            p += 1 + ls + os_
            if delta is None:
                runs.append((None, length))  # sparse
            else:
                lcn += delta
                runs.append((lcn, length))
        return runs

    def _runs_of(self, rec, typ, name=None):
        a = self._attr(rec, typ, name)
        assert a is not None and rec[a + 8] == 1, "attribute missing or resident"
        return self._decode_runs(rec, a + struct.unpack_from("<H", rec, a + 32)[0])

    def _vcn_to_off(self, runs, byte_off):
        vcn, within = divmod(byte_off, self.cs)
        for lcn, n in runs:
            if vcn < n:
                return (lcn + vcn) * self.cs + within
            vcn -= n
        raise ValueError("offset beyond runs")

    def rec_off(self, n):
        return self._vcn_to_off(self.mft_runs, n * self.rec)

    def read_rec(self, n):
        return self._fixup(self._read(self.rec_off(n), self.rec))

    def write_rec(self, n, rec):
        self._write(self.rec_off(n), self._unfixup(bytearray(rec)))

    def _clear_bits(self, rec_no, typ, bits):
        """Clear bits in a bitmap stored as attribute `typ` of record rec_no (resident or not)."""
        rec = self.read_rec(rec_no)
        a = self._attr(rec, typ)
        if rec[a + 8] == 0:  # resident
            voff = a + struct.unpack_from("<H", rec, a + 20)[0]
            for b in bits:
                rec[voff + b // 8] &= ~(1 << (b % 8)) & 0xFF
            self.write_rec(rec_no, rec)
        else:
            runs = self._decode_runs(rec, a + struct.unpack_from("<H", rec, a + 32)[0])
            for b in bits:
                off = self._vcn_to_off(runs, b // 8)
                byte = self._read(off, 1)
                byte[0] &= ~(1 << (b % 8)) & 0xFF
                self._write(off, byte)

    def _remove_entry(self, node, hdr, inode):
        """Remove the index entry pointing at `inode` from a node buffer. Returns True if removed."""
        first, used = struct.unpack_from("<II", node, hdr)
        p, end = hdr + first, hdr + used
        while p < end:
            ref, elen, _, flags = struct.unpack_from("<QHHI", node, p)
            if flags & 2:
                return False
            if ref & 0xFFFFFFFFFFFF == inode:
                if flags & 1:
                    raise NotImplementedError("entry in a non-leaf index node")
                node[p:end - elen] = node[p + elen:end]  # shift left; stale bytes stay as slack
                struct.pack_into("<I", node, hdr + 4, used - elen)
                return True
            p += elen
        return False

    def delete(self, inode):
        rec = self.read_rec(inode)
        assert struct.unpack_from("<H", rec, 22)[0] & 1, "record not in use"
        parent = None
        a = self._attr(rec, 0x30)
        if a is not None:
            voff = a + struct.unpack_from("<H", rec, a + 20)[0]
            parent = struct.unpack_from("<Q", rec, voff)[0] & 0xFFFFFFFFFFFF
        if parent != 5:
            raise NotImplementedError("only files in the root directory are supported")
        # 1) free data clusters
        d = self._attr(rec, 0x80, "")
        if d is not None and rec[d + 8] == 1:
            bits = [lcn + i for lcn, n in self._decode_runs(rec, d + struct.unpack_from("<H", rec, d + 32)[0])
                    if lcn is not None for i in range(n)]
            self._clear_bits(6, 0x80, bits)
        # 2) MFT record: in-use flag off (sequence number bumped by NTFS on free)
        struct.pack_into("<H", rec, 22, struct.unpack_from("<H", rec, 22)[0] & ~1)
        struct.pack_into("<H", rec, 16, (struct.unpack_from("<H", rec, 16)[0] + 1) & 0xFFFF or 1)
        self.write_rec(inode, rec)
        # 3) $MFT:$BITMAP
        self._clear_bits(0, 0xB0, [inode])
        # 4) $I30 entry in root dir (record 5): $INDEX_ROOT, then INDX blocks
        root = self.read_rec(5)
        ir = self._attr(root, 0x90, "$I30")
        voff = ir + struct.unpack_from("<H", root, ir + 20)[0]
        if self._remove_entry(root, voff + 16, inode):
            self.write_rec(5, root)
            return
        ia = self._attr(root, 0xA0, "$I30")
        if ia is None:
            raise LookupError("index entry not found")
        runs = self._decode_runs(root, ia + struct.unpack_from("<H", root, ia + 32)[0])
        total = sum(n for _, n in runs) * self.cs
        for vo in range(0, total, self.idx):
            off = self._vcn_to_off(runs, vo)
            node = self._read(off, self.idx)
            if node[:4] != b"INDX":
                continue
            node = self._fixup(node)
            if self._remove_entry(node, 0x18, inode):
                self._write(off, self._unfixup(node))
                return
        raise LookupError("index entry not found")

    def set_si_times(self, inode, filetime):
        """Overwrite all four $STANDARD_INFORMATION times (what timestomping tools do); $FILE_NAME keeps the truth."""
        rec = self.read_rec(inode)
        a = self._attr(rec, 0x10)
        voff = a + struct.unpack_from("<H", rec, a + 20)[0]
        struct.pack_into("<QQQQ", rec, voff, filetime, filetime, filetime, filetime)
        self.write_rec(inode, rec)

    def close(self):
        self.f.close()
