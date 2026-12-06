import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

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
  const load = useCallback(() => {
    if (!path) return;
    setLoading(true); setError(null);
    api<T>(path).then(setData, (e) => setError(String(e.message))).finally(() => setLoading(false));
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
      const j = await api(`/api/jobs/${id}`);
      if (stop) return;
      setJob(j);
      if (j.status === "queued" || j.status === "running") setTimeout(tick, 400);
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
};
const Ctx = createContext<State>(null as any);
function persisted<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    const s = localStorage.getItem("dfc." + key);
    return s === null ? init : JSON.parse(s);
  });
  return [v, (x: T) => { localStorage.setItem("dfc." + key, JSON.stringify(x)); setV(x); }];
}
export function StateProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = persisted<Lang>("lang", "ko");
  const [theme, setTheme] = persisted("theme", "light");
  const [learn, setLearn] = persisted("learn", false);
  const [caseId, setCaseId] = persisted<number | null>("case", null);
  const [evId, setEvId] = persisted<number | null>("ev", null);
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.lang = lang; }, [theme, lang]);
  return <Ctx.Provider value={{ lang, setLang, theme, setTheme, learn, setLearn, caseId, setCaseId, evId, setEvId }}>{children}</Ctx.Provider>;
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

/** Learn Mode overlay: explanations that appear only when the learner turns them on. */
export function Learn({ children, link }: { children: ReactNode; link?: string }) {
  const { learn } = useSt();
  if (!learn) return null;
  return <div className="learn" role="note">{children}{link && <> <a href={`#/edu/learn/${link}`}>개념 보기</a></>}</div>;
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
export const fmtTs = (s: number) => (s ? new Date(s * 1000).toISOString().replace("T", " ").slice(0, 19) + "Z" : "-");

export function JobBar({ job }: { job: any }) {
  const { t } = useT();
  if (!job) return null;
  const st: Record<string, string> = { queued: t("대기", "queued"), running: t("실행 중", "running"), done: t("완료", "done"),
    failed: t("실패", "failed"), cancelled: t("취소됨", "cancelled"), interrupted: t("중단됨(재개 가능)", "interrupted") };
  return (
    <div style={{ margin: "8px 0" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span>#{job.id} {job.kind} · <b>{st[job.status] ?? job.status}</b> {job.message && <span className="muted">— {job.message}</span>}</span>
        <span className="row">
          {job.status === "running" && <button className="btn ghost" onClick={() => api(`/api/jobs/${job.id}/cancel`, { method: "POST" })}>{t("중지", "Stop")}</button>}
          {["interrupted", "cancelled", "failed"].includes(job.status) && <button className="btn ghost" onClick={() => api(`/api/jobs/${job.id}/resume`, { method: "POST" })}>{t("재개", "Resume")}</button>}
          <span className="mono">{Math.round((job.progress ?? 0) * 100)}%</span>
        </span>
      </div>
      <div className="bar"><i style={{ width: `${(job.progress ?? 0) * 100}%` }} /></div>
      {job.provenance && <details><summary className="muted">{t("실행 명령·출처 보기", "Show command & provenance")}</summary><div className="prov">{JSON.stringify(job.provenance, null, 1)}</div></details>}
    </div>
  );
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
