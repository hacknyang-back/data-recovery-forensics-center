import { useState } from "react";
import { api, fmtTs, JobBar, Learn, useApi, useJob, useSt, useT } from "../lib";
import { EvidencePicker } from "./Cases";
import { useSubmit } from "./Disk";

/** Runs the `artifacts` job for the selected evidence and loads its latest stored result. */
function useArtifacts(extra: Record<string, unknown> = {}) {
  const { evId } = useSt();
  const { job, submit, err } = useSubmit();
  const { data, loading } = useApi<any>(evId ? `/api/evidence/${evId}/artifacts` : null, [evId, job?.status]);
  const run = () => evId && submit("artifacts", { evidence_id: evId, ...extra });
  return { data, loading, job, err, run, evId };
}

function RunBar({ a, label }: { a: ReturnType<typeof useArtifacts>; label: string }) {
  const { t } = useT();
  return <>
    <div className="row">
      <button className="btn" disabled={!a.evId || a.job?.status === "running"} onClick={a.run}>{label}</button>
      {a.data && <span className="muted">{t("마지막 분석", "Last run")}: job #{a.data.job} · {t("타임라인 이벤트", "timeline events")} {a.data.events_added}</span>}
    </div>
    {a.err && <p className="err">{a.err}</p>}
    <JobBar job={a.job} />
    {a.evId && !a.loading && !a.data && <div className="empty">{t("아직 분석 결과가 없습니다. 위 버튼으로 분석을 실행하세요.", "No results yet. Run the analysis above.")}</div>}
  </>;
}

function Prov({ p }: { p: any }) {
  const { t } = useT();
  return p ? <details><summary className="muted">{t("실행 명령·출처", "Commands & provenance")}</summary><div className="prov">{JSON.stringify(p, null, 1)}</div></details> : null;
}

function Flag({ on, children }: { on: boolean; children: React.ReactNode }) {
  return on ? <span className="pill bad">{children}</span> : null;
}

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  return <div className="panel tight scroll"><table className="t"><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>
    {!rows.length && empty && <div className="empty">{empty}</div>}</div>;
}

/** Imports a pinned public sample (SHA-256 verified) into the current case as evidence. */
function SampleImport({ names }: { names: string[] }) {
  const { t } = useT();
  const st = useSt();
  const { data } = useApi<any[]>("/api/datasets");
  const [jid, setJid] = useState<number | null>(null);
  const job = useJob(jid);
  const list = (data ?? []).filter((d) => names.includes(d.name));
  if (!list.length) return null;
  return <div className="panel" style={{ padding: "8px 12px", marginBottom: 12 }}>
    <span className="muted">{t("공개 실데이터 샘플 가져오기", "Import a real public sample")}: </span>
    {list.map((d) => <button key={d.name} className="btn ghost" disabled={!st.caseId} title={`${d.source} · ${d.license}`}
      onClick={async () => setJid((await api(`/api/cases/${st.caseId}/datasets/${d.name}`, { method: "POST" })).job)}>
      {d.name}{d.available ? "" : " ⤓"}</button>)}
    {!st.caseId && <span className="muted"> {t("먼저 사건을 고르세요.", "Pick a case first.")}</span>}
    <JobBar job={job} />
  </div>;
}

// ------------------------------------------------------------------ Windows
export function WindowsPage() {
  const { t } = useT();
  const a = useArtifacts();
  const d = a.data;
  const parts = (d?.partitions ?? []).filter((p: any) => p.windows || p.timestomp);
  return <>
    <h1>{t("Windows 포렌식", "Windows Forensics")}</h1>
    <p className="sub">{t("NTFS 볼륨에서 레지스트리 하이브·EVTX·LNK·Prefetch·휴지통($I)을 찾아 파생 증거로 추출하고, $SI/$FN 시각 비교로 타임스탬프 조작을 탐지합니다. EVTX·하이브 파일을 직접 증거로 등록해도 됩니다.",
      "Finds hives, EVTX, LNK, Prefetch and Recycle Bin $I files on NTFS, extracts them as derived evidence, and flags timestomping by comparing $SI and $FN times. EVTX and hive files can also be registered directly.")}</p>
    <SampleImport names={["security.evtx", "system.evtx", "NTUSER.DAT", "SYSTEM", "SOFTWARE", "SAM", "Amcache.hve"]} />
    <EvidencePicker need={["raw", "e01", "evtx", "registry"]} />
    <Learn link="c-timestamps">{t("$STANDARD_INFORMATION 시각은 사용자 API로 바꿀 수 있지만 $FILE_NAME 시각은 커널만 씁니다. $SI 생성 시각이 $FN보다 이르면 조작을 의심합니다.",
      "User-mode APIs can rewrite $STANDARD_INFORMATION times, but only the kernel writes $FILE_NAME. $SI created earlier than $FN suggests timestomping.")}</Learn>
    <RunBar a={a} label={t("Windows 아티팩트 분석", "Analyze Windows artifacts")} />
    {d?.evtx && <EvtxView r={d.evtx} />}
    {d?.registry && <RegistryView r={d.registry} />}
    {parts.map((p: any) => <div key={p.offset}>
      <h2>NTFS @ {p.offset}</h2>
      <h3>{t("타임스탬프 조작 의심", "Timestomping suspects")}</h3>
      <Table head={[t("경로", "Path"), "$SI created", "$FN created", t("판단", "Finding")]}
        rows={p.timestomp.map((x: any) => [<span className="mono">{x.path}</span>, <span className="mono">{fmtTs(x.si.created)}</span>,
          <span className="mono">{fmtTs(x.fn.created)}</span>, x.flags.join("; ")])} empty={t("의심 항목 없음", "None found")} />
      <h3>{t("휴지통 ($I)", "Recycle Bin ($I)")}</h3>
      <Table head={[t("$I 파일", "$I file"), t("원래 경로", "Original path"), t("크기", "Size"), t("삭제 시각", "Deleted")]}
        rows={p.windows.recycle.map((r: any) => [<span className="mono">{r.path}</span>, <b>{r.original_path}</b>, r.original_size, <span className="mono">{fmtTs(r.deleted)}</span>])}
        empty={t("없음", "None")} />
      <h3>{t("추출된 파생 증거", "Extracted derived evidence")}</h3>
      <Table head={[t("종류", "Type"), t("경로", "Path"), t("증거", "Evidence")]}
        rows={[...p.windows.hives.map((x: any) => [t("하이브", "hive"), x.path, `#${x.evidence_id}`]),
          ...p.windows.evtx.map((x: any) => ["EVTX", x.path, `#${x.evidence_id}`]),
          ...p.windows.lnk.map((x: any) => ["LNK", x.path, x.local_path ?? x.network_path ?? ""]),
          ...p.windows.prefetch.map((x: any) => ["Prefetch", x.path, `${x.executable ?? ""} ×${x.run_count ?? "?"}`])]}
        empty={t("하이브·EVTX·LNK·Prefetch 없음", "No hives, EVTX, LNK or Prefetch found")} />
    </div>)}
    <Prov p={d?.provenance} />
  </>;
}

function EvtxView({ r }: { r: any }) {
  const { t } = useT();
  const [onlySus, setOnlySus] = useState(true);
  const recs = (r.records as any[]).filter((x) => !onlySus || x.suspicious);
  const counts = (r.by_event_id ?? []).slice(0, 12);
  return <>
    <h2>EVTX · {r.records.length} {t("레코드", "records")}</h2>
    <p>{counts.map(([id, n]: any) => <span key={id} className="pill" style={{ marginRight: 4 }}>{id} ×{n}</span>)}</p>
    <label><input type="checkbox" checked={onlySus} onChange={(e) => setOnlySus(e.target.checked)} /> {t("조사 가치가 높은 이벤트만", "Investigative events only")}</label>
    <Table head={["UTC", "ID", t("의미", "Meaning"), t("사용자", "User"), "IP", t("프로세스", "Process")]}
      rows={recs.slice(0, 2000).map((x) => [<span className="mono">{fmtTs(x.ts)}</span>, x.event_id, x.meaning ?? "", x.user ?? "", x.ip ?? "", x.process ?? ""])}
      empty={t("해당 이벤트 없음", "No matching events")} />
  </>;
}

function RegistryView({ r }: { r: any }) {
  const { t } = useT();
  return <>
    <h2>{t("레지스트리", "Registry")} · {r.hive_type ?? ""}</h2>
    {Object.entries(r.plugins ?? {}).map(([name, v]: any) => <details key={name}>
      <summary><b>{name}</b> <span className="muted">{Array.isArray(v) ? `${v.length} ${t("항목", "entries")}` : ""}</span></summary>
      <div className="prov">{JSON.stringify(v, null, 1).slice(0, 20000)}</div></details>)}
  </>;
}

// ------------------------------------------------------------------ Linux
export function LinuxPage() {
  const { t } = useT();
  const [year, setYear] = useState(new Date().getUTCFullYear());
  const a = useArtifacts({ year });
  const d = a.data;
  const parts = (d?.partitions ?? []).filter((p: any) => p.linux);
  return <>
    <h1>{t("Linux 포렌식", "Linux Forensics")}</h1>
    <p className="sub">{t("ext 이미지를 마운트하지 않고 TSK로 읽어 계정, 인증 로그, 무차별 대입, 지속성(cron·systemd), 셸 히스토리, 패키지 이력, systemd 저널을 분석합니다.",
      "Reads ext images through TSK without mounting: accounts, auth logs, brute force, persistence (cron/systemd), shell history, package history and the systemd journal.")}</p>
    <EvidencePicker need={["raw", "e01", "journal"]} />
    <Learn>{t("전통 syslog 줄에는 연도와 시간대가 없습니다. 분석 연도를 지정하고, 결과의 '가정'을 보고서에 남기세요.",
      "Classic syslog lines carry no year or time zone. Set the year and keep the stated assumption in your report.")}</Learn>
    <div className="row"><label>{t("syslog 연도", "syslog year")} <input className="in" type="number" value={year} onChange={(e) => setYear(+e.target.value)} style={{ width: 90 }} /></label></div>
    <RunBar a={a} label={t("Linux 아티팩트 분석", "Analyze Linux artifacts")} />
    {d?.journal && <JournalView rows={d.journal} />}
    {parts.map((p: any) => <LinuxPart key={p.offset} L={p.linux} />)}
    <Prov p={d?.provenance} />
  </>;
}

function LinuxPart({ L }: { L: any }) {
  const { t } = useT();
  return <>
    <h2>{L.hostname || "?"} <span className="muted" style={{ fontWeight: 400 }}>{(L.os_release.match(/PRETTY_NAME="([^"]+)"/) ?? [])[1]}</span></h2>
    {L.assumptions.map((x: string) => <p key={x} className="muted">{t("가정", "Assumption")}: {x}</p>)}
    {L.brute_force.map((b: any) => <div key={b.ip} className="panel" style={{ borderLeft: "4px solid var(--danger)" }}>
      <b>{t("무차별 대입", "Brute force")}</b> {b.ip}: {t("실패", "failures")} {b.failures} ({b.users_tried.join(", ")}), {fmtTs(b.first)} – {fmtTs(b.last)}
      {b.then_success.length > 0 && <> · <span className="pill bad">{t("이후 로그인 성공", "then logged in")}: {b.then_success.join(", ")}</span></>}
    </div>)}
    <div className="grid2">
      <div><h3>{t("계정", "Accounts")}</h3>
        <Table head={[t("사용자", "User"), "UID", t("셸", "Shell"), t("판단", "Findings")]}
          rows={L.accounts.map((x: any) => [<b>{x.user}</b>, x.uid, <span className="mono">{x.shell}</span>, x.flags.map((f: string) => <span key={f} className={`pill ${f === "sudo 권한" ? "" : "bad"}`} style={{ marginRight: 4 }}>{f}</span>)])} /></div>
      <div><h3>{t("지속성", "Persistence")}</h3>
        <Table head={[t("종류", "Kind"), t("파일", "File"), t("항목", "Entry")]}
          rows={L.persistence.map((x: any) => [x.kind, <span className="mono">{x.file}</span>, <><Flag on={x.suspicious}>!</Flag> <span className="mono">{x.entry}</span></>])} empty={t("없음", "None")} /></div>
    </div>
    <h3>{t("인증 이벤트", "Auth events")}</h3>
    <Table head={["UTC", t("유형", "Type"), t("사용자", "User"), "IP", t("명령", "Command")]}
      rows={L.auth.map((e: any) => [<span className="mono">{fmtTs(e.ts)}</span>, e.type, e.user ?? "", e.ip ?? "", <span className="mono">{e.command ?? ""}</span>])} empty={t("없음", "None")} />
    <h3>{t("셸 히스토리", "Shell history")}</h3>
    <Table head={[t("파일", "File"), "#", t("명령", "Command")]}
      rows={L.history.map((h: any) => [<span className="mono">{h.file}</span>, h.n, <><Flag on={h.suspicious}>!</Flag> <span className="mono">{h.command}</span></>])} empty={t("없음", "None")} />
    <h3>{t("패키지 이력", "Package history")}</h3>
    <Table head={["UTC", t("동작", "Action"), t("패키지", "Package"), t("버전", "Version")]}
      rows={L.packages.map((p: any) => [<span className="mono">{fmtTs(p.ts)}</span>, p.action, p.package, p.version])} empty={t("없음", "None")} />
    {L.journal.length > 0 && <JournalView rows={L.journal} />}
  </>;
}

function JournalView({ rows }: { rows: any[] }) {
  const { t } = useT();
  const [q, setQ] = useState("");
  const f = rows.filter((r) => !q || JSON.stringify(r.fields).toLowerCase().includes(q.toLowerCase()));
  return <>
    <h3>{t("systemd 저널", "systemd journal")} · {rows.length}</h3>
    <input className="in" placeholder={t("필터", "filter")} value={q} onChange={(e) => setQ(e.target.value)} />
    <Table head={["UTC", t("유닛·식별자", "Unit / identifier"), t("메시지", "Message")]}
      rows={f.slice(0, 2000).map((r) => [<span className="mono">{fmtTs(r.ts)}</span>, r.fields._SYSTEMD_UNIT ?? r.fields.SYSLOG_IDENTIFIER ?? "", r.fields.MESSAGE ?? ""])} />
  </>;
}

// ------------------------------------------------------------------ Memory
export function MemoryPage() {
  const { t } = useT();
  const a = useArtifacts({ os: "windows" });
  const m = a.data?.memory;
  return <>
    <h1>{t("메모리 포렌식", "Memory Forensics")}</h1>
    <p className="sub">{t("Volatility 3를 별도 프로세스로 실행해 프로세스 목록·풀 스캔·명령줄·네트워크·인젝션 흔적을 구조화하고, 심볼 없이도 동작하는 자체 IOC 스캔(URL·IP·이메일·PE 헤더)을 함께 제공합니다.",
      "Runs Volatility 3 as a separate process for process lists, pool scan, command lines, network and injection hints, plus a symbol-free IOC scan (URLs, IPs, e-mails, PE headers).")}</p>
    <SampleImport names={["m57-pat-2009-12-05.mem"]} />
    <EvidencePicker need={["memory"]} />
    <Learn>{t("pslist는 커널의 활성 프로세스 연결 리스트를 따라가고, psscan은 메모리 전체에서 프로세스 구조체를 찾습니다. psscan에만 있는 프로세스는 종료됐거나 리스트에서 숨겨진 것입니다.",
      "pslist walks the kernel's active process list; psscan carves process structures from all memory. A process only psscan sees has exited or was unlinked (hidden).")}</Learn>
    <RunBar a={a} label={t("메모리 분석 (수 분 소요)", "Analyze memory (takes minutes)")} />
    {m && <>
      {Object.keys(m.errors).length > 0 && <div className="panel"><b>{t("실행되지 않은 플러그인", "Plugins that did not run")}</b>
        {Object.entries(m.errors).map(([p, e]: any) => <div key={p} className="muted"><span className="mono">{p}</span>: {e}</div>)}</div>}
      <div className="grid2">
        <div><h2>{t("프로세스 트리", "Process tree")}</h2><div className="panel tight scroll" style={{ padding: 10 }}>{m.results.tree.map((n: any) => <Proc key={n.pid} n={n} />)}</div></div>
        <div><h2>{t("숨김·종료 프로세스", "Hidden / exited")}</h2>
          <Table head={["PID", t("이름", "Name"), t("이유", "Reason")]} rows={m.results.hidden.map((h: any) => [h.PID, h.ImageFileName, h.reason])} empty={t("pslist와 psscan이 일치합니다", "pslist and psscan agree")} />
          <h2>IOC</h2>
          <p>PE {t("헤더", "headers")} <b>{m.ioc.pe_headers}</b></p>
          <Table head={["URL", "n"]} rows={m.ioc.urls.slice(0, 15).map(([u, n]: any) => [<span className="mono">{u}</span>, n])} />
          <Table head={["IPv4", "n"]} rows={m.ioc.ipv4.slice(0, 15).map(([u, n]: any) => [<span className="mono">{u}</span>, n])} />
        </div>
      </div>
      <h2>{t("프로세스", "Processes")} (pslist)</h2>
      <Table head={["PID", "PPID", t("이름", "Name"), t("생성", "Created"), t("명령줄", "Command line")]}
        rows={(m.results["windows.pslist"] ?? []).map((p: any) => [p.PID, p.PPID, <b>{p.ImageFileName}</b>, <span className="mono">{p.CreateTime ?? ""}</span>, <span className="mono">{p.Args ?? ""}</span>])} />
      {(m.results["windows.malfind"] ?? []).length > 0 && <><h2>malfind</h2>
        <Table head={["PID", t("프로세스", "Process"), t("보호", "Protection"), t("시작", "Start")]}
          rows={m.results["windows.malfind"].map((x: any) => [x.PID, x.Process, x.Protection, <span className="mono">{x["Start VPN"]}</span>])} /></>}
      <Prov p={a.data.provenance} />
    </>}
  </>;
}

function Proc({ n, depth = 0 }: { n: any; depth?: number }) {
  return <>
    <div className="mono" style={{ paddingLeft: depth * 16 }}>{depth ? "└ " : ""}<b>{n.name}</b> <span className="muted">{n.pid}</span></div>
    {n.children.map((c: any) => <Proc key={c.pid} n={c} depth={depth + 1} />)}
  </>;
}

// ------------------------------------------------------------------ Browser & metadata
export function MetadataPage() {
  const { t } = useT();
  const a = useArtifacts();
  const parts = a.data?.partitions ?? (a.data?.browser ? [{ offset: 0, browser: a.data.browser, metadata: [] }] : []);
  return <>
    <h1>{t("브라우저·메타데이터", "Browser & Metadata")}</h1>
    <p className="sub">{t("Chrome·Edge(History)와 Firefox(places.sqlite) 방문·다운로드 기록을 읽기 전용으로 열고, 사진 EXIF/GPS·Office·PDF 작성자 정보를 추출합니다. ExifTool이 있으면 결과를 나란히 보여줍니다.",
      "Opens Chrome/Edge History and Firefox places.sqlite read-only for visits and downloads, and extracts photo EXIF/GPS and Office/PDF authorship. ExifTool results are shown alongside when installed.")}</p>
    <EvidencePicker need={["raw", "e01", "sqlite"]} />
    <Learn>{t("Chrome 시각은 1601-01-01부터의 마이크로초, Firefox는 1970년부터의 마이크로초입니다. 같은 숫자 형식이라도 기준 시점이 다릅니다.",
      "Chrome counts microseconds since 1601-01-01; Firefox counts microseconds since 1970. Same shape, different epoch.")}</Learn>
    <RunBar a={a} label={t("브라우저·메타데이터 분석", "Analyze browser & metadata")} />
    {parts.map((p: any) => <div key={p.offset}>
      {p.browser.map((b: any, i: number) => <div key={i}>
        <h2>{b.browser} <span className="muted mono" style={{ fontWeight: 400 }}>{b.path ?? ""}</span></h2>
        <Table head={["UTC", "URL", t("제목", "Title"), t("직접 입력", "Typed")]}
          rows={b.visits.map((v: any) => [<span className="mono">{fmtTs(v.ts)}</span>, <span className="mono">{v.url}</span>, v.title, v.typed ? <span className="pill">typed</span> : ""])} />
        {b.downloads.length > 0 && <><h3>{t("다운로드", "Downloads")}</h3>
          <Table head={["UTC", "URL", t("저장 위치", "Saved to"), t("크기", "Size")]}
            rows={b.downloads.map((d: any) => [<span className="mono">{fmtTs(d.ts)}</span>, <span className="mono">{d.url}</span>, <b>{d.target}</b>, d.size])} /></>}
      </div>)}
      {p.metadata.length > 0 && <><h2>{t("파일 메타데이터", "File metadata")}</h2>
        <Table head={[t("파일", "File"), t("내장 파서", "Built-in parser"), "ExifTool"]}
          rows={p.metadata.map((m: any) => [<><span className="mono">{m.path}</span> {m.deleted && <span className="pill bad">{t("삭제됨", "deleted")}</span>}</>,
            <MetaCell m={m} />, m.exiftool && Object.keys(m.exiftool).length ? <span className="pill ok">{Object.keys(m.exiftool).length} tags</span> : <span className="muted">—</span>])} /></>}
    </div>)}
    <Prov p={a.data?.provenance} />
  </>;
}

function MetaCell({ m }: { m: any }) {
  const g = m.exif?.gps;
  if (m.exif) return <span>{m.exif.make} {m.exif.model} · {m.exif.datetime}{g && <> · <a href={`https://www.openstreetmap.org/?mlat=${g.lat}&mlon=${g.lon}#map=15/${g.lat}/${g.lon}`} target="_blank" rel="noreferrer noopener">GPS {g.lat}, {g.lon}</a></>}</span>;
  if (m.ooxml) return <span>{m.ooxml.title} · {m.ooxml.author} → {m.ooxml.last_modified_by} · {m.ooxml.modified}</span>;
  if (m.pdf) return <span>{m.pdf.author ?? ""} {m.pdf.producer ?? ""} {m.pdf.creationdate ?? ""}</span>;
  return <span className="muted">—</span>;
}
