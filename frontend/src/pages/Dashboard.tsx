import { fmtTs, JobBar, useApi, useSt, useT } from "../lib";

export default function Dashboard() {
  const { t, tt } = useT();
  const st = useSt();
  const { data: jobs } = useApi<any[]>("/api/jobs?limit=6");
  const { data: cases } = useApi<any[]>("/api/cases");
  const { data: prog } = useApi<any>("/api/edu/progress");
  const { data: sys } = useApi<any>("/api/system");
  const avail = sys?.engines.filter((e: any) => e.available).length ?? 0;
  return (
    <>
      <h1>{t("작업대", "Workbench")}</h1>
      <p className="sub">{t("복구·포렌식 작업과 학습이 같은 엔진, 같은 사건 데이터 위에서 이어집니다.", "Recovery, forensics and learning share one engine and one case store.")}</p>
      <div className="grid2">
        <div className="panel">
          <h3>{t("최근 사건", "Recent cases")}</h3>
          {(cases ?? []).slice(0, 6).map((c) => <p key={c.id} style={{ margin: "4px 0" }}>
            <a href="#/pro/case" onClick={() => { st.setCaseId(c.id); st.setEvId(null); }}>#{c.id} {c.name}</a>{" "}
            {c.kind === "training" && <span className="pill sim">{t("교육", "training")}</span>} <span className="muted">{fmtTs(c.created)}</span></p>)}
          {!cases?.length && <p className="muted">{t("처음이라면 Easy Center의 안내를 따르거나 Practice Lab에서 실습 이미지를 여세요.", "New here? Follow an Easy Center guide or open a Practice Lab image.")}</p>}
          <div className="row" style={{ marginTop: 10 }}><a className="btn" href="#/cases">{t("사건 열기·만들기", "Open or create a case")}</a><a className="btn ghost" href="#/edu/easy">Easy Center</a></div>
        </div>
        <div className="panel">
          <h3>{t("작업", "Jobs")}</h3>
          {(jobs ?? []).map((j) => <JobBar key={j.id} job={j} />)}
          {!jobs?.length && <p className="muted">{t("실행 중인 작업이 없습니다.", "No jobs yet.")}</p>}
        </div>
        <div className="panel">
          <h3>{t("학습 진도", "Learning progress")}</h3>
          {(prog?.items ?? []).map((p: any) => <div key={p.item} className="row" style={{ justifyContent: "space-between" }}><span>{p.item}</span><span className="mono">{Math.round(p.best * 100)}% · {p.attempts}{t("회", "×")}</span></div>)}
          {!prog?.items?.length && <p className="muted">{t("아직 기록이 없습니다.", "No attempts yet.")}</p>}
          {prog?.recommend?.length > 0 && <><h3 style={{ marginTop: 10 }}>{t("복습 추천", "Review next")}</h3>
            {prog.recommend.map((r: any) => <p key={r.id} style={{ margin: "2px 0" }}><a href={`#/edu/${r.kind === "concepts" ? "learn" : r.kind === "visuals" ? "visual" : "practice"}/${r.id}`}>{tt(r.title)}</a></p>)}</>}
        </div>
        <div className="panel">
          <h3>{t("엔진", "Engines")}</h3>
          <p>{t(`사용 가능 ${avail} / ${sys?.engines.length ?? 0}`, `${avail} of ${sys?.engines.length ?? 0} available`)} · <a href="#/engines">{t("자세히", "details")}</a></p>
          {sys?.engines.filter((e: any) => !e.available).map((e: any) => <p key={e.id} className="muted" style={{ margin: "2px 0", fontSize: 12 }}>{e.name}: <span className="mono">{e.install}</span></p>)}
        </div>
      </div>
    </>
  );
}
