import { useState } from "react";
import { api, fmtBytes, fmtTs, JobBar, Learn, useApi, useJob, useSt, useT } from "../lib";

/** Current case + evidence selector shared by every professional screen. */
export function EvidencePicker({ need = "disk" }: { need?: "disk" | "pcap" | "any" | string[] }) {
  const st = useSt();
  const { t } = useT();
  const { data: cases } = useApi<any[]>("/api/cases");
  const { data: c } = useApi<any>(st.caseId ? `/api/cases/${st.caseId}` : null, [st.caseId]);
  const evs = (c?.evidence ?? []).filter((e: any) => Array.isArray(need) ? need.includes(e.kind) :
    need === "any" || (need === "pcap" ? e.kind === "pcap" : e.kind !== "pcap"));
  return (
    <div className="row panel" style={{ marginBottom: 14, padding: "8px 12px" }}>
      <label>{t("사건", "Case")}{" "}
        <select className="in" value={st.caseId ?? ""} onChange={(e) => { st.setCaseId(Number(e.target.value) || null); st.setEvId(null); }}>
          <option value="">—</option>
          {(cases ?? []).map((x) => <option key={x.id} value={x.id}>#{x.id} {x.name}</option>)}
        </select>
      </label>
      <label>{t("증거", "Evidence")}{" "}
        <select className="in" value={st.evId ?? ""} onChange={(e) => st.setEvId(Number(e.target.value) || null)}>
          <option value="">—</option>
          {evs.map((e: any) => <option key={e.id} value={e.id}>#{e.id} {e.label} ({e.kind})</option>)}
        </select>
      </label>
      {c?.kind === "training" && <span className="pill sim">{t("교육용 실습 데이터", "training data")}</span>}
      {!cases?.length && <span className="muted">{t("사건이 없습니다. 사건 화면에서 만들거나 Practice Lab에서 실습을 시작하세요.",
        "No cases yet. Create one, or start a Practice Lab task.")}</span>}
    </div>
  );
}

export function CasesPage() {
  const { t } = useT();
  const st = useSt();
  const { data, reload } = useApi<any[]>("/api/cases");
  const [name, setName] = useState("");
  return (
    <>
      <h1>{t("사건", "Cases")}</h1>
      <p className="sub">{t("사건마다 증거·작업·결과·메모가 분리되어 저장됩니다.", "Each case keeps its own evidence, jobs, results and notes.")}</p>
      <form className="row" onSubmit={async (e) => {
        e.preventDefault(); if (!name.trim()) return;
        const r = await api("/api/cases", { body: { name } }); setName(""); st.setCaseId(r.id); reload(); location.hash = "/pro/case";
      }}>
        <input className="in" placeholder={t("새 사건 이름", "New case name")} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn">{t("사건 만들기", "Create case")}</button>
      </form>
      <div className="panel tight" style={{ marginTop: 14 }}>
        <table className="t"><thead><tr><th>#</th><th>{t("이름", "Name")}</th><th>{t("구분", "Kind")}</th><th>{t("증거", "Evidence")}</th><th>{t("생성", "Created")}</th></tr></thead>
          <tbody>{(data ?? []).map((c) => (
            <tr key={c.id} className="click" onClick={() => { st.setCaseId(c.id); st.setEvId(null); location.hash = "/pro/case"; }}>
              <td>{c.id}</td><td>{c.name}</td><td>{c.kind === "training" ? <span className="pill sim">{t("교육", "training")}</span> : <span className="pill real">{t("실제", "real")}</span>}</td>
              <td>{c.n_evidence}</td><td>{fmtTs(c.created)}</td></tr>))}</tbody></table>
        {!data?.length && <div className="empty">{t("아직 사건이 없습니다. 위에서 첫 사건을 만드세요.", "No cases yet. Create your first case above.")}</div>}
      </div>
    </>
  );
}

export function CasePage() {
  const { t } = useT();
  const st = useSt();
  const { data: c, reload } = useApi<any>(st.caseId ? `/api/cases/${st.caseId}` : null, [st.caseId]);
  const [path, setPath] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<any[] | null>(null);
  if (!st.caseId) return <><h1>{t("사건 작업공간", "Case Workspace")}</h1><div className="empty">{t("사건 화면에서 사건을 고르세요.", "Pick a case on the Cases screen.")} <a href="#/cases">{t("사건 목록", "Cases")}</a></div></>;
  if (!c) return null;
  let brief: any = null;
  try { brief = JSON.parse(c.description); } catch { /* plain description */ }
  return (
    <>
      <h1>{c.name} {c.kind === "training" && <span className="pill sim">{t("교육용 시뮬레이션 데이터", "simulated training data")}</span>}</h1>
      <p className="sub">{brief?.briefing ?? c.description}</p>
      <div className="split">
        <div>
          <h2>{t("증거", "Evidence")}</h2>
          <Learn link="c-hash-integrity">{t("등록 즉시 MD5·SHA-1·SHA-256을 계산하고, 이후 재검증으로 분석이 원본을 바꾸지 않았음을 증명합니다.",
            "Hashes are computed on registration; re-verification proves analysis did not alter the evidence.")}</Learn>
          <div className="panel tight"><table className="t"><thead><tr><th>#</th><th>{t("이름", "Label")}</th><th>{t("형식", "Kind")}</th><th>{t("크기", "Size")}</th><th>SHA-256</th><th>{t("무결성", "Integrity")}</th></tr></thead>
            <tbody>{c.evidence.map((e: any) => (
              <tr key={e.id} className={`click ${st.evId === e.id ? "sel" : ""}`} onClick={() => st.setEvId(e.id)}>
                <td>{e.id}</td><td>{e.label}{e.is_device ? " ⚠ device" : ""}</td><td>{e.kind}</td><td>{fmtBytes(e.size)}</td>
                <td className="mono">{e.sha256 ? e.sha256.slice(0, 16) + "…" : t("계산 중", "hashing")}</td>
                <td>{e.verify_ok ? <span className="pill ok">OK</span> : e.verify_ok === 0 ? <span className="pill bad">{t("불일치", "MISMATCH")}</span> : "-"}</td></tr>))}</tbody></table></div>
          <form className="row" style={{ marginTop: 8 }} onSubmit={async (e) => {
            e.preventDefault(); setErr("");
            try { await api(`/api/cases/${c.id}/evidence`, { body: { path } }); setPath(""); setTimeout(reload, 300); } catch (x: any) { setErr(x.message); }
          }}>
            <input className="in" style={{ flex: 1 }} placeholder={t("이미지·PCAP·디바이스 경로 (예: /data/usb.dd, /dev/sdb)", "Image, PCAP or device path")} value={path} onChange={(e) => setPath(e.target.value)} />
            <button className="btn">{t("증거 등록", "Add evidence")}</button>
          </form>
          {err && <p className="err">{err}</p>}
          <h2>{t("사건 전체 검색", "Search the case")}</h2>
          <form className="row" onSubmit={async (e) => { e.preventDefault(); setHits(await api(`/api/cases/${c.id}/search?q=${encodeURIComponent(q)}`)); }}>
            <input className="in" placeholder={t("파일명·해시·이벤트·메모", "file name, hash, event, note")} value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn ghost">{t("검색", "Search")}</button>
          </form>
          {hits && <div className="panel tight scroll" style={{ marginTop: 8, maxHeight: 240 }}><table className="t"><tbody>
            {hits.map((h, i) => <tr key={i}><td>{h.kind}</td><td>{h.text}{h.deleted ? ` (${t("삭제됨", "deleted")})` : ""}</td></tr>)}
            {!hits.length && <tr><td className="muted">{t("결과 없음", "No matches")}</td></tr>}</tbody></table></div>}
          <h2>{t("작업", "Jobs")}</h2>
          {c.jobs.slice(0, 8).map((j: any) => <JobBar key={j.id} job={j} />)}
        </div>
        <div>
          <h2>{t("메모·결론", "Notes & findings")}</h2>
          <form onSubmit={async (e) => { e.preventDefault(); if (!note.trim()) return; await api(`/api/cases/${c.id}/notes`, { body: { body: note } }); setNote(""); reload(); }}>
            <textarea className="in" rows={3} style={{ width: "100%" }} value={note} onChange={(e) => setNote(e.target.value)}
              placeholder={t("발견 사항과 근거 증거를 함께 적으세요", "Write a finding and the evidence behind it")} />
            <button className="btn">{t("메모 추가", "Add note")}</button>
          </form>
          <ul>{c.notes.map((n: any) => <li key={n.id}>{n.body} <span className="muted">{fmtTs(n.ts)}</span></li>)}</ul>
          <h2>{t("감사 기록", "Audit trail")}</h2>
          <div className="panel tight scroll" style={{ maxHeight: 300 }}><table className="t"><tbody>
            {c.audit.map((a: any) => <tr key={a.id}><td className="mono">{fmtTs(a.ts)}</td><td>{a.action}</td></tr>)}</tbody></table></div>
        </div>
      </div>
    </>
  );
}

export function EvidencePage() {
  const { t } = useT();
  const st = useSt();
  const [jid, setJid] = useState<number | null>(null);
  const job = useJob(jid);
  const { data: e } = useApi<any>(st.evId ? `/api/evidence/${st.evId}` : null, [st.evId, job?.status]);
  return (
    <>
      <h1>{t("증거 센터", "Evidence Center")}</h1>
      <p className="sub">{t("해시, 무결성 재검증, 증거 관리 연속성(Chain of Custody).", "Hashes, integrity re-verification and chain of custody.")}</p>
      <EvidencePicker need="any" />
      {e && <div className="grid2">
        <div className="panel">
          <h3>{e.label}</h3>
          <table className="t"><tbody>
            <tr><th>{t("경로", "Path")}</th><td className="mono">{e.path}</td></tr>
            <tr><th>{t("형식", "Kind")}</th><td>{e.kind}{e.is_device ? " (실제 디바이스 — 읽기 전용)" : ""}</td></tr>
            <tr><th>{t("크기", "Size")}</th><td>{fmtBytes(e.size)} ({e.size} B)</td></tr>
            {["md5", "sha1", "sha256"].map((a) => <tr key={a}><th>{a.toUpperCase()}</th><td className="mono">{e[a] ?? "-"}</td></tr>)}
            <tr><th>{t("마지막 검증", "Last verified")}</th><td>{fmtTs(e.last_verified)} {e.verify_ok ? <span className="pill ok">OK</span> : <span className="pill bad">{t("불일치/미검증", "mismatch/unverified")}</span>}</td></tr>
          </tbody></table>
          <button className="btn" style={{ marginTop: 10 }} onClick={async () => setJid((await api(`/api/evidence/${e.id}/verify`, { method: "POST" })).job)}>{t("무결성 재검증", "Re-verify integrity")}</button>
          <JobBar job={job} />
          {job?.status === "done" && <p>{job.result.verify ? <span className="pill ok">{t("해시 일치 — 원본 변경 없음", "Hashes match — unchanged")}</span> : <span className="pill bad">{t("해시 불일치!", "HASH MISMATCH")}</span>}</p>}
        </div>
        <div className="panel">
          <h3>Chain of Custody</h3>
          <Learn link="c-legal-ethics">{t("누가 언제 무엇을 했는지 끊김 없이 남아야 증거 능력이 유지됩니다.", "An unbroken who/when/what record keeps evidence admissible.")}</Learn>
          <table className="t"><thead><tr><th>{t("시각", "Time")}</th><th>{t("행위자", "Actor")}</th><th>{t("행위", "Action")}</th><th>{t("내용", "Detail")}</th></tr></thead>
            <tbody>{e.custody.map((x: any) => <tr key={x.id}><td className="mono">{fmtTs(x.ts)}</td><td>{x.actor}</td><td>{x.action}</td><td className="mono" style={{ wordBreak: "break-all" }}>{x.detail}</td></tr>)}</tbody></table>
        </div>
      </div>}
    </>
  );
}

export function ReportsPage() {
  const { t } = useT();
  const st = useSt();
  return (
    <>
      <h1>{t("보고서·내보내기", "Reports & Export")}</h1>
      <p className="sub">{t("보고서의 모든 작업에는 엔진·버전·명령·입력 해시(출처)가 함께 표기됩니다.", "Every job in the report carries its engine, version, command and input hash.")}</p>
      <EvidencePicker need="any" />
      {st.caseId ? <div className="row">
        <a className="btn" href={`/api/cases/${st.caseId}/report.html`} target="_blank">{t("HTML 보고서 열기 (인쇄 → PDF)", "Open HTML report (print → PDF)")}</a>
        <a className="btn ghost" href={`/api/cases/${st.caseId}/export.json`}>{t("JSON 내보내기", "Export JSON")}</a>
        <a className="btn ghost" href={`/api/cases/${st.caseId}/timeline.csv`}>{t("타임라인 CSV", "Timeline CSV")}</a>
      </div> : <div className="empty">{t("사건을 먼저 고르세요.", "Pick a case first.")}</div>}
    </>
  );
}
