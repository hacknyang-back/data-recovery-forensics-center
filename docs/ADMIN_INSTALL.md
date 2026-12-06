# Admin install (needs sudo — run by an administrator, not by DFC)

DFC never calls sudo. Everything below is optional: DFC already runs these engines at user level from
`tools/root` (fetched by `scripts/fetch-tools.sh` with `apt-get download` + `dpkg -x`, no root needed). A system
install is only needed if you want them on the system PATH, for other users, or for the two engines that are not
available that way.

```bash
sudo apt-get update
# Recovery / imaging / disk health (already usable at user level via scripts/fetch-tools.sh)
sudo apt-get install -y testdisk gddrescue smartmontools sleuthkit foremost
# Metadata and lab tooling (also usable at user level)
sudo apt-get install -y libimage-exiftool-perl exfatprogs mtools ntfs-3g libfaketime
# Not available at user level here — the only engines DFC reports as missing
sudo apt-get install -y plaso-tools bulk-extractor
```

Notes
- `smartctl` against a real device (`/dev/sdX`) needs read access to the device node: root or the `disk` group.
  DFC opens devices read-only; it never writes to them.
- After installing, restart DFC and check **엔진 상태 / Engines**: DFC prefers `tools/root` binaries, then the system PATH.
- Do not install into the FAC environment or change any HackNyang FAC service; these are plain distro packages.
