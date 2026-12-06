import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./brand/Icons";

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(path, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "Content-Type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!r.ok) {
    let msg = `${r.status}`;
    try { msg = (await r.json()).detail ?? msg; } catch { /* non-JSON error body */ }
    throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
  }
  return r.headers.get("content-type")?.includes("json") ? r.json() : (r.text() as any);
}

export function useApi<T = any>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const load = useCallback(() => {
    if (!path) { setData(null); return; }
    const my = ++seq.current;  // drop responses of superseded requests (fast evidence switching)
    setLoading(true); setError(null);
    api<T>(path).then((d) => my === seq.current && setData(d), (e) => my === seq.current && setError(String(e.message)))
      .finally(() => my === seq.current && setLoading(false));
  }, [path, ...deps]);
  useEffect(load, [load]);
  return { data, error, loading, reload: load };
}

/** Poll a job until it finishes. */
export function useJob(id: number | null) {
  const [job, setJob] = useState<any>(null);
  useEffect(() => {
    if (!id) { setJob(null); return; }
    let stop = false;
    const tick = async () => {
      try {
        const j = await api(`/api/jobs/${id}`);
        if (stop) return;
        setJob(j);
        if (j.status === "queued" || j.status === "running") setTimeout(tick, 500);
      } catch { if (!stop) setTimeout(tick, 1500); }
    };
    tick();
    return () => { stop = true; };
  }, [id]);
  return job;
}

type Lang = "ko" | "en";
type State = {
  lang: Lang; setLang: (l: Lang) => void; theme: string; setTheme: (t: string) => void;
  learn: boolean; setLearn: (b: boolean) => void;
  caseId: number | null; setCaseId: (n: number | null) => void;
  evId: number | null; setEvId: (n: number | null) => void;
  tracked: number[]; track: (id: number) => void; untrack: (id: number) => void;
  bump: number; refresh: () => void;
};
const Ctx = createContext<State>(null as any);
function persisted<T>(key: string, init: T, store: Storage = localStorage): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    const s = store.getItem("dfc." + key);
    try { return s === null ? init : JSON.parse(s); } catch { return init; }
  });
  return [v, (x: T) => { store.setItem("dfc." + key, JSON.stringify(x)); setV(x); }];
}
const sysTheme = () => (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
export function StateProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = persisted<Lang>("lang", navigator.language.startsWith("ko") ? "ko" : "en");
  const [theme, setTheme] = persisted("theme", sysTheme());
  const [learn, setLearn] = persisted("learn", false);
  const [caseId, setCaseId] = persisted<number | null>("case", null);
  const [evId, setEvId] = persisted<number | null>("ev", null);
  const [tracked, setTracked] = persisted<number[]>("jobs", [], sessionStorage);
  const [bump, setBump] = useState(0);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; }, [theme, lang]);
  const track = (id: number) => setTracked([...tracked.filter((x) => x !== id), id].slice(-6));
  const untrack = (id: number) => setTracked(tracked.filter((x) => x !== id));
  return <Ctx.Provider value={{ lang, setLang, theme, setTheme, learn, setLearn, caseId, setCaseId, evId, setEvId,
    tracked, track, untrack, bump, refresh: () => setBump((b) => b + 1) }}>{children}</Ctx.Provider>;
}
export const useSt = () => useContext(Ctx);

/** Bilingual text: t("한국어", "English"); content titles: tt({ko, en}). */
export function useT() {
  const { lang } = useSt();
  return {
    t: (ko: string, en: string) => (lang === "ko" ? ko : en),
    tt: (o: any) => (o == null ? "" : typeof o === "string" ? o : o[lang] ?? o.ko),
    lang,
  };
}

/** Submit a job; it is tracked in the job dock until dismissed. */
export function useSubmit() {
  const [jid, setJid] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const job = useJob(jid);
  const st = useSt();
  const submit = async (kind: string, params: any) => {
    setErr("");
    try {
      const id = (await api("/api/jobs", { body: { kind, params, case_id: st.caseId } })).id;
      setJid(id); st.track(id);
      return id;
    } catch (e: any) { setErr(e.message); }
  };
  return { job, submit, err, setJid };
}

/** Current case + evidence objects (shared by every pro screen and the top-bar switcher). */
export function useCase() {
  const st = useSt();
  const c = useApi<any>(st.caseId ? `/api/cases/${st.caseId}` : null, [st.caseId, st.bump]);
  const ev = c.data?.evidence?.find((e: any) => e.id === st.evId) ?? null;
  return { c: c.data, ev, reload: c.reload, loading: c.loading };
}

/** Learn Mode note: appears only when the learner turns Learn Mode on. */
export function Learn({ children, link }: { children: ReactNode; link?: string }) {
  const { learn } = useSt();
  const { t } = useT();
  if (!learn) return null;
  return <div className="learn" role="note"><Icon name="bulb" /><div>{children}{link && <> <a href={`#/edu/learn/${link}`}>{t("개념 보기", "Open concept")}</a></>}</div></div>;
}

export function useHash() {
  const [h, setH] = useState(location.hash.slice(1) || "/");
  useEffect(() => {
    const f = () => setH(location.hash.slice(1) || "/");
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  return h;
}

export const fmtBytes = (n: number) => {
  if (n == null) return "-";
  const u = ["B", "KiB", "MiB", "GiB", "TiB"]; let i = 0; let x = n;
  while (x >= 1024 && i < u.length - 1) { x /= 1024; i++; }
  return `${x.toFixed(i ? 1 : 0)} ${u[i]}`;
};
export const fmtTs = (s: number | null | undefined) => (s ? new Date(s * 1000).toISOString().replace("T", " ").slice(0, 19) + "Z" : "-");
export const fmtDur = (s: number) => (s < 60 ? `${Math.max(1, Math.round(s))}s` : s < 3600 ? `${Math.floor(s / 60)}m ${Math.round(s % 60)}s` : `${Math.floor(s / 3600)}h ${Math.round((s % 3600) / 60)}m`);

export const JOB_NAMES: Record<string, [string, string]> = {
  hash_evidence: ["해시 계산", "Hashing"], recover_deleted: ["삭제 파일 복구", "Deleted recovery"], carve: ["파일 카빙", "Carving"],
  image: ["디스크 이미징", "Imaging"], partition_scan: ["파티션 스캔", "Partition scan"], build_lab: ["실습 이미지 생성", "Building lab"],
  artifacts: ["아티팩트 분석", "Artifact analysis"], timeline: ["타임라인 생성", "Timeline"], import_dataset: ["공개 샘플 가져오기", "Importing sample"],
};
export const STATUS_NAMES: Record<string, [string, string]> = {
  queued: ["대기", "queued"], running: ["실행 중", "running"], done: ["완료", "done"], failed: ["실패", "failed"],
  cancelled: ["취소됨", "cancelled"], interrupted: ["중단됨 · 재개 가능", "interrupted · resumable"],
};

/** Compact inline job status (the dock shows the same job globally). */
export function JobBar({ job }: { job: any }) {
  const { t } = useT();
  if (!job) return null;
  const n = JOB_NAMES[job.kind] ?? [job.kind, job.kind];
  const s = STATUS_NAMES[job.status] ?? [job.status, job.status];
  const pct = Math.round((job.progress ?? 0) * 100);
  return (
    <div className="panel pad" style={{ margin: "10px 0" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span><b>{t(n[0], n[1])}</b> <span className="muted">#{job.id}</span> · <span className={`chip ${job.status === "done" ? "ok" : job.status === "failed" ? "bad" : job.status === "running" ? "amber" : ""}`}>{t(s[0], s[1])}</span>
          {job.message && <span className="muted small"> {job.message}</span>}</span>
        <span className="row">
          {job.status === "running" && <button className="btn ghost small" onClick={() => api(`/api/jobs/${job.id}/cancel`, { method: "POST" })}><Icon name="stop" />{t("중지", "Stop")}</button>}
          {["interrupted", "cancelled", "failed"].includes(job.status) && <button className="btn ghost small" onClick={() => api(`/api/jobs/${job.id}/resume`, { method: "POST" })}><Icon name="play" />{t("재개", "Resume")}</button>}
          <span className="mono">{pct}%</span>
        </span>
      </div>
      <div className={`bar ${job.status === "done" ? "ok" : job.status === "failed" ? "bad" : ""}`} style={{ marginTop: 8 }}><i style={{ width: `${job.status === "done" ? 100 : pct}%` }} /></div>
      {job.provenance && <Prov p={job.provenance} />}
    </div>
  );
}

export function Prov({ p, label }: { p: any; label?: string }) {
  const { t } = useT();
  if (!p) return null;
  return <details style={{ marginTop: 8 }}><summary>{label ?? t("실행 명령·출처 (엔진, 버전, 명령, 입력 해시)", "Command & provenance (engine, version, command, input hash)")}</summary>
    <div className="prov">{typeof p === "string" ? p : JSON.stringify(p, null, 1)}</div></details>;
}

/** Renders the small markdown subset used in content (**bold**, `code`, lists, paragraphs). */
export function Md({ src }: { src: string }) {
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).map((p, i) =>
    p.startsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith("`") ? <code key={i}>{p.slice(1, -1)}</code> :
      p.startsWith("*") && p.length > 2 ? <i key={i}>{p.slice(1, -1)}</i> : p);
  const blocks = (src ?? "").trim().split(/\n\s*\n/);
  return <div className="prose">{blocks.map((b, i) => {
    const lines = b.split("\n").map((l) => l.trim());
    if (lines.every((l) => l.startsWith("- "))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.slice(2))}</li>)}</ul>;
    return <p key={i}>{inline(lines.join(" "))}</p>;
  })}</div>;
}

/** Engine availability (from /api/system), for engine pickers. */
export function useEngines() {
  const { data } = useApi<any>("/api/system");
  return { list: (data?.engines ?? []) as any[], has: (id: string) => (data?.engines ?? []).some((e: any) => e.id === id && e.available), sys: data };
}
