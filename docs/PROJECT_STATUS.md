# Project status — 2026-12-06 (v0.1.0)

Legend: **계획** planned · **구현** implemented · **검증** verified with real engine + lab data (automated test) ·
**시뮬레이션** educational simulation · **제한** limitation.

## 16 professional areas
| # | Area | Status | Notes / limits |
|---|---|---|---|
| 01 | Disk Explorer | 검증 | raw/dd via TSK; MBR/GPT; FAT/NTFS/ext via TSK; BitLocker/LUKS signature hints. E01 path via pyewf **구현, 미검증**(no E01 sample). SMART: smartctl missing. |
| 02 | Deleted Recovery | 검증 | Grades A–D with reasons; 100% grade agreement on labs; byte-exact recovery of all `recoverable` files. FAT only verified; NTFS/ext via TSK untested. |
| 03 | Partition Recovery | 검증 | Boot-sector/superblock scan + overlay preview. Device write mode intentionally absent. Scan reads every sector (slow on huge disks). |
| 04 | File Carving | 검증 | jpg/png/gif/pdf/zip + custom hex signatures, dedupe, validation. No fragment reassembly. |
| 05 | Media Recovery | 구현 | Gallery over recovered/carved images. No EXIF/date filter yet. |
| 06 | Disk Imaging | 검증 | 2-phase, map file, pause/resume (tested), simulated bad sectors. Format conversion (E01 write) missing. |
| 07 | Hex & Sector | 검증 | 512 B paging, templates MBR/GPT/FAT boot/FAT dirent/NTFS boot/MFT/ext super, text/hex search, goto. Bookmarks/annotations missing. |
| 08 | Memory | 계획 | volatility3 installed; no sample dump yet. |
| 09 | Windows | 계획 | python-evtx, regipy installed. |
| 10 | Linux | 계획 | needs ext4 labs (debugfs available). |
| 11 | Network | 검증 | tshark: conversations, protocols, DNS/HTTP/TLS-SNI, graph. File export function exists, no UI. |
| 12 | Browser & Metadata | 계획 | |
| 13 | Timeline | 구현 | FS MACB + network events, filter, density strip, CSV. FAT local-time offset not normalized. |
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
1. Windows artifacts (EVTX/registry) + Linux (ext4 labs via mkfs.ext4 -d + debugfs) with labs & manifests.
2. Memory forensics adapter (volatility3) with a licensed public sample, downloaded on demand.
3. NTFS lab images (needs mkntfs + a populate path without root) → NTFS deleted recovery verification.
4. E01 sample verification; hash sets + YARA scan job; content keyword index.
5. More Visual Lab sims (NTFS MFT, ext4 extents, GPT damage, carving), more scenarios, report-quality grading.
6. Playwright E2E in CI; large-image performance test (≥10 GB sparse image).
