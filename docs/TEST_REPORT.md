# Test report — 2026-12-06 (v0.3.0)

Environment: Ubuntu 22.04.5 (VMware), 2 vCPU, 3.8 GiB RAM, Python 3.10.12, TSK 4.15.0, TShark 3.6.2,
PhotoRec/TestDisk 7.1, GNU ddrescue 1.26, Volatility 3 2.28.2.

## 공개 전 독립 검수

기준 개발 커밋은 `72d2431`입니다. Ubuntu 22.04 x86-64의 별도 체크아웃에 사용자 수준 Python 3.12.16과 Node.js 26.14.0으로 설치하고 Ubuntu 선택 엔진을 사용했습니다.

- `scripts/test.sh`에서 55개 테스트가 통과했습니다. 기존 공개 표본을 읽기 전용으로 사용했습니다. 프런트엔드 타입 검사와 생산 빌드도 통과했고, 합성 실습의 복구 등급이 정답 매니페스트와 17/17 일치했습니다.
- 추가 테스트는 이미징이 원본, 심볼릭 링크, 하드 링크, 링크된 맵을 거부하는지와 브라우저 요청 및 미리보기 응답 보호를 확인합니다.
- 기존 Python 환경의 보안 감사 결과에 따라 Pillow를 13.0.0으로, pip와 setuptools를 각각 26.2와 84.1.0으로 올렸습니다. 새 가상환경의 `pip-audit`와 잠금 파일의 `npm audit`에서 알려진 취약점 보고는 0건이었습니다.
- 아래 52개 테스트와 372화면 기록은 개발 단계 보고입니다.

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

Not yet measured: images ≥10 GB, real devices, and Linux memory.
