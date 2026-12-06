import { useEffect, useState } from "react";
import { api, fmtBytes, JobBar, Md, useApi, useJob, useSt, useT } from "../lib";

const ROUTE: Record<string, string> = { concepts: "edu/learn", visuals: "edu/visual", practice: "edu/practice", scenarios: "edu/investigation",
  assessment: "edu/assessment", features: "pro", glossary: "edu/learn", easy: "edu/easy" };
export function hrefOf(r: any) {
  if (r.kind === "features") return `#/pro/${r.route ?? FEATURE_ROUTE[r.id] ?? ""}`;
  if (r.kind === "assessment") return "#/edu/assessment";
  return `#/${ROUTE[r.kind]}/${r.id}`;
}
const FEATURE_ROUTE: Record<string, string> = { "f01-disk-explorer": "disk", "f02-deleted-recovery": "deleted", "f03-partition-recovery": "partition",
  "f04-carving": "carving", "f05-media-recovery": "media", "f06-imaging": "imaging", "f07-hex": "hex", "f08-memory": "memory", "f09-windows": "windows",
  "f10-linux": "linux", "f11-network": "network", "f12-browser-meta": "metadata", "f13-timeline": "timeline", "f14-evidence": "evidence", "f15-reports": "reports", "f16-case": "case" };
const KIND_LABEL: Record<string, [string, string]> = { concepts: ["개념", "Concept"], features: ["전문 기능", "Feature"], visuals: ["Visual Lab", "Visual Lab"],
  practice: ["실습", "Practice"], scenarios: ["사건", "Investigation"], assessment: ["평가", "Assessment"], glossary: ["용어", "Term"], easy: ["Easy", "Easy"] };

export function Related({ items }: { items: any[] }) {
  const { t, tt } = useT();
  if (!items?.length) return null;
  return <div className="panel"><h3>{t("관련 학습·기능", "Related")}</h3>
    {items.map((r) => <p key={r.id} style={{ margin: "3px 0" }}><span className="pill" style={{ marginRight: 6 }}>{t(...KIND_LABEL[r.kind])}</span><a href={hrefOf(r)}>{tt(r.title) || r.id}</a></p>)}</div>;
}

export function LearnPage({ id }: { id?: string }) {
  const { t, tt } = useT();
  const { data: concepts } = useApi<any[]>("/api/edu/content?kind=concepts");
  const { data: terms } = useApi<any[]>("/api/edu/content?kind=glossary");
  const { data: item } = useApi<any>(id ? `/api/edu/item/${id}` : null, [id]);
  const [q, setQ] = useState("");
  if (id && item) {
    if (item.kind === "glossary") return <><h1>{tt(item.term)}</h1><p>{item.def}</p><Related items={item.related} /></>;
    return (
      <>
        <p><a href="#/edu/learn">← Learning Center</a></p>
        <h1>{tt(item.title)}</h1>
        <p className="sub">{t("난이도", "Level")} {"●".repeat(item.level)}{"○".repeat(3 - item.level)}{item.prereq?.length ? <> · {t("선수", "Prereq")}: {item.prereq.map((p: string) => <a key={p} href={`#/edu/learn/${p}`} style={{ marginRight: 6 }}>{tt(concepts?.find((c) => c.id === p)?.title) || p}</a>)}</> : null}</p>
        <div className="split">
          <div className="panel"><Md src={item.body} />
            {item.example && <div className="panel" style={{ background: "var(--paper)" }}><b>{t("실제 바이트", "Real bytes")}</b>: <span className="mono">{item.example.bytes.match(/../g).join(" ")}</span> — {item.example.caption}</div>}
            {item.misconceptions?.length > 0 && <><h3 style={{ marginTop: 12 }}>{t("흔한 오해", "Common misconceptions")}</h3><ul>{item.misconceptions.map((m: string, i: number) => <li key={i}>{m}</li>)}</ul></>}
          </div>
          <Related items={item.related} />
        </div>
      </>
    );
  }
  const levels = [1, 2, 3];
  return (
    <>
      <h1>Learning Center</h1>
      <p className="sub">{t("왜 그렇게 되는가 — 저장장치 기초부터 법·윤리까지, 입문 → 중급 → 심화 순서로 배웁니다.", "Why things work — from storage basics to law & ethics, beginner to advanced.")}</p>
      <div className="grid2">
        <div>{levels.map((lv) => <div key={lv}><h2>{[t("입문", "Beginner"), t("중급", "Intermediate"), t("심화", "Advanced")][lv - 1]}</h2>
          {(concepts ?? []).filter((c) => c.level === lv).map((c) => <p key={c.id} style={{ margin: "4px 0" }}><a href={`#/edu/learn/${c.id}`}>{tt(c.title)}</a>
            {c.prereq?.length > 0 && <span className="muted" style={{ fontSize: 12 }}> — {t("선수", "after")}: {c.prereq.map((p: string) => tt(concepts?.find((x) => x.id === p)?.title)).join(", ")}</span>}</p>)}</div>)}</div>
        <div className="panel"><h3>{t("용어 사전", "Glossary")}</h3>
          <input className="in" placeholder={t("용어 검색", "search terms")} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: "100%", marginBottom: 8 }} />
          <div className="scroll" style={{ maxHeight: 460 }}>{(terms ?? []).filter((g) => (g.term.ko + g.term.en + g.def).toLowerCase().includes(q.toLowerCase())).map((g) =>
            <p key={g.id} style={{ margin: "4px 0" }}><b>{g.term.ko}</b> <span className="muted">({g.term.en})</span> — {g.def} {g.links[0] && <a href={`#/edu/learn/${g.links[0]}`}>{t("개념", "concept")}</a>}</p>)}</div></div>
      </div>
    </>
  );
}

/* ---------------- Easy Center: guided layer over the same engines ---------------- */
export function EasyPage({ id }: { id?: string }) {
  const { t, tt } = useT();
  const { data: wiz } = useApi<any[]>("/api/edu/content?kind=easy");
  const w = wiz?.find((x) => x.id === id);
  if (!w) return (
    <>
      <h1>Easy Center</h1>
      <p className="sub">{t("명령어를 몰라도 실제 복구를 끝까지 해낼 수 있도록 단계마다 무엇을 왜 하는지 설명합니다.", "Finish a real recovery without knowing commands — each step says what and why.")}</p>
      <div className="grid2">{(wiz ?? []).map((x) => <a key={x.id} className="panel" href={`#/edu/easy/${x.id}`} style={{ textDecoration: "none", color: "inherit" }}>
        <h3>{tt(x.title)}</h3><p className="muted">{x.steps.length}{t("단계", " steps")}</p></a>)}</div>
    </>
  );
  return <Wizard w={w} />;
}

const STEP: Record<string, [string, string, string]> = {
  target: ["대상 선택", "Choose target", "복구할 USB·디스크의 이미지 또는 디바이스를 고릅니다. 원본에는 절대 쓰지 않습니다."],
  check: ["상태 점검", "Check", "파일시스템·암호화·손상 여부를 보고 가장 안전한 순서를 정합니다."],
  image: ["이미지 만들기", "Make image", "손상된 장치는 읽을수록 나빠질 수 있어 먼저 복제본을 만듭니다."],
  scan: ["찾기", "Scan", "지워진 파일의 흔적을 찾습니다."],
  results: ["결과 보기", "Results", "되살릴 수 있는 정도를 등급으로 보여줍니다."],
  recover: ["되살리기", "Recover", "결과를 안전한 사건 폴더로 꺼냅니다(원본 장치에는 저장하지 않음)."],
  verify: ["확인", "Verify", "꺼낸 파일이 실제로 열리는 구조인지 검사합니다."],
};

function Wizard({ w }: { w: any }) {
  const { t, tt } = useT();
  const st = useSt();
  const [i, setI] = useState(0);
  const [path, setPath] = useState("");
  const [err, setErr] = useState("");
  const [jid, setJid] = useState<number | null>(null);
  const job = useJob(jid);
  const step = w.steps[i];
  const ev = st.evId;
  const tri = useApi<any>(step === "check" && ev ? `/api/evidence/${ev}/triage` : null, [ev, step]);
  const offset = tri.data?.fs?.filesystems.find((f: any) => f.fs)?.offset ?? 0;
  const del = useApi<any[]>(["results", "scan"].includes(step) && w.scan === "deleted" && ev ? `/api/evidence/${ev}/deleted?offset=${offset}` : null, [ev, step, offset]);
  const photos = (del.data ?? []).filter((d) => /\.(jpe?g|png|gif)$/i.test(d.name));
  const run = async (kind: string, params: any) => { setErr(""); try { setJid((await api("/api/jobs", { body: { kind, params, case_id: st.caseId } })).id); } catch (e: any) { setErr(e.message); } };
  useEffect(() => setJid(null), [i]);
  const gradeWords: Record<string, string> = { A: t("거의 확실히 되살아남", "very likely"), B: t("일부만 되살아날 수 있음", "partly"), C: t("이미 덮어써짐", "overwritten"), D: t("위치 정보가 사라짐", "location lost") };
  return (
    <>
      <p><a href="#/edu/easy">← Easy Center</a></p>
      <h1>{tt(w.title)}</h1>
      <div className="steps">{w.steps.map((s: string, k: number) => <span key={s} className={k === i ? "on" : k < i ? "done" : ""}>{k + 1}. {t(STEP[s][0], STEP[s][1])}</span>)}</div>
      <div className="panel">
        <h3>{t(STEP[step][0], STEP[step][1])}</h3>
        <p className="muted">{STEP[step][2]}</p>
        {step === "target" && <>
          <form className="row" onSubmit={async (e) => {
            e.preventDefault(); setErr("");
            try {
              const c = await api("/api/cases", { body: { name: `[Easy] ${tt(w.title)}` } });
              const r = await api(`/api/cases/${c.id}/evidence`, { body: { path } });
              st.setCaseId(c.id); st.setEvId(r.id); setI(1);
            } catch (x: any) { setErr(x.message); }
          }}>
            <input className="in" style={{ flex: 1 }} placeholder={t("이미지 파일 경로 (예: /home/me/usb.dd)", "Image path")} value={path} onChange={(e) => setPath(e.target.value)} />
            <button className="btn">{t("이 대상 사용", "Use this target")}</button>
          </form>
          <p className="muted">{t("연습하려면:", "To practice:")} <button className="btn ghost" onClick={async () => { const r = await api("/api/edu/practice/p-deleted-basic/start", { method: "POST" }); st.setCaseId(r.case_id); st.setEvId(r.evidence_id); setI(1); }}>{t("실습 USB 이미지로 해보기", "Try with a practice USB image")}</button></p>
        </>}
        {step === "check" && tri.data && <><ul>{tri.data.facts.map((f: string, k: number) => <li key={k}>{f}</li>)}</ul>
          <p><b>{t("추천 순서", "Recommended")}</b>: {tri.data.steps.map((s: any) => s.do).join(" → ")}</p></>}
        {step === "image" && <><button className="btn" onClick={() => run("image", { evidence_id: ev })}>{t("복제본 만들기", "Make the copy")}</button><JobBar job={job} />
          {job?.status === "done" && <p className="pill ok">{t("복제 완료", "Copy done")} · SHA-256 {job.result.sha256.slice(0, 16)}…</p>}</>}
        {step === "scan" && w.scan === "deleted" && <p>{del.loading ? t("찾는 중…", "Scanning…") : t(`지워진 사진 ${photos.length}개를 찾았습니다.`, `Found ${photos.length} deleted pictures.`)}</p>}
        {step === "scan" && w.scan === "partition" && <><button className="btn" onClick={() => run("partition_scan", { evidence_id: ev })}>{t("사라진 파티션 찾기", "Find lost partitions")}</button><JobBar job={job} />
          {job?.status === "done" && <ul>{job.result.candidates.map((c: any, k: number) => <li key={k}>{c.fs} — {t("시작 위치", "starts at")} LBA {c.start_lba}, {c.opens ? t(`파일 ${c.preview_files}개가 보입니다`, `${c.preview_files} entries visible`) : t("열리지 않음", "does not open")}</li>)}</ul>}</>}
        {step === "results" && <table className="t"><tbody>{photos.map((d, k) => <tr key={k}><td><span className={`grade ${d.grade}`}>{d.grade}</span></td><td>{d.path}</td><td>{fmtBytes(d.size)}</td><td>{gradeWords[d.grade]}</td></tr>)}</tbody></table>}
        {step === "recover" && <><button className="btn" onClick={() => run("recover_deleted", { evidence_id: ev, offset, inodes: photos.filter((d) => d.grade !== "C" && d.inode).map((d) => d.inode) })}>{t("사진 되살리기", "Recover the pictures")}</button><JobBar job={job} /></>}
        {step === "verify" && <VerifyLast />}
        {err && <p className="err">{err}</p>}
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>{t("이전", "Back")}</button>
        <button className="btn" disabled={i === w.steps.length - 1 || (step === "target" && !ev)} onClick={() => setI(i + 1)}>{t("다음", "Next")}</button>
        <span className="spacer" style={{ flex: 1 }} />
        <a className="btn ghost" href={`#/pro/${w.scan === "partition" ? "partition" : w.scan === "none" ? "imaging" : "deleted"}`}>{t("전문가 모드로 열기", "Open in expert mode")}</a>
      </div>
    </>
  );
}

function VerifyLast() {
  const { t } = useT();
  const st = useSt();
  const { data: c } = useApi<any>(st.caseId ? `/api/cases/${st.caseId}` : null, [st.caseId]);
  const j = c?.jobs.find((x: any) => x.kind === "recover_deleted" && x.status === "done");
  if (!j) return <p className="muted">{t("먼저 '되살리기'를 실행하세요.", "Run the recovery step first.")}</p>;
  return <ul>{j.result.files.map((f: any, k: number) => <li key={k}><a href={`/api/files?path=${encodeURIComponent(f.out)}`} target="_blank">{f.path}</a> — {f.valid.ok ? <span className="pill ok">{t("정상적으로 열리는 구조", "opens correctly")}</span> : <span className="pill bad">{t("손상됨: 일부가 덮어써졌거나 조각남", "damaged")}</span>}</li>)}</ul>;
}

/* ---------------- Practice Lab ---------------- */
export function PracticePage({ id }: { id?: string }) {
  const { t, tt } = useT();
  const st = useSt();
  const { data: tasks } = useApi<any[]>("/api/edu/content?kind=practice");
  const { data: item } = useApi<any>(id ? `/api/edu/item/${id}` : null, [id]);
  const [hints, setHints] = useState(0);
  const [res, setRes] = useState<any>(null);
  const [lba, setLba] = useState("");
  const [err, setErr] = useState("");
  const { data: c } = useApi<any>(st.caseId ? `/api/cases/${st.caseId}` : null, [st.caseId, res]);
  useEffect(() => { setHints(0); setRes(null); }, [id]);
  if (!id || !item) return (
    <>
      <h1>Practice Lab</h1>
      <p className="sub">{t("정답이 알려진 실제 디스크 이미지를 실제 엔진으로 다루고, 정답 매니페스트로 자동 채점합니다.", "Work real images with real engines; graded automatically against an answer manifest.")}</p>
      <div className="panel tight"><table className="t"><thead><tr><th>{t("난이도", "Level")}</th><th>{t("과제", "Task")}</th><th>{t("목표", "Objective")}</th></tr></thead>
        <tbody>{(tasks ?? []).sort((a, b) => a.level - b.level).map((x) => <tr key={x.id} className="click" onClick={() => (location.hash = `/edu/practice/${x.id}`)}><td>{"●".repeat(x.level)}</td><td><a href={`#/edu/practice/${x.id}`}>{tt(x.title)}</a></td><td>{x.objective}</td></tr>)}</tbody></table></div>
    </>
  );
  const myCase = c && c.name.includes(tt(item.title)) ? c : null;
  const recJobs = (myCase?.jobs ?? []).filter((j: any) => ["recover_deleted", "carve"].includes(j.kind) && j.status === "done");
  const imgJob = (myCase?.jobs ?? []).find((j: any) => j.kind === "image" && j.status === "done");
  const grade = async (body: any) => { setErr(""); try { setRes(await api(`/api/edu/practice/${id}/grade`, { body })); } catch (e: any) { setErr(e.message); } };
  return (
    <>
      <p><a href="#/edu/practice">← Practice Lab</a></p>
      <h1>{tt(item.title)} <span className="pill sim">{t("실습 이미지", "lab image")}</span></h1>
      <div className="split">
        <div className="panel">
          <p><b>{t("목표", "Objective")}</b>: {item.objective}</p>
          <p><b>{t("배경", "Background")}</b>: {item.background}</p>
          <p><b>{t("제공 자료", "Provided")}</b>: <span className="mono">{item.lab}.img</span> ({t("같은 시드로 항상 같은 이미지", "same seed, same image")})</p>
          <button className="btn" onClick={async () => { const r = await api(`/api/edu/practice/${id}/start`, { method: "POST" }); st.setCaseId(r.case_id); st.setEvId(r.evidence_id); }}>{t("실습 시작 (사건 생성)", "Start (creates a case)")}</button>
          {myCase && <p>{t("실습 사건", "Practice case")} #{myCase.id} — <a href="#/pro/deleted">{t("삭제 파일 복구", "Deleted Recovery")}</a> · <a href="#/pro/carving">{t("카빙", "Carving")}</a> · <a href="#/pro/partition">{t("파티션", "Partition")}</a> · <a href="#/pro/imaging">{t("이미징", "Imaging")}</a> · <a href="#/pro/hex">Hex</a></p>}
          <h3 style={{ marginTop: 14 }}>{t("힌트", "Hints")}</h3>
          <ol>{item.hints.slice(0, hints).map((h: string, k: number) => <li key={k}>{h}</li>)}</ol>
          {hints < item.hints.length && <button className="btn ghost" onClick={() => setHints(hints + 1)}>{t("힌트 하나 더 보기", "Show next hint")}</button>}
          <h3 style={{ marginTop: 14 }}>{t("제출과 채점", "Submit & grade")}</h3>
          {item.lab === "lab-fat-partition" ? <form className="row" onSubmit={(e) => { e.preventDefault(); grade({ start_lba: Number(lba) }); }}>
            <input className="in" placeholder={t("찾은 시작 LBA", "start LBA you found")} value={lba} onChange={(e) => setLba(e.target.value)} /><button className="btn">{t("채점", "Grade")}</button></form>
            : item.lab === "lab-fat-badsectors" ? <button className="btn" disabled={!imgJob} onClick={() => grade({ bad_sectors: imgJob.result.bad_sectors })}>{t("최근 이미징 결과로 채점", "Grade latest imaging run")}</button>
              : <button className="btn" disabled={!recJobs.length} onClick={() => grade({ job_ids: recJobs.map((j: any) => j.id) })}>{t(`복구 작업 ${recJobs.length}개 제출`, `Submit ${recJobs.length} recovery jobs`)}</button>}
          {err && <p className="err">{err}</p>}
          {res && <div style={{ marginTop: 10 }}>
            <p style={{ fontSize: 20 }}><b>{Math.round(res.score * 100)}{t("점", "%")}</b></p>
            {res.found.map((f: any, k: number) => <p key={k} style={{ margin: 2 }}><span className="pill ok">{t("찾음", "found")}</span> {f.path}</p>)}
            {res.missed.map((f: any, k: number) => <p key={k} style={{ margin: 2 }}><span className="pill bad">{t("놓침", "missed")}</span> {f.path} — {f.why}</p>)}
            {res.notes.map((n: string, k: number) => <p key={k} className="muted">{n}</p>)}
            <div className="learn"><b>{t("해설", "Explanation")}</b>: {item.explanation}</div>
          </div>}
        </div>
        <Related items={item.related} />
      </div>
    </>
  );
}

/* ---------------- Investigation Lab ---------------- */
export function InvestigationPage({ id }: { id?: string }) {
  const { t, tt } = useT();
  const st = useSt();
  const { data: list } = useApi<any[]>("/api/edu/content?kind=scenarios");
  const s = list?.find((x) => x.id === (id ?? list?.[0]?.id));
  const [ans, setAns] = useState<Record<string, { answer: string; evidence: string[] }>>({});
  const [res, setRes] = useState<any>(null);
  if (!s) return <h1>Investigation Lab</h1>;
  return (
    <>
      <h1>Investigation Lab</h1>
      <p className="sub">{t("여러 증거를 엮어 결론을 내고, 결론마다 뒷받침 증거를 연결합니다. 사건 작업공간과 같은 엔진·화면을 씁니다.", "Combine evidence into conclusions, each backed by cited evidence — on the same case workspace.")}</p>
      <div className="split">
        <div className="panel">
          <h3>{tt(s.title)} {s.simulated && <span className="pill sim">{t("가상 시나리오", "simulated")}</span>}</h3>
          <p className="muted">{t("난이도", "Level")} {"●".repeat(s.level)} · {s.duration_min}{t("분", " min")} · {s.skills.join(", ")}</p>
          <Md src={s.briefing} />
          <button className="btn" onClick={async () => { const r = await api(`/api/edu/scenario/${s.id}/start`, { method: "POST" }); st.setCaseId(r.case_id); st.setEvId(r.evidence[0]); location.hash = "/pro/case"; }}>{t("사건 맡기 (증거 생성)", "Take the case (creates evidence)")}</button>
          <h3 style={{ marginTop: 16 }}>{t("조사 질문", "Questions")}</h3>
          {s.questions.map((q: any) => <div key={q.id} style={{ marginBottom: 10 }}>
            <p style={{ margin: "4px 0" }}>{q.q}</p>
            <div className="row">
              <input className="in" style={{ flex: 1 }} value={ans[q.id]?.answer ?? ""} onChange={(e) => setAns({ ...ans, [q.id]: { evidence: ans[q.id]?.evidence ?? [], answer: e.target.value } })} />
              {s.evidence.map((ev: any) => <label key={ev.id} style={{ fontSize: 12 }}><input type="checkbox" checked={ans[q.id]?.evidence?.includes(ev.id) ?? false}
                onChange={(e) => { const cur = ans[q.id] ?? { answer: "", evidence: [] }; setAns({ ...ans, [q.id]: { ...cur, evidence: e.target.checked ? [...cur.evidence, ev.id] : cur.evidence.filter((x) => x !== ev.id) } }); }} /> {t("근거", "cite")}: {ev.id}</label>)}
            </div>
            {res && (() => { const r = res.questions.find((x: any) => x.id === q.id); return <p style={{ margin: 2, fontSize: 13 }}>{r.correct ? <span className="pill ok">{r.points}</span> : <span className="pill bad">0</span>} {r.feedback}</p>; })()}
          </div>)}
          <button className="btn" onClick={async () => setRes(await api(`/api/edu/scenario/${s.id}/grade`, { body: { answers: ans } }))}>{t("결론 제출", "Submit conclusions")}</button>
          {res && <p style={{ fontSize: 20 }}><b>{Math.round(res.score * 100)}{t("점", "%")}</b> <span className="muted" style={{ fontSize: 13 }}>{t("근거 없는 정답은 절반 점수", "Correct answers without cited evidence earn half")}</span></p>}
        </div>
        <Related items={s.links.map((l: string) => ({ id: l, kind: l.startsWith("c-") ? "concepts" : "features", title: l }))} />
      </div>
    </>
  );
}

/* ---------------- Skill Assessment ---------------- */
export function AssessmentPage() {
  const { t, tt } = useT();
  const { data: items } = useApi<any[]>("/api/edu/assessment");
  const [ans, setAns] = useState<Record<string, any>>({});
  const [res, setRes] = useState<any>(null);
  const { data: prog } = useApi<any>("/api/edu/progress", [res]);
  return (
    <>
      <h1>Skill Assessment</h1>
      <p className="sub">{t("결과만이 아니라 '왜 그런 결과가 나왔는가'를 설명할 수 있는지 평가합니다.", "Assesses whether you can explain why a result happened, not just produce it.")}</p>
      <div className="split">
        <div>{(items ?? []).map((q, k) => <div key={q.id} className="panel" style={{ marginBottom: 10 }}>
          <p style={{ marginTop: 0 }}><b>{k + 1}.</b> {q.q} <span className="pill">{q.area}</span></p>
          {q.type === "mcq" ? q.options.map((o: string, j: number) => <label key={j} style={{ display: "block" }}><input type="radio" name={q.id} checked={ans[q.id] === j} onChange={() => setAns({ ...ans, [q.id]: j })} /> {o}</label>)
            : <textarea className="in" rows={3} style={{ width: "100%" }} value={ans[q.id] ?? ""} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} placeholder={t("설명을 적으세요", "Explain in your own words")} />}
          {res && (() => { const r = res.items.find((x: any) => x.id === q.id); return r && <div className="learn">{Math.round(r.score * 100)}% — {r.explain}
            {r.review.length > 0 && <> · {t("복습", "Review")}: {r.review.map((l: string) => <a key={l} href={l.startsWith("c-") ? `#/edu/learn/${l}` : l.startsWith("v-") ? `#/edu/visual/${l}` : `#/edu/practice/${l}`} style={{ marginRight: 6 }}>{l}</a>)}</>}</div>; })()}
        </div>)}
          <button className="btn" onClick={async () => setRes(await api("/api/edu/assessment/grade", { body: { answers: ans } }))}>{t("채점", "Grade")}</button>
          {res && <p className="muted">{res.note}</p>}
        </div>
        <div className="panel">
          <h3>{t("역량 맵", "Competency map")}</h3>
          {Object.entries(prog?.areas ?? {}).map(([a, v]: any) => <div key={a} style={{ marginBottom: 6 }}><div className="row" style={{ justifyContent: "space-between" }}><span>{a}</span><span className="mono">{Math.round(v * 100)}%</span></div><div className="bar"><i style={{ width: `${v * 100}%`, background: v < 0.7 ? "var(--warn)" : "var(--ok)" }} /></div></div>)}
          {!Object.keys(prog?.areas ?? {}).length && <p className="muted">{t("평가를 한 번 채점하면 영역별 역량이 표시됩니다.", "Grade once to see your competency by area.")}</p>}
          {prog?.recommend?.length > 0 && <><h3 style={{ marginTop: 12 }}>{t("약점 기반 복습", "Review based on weak spots")}</h3>
            {prog.recommend.map((r: any) => <p key={r.id} style={{ margin: "3px 0" }}><a href={hrefOf(r)}>{tt(r.title)}</a></p>)}</>}
        </div>
      </div>
    </>
  );
}
