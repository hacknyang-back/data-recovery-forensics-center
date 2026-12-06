# Test report — 2026-12-06

Environment: Ubuntu 22.04.5 (VMware), 2 vCPU, 3.8 GiB RAM, Python 3.10.12, TSK 4.15.0 (pytsk3), TShark 3.6.2.

## Automated (`scripts/test.sh`)
- pytest: **16 passed** (unit: lab determinism, FAT delete semantics, grading, carving, partition overlay keeps
  evidence hash, imaging bad sectors + pause/resume, safety guards, templates; API: practice flow end-to-end,
  investigation/assessment grading, partition job, safety refusal, Visual Lab export).
- Frontend: `tsc --noEmit` clean; production build OK.
- Browser check (Playwright, manual run): deleted recovery, Visual Lab FAT sim → export → TSK grade C matches sim,
  Hex viewer FAT boot template, dark theme; 0 console errors.

## Engine accuracy vs. answer manifests (`python -m dfc accuracy`)
| Lab | Deleted | Truly recoverable | Metadata recovery exact | Outputs not matching any original | Carved exact (deleted) | Grade agreement |
|---|---|---|---|---|---|---|
| lab-fat-basic | 2 | 2 | 2 | 0 | 1 (txt not carvable) | 2/2 |
| lab-fat-overwrite | 3 | 1 | 1 | 2 (graded C/B — expected) | 0 | 3/3 |
| lab-fat-fragment | 3 | 1 | 1 | 2 (fragmented, graded B) | 1 | 3/3 |
| lab-insider-usb | 1 | 1 | 1 | 0 | 1 | 1/1 |
| lab-fat-partition | 0 | – | – | – | 2 carved from lost partition | – |
| lab-fat-badsectors | 0 | – | – | – | – | imaging: bad ranges exact (test) |

Recovery rate on recoverable files: **5/5 byte-exact**. Grade agreement: **9/9**.
Not yet measured: NTFS/ext4, E01, large images, real devices (none attached; device paths only read-only).
