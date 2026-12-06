import { useMemo, useState } from "react";
import { fmtBytes, fmtTs, JobBar, Learn, useApi, useSt, useT } from "../lib";
import { EvidencePicker } from "./Cases";
import { useSubmit } from "./Disk";

export function NetworkPage() {
  const { t } = useT();
  const { evId } = useSt();
  const { data, error, loading } = useApi<any>(evId ? `/api/evidence/${evId}/network` : null, [evId]);
  return (
    <>
      <h1>{t("네트워크 포렌식", "Network Forensics")}</h1>
      <p className="sub">{t("TShark로 PCAP을 해석해 대화, 프로토콜, DNS·HTTP·TLS(SNI) 메타데이터와 연결 그래프를 보여줍니다.", "TShark-backed conversations, protocols, DNS/HTTP/TLS-SNI metadata and a connection graph.")}</p>
      <EvidencePicker need="pcap" />
      <Learn link="c-network">{t("내용이 암호화돼도 DNS 질의와 TLS SNI는 접속 대상을 드러냅니다.", "Even with encryption, DNS queries and TLS SNI reveal destinations.")}</Learn>
      {loading && <p className="muted">{t("분석 중…", "Analyzing…")}</p>}
      {error && <p className="err">{error}</p>}
      {data && <>
        <p>{t("패킷", "Packets")} <b>{data.packets}</b> · {data.protocols.map(([p, n]: any) => <span key={p} className="pill" style={{ marginRight: 4 }}>{p} {n}</span>)}</p>
        <div className="split">
          <div>
            <h2>{t("대화", "Conversations")}</h2>
            <div className="panel tight scroll"><table className="t"><thead><tr><th>A</th><th>B</th><th>{t("프로토콜", "Proto")}</th><th>{t("패킷", "Pkts")}</th><th>{t("바이트", "Bytes")}</th><th>{t("시작", "First")}</th></tr></thead>
              <tbody>{data.conversations.map((c: any, i: number) => <tr key={i}><td className="mono">{c.a}</td><td className="mono">{c.b}</td><td>{c.proto}</td><td>{c.packets}</td><td>{fmtBytes(c.bytes)}</td><td className="mono">{fmtTs(c.first)}</td></tr>)}</tbody></table></div>
            <h2>DNS</h2>
            <div className="panel tight"><table className="t"><tbody>{data.dns.map((d: any, i: number) => <tr key={i}><td className="mono">{fmtTs(+d["frame.time_epoch"])}</td><td>{d["ip.src"]}</td><td><b>{d["dns.qry.name"]}</b></td></tr>)}</tbody></table></div>
            <h2>HTTP</h2>
            <div className="panel tight"><table className="t"><tbody>{data.http.map((d: any, i: number) => <tr key={i}><td className="mono">{fmtTs(+d["frame.time_epoch"])}</td><td>{d["ip.src"]} → {d["ip.dst"]}</td>
              <td><b>{d["http.request.method"]} {d["http.host"]}{d["http.request.uri"]}</b></td><td className="muted">{d["http.user_agent"]}</td></tr>)}</tbody></table></div>
            {data.tls.length > 0 && <><h2>TLS SNI</h2><div className="panel tight"><table className="t"><tbody>{data.tls.map((d: any, i: number) => <tr key={i}><td>{d["ip.src"]}</td><td>{d["tls.handshake.extensions_server_name"]}</td></tr>)}</tbody></table></div></>}
          </div>
          <div className="panel"><h3>{t("연결 그래프", "Connection graph")}</h3><Graph g={data.graph} /></div>
        </div>
        <details><summary className="muted">{t("실행 명령·출처", "Commands & provenance")}</summary><div className="prov">{JSON.stringify(data.provenance, null, 1)}</div></details>
      </>}
    </>
  );
}

function Graph({ g }: { g: { nodes: string[]; edges: any[] } }) {
  const W = 360, H = 360, R = 140;
  const pos = Object.fromEntries(g.nodes.map((n, i) => [n, [W / 2 + R * Math.cos((2 * Math.PI * i) / g.nodes.length), H / 2 + R * Math.sin((2 * Math.PI * i) / g.nodes.length)]]));
  const max = Math.max(1, ...g.edges.map((e) => e.bytes));
  return <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="connection graph">
    {g.edges.map((e, i) => <line key={i} x1={pos[e.from][0]} y1={pos[e.from][1]} x2={pos[e.to][0]} y2={pos[e.to][1]} stroke="var(--seal)" strokeWidth={1 + 5 * e.bytes / max} opacity={0.6} />)}
    {g.nodes.map((n) => <g key={n}><circle cx={pos[n][0]} cy={pos[n][1]} r={6} fill={n.startsWith("10.") || n.startsWith("192.168.") ? "var(--seal)" : "var(--danger)"} />
      <text x={pos[n][0]} y={pos[n][1] - 10} fontSize="11" textAnchor="middle" fill="var(--text)">{n}</text></g>)}
  </svg>;
}

const SRC_COL: Record<string, string> = { network: "var(--danger)", recovery: "var(--ok)", memory: "var(--warn)", browser: "#3d6fb0" };

export function TimelinePage() {
  const { t } = useT();
  const st = useSt();
  const { job, submit, err } = useSubmit();
  const [q, setQ] = useState("");
  const { data, reload } = useApi<any[]>(st.caseId ? `/api/cases/${st.caseId}/timeline?q=${encodeURIComponent(q)}` : null, [st.caseId, q, job?.status]);
  const [src, setSrc] = useState("all");
  const rows = (data ?? []).filter((r) => src === "all" || r.source === src);
  const span = useMemo(() => rows.length ? [rows[0].ts, rows[rows.length - 1].ts] : [0, 1], [rows]);
  return (
    <>
      <h1>{t("타임라인 분석", "Timeline Analysis")}</h1>
      <p className="sub">{t("파일시스템 MACB 시각, 네트워크, Windows·Linux 로그, 브라우저, 메모리 이벤트를 UTC로 정규화해 한 타임라인에 놓습니다.", "File-system MACB, network, Windows/Linux logs, browser and memory events, normalized to UTC on one timeline.")}</p>
      <EvidencePicker need="any" />
      <Learn link="c-timestamps">{t("FAT 시각은 로컬 시간 기준이라 실제 UTC와 어긋날 수 있습니다. 원 증거의 시간대를 확인하세요.", "FAT stores local time, so it may be offset from true UTC.")}</Learn>
      <div className="row">
        <button className="btn" disabled={!st.evId} onClick={() => submit("timeline", { evidence_id: st.evId })}>{t("선택 증거로 타임라인 생성", "Build timeline from selected evidence")}</button>
        <input className="in" placeholder={t("설명 필터", "filter")} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="in" value={src} onChange={(e) => setSrc(e.target.value)}><option value="all">{t("전체 출처", "all sources")}</option><option value="fs">fs</option><option value="network">network</option><option value="recovery">recovery</option>{["windows", "linux", "browser", "memory"].map((x) => <option key={x} value={x}>{x}</option>)}</select>
        <button className="btn ghost" onClick={reload}>{t("새로고침", "Refresh")}</button>
      </div>
      {err && <p className="err">{err}</p>}
      <JobBar job={job} />
      {rows.length > 0 && <svg width="100%" height="40" viewBox="0 0 1000 40" preserveAspectRatio="none" role="img" aria-label="event density" style={{ margin: "10px 0" }}>
        {rows.map((r, i) => <line key={i} x1={((r.ts - span[0]) / Math.max(1, span[1] - span[0])) * 1000} x2={((r.ts - span[0]) / Math.max(1, span[1] - span[0])) * 1000} y1={4} y2={36}
          stroke={SRC_COL[r.source] ?? "var(--seal)"} strokeWidth={2} opacity={0.5} />)}</svg>}
      <div className="panel tight scroll"><table className="t"><thead><tr><th>UTC</th><th>{t("출처", "Source")}</th><th>{t("유형", "Type")}</th><th>{t("설명", "Description")}</th><th>{t("증거", "Evidence")}</th></tr></thead>
        <tbody>{rows.slice(0, 3000).map((r) => <tr key={r.id}><td className="mono">{fmtTs(r.ts)}</td><td>{r.source}</td><td>{r.type}</td><td>{r.description}</td><td>{r.evidence_label}</td></tr>)}</tbody></table>
        {!rows.length && <div className="empty">{t("이벤트가 없습니다. 증거를 고르고 타임라인을 생성하세요.", "No events. Pick evidence and build the timeline.")}</div>}</div>
    </>
  );
}

const PLANNED: Record<string, { ko: string; en: string; engine: string }> = {
  memory: { ko: "Volatility 3 어댑터(pslist/psscan/netscan/cmdline/malfind)를 구조화된 결과와 프로세스 트리로 제공할 예정입니다. 엔진은 설치되어 있으나 검증용 메모리 샘플이 아직 없습니다.", en: "Volatility 3 adapter planned; engine installed, no verified memory sample yet.", engine: "volatility3" },
  windows: { ko: "python-evtx·regipy 기반 EVTX·레지스트리 파서와 $MFT/Prefetch/LNK 파서를 추가할 예정입니다.", en: "EVTX/registry via python-evtx and regipy, then $MFT/Prefetch/LNK.", engine: "evtx" },
  linux: { ko: "ext4 실습 이미지(e2fsprogs)와 auth.log·journal·shell history·cron/systemd 파서를 추가할 예정입니다.", en: "ext4 labs via e2fsprogs plus log/persistence parsers.", engine: "debugfs" },
  metadata: { ko: "Pillow 기반 EXIF/GPS와 브라우저 SQLite(history, downloads) 파서를 추가할 예정입니다. ExifTool은 미설치입니다.", en: "EXIF/GPS via Pillow and browser SQLite parsers planned; ExifTool not installed.", engine: "pillow" },
};

export function PlannedPage({ no, title, id }: { no?: string; title: string; id: string }) {
  const { t, tt } = useT();
  const p = PLANNED[id];
  const { data } = useApi<any>("/api/system");
  const eng = data?.engines.find((e: any) => e.id === p?.engine);
  return (
    <>
      <h1>{no} {title} <span className="pill">{t("계획", "planned")}</span></h1>
      <p className="sub">{t("이 영역은 아직 구현되지 않았습니다. 화면만 있는 기능으로 보이지 않도록 상태를 그대로 표시합니다.", "Not implemented yet — shown honestly rather than as an empty shell.")}</p>
      {p && <div className="panel"><p>{tt(p)}</p>{eng && <p>{t("엔진", "Engine")}: <b>{eng.name}</b> {eng.available ? <span className="pill ok">{eng.version}</span> : <span className="pill bad">{eng.install}</span>}</p>}</div>}
      <p><a href="#/engines">{t("엔진 상태 보기", "See engine status")}</a></p>
    </>
  );
}
