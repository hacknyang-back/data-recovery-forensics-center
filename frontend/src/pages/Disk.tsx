import { useEffect, useMemo, useState } from "react";
import { api, fmtBytes, fmtTs, JobBar, Learn, useApi, useJob, useSt, useT } from "../lib";
import { EvidencePicker } from "./Cases";

function useFs() {
  const { evId } = useSt();
  const fs = useApi<any>(evId ? `/api/evidence/${evId}/fs` : null, [evId]);
  const offsets = (fs.data?.filesystems ?? []).filter((f: any) => f.fs);
  const [off, setOff] = useState<number | null>(null);
  useEffect(() => setOff(offsets[0]?.offset ?? null), [fs.data]);
  return { fs, offsets, off, setOff, evId };
}

function FsSelect({ offsets, off, setOff }: any) {
  const { t } = useT();
  if (!offsets.length) return <span className="muted">{t("열 수 있는 파일시스템 없음 — 파티션 복구를 시도하세요.", "No readable file system — try Partition Recovery.")} <a href="#/pro/partition">{t("파티션 복구", "Partition Recovery")}</a></span>;
  return <label>{t("파일시스템", "File system")}{" "}<select className="in" value={off ?? ""} onChange={(e) => setOff(Number(e.target.value))}>
    {offsets.map((f: any) => <option key={f.offset} value={f.offset}>{f.fs} @ {f.offset}</option>)}</select></label>;
}

export function useSubmit() {
  const [jid, setJid] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const job = useJob(jid);
  const { caseId } = useSt();
  const submit = async (kind: string, params: any) => {
    setErr("");
    try { setJid((await api("/api/jobs", { body: { kind, params, case_id: caseId } })).id); } catch (e: any) { setErr(e.message); }
  };
  return { job, submit, err };
}

const MAPCOL: Record<string, string> = { "+": "var(--ok)", "?": "#9aa5b1", "-": "var(--warn)", B: "var(--danger)" };
export function SectorMap({ map, size }: { map: [number, number, string][]; size: number }) {
  // Bad-sector map: each row of the bar is proportional to bytes; tiny bad areas get a minimum visible width.
  return <div style={{ display: "flex", height: 26, border: "1px solid var(--line)", borderRadius: 3, overflow: "hidden" }} role="img" aria-label="sector map">
    {map.map(([a, b, s], i) => <div key={i} title={`${a}–${b} ${s}`} style={{ background: MAPCOL[s], flexGrow: (b - a) / size, minWidth: s === "+" ? 0 : 3 }} />)}
  </div>;
}

export function DiskPage() {
  const { t } = useT();
  const { fs, offsets, off, setOff, evId } = useFs();
  const tri = useApi<any>(evId ? `/api/evidence/${evId}/triage` : null, [evId]);
  const files = useApi<any[]>(evId && off != null ? `/api/evidence/${evId}/files?offset=${off}` : null, [evId, off]);
  const [q, setQ] = useState("");
  const shown = (files.data ?? []).filter((f) => f.path.toLowerCase().includes(q.toLowerCase()));
  const d = fs.data;
  return (
    <>
      <h1>{t("디스크 탐색기", "Disk Explorer")}</h1>
      <p className="sub">{t("이미지(raw/dd, E01)나 디바이스를 읽기 전용으로 열어 파티션·파일시스템·파일을 봅니다.", "Open images (raw/dd, E01) or devices read-only and browse partitions, file systems and files.")}</p>
      <EvidencePicker />
      {fs.error && <p className="err">{fs.error}</p>}
      {d && !d.pcap && <>
        <div className="grid2">
          <div className="panel">
            <h3>{t("볼륨 구조", "Volume layout")}</h3>
            <p>{t("파티션 테이블", "Partition table")}: <b>{d.volume.scheme ?? t("없음(전체가 하나의 파일시스템이거나 손상)", "none")}</b> · {fmtBytes(d.size)}</p>
            <PartBar size={d.size} parts={d.volume.partitions} bs={d.volume.block_size} />
            <table className="t"><thead><tr><th>#</th><th>{t("시작 LBA", "Start")}</th><th>{t("섹터", "Sectors")}</th><th>{t("설명", "Desc")}</th></tr></thead>
              <tbody>{d.volume.partitions.map((p: any) => <tr key={p.addr}><td>{p.addr}</td><td>{p.start}</td><td>{p.length}</td><td>{p.desc}</td></tr>)}</tbody></table>
            <h3 style={{ marginTop: 12 }}>{t("파일시스템", "File systems")}</h3>
            {d.filesystems.map((f: any) => <p key={f.offset}>@{f.offset}: <b>{f.fs ?? "?"}</b> {f.block_size && `· ${f.block_size} B × ${f.block_count}`} {f.encryption && <span className="pill bad">{f.encryption}</span>}</p>)}
            <a href={`#/pro/hex`}>{t("Hex 뷰어에서 구조 보기", "Inspect structures in Hex viewer")}</a>
          </div>
          <div className="panel">
            <h3>{t("복구 판단 지원", "Triage: what to do first")}</h3>
            <ul>{tri.data?.facts.map((f: string, i: number) => <li key={i}>{f}</li>)}</ul>
            <ol>{tri.data?.steps.map((s: any, i: number) => <li key={i}><a href={`#/pro/${s.do === "partition_scan" ? "partition" : s.do === "carve" ? "carving" : s.do}`}><b>{s.do}</b></a> — {s.why}</li>)}</ol>
          </div>
        </div>
        <h2>{t("파일", "Files")} <span className="row" style={{ display: "inline-flex", fontWeight: 400, fontSize: 14 }}><FsSelect offsets={offsets} off={off} setOff={setOff} />
          <input className="in" placeholder={t("경로 필터", "filter path")} value={q} onChange={(e) => setQ(e.target.value)} /></span></h2>
        <div className="panel tight scroll"><table className="t"><thead><tr><th>{t("경로", "Path")}</th><th>{t("크기", "Size")}</th><th>inode</th><th>{t("수정", "Modified")}</th><th></th></tr></thead>
          <tbody>{shown.slice(0, 2000).map((f, i) => <tr key={i}><td>{f.type === "dir" ? "📁 " : ""}{f.path}</td><td>{fmtBytes(f.size)}</td><td>{f.inode}</td><td className="mono">{fmtTs(f.mtime)}</td>
            <td>{f.deleted && <span className="pill bad">{t("삭제됨", "deleted")}</span>}</td></tr>)}</tbody></table>
          {shown.length > 2000 && <p className="muted" style={{ padding: 8 }}>{t("처음 2000개만 표시 — 필터를 사용하세요", "Showing first 2000 — use the filter")}</p>}</div>
      </>}
    </>
  );
}

function PartBar({ size, parts, bs }: any) {
  return <div style={{ position: "relative", height: 22, background: "var(--paper)", border: "1px solid var(--line)", borderRadius: 3, margin: "6px 0 10px" }}>
    {parts.map((p: any) => <div key={p.addr} title={p.desc} style={{ position: "absolute", top: 0, bottom: 0, left: `${(p.start * bs / size) * 100}%`, width: `${Math.max(0.4, p.length * bs / size * 100)}%`,
      background: p.allocated ? "var(--seal)" : "transparent", borderRight: "1px solid var(--surface)" }} />)}
  </div>;
}

export function DeletedPage() {
  const { t } = useT();
  const { offsets, off, setOff, evId } = useFs();
  const del = useApi<any[]>(evId && off != null ? `/api/evidence/${evId}/deleted?offset=${off}` : null, [evId, off]);
  const [sel, setSel] = useState<Set<number>>(new Set());
  const { job, submit, err } = useSubmit();
  useEffect(() => setSel(new Set((del.data ?? []).filter((d) => d.grade === "A" && d.inode).map((d) => d.inode))), [del.data]);
  const toggle = (i: number) => { const s = new Set(sel); s.has(i) ? s.delete(i) : s.add(i); setSel(s); };
  return (
    <>
      <h1>{t("삭제 파일 복구", "Deleted File Recovery")}</h1>
      <p className="sub">{t("파일시스템 메타데이터로 삭제 파일을 찾고, 블록 재할당·구조 검증을 근거로 복구 가능성을 판정합니다.", "Finds deleted files from file-system metadata and grades recoverability from block reallocation and structure checks.")}</p>
      <EvidencePicker />
      <div className="row"><FsSelect offsets={offsets} off={off} setOff={setOff} /></div>
      <Learn link="c-deletion">{t("등급 A: 모든 블록이 비어 있고 내용 구조가 유효 · B: 일부 재할당 또는 구조 검증 실패(조각화 의심) · C: 전부 재할당(덮어쓰기) · D: 위치 정보 소실 → 카빙 필요.",
        "A: all blocks free and content valid · B: partly reallocated or structure check failed · C: fully reallocated · D: location lost → carve.")}</Learn>
      {del.loading && <p className="muted">{t("분석 중…", "Analyzing…")}</p>}
      {del.error && <p className="err">{del.error}</p>}
      {del.data && <div className="panel tight scroll"><table className="t"><thead><tr><th></th><th>{t("등급", "Grade")}</th><th>{t("원래 경로", "Original path")}</th><th>{t("크기", "Size")}</th><th>{t("수정 시각", "Modified")}</th><th>{t("근거", "Evidence")}</th></tr></thead>
        <tbody>{del.data.map((d, i) => <tr key={i}>
          <td><input type="checkbox" aria-label="select" disabled={!d.inode} checked={sel.has(d.inode)} onChange={() => toggle(d.inode)} /></td>
          <td><span className={`grade ${d.grade}`}>{d.grade}</span></td><td>{d.path}</td><td>{fmtBytes(d.size)}</td><td className="mono">{fmtTs(d.mtime)}</td>
          <td style={{ fontSize: 12 }}>{d.reasons.map((r: string, j: number) => <div key={j}>{r}</div>)}</td></tr>)}</tbody></table>
        {!del.data.length && <div className="empty">{t("삭제 파일이 없습니다. 카빙으로 미할당 영역을 확인해 보세요.", "No deleted entries. Try carving the unallocated space.")}</div>}</div>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn" disabled={!sel.size} onClick={() => submit("recover_deleted", { evidence_id: evId, offset: off, inodes: [...sel] })}>
          {t(`선택한 ${sel.size}개 복구`, `Recover ${sel.size} selected`)}</button>
        <span className="muted">{t("결과는 사건 폴더에 저장되며 원본 디바이스에는 저장할 수 없습니다.", "Results go to the case folder; saving onto the source device is blocked.")}</span>
      </div>
      {err && <p className="err">{err}</p>}
      <JobBar job={job} />
      {job?.status === "done" && <Results files={job.result.files} />}
    </>
  );
}

function Results({ files }: { files: any[] }) {
  const { t } = useT();
  return <div className="panel tight scroll" style={{ marginTop: 8 }}><table className="t"><thead><tr><th>{t("파일", "File")}</th><th>{t("크기", "Size")}</th><th>SHA-256</th><th>{t("검증", "Check")}</th></tr></thead>
    <tbody>{files.map((f, i) => <tr key={i}><td><a href={`/api/files?path=${encodeURIComponent(f.out)}`} target="_blank">{f.path ?? f.out.split("/").pop()}</a></td><td>{fmtBytes(f.size)}</td>
      <td className="mono">{f.sha256.slice(0, 16)}…</td>
      <td>{f.valid.ok === true ? <span className="pill ok">{f.valid.why}</span> : f.valid.ok === false ? <span className="pill bad">{f.valid.why}</span> : <span className="muted">{f.valid.why}</span>}</td></tr>)}</tbody></table></div>;
}

export function PartitionPage() {
  const { t } = useT();
  const { evId } = useSt();
  const { job, submit, err } = useSubmit();
  return (
    <>
      <h1>{t("파티션 복구", "Partition Recovery")}</h1>
      <p className="sub">{t("부트 섹터·슈퍼블록을 섹터 단위로 찾아 손실 파티션 후보를 만들고, 원본을 건드리지 않는 오버레이로 실제로 열리는지 미리 확인합니다.",
        "Scans for boot sectors/superblocks, then previews each candidate through a copy-on-read overlay — the evidence is never written.")}</p>
      <EvidencePicker />
      <Learn link="c-partition-tables">{t("FAT 부트 섹터의 hidden sectors 값이 그 섹터의 실제 위치와 같으면 원래 시작 위치라는 강한 근거입니다.", "A FAT boot sector whose hidden-sectors field equals its own LBA is strong evidence of the original start.")}</Learn>
      <button className="btn" disabled={!evId} onClick={() => submit("partition_scan", { evidence_id: evId })}>{t("손실 파티션 스캔", "Scan for lost partitions")}</button>
      {err && <p className="err">{err}</p>}
      <JobBar job={job} />
      {job?.status === "done" && <div className="panel tight"><table className="t"><thead><tr><th>FS</th><th>{t("시작 LBA", "Start LBA")}</th><th>{t("섹터", "Sectors")}</th><th>{t("신뢰도", "Confidence")}</th><th>{t("근거", "Evidence")}</th><th>{t("미리보기", "Preview")}</th></tr></thead>
        <tbody>{job.result.candidates.map((c: any, i: number) => <tr key={i}><td>{c.fs} {c.label}</td><td>{c.start_lba}</td><td>{c.sectors}</td><td>{c.confidence}</td>
          <td>{c.evidence.join(" · ")}</td><td>{c.opens ? <span className="pill ok">{t(`열림, 항목 ${c.preview_files}개`, `opens, ${c.preview_files} entries`)}</span> : <span className="pill bad">{t("열리지 않음", "does not open")}</span>}</td></tr>)}</tbody></table>
        {!job.result.candidates.length && <div className="empty">{t("후보 없음", "No candidates")}</div>}</div>}
      <div className="panel" style={{ marginTop: 14, borderColor: "var(--danger)" }}>
        <h3>{t("실제 디바이스에 적용", "Apply to a real device")}</h3>
        <p className="muted">{t("실제 디바이스 쓰기는 보호 모드로 분리되어 이 버전에서 비활성화되어 있습니다. 후보를 이미지에서 검증하고, 복구는 파일 추출로 수행하세요.",
          "Writing to devices is isolated behind a protected mode and disabled in this version. Validate on the image and recover by extracting files.")}</p>
      </div>
    </>
  );
}

export function CarvingPage() {
  const { t } = useT();
  const { evId } = useSt();
  const [types, setTypes] = useState<string[]>(["jpg", "png", "gif", "pdf", "zip"]);
  const [custom, setCustom] = useState({ name: "", header_hex: "", footer_hex: "" });
  const { job, submit, err } = useSubmit();
  return (
    <>
      <h1>{t("파일 카빙", "File Carving")}</h1>
      <p className="sub">{t("파일시스템 없이 시그니처(헤더·푸터)로 파일을 찾아내고, 구조 검증과 중복 제거를 거칩니다.", "Finds files by header/footer signatures without file-system metadata, then validates and de-duplicates.")}</p>
      <EvidencePicker />
      <Learn link="c-carving">{t("헤더·푸터 카빙은 연속 저장을 가정합니다. 조각난 파일은 검증을 통과해도 원본 해시와 다를 수 있습니다.", "Header/footer carving assumes contiguity; fragmented files may pass checks yet differ from the original.")}</Learn>
      <div className="row">{["jpg", "png", "gif", "pdf", "zip"].map((x) => <label key={x}><input type="checkbox" checked={types.includes(x)} onChange={(e) => setTypes(e.target.checked ? [...types, x] : types.filter((y) => y !== x))} /> {x}</label>)}</div>
      <details style={{ margin: "8px 0" }}><summary>{t("사용자 정의 시그니처", "Custom signature")}</summary>
        <div className="row"><input className="in" placeholder="name" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
          <input className="in mono" placeholder="header hex (e.g. 52617221)" value={custom.header_hex} onChange={(e) => setCustom({ ...custom, header_hex: e.target.value })} />
          <input className="in mono" placeholder="footer hex (optional)" value={custom.footer_hex} onChange={(e) => setCustom({ ...custom, footer_hex: e.target.value })} /></div></details>
      <button className="btn" disabled={!evId} onClick={() => submit("carve", { evidence_id: evId, types, custom: custom.name && custom.header_hex ? [custom] : [] })}>{t("카빙 시작", "Start carving")}</button>
      {err && <p className="err">{err}</p>}
      <JobBar job={job} />
      {job?.status === "done" && <>
        <p>{Object.entries(job.result.stats).map(([k, v]: any) => <span key={k} className="pill" style={{ marginRight: 6 }}>{k}: {v.count} ({t("유효", "valid")} {v.valid})</span>)}</p>
        <div className="panel tight scroll"><table className="t"><thead><tr><th>{t("유형", "Type")}</th><th>{t("오프셋", "Offset")}</th><th>{t("섹터", "Sector")}</th><th>{t("크기", "Size")}</th><th>SHA-256</th><th>{t("검증", "Check")}</th></tr></thead>
          <tbody>{job.result.files.map((f: any, i: number) => <tr key={i}><td><a href={`/api/files?path=${encodeURIComponent(f.out)}`} target="_blank">{f.type}</a></td><td className="mono">{f.offset}</td><td>{f.sector}</td><td>{fmtBytes(f.size)}</td>
            <td className="mono">{f.sha256.slice(0, 16)}…</td><td>{f.valid.ok ? <span className="pill ok">OK</span> : <span className="pill bad">{f.valid.why}</span>}</td></tr>)}</tbody></table></div></>}
    </>
  );
}

export function MediaPage() {
  const { t } = useT();
  const st = useSt();
  const { data: c } = useApi<any>(st.caseId ? `/api/cases/${st.caseId}` : null, [st.caseId]);
  const [kind, setKind] = useState("all");
  const media = useMemo(() => (c?.jobs ?? []).filter((j: any) => j.status === "done" && j.result?.files)
    .flatMap((j: any) => j.result.files.map((f: any) => ({ ...f, job: j.id, kind: j.kind })))
    .filter((f: any) => /\.(jpe?g|png|gif)$/i.test(f.out) && (kind === "all" || f.kind === kind)), [c, kind]);
  return (
    <>
      <h1>{t("미디어 복구", "Media Recovery")}</h1>
      <p className="sub">{t("복구·카빙된 사진을 썸네일로 보고, 손상 여부를 함께 확인합니다.", "Thumbnails of recovered and carved pictures, with damage checks.")}</p>
      <EvidencePicker />
      <div className="row"><label>{t("출처", "Source")} <select className="in" value={kind} onChange={(e) => setKind(e.target.value)}>
        <option value="all">{t("전체", "All")}</option><option value="recover_deleted">{t("삭제 복구", "Deleted recovery")}</option><option value="carve">{t("카빙", "Carving")}</option></select></label></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginTop: 12 }}>
        {media.map((f: any, i: number) => <figure key={i} className="panel" style={{ margin: 0, padding: 6 }}>
          <img src={`/api/files?path=${encodeURIComponent(f.out)}`} alt={f.path ?? f.out} loading="lazy" style={{ width: "100%", aspectRatio: "1", objectFit: "cover", background: "var(--paper)" }} />
          <figcaption style={{ fontSize: 12 }}>{(f.path ?? f.out.split("/").pop())} · {fmtBytes(f.size)}<br />
            {f.valid.ok ? <span className="pill ok">{t("정상 구조", "valid")}</span> : <span className="pill bad">{t("손상", "damaged")}</span>} <span className="muted">job #{f.job}</span></figcaption></figure>)}
      </div>
      {!media.length && <div className="empty">{t("아직 미디어 결과가 없습니다. 삭제 파일 복구나 카빙을 먼저 실행하세요.", "No media yet. Run deleted recovery or carving first.")}</div>}
    </>
  );
}

export function ImagingPage() {
  const { t } = useT();
  const { evId } = useSt();
  const [sim, setSim] = useState(true);
  const { job, submit, err } = useSubmit();
  return (
    <>
      <h1>{t("디스크 이미징", "Disk Imaging")}</h1>
      <p className="sub">{t("ddrescue 방식: 1단계에서 읽히는 곳을 먼저 확보하고, 2단계에서 실패 구역을 섹터 단위로 재시도합니다. 맵 파일로 중단 후 재개됩니다.",
        "ddrescue-style: rescue the easy areas first, then retry failed areas sector by sector. A map file allows pause and resume.")}</p>
      <EvidencePicker />
      <Learn link="c-imaging">{t("불량 섹터가 많은 디스크는 읽을수록 나빠질 수 있으므로 스캔보다 이미징이 먼저입니다.", "Failing disks degrade as you read them, so image before scanning.")}</Learn>
      <label className="row"><input type="checkbox" checked={sim} onChange={(e) => setSim(e.target.checked)} />
        {t("실습 이미지의 불량 섹터 시뮬레이션 사용", "Use the lab image's simulated bad sectors")} <span className="pill sim">{t("시뮬레이션", "simulation")}</span></label>
      <button className="btn" style={{ marginTop: 8 }} disabled={!evId} onClick={() => submit("image", { evidence_id: evId, simulate_lab: sim })}>{t("이미징 시작", "Start imaging")}</button>
      {err && <p className="err">{err}</p>}
      <JobBar job={job} />
      {job?.status === "done" && job.result && <div className="panel">
        <p>{t("확보", "Rescued")}: <b>{fmtBytes(job.result.rescued)}</b> / {fmtBytes(job.result.size)} · {t("불량", "Bad")}: <b>{fmtBytes(job.result.bad_bytes)}</b> · SHA-256 <span className="mono">{job.result.sha256}</span></p>
        <SectorMap map={job.result.map} size={job.result.size} />
        <p className="muted" style={{ fontSize: 12 }}>■ <span style={{ color: "var(--ok)" }}>{t("읽음", "read")}</span> ■ <span style={{ color: "var(--danger)" }}>{t("불량 섹터", "bad sector")}</span></p>
        <h3>{t("불량 섹터 범위 (LBA, 개수)", "Bad sector ranges (LBA, count)")}</h3>
        <p className="mono">{job.result.bad_sectors.map((b: any) => `${b[0]}×${b[1]}`).join("  ")}</p>
      </div>}
    </>
  );
}

const TPL_LABEL: Record<string, string> = { mbr: "MBR", gpt: "GPT header", fat_boot: "FAT boot sector", fat_dirent: "FAT directory entries",
  ntfs_boot: "NTFS boot sector", mft_record: "MFT record", ext_super: "ext superblock" };

export function HexPage() {
  const { t } = useT();
  const { evId } = useSt();
  const [off, setOff] = useState(0);
  const [tpl, setTpl] = useState("");
  const [hover, setHover] = useState<any>(null);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<number[]>([]);
  const [goto, setGoto] = useState("");
  const { data, error } = useApi<any>(evId ? `/api/evidence/${evId}/hex?offset=${off}&length=512${tpl ? `&template=${tpl}` : ""}` : null, [evId, off, tpl]);
  const bytes = useMemo(() => (data?.hex.match(/../g) ?? []).map((x: string) => parseInt(x, 16)), [data]);
  const fieldOf = (abs: number) => data?.fields.find((f: any) => abs >= f.offset && abs < f.offset + f.size);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "PageDown" || e.key === "j") setOff((o) => o + 512);
      if (e.key === "PageUp" || e.key === "k") setOff((o) => Math.max(0, o - 512));
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  return (
    <>
      <h1>{t("Hex·섹터 뷰어", "Hex & Sector Viewer")}</h1>
      <p className="sub">{t("섹터 단위로 이동하며 구조 템플릿(MBR, GPT, 부트 섹터, MFT, 슈퍼블록, 디렉터리 엔트리)을 겹쳐 봅니다. PageUp/PageDown 또는 j/k.", "Move sector by sector with structure templates overlaid. PageUp/PageDown or j/k.")}</p>
      <EvidencePicker />
      <div className="row">
        <button className="btn ghost" onClick={() => setOff(Math.max(0, off - 512))}>◀ {t("이전 섹터", "Prev")}</button>
        <span className="mono">LBA {Math.floor(off / 512)} · offset {off} (0x{off.toString(16)})</span>
        <button className="btn ghost" onClick={() => setOff(off + 512)}>{t("다음 섹터", "Next")} ▶</button>
        <form onSubmit={(e) => { e.preventDefault(); const v = goto.trim(); const n = v.startsWith("0x") ? parseInt(v, 16) : v.toLowerCase().startsWith("lba") ? parseInt(v.slice(3)) * 512 : parseInt(v); if (!isNaN(n)) setOff(n - (n % 16)); }}>
          <input className="in mono" style={{ width: 160 }} placeholder="offset / 0x… / lba2048" value={goto} onChange={(e) => setGoto(e.target.value)} /></form>
        <select className="in" value={tpl} onChange={(e) => setTpl(e.target.value)}>
          <option value="">{t("템플릿 자동", "Template: auto")}</option>{Object.entries(TPL_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <form className="row" onSubmit={async (e) => { e.preventDefault(); if (evId && q) setHits((await api(`/api/evidence/${evId}/search_bytes?q=${encodeURIComponent(q)}&hex=${/^[0-9a-f\s]+$/i.test(q) && q.length % 2 === 0}`)).hits); }}>
          <input className="in" placeholder={t("검색 (텍스트 또는 hex)", "search text or hex")} value={q} onChange={(e) => setQ(e.target.value)} /></form>
      </div>
      {hits.length > 0 && <p className="mono" style={{ fontSize: 12 }}>{hits.slice(0, 20).map((h) => <a key={h} href="#" onClick={(e) => { e.preventDefault(); setOff(h - (h % 512)); }} style={{ marginRight: 8 }}>{h}</a>)}</p>}
      {error && <p className="err">{error}</p>}
      {data && <div className="split" style={{ marginTop: 10 }}>
        <div className="panel hex" onMouseLeave={() => setHover(null)}>
          {Array.from({ length: Math.ceil(bytes.length / 16) }, (_, r) => <div key={r}>
            <span className="off">{(data.offset + r * 16).toString(16).padStart(8, "0")}</span>
            {bytes.slice(r * 16, r * 16 + 16).map((b: number, i: number) => {
              const abs = data.offset + r * 16 + i; const f = fieldOf(abs);
              return <span key={i} className={`b ${f ? "f" : ""} ${hover && f === hover ? "h" : ""}`} onMouseEnter={() => setHover(f ?? null)}>{b.toString(16).padStart(2, "0")}</span>;
            })}
            <span className="muted" style={{ paddingLeft: 12 }}>{bytes.slice(r * 16, r * 16 + 16).map((b: number) => (b >= 32 && b < 127 ? String.fromCharCode(b) : ".")).join("")}</span>
          </div>)}
        </div>
        <div className="panel">
          <h3>{data.template ? TPL_LABEL[data.template] : t("인식된 구조 없음", "No structure recognized")}</h3>
          <Learn link="c-partition-tables">{t("필드에 마우스를 올리면 Hex에서 해당 바이트가 강조됩니다.", "Hover a field to highlight its bytes.")}</Learn>
          <div className="scroll" style={{ maxHeight: 460 }}><table className="t"><tbody>{data.fields.map((f: any, i: number) =>
            <tr key={i} className={hover === f ? "sel" : ""} onMouseEnter={() => setHover(f)}><td>{f.name}</td><td className="mono">+{f.offset - data.offset}</td><td className="mono">{String(f.value)}</td></tr>)}</tbody></table></div>
        </div>
      </div>}
    </>
  );
}
