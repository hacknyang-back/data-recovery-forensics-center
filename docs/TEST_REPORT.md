# Test report — 2026-12-06 (v0.3.0)

Environment: Ubuntu 22.04.5 (VMware), 2 vCPU, 3.8 GiB RAM, Python 3.10.12, TSK 4.15.0, TShark 3.6.2,
PhotoRec/TestDisk 7.1, GNU ddrescue 1.26, Volatility 3 2.28.2.

## Automated (`scripts/test.sh`)
- pytest: **52 passed** — core, API (incl. answer-leak and self-explanation tests), multi-FS (incl. block map = grades,
  zoomed window), artifacts (incl. standalone LNK/Prefetch evidence), E01 round trip, bilingual content check
  (every displayed Hangul string in `content/` has an English counterpart).
- Frontend: `tsc --noEmit` clean; production build OK.

## Verified against real engines / real data
| Check | Result |
|---|---|
| EVTX parser on python-evtx samples | security.evtx 2,261 / system.evtx 1,601 records |
| regipy plugins on real hives | NTUSER.DAT, SYSTEM, … produce plugin output |
| Own systemd-journal parser vs `journalctl --file -o json` (archived system journal on this VM) | **8,105/8,105 entries, identical µs timestamps and MESSAGE** (incl. zstd-compressed fields) |
| Volatility 3 on Digital Corpora M57 Windows XP RAM | windows.info, pslist (33 processes), psscan, cmdline OK; process tree built; netscan unsupported on XP and malfind raised "Vad tree is too deep" — both shown in the UI as plugin errors |
| PhotoRec, TestDisk, ddrescue on lab images | carved deleted files exact; TestDisk finds wiped partition at the expected LBA; ddrescue image hash identical |
| Browser parsers | Chrome History / Firefox places.sqlite with real schemas generated in labs; typed flags, downloads, epochs correct |
| EXIF GPS | built-in parser and ExifTool agree (37.5665, 126.978) |
| E01 | ewfacquire → ewfverify (stored MD5 = raw MD5) on NTFS/ext4/FAT32 labs; pyewf stream identical; Plaso image.E01 file list = `fls` |
| Prefetch / LNK | v17/v23/v30 (Win10 MAM) Prefetch and 2 LNK files from Plaso test data parse to the values Plaso's tests expect |
| Deleted screen vs engine | recovered bytes = `icat` output on NTFS, FAT32 and the Windows lab |
| Block map vs grades | grade-A blocks in the map = blocks of grade-A files; class counts sum to the block count (full and zoomed) |
| syslog year | inferred from file mtime with month rollover; analyst override wins (tests) |
| IPv4 in memory IOC scan | OID-like / x.y.0.0 hits kept with confidence `low` instead of dropped (test) |

## Recovery accuracy vs answer manifests (`python -m dfc accuracy`)
Columns: deleted files · truly recoverable from metadata · metadata recovery byte-exact · metadata outputs matching no
original (expected for overwritten/fragmented files, which are graded C/B) · DFC carver exact · PhotoRec exact · grade agreement.
| Lab | FS | Del | Recov. | Exact | Non-matching | DFC carve | PhotoRec | Grades |
|---|---|---|---|---|---|---|---|---|
| lab-fat-basic | FAT16 | 2 | 2 | 2 | 0 | 1 | 1 | 2/2 |
| lab-fat-overwrite | FAT16 | 3 | 1 | 1 | 2 | 0 | 0 | 3/3 |
| lab-fat-fragment | FAT16 | 3 | 1 | 1 | 2 | 1 | 1 | 3/3 |
| lab-insider-usb | FAT16 | 1 | 1 | 1 | 0 | 1 | 1 | 1/1 |
| lab-fat32-lfn (GPT) | FAT32 | 2 | 2 | 2 | 0 | 2 | 2 | 2/2 |
| lab-ntfs-basic | NTFS | 3 | 2 | 2 | 0 | 2 | 2 | 2/2 |
| lab-windows-user | NTFS | 1 | 1 | 1 | 0 | 1 | 1 | 1/1 |
| lab-ext4-basic | ext4 | 2 | 0 | 0 | 0 | 2 | 2 | 2/2 |
| lab-linux-server | ext4 | 1 | 0 | 0 | 0 | 0 | 0 | 1/1 |

ext4 deletion zeroes the extent tree (as the kernel does), so metadata recovery is correctly graded D; content comes
back only by carving. Grade agreement: **17/17** on all labs with deletions.

## Browser sweep (Playwright, v0.3.0)
31 routes × ko/en × light/dark × 1440/1024/390 CSS px = **372 page loads, 0 console errors, 0 horizontal overflow**
(page, main area and top bar), every page rendered; language and theme applied on every load. In English, the
Practice flow (grade → self-explanation → model explanation) shows no Korean text. Fixed in this pass: split panes wider than
the main area at 1024 px (now capped at a share of the width), the hex grid squeezing bytes on phones (now scrolls
inside its panel), the top bar clipping the language switch at 390 px, Engines table, Easy wizard.
Real jobs run on lab-fat-overwrite and shown in the UI: deleted recovery (2 files), partition scan + TestDisk
(1 candidate, agreement), E01 imaging (stored MD5 = ewfverify MD5 = source MD5), PhotoRec carving; evidence
re-verify afterwards: SHA-256 unchanged. Visual spot checks: Workbench, Deleted Recovery, Disk Imaging (E01 result
persists across reload), Hex at 390 px, Memory on M57 after re-run (192.168.1.107 etc. high; 6.0.0.0, 5.1.0.0 and
2.5.29.x OIDs low). English-mode text scan of Disk/Deleted/Windows/Linux/Memory/Metadata/Evidence/Case with every
evidence item and every tab: no Korean left except case names/descriptions stored by earlier sessions (user data).

Not yet measured: E01 sample, images ≥10 GB, real devices (none attached; device paths are read-only), Linux memory.
