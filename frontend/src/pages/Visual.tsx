import { useEffect, useMemo, useState } from "react";
import { api, Md, useApi, useSt, useT } from "../lib";
import { Related } from "./Edu";

export default function VisualPage({ id }: { id?: string }) {
  const { t, tt } = useT();
  const { data: list } = useApi<any[]>("/api/edu/content?kind=visuals");
  const { data: item } = useApi<any>(id ? `/api/edu/item/${id}` : null, [id]);
  if (!id || !item) return (
    <>
      <h1>Visual Lab</h1>
      <p className="sub">{t("직접 조작하면 디스크 맵·메타데이터·Hex가 함께 바뀌는 실험실입니다.", "Change something and the disk map, metadata and hex change together.")}</p>
      <div className="grid2">{(list ?? []).map((v) => <a key={v.id} className="panel" href={`#/edu/visual/${v.id}`} style={{ textDecoration: "none", color: "inherit" }}><h3>{tt(v.title)}</h3><p className="muted">{v.summary}</p></a>)}</div>
    </>
  );
  return (
    <>
      <p><a href="#/edu/visual">← Visual Lab</a></p>
      <h1>{tt(item.title)}</h1>
      <p className="sub">{item.summary}</p>
      {item.simplifications && <p className="muted" style={{ fontSize: 12 }}>{t("단순화한 부분", "Simplified")}: {item.simplifications.join(" · ")}</p>}
      {item.sim === "fat" && <FatSim />}
      {item.sim === "hash" && <HashSim />}
      {item.sim === "ddrescue" && <RescueSim />}
      <div style={{ marginTop: 16 }}><Related items={item.related} /></div>
    </>
  );
}

/* ---------- FAT simulation: same allocation rules as the Lab Image Factory (lowest free first) ---------- */
type File = { id: number; name: string; clusters: number[]; size: number; deleted: boolean; color: string };
type S = { fat: number[]; owner: (number | null)[]; content: (number | null)[]; files: File[]; trim: boolean; log: string; nextId: number };
const N = 32, EOC = 0xffff;
const COLORS = ["#2f6f8f", "#2e7d4f", "#a86b00", "#7a5bb5", "#0f766e", "#9d174d", "#4d7c0f", "#1d4ed8"];
const init: S = { fat: Array(N).fill(0), owner: Array(N).fill(null), content: Array(N).fill(null), files: [], trim: false, log: "빈 볼륨 (클러스터 2–33)", nextId: 1 };

function alloc(s: S, n: number, gap: number) {
  const got: number[] = []; let skip = 0;
  for (let c = 0; c < N && got.length < n; c++) {
    if (s.fat[c] !== 0) continue;
    if (skip) { skip--; continue; }
    got.push(c);
    if (gap && got.length % Math.max(1, Math.floor(n / 2)) === 0) skip = gap;
  }
  return got.length === n ? got : null;
}

function recoverability(s: S, f: File) {
  // FAT undelete: start cluster + size, contiguity assumed (chain is gone)
  const assumed = Array.from({ length: f.clusters.length }, (_, i) => f.clusters[0] + i);
  const intact = assumed.filter((c, i) => c < N && s.content[c] === f.id && f.clusters[i] === c).length;
  const realloc = assumed.filter((c) => c < N && s.owner[c] !== null).length;
  if (realloc === assumed.length) return { grade: "C", why: "모든 클러스터가 다른 파일에 재할당됨" };
  if (intact === assumed.length) return { grade: "A", why: "모든 클러스터가 비어 있고 원래 내용 그대로" };
  if (realloc) return { grade: "B", why: `${realloc}/${assumed.length} 클러스터 재할당(덮어쓰기)` };
  return { grade: "B", why: s.trim ? "TRIM으로 해제 블록이 0이 됨" : "조각난 파일: 연속 가정으로 읽으면 다른 데이터가 섞임" };
}

function FatSim() {
  const { t } = useT();
  const st = useSt();
  const [hist, setHist] = useState<S[]>([init]);
  const [at, setAt] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const [name, setName] = useState("PHOTO.JPG");
  const [size, setSize] = useState(4);
  const [frag, setFrag] = useState(false);
  const [ops, setOps] = useState<any[]>([]);
  const [exportMsg, setExportMsg] = useState("");
  const s = hist[at];
  const prev = hist[at - 1];
  const push = (n: S, op?: any) => { setHist([...hist.slice(0, at + 1), n]); setAt(at + 1); if (op) setOps([...ops.slice(0, at), op]); };
  const create = () => {
    const nm = name.toUpperCase();
    if (!/^[A-Z0-9_~-]{1,8}(\.[A-Z0-9]{1,3})?$/.test(nm)) return alert(t("8.3 형식 이름을 쓰세요 (예: PHOTO.JPG)", "Use an 8.3 name"));
    if (s.files.some((f) => !f.deleted && f.name === nm)) return alert(t("같은 이름의 파일이 이미 있습니다", "A file with that name exists"));
    const c = alloc(s, size, frag ? 3 : 0);
    if (!c) return alert(t("빈 공간 부족", "Volume full"));
    const fat = [...s.fat], owner = [...s.owner], content = [...s.content];
    c.forEach((x, i) => { fat[x] = c[i + 1] ?? EOC; owner[x] = s.nextId; content[x] = s.nextId; });
    const f: File = { id: s.nextId, name: nm, clusters: c, size, deleted: false, color: COLORS[s.nextId % COLORS.length] };
    const overw = s.files.filter((o) => o.deleted && o.clusters.some((x) => c.includes(x) && s.content[x] === o.id)).map((o) => o.name);
    push({ ...s, fat, owner, content, files: [...s.files, f], nextId: s.nextId + 1,
      log: `${nm} 생성: 클러스터 ${c.map((x) => x + 2).join(",")}` + (overw.length ? ` — 삭제된 ${overw.join(", ")}의 데이터를 덮어씀!` : "") },
      { op: "add", path: nm, gen: "bin", size: size * 1024 - 100, ...(frag ? { fragment_gap: 3 } : {}) });
  };
  const del = (id: number) => {
    const f = s.files.find((x) => x.id === id)!;
    const fat = [...s.fat], owner = [...s.owner], content = [...s.content];
    f.clusters.forEach((x) => { fat[x] = 0; owner[x] = null; if (s.trim) content[x] = null; });
    push({ ...s, fat, owner, content, files: s.files.map((x) => (x.id === id ? { ...x, deleted: true } : x)),
      log: `${f.name} 삭제: 디렉터리 엔트리 첫 바이트 → 0xE5, FAT 체인 → 0` + (s.trim ? ", TRIM으로 데이터 블록도 0" : ", 데이터는 그대로") }, { op: "delete", path: f.name, ...(s.trim ? { trim: true } : {}) });
  };
  const fileOf = (id: number | null) => s.files.find((f) => f.id === id);
  const selFile = s.files.find((f) => f.id === sel);
  const dirent = (f: File) => {
    const nm = f.name.split(".");
    const raw = (nm[0].padEnd(8) + (nm[1] ?? "").padEnd(3)).split("").map((ch) => ch.charCodeAt(0));
    if (f.deleted) raw[0] = 0xe5;
    const start = f.clusters[0] + 2, bytes = f.size * 1024 - 100;
    return [...raw, 0x20, ...Array(14).fill(0), start & 255, start >> 8, bytes & 255, (bytes >> 8) & 255, (bytes >> 16) & 255, 0];
  };
  const prevDirent = (f: File) => { const p = prev?.files.find((x) => x.id === f.id); return p ? dirent(p) : null; };
  return (
    <div className="simframe">
      <div className="row">
        <input className="in mono" style={{ width: 130 }} value={name} onChange={(e) => setName(e.target.value)} aria-label="file name" />
        <label>{t("크기", "Size")} <input className="in" type="number" min={1} max={12} value={size} onChange={(e) => setSize(+e.target.value)} style={{ width: 60 }} /> {t("클러스터", "clusters")}</label>
        <label><input type="checkbox" checked={frag} onChange={(e) => setFrag(e.target.checked)} /> {t("조각나게 저장", "fragmented")}</label>
        <button className="btn" onClick={create}>{t("파일 만들기", "Create file")}</button>
        <button className="btn danger" disabled={!selFile || selFile.deleted} onClick={() => sel && del(sel)}>{t("선택 파일 삭제", "Delete selected")}</button>
        <label title="SSD TRIM"><input type="checkbox" checked={s.trim} onChange={(e) => push({ ...s, trim: e.target.checked, log: e.target.checked ? "SSD TRIM 켜짐: 삭제 시 데이터 블록이 0으로 읽힘" : "TRIM 꺼짐 (HDD 동작)" })} /> SSD TRIM</label>
      </div>
      <div className="row" style={{ margin: "10px 0" }}>
        <button className="btn ghost" disabled={at === 0} onClick={() => setAt(at - 1)}>⟲ {t("되감기", "Rewind")}</button>
        <input type="range" min={0} max={hist.length - 1} value={at} onChange={(e) => setAt(+e.target.value)} aria-label="step" style={{ flex: 1 }} />
        <button className="btn ghost" disabled={at === hist.length - 1} onClick={() => setAt(at + 1)}>{t("앞으로", "Forward")} ⟳</button>
        <span className="mono">{t("단계", "step")} {at}/{hist.length - 1}</span>
      </div>
      <div className="learn">{s.log}</div>
      <div className="split">
        <div>
          <h3>{t("클러스터 맵", "Cluster map")}</h3>
          <div className="dmap" style={{ gridTemplateColumns: "repeat(16, 1fr)" }}>
            {s.content.map((cid, c) => {
              const f = fileOf(cid), live = s.owner[c] !== null, changed = prev && (prev.content[c] !== cid || prev.owner[c] !== s.owner[c]);
              const bg = !f ? "var(--paper)" : live ? f.color : `repeating-linear-gradient(45deg, ${f.color} 0 3px, transparent 3px 6px)`;
              return <div key={c} onClick={() => f && setSel(f.id)} title={`cluster ${c + 2}${f ? ` · ${f.name}${live ? "" : " (삭제됨, 데이터 잔존)"}` : " · 빈 공간"}`}
                style={{ background: bg, color: f ? "#fff" : "var(--muted)", outline: changed ? "2px solid var(--tape)" : sel && f?.id === sel ? "2px solid var(--text)" : "none", border: "1px solid var(--line)" }}>{c + 2}</div>;
            })}
          </div>
          <p className="muted" style={{ fontSize: 12 }}>{t("채움 = 할당됨 · 빗금 = 삭제됐지만 데이터 남음 · 노란 테두리 = 이번 단계에서 바뀜", "solid = allocated · hatched = deleted, data remains · yellow = changed this step")}</p>
          <h3>FAT</h3>
          <div className="hex">{s.fat.map((v, c) => <span key={c} className={`b ${prev && prev.fat[c] !== v ? "chg" : ""}`} title={`FAT[${c + 2}]`}>{v === EOC ? "FFFF" : v ? (v + 2).toString(16).padStart(4, "0") : "0000"} </span>)}</div>
        </div>
        <div>
          <h3>{t("디렉터리 엔트리와 복구 가능성", "Directory entries & recoverability")}</h3>
          <table className="t"><tbody>{s.files.map((f) => {
            const r = f.deleted ? recoverability(s, f) : null;
            return <tr key={f.id} className={`click ${sel === f.id ? "sel" : ""}`} onClick={() => setSel(f.id)}>
              <td><span style={{ display: "inline-block", width: 10, height: 10, background: f.color }} /></td>
              <td className="mono">{f.deleted ? "σ" + f.name.slice(1) : f.name}</td><td>{f.clusters.length}c @{f.clusters[0] + 2}</td>
              <td>{r ? <><span className={`grade ${r.grade}`}>{r.grade}</span> <span style={{ fontSize: 12 }}>{r.why}</span></> : t("사용 중", "in use")}</td></tr>;
          })}</tbody></table>
          {selFile && <><h3 style={{ marginTop: 10 }}>Hex — {t("디렉터리 엔트리 32바이트", "32-byte directory entry")}</h3>
            <div className="hex panel">{(() => { const d = dirent(selFile), p = prevDirent(selFile); return [0, 16].map((r) => <div key={r}><span className="off">{r.toString(16).padStart(2, "0")}</span>
              {d.slice(r, r + 16).map((b, i) => <span key={i} className={`b ${p && p[r + i] !== b ? "chg" : ""}`}>{b.toString(16).padStart(2, "0")}</span>)}</div>); })()}</div>
            <p className="muted" style={{ fontSize: 12 }}>{t("0x00 이름(첫 바이트 E5 = 삭제) · 0x1A 시작 클러스터 · 0x1C 크기", "0x00 name (E5 = deleted) · 0x1A first cluster · 0x1C size")}</p></>}
        </div>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn ghost" disabled={!ops.length} onClick={async () => {
          const r = await api("/api/labs/custom", { body: { ops: ops.slice(0, at) } });
          st.setCaseId(r.case_id); st.setEvId(r.evidence_id);
          setExportMsg(t(`실제 FAT16 이미지로 만들었습니다 (사건 #${r.case_id}). 삭제 파일 복구에서 실제 엔진으로 확인하세요.`, `Built a real FAT16 image (case #${r.case_id}). Check it with the real engine in Deleted Recovery.`));
        }}>{t("이 상태를 실제 디스크 이미지로 내보내기", "Export this state as a real disk image")}</button>
        {exportMsg && <span>{exportMsg} <a href="#/pro/deleted">{t("삭제 파일 복구 열기", "Open Deleted Recovery")}</a></span>}
      </div>
    </div>
  );
}

/* ---------- Hash avalanche: real SHA-256 via WebCrypto ---------- */
function HashSim() {
  const { t } = useT();
  const [text, setText] = useState("증거 파일 evidence.dd");
  const [bit, setBit] = useState(0);
  const [h, setH] = useState<[string, string]>(["", ""]);
  const bytes = useMemo(() => new TextEncoder().encode(text), [text]);
  const flipped = useMemo(() => { const b = new Uint8Array(bytes); if (b.length) b[Math.floor(bit / 8) % b.length] ^= 1 << (bit % 8); return b; }, [bytes, bit]);
  useEffect(() => {
    const hex = async (b: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(b)))].map((x) => x.toString(16).padStart(2, "0")).join("");
    Promise.all([hex(bytes), hex(flipped)]).then((r) => setH(r as any));
  }, [bytes, flipped]);
  const diffBits = h[0] && h[1] ? [...h[0]].reduce((n, c, i) => n + [...(parseInt(c, 16) ^ parseInt(h[1][i], 16)).toString(2)].filter((x) => x === "1").length, 0) : 0;
  return (
    <div className="simframe">
      <label>{t("원본 데이터", "Original data")} <input className="in" style={{ width: "100%" }} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <label style={{ display: "block", marginTop: 10 }}>{t("뒤집을 비트 위치", "Bit to flip")}: <b>{bit}</b> ({t("바이트", "byte")} {Math.floor(bit / 8)}, bit {bit % 8})
        <input type="range" min={0} max={Math.max(0, bytes.length * 8 - 1)} value={bit} onChange={(e) => setBit(+e.target.value)} style={{ width: "100%" }} /></label>
      <div className="hex panel" style={{ marginTop: 8 }}>{[...flipped].map((b, i) => <span key={i} className={`b ${b !== bytes[i] ? "chg" : ""}`}>{b.toString(16).padStart(2, "0")}</span>)}</div>
      <p className="mono" style={{ wordBreak: "break-all" }}>{t("원본", "orig")} SHA-256: {h[0]}</p>
      <p className="mono" style={{ wordBreak: "break-all" }}>{t("변경", "flip")} SHA-256: {[...h[1]].map((c, i) => <span key={i} style={{ color: c !== h[0][i] ? "var(--danger)" : undefined }}>{c}</span>)}</p>
      <div className="learn">{t(`입력 1비트 변경 → 출력 256비트 중 ${diffBits}비트(${Math.round(diffBits / 2.56)}%)가 바뀜. 약 50%가 이상적인 눈사태 효과입니다.`, `1 input bit → ${diffBits} of 256 output bits changed (${Math.round(diffBits / 2.56)}%). ~50% is the ideal avalanche.`)}</div>
    </div>
  );
}

/* ---------- ddrescue strategy: phase 1 big blocks skip errors, phase 2 per-sector retry ---------- */
function RescueSim() {
  const { t } = useT();
  const SECT = 192, BLK = 16;
  const [seed, setSeed] = useState(3);
  const bad = useMemo(() => { let x = seed * 9301 + 49297; const s = new Set<number>(); for (let i = 0; i < 4; i++) { x = (x * 9301 + 49297) % 233280; const st = Math.floor((x / 233280) * (SECT - 6)); for (let k = 0; k < 1 + (x % 4); k++) s.add(st + k); } return s; }, [seed]);
  const steps = useMemo(() => {
    const st: string[][] = []; let m = Array(SECT).fill("?");
    for (let b = 0; b < SECT; b += BLK) { const blk = Array.from({ length: BLK }, (_, i) => b + i); const err = blk.some((i) => bad.has(i)); m = [...m]; blk.forEach((i) => (m[i] = err ? "-" : "+")); st.push(m); }
    for (let i = 0; i < SECT; i++) if (m[i] === "-") { m = [...m]; m[i] = bad.has(i) ? "B" : "+"; st.push(m); }
    return st;
  }, [bad]);
  const [k, setK] = useState(0);
  const [play, setPlay] = useState(false);
  const [speed, setSpeed] = useState(150);
  useEffect(() => { if (!play) return; const id = setInterval(() => setK((x) => (x < steps.length - 1 ? x + 1 : (setPlay(false), x))), speed); return () => clearInterval(id); }, [play, speed, steps]);
  const m = steps[k] ?? [];
  const phase = k < SECT / BLK ? 1 : 2;
  const col: Record<string, string> = { "?": "var(--paper)", "+": "var(--ok)", "-": "var(--warn)", B: "var(--danger)" };
  return (
    <div className="simframe">
      <div className="row">
        <button className="btn" onClick={() => { if (k >= steps.length - 1) setK(0); setPlay(!play); }}>{play ? t("일시정지", "Pause") : t("재생", "Play")}</button>
        <button className="btn ghost" onClick={() => setK(Math.max(0, k - 1))}>◀</button>
        <input type="range" min={0} max={steps.length - 1} value={k} onChange={(e) => setK(+e.target.value)} style={{ flex: 1 }} aria-label="step" />
        <button className="btn ghost" onClick={() => setK(Math.min(steps.length - 1, k + 1))}>▶</button>
        <label>{t("속도", "Speed")} <select className="in" value={speed} onChange={(e) => setSpeed(+e.target.value)}><option value={400}>0.5×</option><option value={150}>1×</option><option value={40}>4×</option></select></label>
        <button className="btn ghost" onClick={() => { setSeed(seed + 1); setK(0); }}>{t("다른 디스크", "Another disk")}</button>
      </div>
      <div className="learn">{phase === 1 ? t(`1단계: ${BLK}섹터 블록 단위로 빠르게 읽고, 오류가 나면 블록 전체를 '재시도 대상(주황)'으로 표시하고 건너뜁니다.`, "Phase 1: read 16-sector blocks; on error mark the block for retry (orange) and skip.")
        : t("2단계: 주황 구역만 섹터 하나씩 다시 읽어 실제 불량(빨강)만 남깁니다.", "Phase 2: retry orange areas sector by sector; only true bad sectors (red) remain.")}</div>
      <div className="dmap" style={{ gridTemplateColumns: "repeat(32, 1fr)" }}>{m.map((s, i) => <div key={i} title={`LBA ${i}: ${s}`} style={{ background: col[s], border: "1px solid var(--line)" }} />)}</div>
      <p className="mono" style={{ fontSize: 12 }}>{t("확보", "rescued")} {m.filter((x) => x === "+").length}/{SECT} · {t("재시도 대기", "pending")} {m.filter((x) => x === "-").length} · {t("불량", "bad")} {m.filter((x) => x === "B").length}</p>
      <Md src={t("실제 엔진에서는 **디스크 이미징** 화면이 같은 전략으로 실습 이미지를 복제하고 맵 파일을 남깁니다.", "In the real engine, **Disk Imaging** uses the same strategy and writes a map file.")} />
    </div>
  );
}
