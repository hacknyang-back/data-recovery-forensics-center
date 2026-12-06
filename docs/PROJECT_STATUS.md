# Project status — 2026-12-06 (v0.2.0)

Legend: **계획** planned · **구현** implemented · **검증** verified with real engine + lab data (automated test) ·
**시뮬레이션** educational simulation · **제한** limitation.

## 16 professional areas
| # | Area | Status | Notes / limits |
|---|---|---|---|
| 01 | Disk Explorer | 검증 | raw via TSK; MBR/GPT; FAT16/FAT32/NTFS/ext4 verified on labs; BitLocker/LUKS hints. E01 via pyewf **구현, 미검증** (no E01 sample). SMART via smartctl in triage (device only). |
| 02 | Deleted Recovery | 검증 | Grades A–D with reasons (incl. NTFS resident, ext4 zeroed extents); 17/17 grade agreement; all metadata-recoverable files byte-exact on FAT16/FAT32/NTFS. |
| 03 | Partition Recovery | 검증 | Own scan + overlay preview; TestDisk `analyze` cross-check (agreement in job result). Device write mode intentionally absent. |
| 04 | File Carving | 검증 | Own carver or PhotoRec (`engine: photorec`, DFXML parsed). No fragment reassembly. |
| 05 | Media Recovery | 구현 | Gallery over recovered/carved images. No EXIF/date filter yet. |
| 06 | Disk Imaging | 검증 | Own 2-phase imager with resumable map, or GNU ddrescue (hash-identical on labs). E01 write missing. |
| 07 | Hex & Sector | 검증 | 512 B paging, templates MBR/GPT/FAT boot/FAT dirent/NTFS boot/MFT/ext super, text/hex search, goto. Bookmarks/annotations missing. |
| 08 | Memory | 검증 (Windows) | Volatility 3 as separate process: info/pslist/psscan/cmdline/netscan/malfind/dlllist, process tree, pslist↔psscan diff, plugin errors shown; own IOC scan (URL/IP/e-mail/PE). Verified on M57 XP RAM. Linux memory **구현, 미검증** (no sample/symbols). |
| 09 | Windows | 검증 | EVTX (2 real samples), registry via regipy (real hives), `$I` (round-trip), `$SI/$FN` timestomp (lab with known truth); hives/EVTX/LNK/Prefetch auto-extracted from NTFS as derived evidence. LNK/Prefetch parsers **구현, 미검증** (no sample). |
| 10 | Linux | 검증 | ext images via TSK: accounts (UID 0 backdoor), auth.log (brute force → success), sudo/useradd, cron/systemd persistence, shell history, dpkg; own journal parser (matches journalctl exactly). Lab: compromised server. |
| 11 | Network | 검증 | tshark: conversations, protocols, DNS/HTTP/TLS-SNI, graph. File export function exists, no UI. |
| 12 | Browser & Metadata | 검증 (lab) | Chrome/Edge History (visits, typed, downloads), Firefox places; EXIF/GPS (agrees with ExifTool), OOXML core props, PDF info. Only lab-generated browser DBs so far (real schema, synthetic content). Cache, cookies, Safari missing. |
| 13 | Timeline | 구현 | FS MACB + network + Windows/Linux/browser/memory events, filter by source, density strip, CSV. FAT local-time offset not normalized. |
| 14 | Evidence Center | 검증 | md5/sha1/sha256, re-verify (tested unchanged after analysis), chain of custody, audit trail. |
| 15 | Reports & Export | 구현 | HTML (print→PDF) with provenance per job, JSON, timeline CSV. No templates. |
| 16 | Case Workspace | 구현 | cases, evidence, jobs, notes, case-wide search, training/real separation. Tags/bookmarks UI missing. |

## Cross-cutting
| Capability | Status |
|---|---|
| Jobs (progress, cancel, interrupted→resume) | 구현 (imaging resume 검증) |
| Provenance on every job result | 구현 |
| Case search (names, hashes, events, notes) | 구현; keyword/regex content index 계획 |
| Hash sets / NSRL / YARA | 계획 (yara-python installed) |
| Triage (what first) | 구현 |
| Result verification (structure + manifest hash) | 검증 |
| Engine detection + install hints + licenses | 구현 |
| Learn Mode overlay, command palette (Ctrl+K), ko/en, light/dark | 구현 |

## 6 education centers
| Center | Status | Notes |
|---|---|---|
| Learning | 구현 | 11 concepts (beginner→advanced, prereqs), 22-term glossary, links. Needs NTFS/ext4/memory depth. |
| Easy | 구현 | 3 wizards (photos, dead USB, safe image) over the same jobs; "expert mode" link; command/provenance visible. |
| Visual Lab | 시뮬레이션 + 검증 | FAT create/delete/overwrite/fragment/TRIM with synced map/FAT/dirent hex, rewind, export → real image (TSK grade matches, tested). Hash avalanche (real SHA-256). ddrescue phases. Missing: NTFS/ext4/GPT/carving/memory/packet sims, real-image structure mode beyond Hex. |
| Practice | 검증 | 5 tasks on 5 deterministic labs; manifest grading (partial credit, missed + why); API-tested end to end. |
| Investigation | 구현 | 1 scenario (insider leak: USB image + PCAP); evidence-citation scoring. Needs more scenarios, report grading. |
| Assessment | 구현 | 10 items (MCQ + explain-why keyword rubric, flagged), competency map, weakness-based review. |

## Next (priority order)
1. Education content for the new areas: concepts (NTFS MFT/$SI-$FN, ext4 extents, EVTX logons, journal, memory
   structures), practice tasks + an investigation scenario on lab-linux-server / lab-windows-user, Visual Lab sims
   (NTFS MFT, ext4 inode/extent, GPT, carving).
2. Engine choice in Carving/Imaging UI; TestDisk agreement in Partition UI; datasets page.
3. E01 sample verification; hash sets + YARA scan job; content keyword index.
4. LNK/Prefetch real samples; Linux memory (needs ISF symbols); Plaso/bulk_extractor once installed by an admin.
5. Playwright E2E in CI; large-image performance test (≥10 GB sparse image).
