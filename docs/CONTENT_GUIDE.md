# Writing education content

All content is YAML under `content/`; no code changes needed. Each item needs a unique `id` and may list `links`
(ids of related items — backlinks are automatic). `pytest` fails on broken links.

| Folder | id prefix | Key fields |
|---|---|---|
| concepts | `c-` | title{ko,en}, level 1–3, prereq[], body (markdown subset: **bold**, `code`, *italic*, "- " lists), example{bytes hex, caption}, misconceptions[] |
| features | `fNN-` | title, route |
| visuals | `v-` | title, sim (fat/hash/ddrescue), summary, simplifications[] |
| practice | `p-` | lab (recipe id), title, objective, background, hints[], grading{type: recover_deleted/carve/partition/imaging, expected[]}, explanation |
| scenarios | `s-` | briefing, evidence[{id, kind: disk(lab)/pcap(generator)}], questions[{id, q, accept[], explain}], simulated: true |
| assessment | `a-` | type mcq(options, answer index) or explain(rubric: ["kw1|alt", …]), area, explain |
| glossary | `g-` | term{ko,en}, def |
| easy | `e-` | title, steps[target, check, image, scan, results, recover, verify], scan: deleted/partition/none |
| labs | (recipe id) | seed, size_mb, ops[mkdir/add(gen: text/png/jpeg/pdf/bin, size, fragment_gap)/delete(trim)/wipe_partition_entry/bad_sectors] |

Accuracy: verify technical statements against real tool output (e.g. open the lab in the Hex viewer). Mark uncertain
content explicitly. Korean first, key terms with English in parentheses.
