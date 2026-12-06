# DFC design system (v0.3)

HackNyang DFC — Data Recovery & Digital Forensics Center. Audience: recovery technicians, forensic analysts and
students. The primary job of every screen: show what is really on the evidence, safely, and why.

## Family and identity
Shared with the HackNyang family (reference: `~/fac-readme`, read-only): the cat-head silhouette with brown inner
ears, the dark **visor** (`#0F1720`) used as an instrument panel that stays dark in both themes, Pretendard + a
monospace face, semantic colours never used as decoration, ko/en and Light/Dark as first-class.

DFC's own identity:
- **Character "루페 (Loupe)"** — a slate tabby (FAC's cat is orange). The forehead stripes read as sector bands,
  the visor carries a **loupe lens** on the right and shows **disk blocks** instead of FAC's `>_` prompt, and an
  amber **evidence tag** hangs from the right ear. Moods change only the visor content: idle (one block lit),
  scan (sweeping line), found (all blocks lit + check), lost (×), think (?). `brand/Cat.tsx`.
- **Evidence tape** — yellow/black stripes reserved for the protection state (read-only seal in the top bar).
  Red stripes only when something can write.
- **Lens panels** — the visor as a dark instrument window for disk maps, hex, sector maps, timelines and graphs.

## Colour
| Token | Light / Dark | Use |
|---|---|---|
| `--amber` | #F2B233 | brand, primary action (dark text on it), evidence tag, focus ring |
| `--slate` | #5B6B7C | Loupe fur, brand secondary |
| `--visor` | #0F1720 | lens panels (both themes) |
| `--lumen` | #35D0BA | recovered / found data on lens panels only |
| `--real` | #2F6FDE | "실제 데이터" — real evidence |
| `--sim` | #8B5CF6 | "시뮬레이션" — simulated / generated for teaching |
| `--ok` / `--danger` / `--warn` | #1F9D55 / #D64545 / #E07B2E | success, write/destructive or loss, caution |
| grades A/B/C/D | #1F9D55 / #8FB41F / #D64545 / #7C8AA0 | recoverability, always shown with the letter |
| map `meta` / `file` / `free` | grey / slate-blue / lens bg | block allocation classes from TSK |

Rule: colour never carries meaning alone (grade letters, chips with words, patterns for overwritten blocks).

## Type
Pretendard Variable (bundled, OFL) for UI; JetBrains Mono (bundled, OFL) only for data that is genuinely
monospaced: hex, offsets, LBAs, hashes, commands. Scale 12 / 13.5 (base) / 15 / 18 / 22 / 28. `tnum` for numbers,
`word-break: keep-all` for Korean.

## Layout
Sidebar 248 px (graphite) with Easy / Learning tiles on top, groups 개요 · 증거와 사건 · 복구 · 포렌식 분석 · 교육 ·
시스템. Top bar 52 px: breadcrumb, **case/evidence context switcher** (one place to choose what you are working on),
evidence-tape seal, Ctrl+K, Learn Mode, language, theme. Pro screens use the forensic three-pane pattern
(tree / results / inspector) with resizable splits. Long jobs live in the **job dock** (bottom right) with ETA,
stop/resume and completion toasts, wherever you navigate.

## Honesty in the UI
Every area shows its verification status (검증 / 구현 / 시뮬레이션) from `docs/PROJECT_STATUS.md`. Simulated
content sits in a violet dashed frame; real evidence carries a blue "실제" chip; training cases a violet chip.
Every result can reveal its provenance (engine, version, command, input hash).
