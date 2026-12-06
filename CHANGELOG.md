# Changelog

## 0.3.0 — 2026-12-06
- 공개 검수에서 이미징 대상과 맵 파일의 원본 경로·링크 검사를 보강하고, 로컬 HTTP 요청과 복구 파일 미리보기에 브라우저 보호를 추가했습니다.
- Pillow 13을 적용하고 설치 기준을 Python 3.12로 올렸습니다. Ubuntu 설치 가이드와 합성 실습 데이터로 촬영한 한국어 화면을 추가했습니다.
- 디스크 탐색기의 중간 너비 분할 패널과 디스크 탐색기·삭제 복구의 모바일 블록 맵이 가로로 넘치는 문제를 수정했습니다.
- Brand & design system (docs/DESIGN.md): DFC cat "루페" (HackNyang silhouette, slate tabby, loupe-lens visor with
  moods idle/scan/found/lost/think, amber evidence tag), DFC icon set, Pretendard + JetBrains Mono (bundled),
  amber/slate tokens, dark "lens" panels in both themes, evidence-tape read-only seal, hand-tuned light/dark.
- Shell: grouped sidebar with Easy/Learning tiles and honest status tags, breadcrumb, global case/evidence switcher,
  Ctrl+K palette (features, concepts, labs), Learn Mode, global job dock (progress, ETA, stop/resume).
- Recovery UX: Disk Lens (partition bar + block allocation map from `blkls`, file runs and grades, hover loupe,
  click-to-filter, zoom to used extent), three-pane Disk Explorer with inspector, Deleted Recovery with grade filters,
  meters and map highlight, partition ghosts with TestDisk agreement, carving engine choice + disk positions,
  media lightbox, imaging engine choice incl. E01 with ewfverify result, Hex jump chips.
- Forensics UX: Windows tabs (EVTX by event ID, Prefetch/LNK, Recycle Bin, $SI/$FN plot, derived evidence), Linux
  stats/brute-force cards/inferred-year markers, Memory process tree + IPv4 confidence toggle, Network bipartite
  graph filtering every table, Timeline swimlanes + brush + activity bursts, Evidence map + custody timeline.
- Education: concept map, lesson layout, Easy wizards guided by Loupe, Visual Lab challenges, Practice flow
  understand → practise → verify → **explain** (self-explanation graded by rubric, saved as case finding),
  Investigation case board with citation chips, Assessment radar.
- Verification: E01 (ewfacquire/ewfverify round trip + Plaso E01 vs fls), Prefetch/LNK vs Plaso, Deleted screen =
  engine = icat, block map = grades, syslog year from mtime, IPv4 confidence instead of dropping hits.
- Backend: `/blockmap` (+ start/end zoom, used_end), standalone `lnk`/`prefetch` evidence kinds, `/api/edu/practice/{id}/explain`,
  content API no longer exposes scenario answers or rubrics, index.html served no-cache.
- Bilingual learning content: concepts, glossary, practice, assessment, scenario, Visual Lab text and grading/triage
  feedback now come as {ko, en} (test keeps it that way); only grading keywords stay as matching patterns.
- Bilingual engine output: EVTX event meanings, $SI/$FN and Linux account flags, syslog-year assumptions and IOC
  reasons are {ko, en}; stored timeline text carries both ('Logon success (로그온 성공)') so search works in either.
- Analysis screens offer matching evidence from other cases when the current case has none; Memory flags results
  made before IP confidence scoring and asks for a re-run.
- Requirements changes: none.

## 0.2.0 — 2026-12-06
- Multi-FS labs: FAT32/GPT (mtools, sgdisk), NTFS (mkntfs + ntfscp + own MFT delete), ext4 (debugfs), all deterministic
  via libfaketime; new grade classes (resident, metadata_reused, carve_only, lost_fragmented). 12 lab recipes.
- User-level engines without sudo (`scripts/fetch-tools.sh` → `tools/root`): PhotoRec, TestDisk, ddrescue, smartctl,
  ExifTool, TSK CLI, foremost. Adapters with provenance; PhotoRec column in the accuracy report.
- Windows: EVTX, registry (regipy), LNK, Prefetch, `$I`, `$SI/$FN` timestomp detection, derived-evidence extraction.
- Linux: accounts, auth.log brute force/sudo/useradd, cron/systemd persistence, shell history, dpkg, own systemd
  journal parser (identical to journalctl on real journals).
- Browser & metadata: Chrome/Firefox history and downloads, EXIF/GPS, OOXML, PDF; ExifTool side by side.
- Memory: Volatility 3 adapter (separate process), process tree, pslist/psscan diff, IOC scan.
- Public datasets fetched on demand with pinned SHA-256 and license records (regipy, python-evtx, Digital Corpora M57).
- UI: Memory, Windows, Linux, Browser & Metadata pages replace the planned placeholders; timeline shows all sources.
- Docs: ADMIN_INSTALL.md (sudo commands for an administrator).
- Requirements changes: none.

## 0.1.0 — 2026-12-06
- Core: TSK disk layer (raw/E01/device read-only), recoverability grading A–D with reasons, recovery with output
  safety guard, signature carver, lost-partition scanner + overlay preview, ddrescue-style imager with resumable map,
  jobs with provenance, case/evidence/chain of custody/audit, timeline, case search, HTML/JSON/CSV reports, TShark network.
- Lab Image Factory: deterministic FAT16 images + answer manifests (6 recipes), scenario PCAP generator, accuracy CLI.
- Education: content graph (11 concepts, 22 terms, 3 visual labs, 5 practice tasks, 1 scenario, 10 assessment items,
  3 Easy wizards), manifest grading, progress + weakness recommendations.
- UI: React workbench with all 16 areas + 6 centers, Learn Mode, Ctrl+K palette, ko/en, light/dark.
- Requirements changes: none (REQUIREMENTS.md is verbatim).
