# Project status — 2026-12-06 (v0.3.0)

Legend: **계획** planned · **구현** implemented · **검증** verified with real engine + lab data (automated test) ·
**시뮬레이션** educational simulation · **제한** limitation.

## 16 professional areas
| # | Area | Status | Notes / limits |
|---|---|---|---|
| 01 | Disk Explorer | 검증 | raw + E01 via TSK/pyewf; MBR/GPT; FAT16/FAT32/NTFS/ext4/ext2 verified (labs + Plaso E01 vs `fls`). **Block map** (`blkls -l -e` + data runs + grades, zoom to used extent) agrees with Deleted grades (test). Three-pane UI: lens, files, inspector (MACB, runs → Hex). SMART via smartctl in triage (device only). |
| 02 | Deleted Recovery | 검증 | Grades A–D with reasons; 17/17 grade agreement; **screen = engine = `icat` byte-for-byte** (NTFS, FAT32, Windows lab). UI: grade filters, recoverability meters, map highlight of each file's runs, reasons panel. |
| 03 | Partition Recovery | 검증 | Own scan + overlay preview; TestDisk cross-check shown per candidate; candidates drawn as ghosts on the disk bar. Device write mode intentionally absent. |
| 04 | File Carving | 검증 | Engine choice in UI (DFC / PhotoRec), positions strip over the disk, gallery + detail drawer → Hex. No fragment reassembly. |
| 05 | Media Recovery | 구현 | Gallery over recovered/carved images. No EXIF/date filter yet. |
| 06 | Disk Imaging | 검증 | Engine choice DFC 2-phase (resumable map) / GNU ddrescue / **E01 via ewfacquire + ewfverify** (round trip on NTFS/ext4/FAT32: stored MD5 = raw MD5, pyewf stream identical, grades identical). |
| 07 | Hex & Sector | 검증 | 512 B paging, templates, search, goto, jump chips for partitions/FS starts, links from Disk/Carving. Bookmarks missing. |
| 08 | Memory | 검증 (Windows) | Volatility 3 (separate process) on M57 XP RAM; collapsible process tree, hidden = psscan-only highlighted, per-process netscan; IOC scan keeps every IPv4 hit with **confidence** (OID-like / x.y.0.0 → low, toggle in UI). Linux memory **구현, 미검증**. |
| 09 | Windows | 검증 | EVTX, registry, `$I`, timestomp ($SI vs $FN plotted); **Prefetch v17/v23/v30 (incl. Win10 MAM) and LNK verified against Plaso test data**; standalone .lnk/.pf files register as their own evidence kinds (tested). |
| 10 | Linux | 검증 | accounts, auth (brute force → success), persistence, history, dpkg, own journal parser (= journalctl). **syslog year inferred from the log file mtime with month rollover** (per-event `year_inferred`, assumption shown); analyst override. |
| 11 | Network | 검증 | tshark: conversations, protocols, DNS/HTTP/TLS-SNI; internal/external bipartite graph that filters every table. |
| 12 | Browser & Metadata | 검증 (lab) | Chrome/Edge History (visits, typed, downloads), Firefox places; EXIF/GPS (agrees with ExifTool), OOXML core props, PDF info. Only lab-generated browser DBs so far (real schema, synthetic content). Cache, cookies, Safari missing. |
| 13 | Timeline | 구현 | All sources, source swimlanes with brush, **activity bursts** (gap-based reconstruction, suspicious-keyword ranking), event → evidence link, CSV. FAT local-time offset not normalized. |
| 14 | Evidence Center | 검증 | hashes, re-verify, custody timeline, **evidence map** (evidence → jobs → results, derived evidence linked). |
| 15 | Reports & Export | 구현 | HTML (print→PDF) with provenance, JSON, CSV; in-app preview + per-job provenance list. No templates. |
| 16 | Case Workspace | 구현 | evidence cards with per-kind 'open in' actions, jobs, notes, audit, case-wide search, training/real separation. Tags missing. |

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
| Design system v0.3 (cat 루페, tokens, lens panels), Learn Mode, palette, ko/en, light/dark, job dock with ETA | 구현 (browser sweep, see TEST_REPORT) |
| Honest status in GUI (검증/구현/시뮬레이션 chips from `frontend/src/areas.ts`) | 구현 |

## 6 education centers
| Center | Status | Notes |
|---|---|---|
| Learning | 구현 | Concept map (prereq graph, read state), lesson layout with real bytes + misconceptions, glossary. Needs NTFS/ext4/memory depth. |
| Easy | 구현 | 3 wizards with Loupe as guide (mood follows the job), same real jobs, expert-screen link; bad-sector simulation only in training cases. |
| Visual Lab | 시뮬레이션 + 검증 | FAT create/delete/overwrite/fragment/TRIM with synced map/FAT/dirent hex, rewind, export → real image (TSK grade matches, tested). Live challenges (make an A, a C and a no-overwrite B). Hash avalanche (real SHA-256). ddrescue phases. Missing: NTFS/ext4/GPT/carving/memory/packet sims, real-image structure mode beyond Hex. |
| Practice | 검증 | 5 tasks: understand → practise in the real screens → manifest grading → **self-explanation** graded by keyword rubric and saved as a case finding (tested). |
| Investigation | 구현 | Case board: briefing, evidence board linked to real evidence, citation chips per question. 1 scenario. Accepted answers no longer exposed by the content API (tested). |
| Assessment | 구현 | 10 items, competency radar, weakness-based review. |

## Next (priority order)
1. Education content for the new areas: concepts (NTFS MFT/$SI-$FN, ext4 extents, EVTX logons, journal, memory),
   practice tasks + an investigation scenario on lab-linux-server / lab-windows-user, Visual Lab sims (NTFS MFT,
   ext4 inode/extent, GPT, carving).
2. Hash sets + YARA scan job; content keyword index; Hex bookmarks; case tags.
3. Linux memory (needs ISF symbols); Plaso/bulk_extractor once installed by an admin; real browser DB samples.
4. Playwright E2E in CI; large-image performance test (≥10 GB sparse image) incl. block map.
