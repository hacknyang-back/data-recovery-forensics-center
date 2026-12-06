# Changelog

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
