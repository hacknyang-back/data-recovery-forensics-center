import { useEffect, useMemo, useState } from "react";
import { useHash, useSt, useT, useApi } from "./lib";
import Dashboard from "./pages/Dashboard";
import { CasePage, CasesPage, EvidencePage, ReportsPage } from "./pages/Cases";
import { CarvingPage, DeletedPage, DiskPage, HexPage, ImagingPage, MediaPage, PartitionPage } from "./pages/Disk";
import { NetworkPage, PlannedPage, TimelinePage } from "./pages/Analysis";
import { LinuxPage, MemoryPage, MetadataPage, WindowsPage } from "./pages/Artifacts";
import { AssessmentPage, EasyPage, InvestigationPage, LearnPage, PracticePage } from "./pages/Edu";
import VisualPage from "./pages/Visual";
import EnginesPage from "./pages/Engines";

// Honest status per area, mirrors docs/PROJECT_STATUS.md (검증 = verified with real engine & lab data).
const PRO: [string, string, string, string, string][] = [
  ["01", "disk", "디스크 탐색기", "Disk Explorer", "검증"], ["02", "deleted", "삭제 파일 복구", "Deleted Recovery", "검증"],
  ["03", "partition", "파티션 복구", "Partition Recovery", "검증"], ["04", "carving", "파일 카빙", "File Carving", "검증"],
  ["05", "media", "미디어 복구", "Media Recovery", "구현"], ["06", "imaging", "디스크 이미징", "Disk Imaging", "검증"],
  ["07", "hex", "Hex·섹터 뷰어", "Hex & Sector", "검증"], ["08", "memory", "메모리 포렌식", "Memory", "검증"],
  ["09", "windows", "Windows 포렌식", "Windows", "검증"], ["10", "linux", "Linux 포렌식", "Linux", "검증"],
  ["11", "network", "네트워크 포렌식", "Network", "검증"], ["12", "metadata", "브라우저·메타데이터", "Browser & Metadata", "검증"],
  ["13", "timeline", "타임라인 분석", "Timeline", "구현"], ["14", "evidence", "증거 센터", "Evidence Center", "검증"],
  ["15", "reports", "보고서·내보내기", "Reports & Export", "구현"], ["16", "case", "사건 작업공간", "Case Workspace", "구현"],
];
const EDU: [string, string, string][] = [
  ["learn", "Learning Center", "왜 그렇게 되는가"], ["easy", "Easy Center", "실제 작업 안내"],
  ["visual", "Visual Lab", "내부에서 일어나는 일"], ["practice", "Practice Lab", "정답이 있는 실습"],
  ["investigation", "Investigation Lab", "사건 해결"], ["assessment", "Skill Assessment", "역량 검증"],
];

function Palette({ close }: { close: () => void }) {
  const { tt } = useT();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const { data: concepts } = useApi<any[]>("/api/edu/content?kind=concepts");
  const items = useMemo(() => [
    ...PRO.map(([n, r, ko, en]) => ({ label: `${n} ${ko} / ${en}`, href: `#/pro/${r}` })),
    ...EDU.map(([r, en, ko]) => ({ label: `${en} — ${ko}`, href: `#/edu/${r}` })),
    { label: "사건 목록 / Cases", href: "#/cases" }, { label: "엔진 상태 / Engines", href: "#/engines" },
    ...(concepts ?? []).map((c) => ({ label: `개념: ${tt(c.title)}`, href: `#/edu/learn/${c.id}` })),
  ].filter((x) => x.label.toLowerCase().includes(q.toLowerCase())), [q, concepts]);
  const go = (h: string) => { location.hash = h.slice(1); close(); };
  return (
    <div className="palette" onClick={close}>
      <div className="box" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Command palette">
        <input autoFocus placeholder="이동할 기능·개념 검색 (Esc 닫기)" value={q} onChange={(e) => { setQ(e.target.value); setI(0); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
            if (e.key === "ArrowDown") setI(Math.min(i + 1, items.length - 1));
            if (e.key === "ArrowUp") setI(Math.max(i - 1, 0));
            if (e.key === "Enter" && items[i]) go(items[i].href);
          }} />
        <div style={{ maxHeight: 360, overflow: "auto" }}>
          {items.slice(0, 40).map((x, k) => <a key={x.href} href={x.href} className={k === i ? "on" : ""} onClick={close}>{x.label}</a>)}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const h = useHash();
  const st = useSt();
  const { t } = useT();
  const [pal, setPal] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key === "k") { e.preventDefault(); setPal((p) => !p); } };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);
  useEffect(() => setNavOpen(false), [h]);
  const parts = h.split("/").filter(Boolean);
  const page = (() => {
    if (parts[0] === "pro") {
      const id = parts[1];
      const m: Record<string, any> = { disk: DiskPage, deleted: DeletedPage, partition: PartitionPage, carving: CarvingPage,
        media: MediaPage, imaging: ImagingPage, hex: HexPage, network: NetworkPage, timeline: TimelinePage,
        evidence: EvidencePage, reports: ReportsPage, case: CasePage,
        memory: MemoryPage, windows: WindowsPage, linux: LinuxPage, metadata: MetadataPage };
      const P = m[id];
      if (P) return <P />;
      const row = PRO.find((p) => p[1] === id);
      return <PlannedPage no={row?.[0]} title={row ? t(row[2], row[3]) : id} id={id} />;
    }
    if (parts[0] === "edu") {
      const m: Record<string, any> = { learn: LearnPage, easy: EasyPage, visual: VisualPage, practice: PracticePage,
        investigation: InvestigationPage, assessment: AssessmentPage };
      const P = m[parts[1]];
      return P ? <P id={parts[2]} /> : null;
    }
    if (parts[0] === "cases") return <CasesPage />;
    if (parts[0] === "engines") return <EnginesPage />;
    return <Dashboard />;
  })();
  const on = (p: string) => (h.startsWith(p) ? "on" : "");
  return (
    <div className="shell">
      <header className="seal">
        <button className="menu" aria-label="menu" onClick={() => setNavOpen(!navOpen)}>☰</button>
        <a href="#/" className="brand" style={{ color: "inherit", textDecoration: "none" }}>HackNyang DFC</a>
        <span className="stamp" title={t("모든 분석은 원본을 읽기 전용으로 엽니다", "All analysis opens evidence read-only")}>
          {t("읽기 전용 · 원본 보호", "Read-only · evidence protected")}
        </span>
        <span className="spacer" />
        <button onClick={() => setPal(true)} title="Ctrl+K">{t("이동… Ctrl+K", "Go to… Ctrl+K")}</button>
        <label className="row" style={{ gap: 4 }}>
          <input type="checkbox" checked={st.learn} onChange={(e) => st.setLearn(e.target.checked)} />
          <span>Learn Mode</span>
        </label>
        <select aria-label="language" value={st.lang} onChange={(e) => st.setLang(e.target.value as any)}>
          <option value="ko">한국어</option><option value="en">English</option>
        </select>
        <button onClick={() => st.setTheme(st.theme === "dark" ? "light" : "dark")}>{st.theme === "dark" ? "Light" : "Dark"}</button>
      </header>
      <nav className={`side ${navOpen ? "open" : ""}`} aria-label="main">
        <a href="#/" className={h === "/" ? "on" : ""}>{t("대시보드", "Dashboard")}</a>
        <a href="#/cases" className={on("/cases")}>{t("사건", "Cases")}</a>
        <h4>{t("전문 기능", "Professional")}</h4>
        {PRO.map(([n, r, ko, en, s]) => (
          <a key={r} href={`#/pro/${r}`} className={on(`/pro/${r}`)}>
            <span className="no">{n}</span>{t(ko, en)}<span className="st">{s === "계획" ? t("계획", "planned") : ""}</span>
          </a>
        ))}
        <h4>{t("교육 센터", "Education")}</h4>
        {EDU.map(([r, en, ko]) => <a key={r} href={`#/edu/${r}`} className={on(`/edu/${r}`)}>{en}<span className="st">{ko}</span></a>)}
        <h4>{t("시스템", "System")}</h4>
        <a href="#/engines" className={on("/engines")}>{t("엔진 상태", "Engines")}</a>
      </nav>
      <main id="main">{page}</main>
      {pal && <Palette close={() => setPal(false)} />}
    </div>
  );
}
