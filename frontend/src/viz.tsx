import { useEffect, useMemo, useRef, useState } from "react";
import { fmtBytes, useApi, useT } from "./lib";

const CLS_COLOR: Record<string, string> = { meta: "#7C8AA0", file: "#4C78B5", free: "#1A2633", A: "#1F9D55", B: "#8FB41F", C: "#D64545", D: "#7C8AA0", overwritten: "#D64545" };
export const CLASS_LABEL: Record<string, [string, string]> = {
  meta: ["파일시스템 구조", "FS structures"], file: ["사용 중 데이터", "Live data"], free: ["빈 공간", "Free"],
  A: ["삭제·복구 A", "Deleted A"], B: ["삭제·복구 B", "Deleted B"], C: ["삭제·덮어씀 C", "Deleted C"], D: ["삭제 D", "Deleted D"],
  overwritten: ["삭제 파일 위를 덮어쓴 블록", "Deleted, now overwritten"],
};

/** Partition layout bar: proportional, unallocated gaps hatched, current FS outlined. */
export function PartitionBar({ size, parts, bs, current, onPick, ghosts }: { size: number; parts: any[]; bs: number; current?: number | null;
  onPick?: (offset: number) => void; ghosts?: { start: number; len: number; label: string; ok: boolean }[] }) {
  const { t } = useT();
  const W = 1000;
  const segs = parts.filter((p) => p.length > 0 && !/Primary Table|GPT Header|Partition Table/i.test(p.desc) || p.allocated);
  return (
    <svg viewBox={`0 0 ${W} 64`} width="100%" height="64" role="img" aria-label={t("파티션 배치", "Partition layout")} style={{ display: "block" }}>
      <defs>
        <pattern id="hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#141E29" /><line x1="0" y1="0" x2="0" y2="6" stroke="#2A3A4C" strokeWidth="3" /></pattern>
        <pattern id="ghost" width="8" height="8" patternTransform="rotate(-45)" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="rgba(53,208,186,.12)" /><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(53,208,186,.5)" strokeWidth="2" /></pattern>
      </defs>
      <rect x="0" y="8" width={W} height="40" rx="6" fill="url(#hatch)" />
      {segs.map((p) => {
        const x = (p.start * bs / size) * W, w = Math.max(3, (p.length * bs / size) * W);
        const on = current != null && p.offset === current;
        return <g key={p.addr} style={{ cursor: p.allocated && onPick ? "pointer" : "default" }} onClick={() => p.allocated && onPick?.(p.offset)}>
          <title>{`${p.desc} · LBA ${p.start} · ${fmtBytes(p.length * bs)}`}</title>
          {p.allocated && <rect x={x} y={8} width={w} height={40} rx={4} fill={on ? "#2D4A6E" : "#243B57"} stroke={on ? "#F2B233" : "#3A5577"} strokeWidth={on ? 2.5 : 1} />}
          {p.allocated && w > 70 && <text x={x + 8} y={33} fontSize="13" fill="#DCE4EC" fontFamily="var(--font-ui)" fontWeight="600">{p.desc.replace(/\s*\(0x..\)/, "")}</text>}
          <text x={x + 2} y={62} fontSize="10" fill="#93A1B1" fontFamily="var(--font-mono)">{p.start}</text>
        </g>;
      })}
      {ghosts?.map((g, i) => { const x = (g.start * 512 / size) * W, w = Math.max(4, (g.len * 512 / size) * W); return <g key={i}>
        <rect x={x} y={4} width={w} height={48} rx={5} fill="url(#ghost)" stroke={g.ok ? "#35D0BA" : "#FF8A8A"} strokeDasharray="5 3" strokeWidth="2" />
        <text x={x + 6} y={20} fontSize="12" fill={g.ok ? "#35D0BA" : "#FF8A8A"} fontWeight="700">{g.label}</text></g>; })}
    </svg>
  );
}

/** Block allocation map from /blockmap — canvas, hover loupe, highlighted runs. */
export function BlockMap({ map, highlight, cols = 64, onCell, height }: { map: any; highlight?: number[][] | null; cols?: number;
  onCell?: (firstBlock: number, lastBlock: number) => void; height?: number }) {
  const { t } = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(800);
  const [hover, setHover] = useState<{ i: number; x: number; y: number } | null>(null);
  const n = map.cells.length;
  const rows = Math.ceil(n / cols);
  const cell = Math.max(2, Math.floor((w - 2) / cols));
  const H = height ?? rows * cell + 2;
  const hl = useMemo(() => {
    const s = new Set<number>();
    for (const [a, l] of highlight ?? []) for (let b = a - map.first_block; b < a - map.first_block + l; b++) s.add(Math.floor(b / map.blocks_per_cell));
    return s;
  }, [highlight, map]);
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = devicePixelRatio || 1;
    c.width = cols * cell * dpr; c.height = rows * cell * dpr;
    const g = c.getContext("2d")!; g.scale(dpr, dpr);
    g.clearRect(0, 0, cols * cell, rows * cell);
    const cls = map.classes as string[];
    map.cells.forEach((v: number[], i: number) => {
      const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
      const del = ["A", "B", "C", "D"].map((k) => [k, v[cls.indexOf(k)]] as [string, number]).filter((e) => e[1] > 0).sort((a, b) => b[1] - a[1]);
      const ow = v[cls.indexOf("overwritten")];
      let col = CLS_COLOR.free;
      if (del.length) col = CLS_COLOR[del[0][0]];
      else { const k = ["file", "meta", "free"].sort((a, b) => v[cls.indexOf(b)] - v[cls.indexOf(a)])[0]; col = CLS_COLOR[k]; }
      g.fillStyle = col;
      const pad = cell > 7 ? 1 : 0.5;
      g.fillRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2);
      if (!del.length && v[cls.indexOf("file")] > 0 && v[cls.indexOf("free")] > 0) {  // partially used cell: show fill level
        const f = v[cls.indexOf("free")] / v.reduce((s, z) => s + z, 0);
        g.fillStyle = "rgba(10,16,24,.55)"; g.fillRect(x + pad, y + pad, cell - pad * 2, (cell - pad * 2) * f);
      }
      if (ow) { g.strokeStyle = "#FF8A8A"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 1, y + cell - 1); g.lineTo(x + cell - 1, y + 1); g.stroke(); }
      if (hl.has(i)) { g.strokeStyle = "#F2B233"; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, cell - 2, cell - 2); }
    });
  }, [map, cell, cols, rows, hl]);
  const cellAt = (e: React.MouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const cx = Math.floor((e.clientX - r.left) * cols / r.width);
    const cy = Math.floor((e.clientY - r.top) * rows / r.height);
    const i = cy * cols + cx;
    return cx >= 0 && cx < cols && i >= 0 && i < n ? i : null;
  };
  const hv = hover ? map.cells[hover.i] : null;
  const range = (i: number) => [map.first_block + i * map.blocks_per_cell, Math.min(map.first_block + map.block_count - 1, map.first_block + (i + 1) * map.blocks_per_cell - 1)];
  return (
    <div ref={wrap} style={{ position: "relative" }}>
      <canvas ref={ref} style={{ width: cols * cell, maxWidth: "100%", height: Math.min(H, rows * cell), display: "block", cursor: onCell ? "pointer" : "crosshair" }}
        role="img" aria-label={t("블록 할당 맵", "Block allocation map")}
        onMouseMove={(e) => { const i = cellAt(e); setHover(i === null ? null : { i, x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY }); }}
        onMouseLeave={() => setHover(null)} onClick={(e) => { const i = cellAt(e); if (i !== null) { const [a, b] = range(i); onCell?.(a, b); } }} />
      {hover && hv && <div style={{ position: "absolute", left: Math.min(hover.x + 16, Math.max(0, w - 230)), top: hover.y + 16, width: 220, pointerEvents: "none", zIndex: 3,
        background: "#0F1720", border: "1px solid #2A3A4C", borderRadius: 12, padding: "10px 12px", boxShadow: "0 12px 30px rgba(0,0,0,.5)", fontSize: 12 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
          <svg width="22" height="22" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" fill="none" stroke="#C9D3DD" strokeWidth="2.5" /><path d="M17 17l5 5" stroke="#C9D3DD" strokeWidth="2.5" strokeLinecap="round" /></svg>
          <b className="mono" style={{ color: "#fff" }}>{t("블록", "blocks")} {range(hover.i)[0]}–{range(hover.i)[1]}</b></div>
        {(map.classes as string[]).map((k, j) => hv[j] > 0 && <div key={k} style={{ display: "flex", alignItems: "center", gap: 6, color: "#DCE4EC" }}>
          <i style={{ width: 10, height: 10, borderRadius: 2, background: CLS_COLOR[k], display: "inline-block" }} />{t(...CLASS_LABEL[k])}<span style={{ marginLeft: "auto" }} className="mono">{hv[j]}</span></div>)}
        <div style={{ color: "#93A1B1", marginTop: 4 }}>{fmtBytes(map.block_size * map.blocks_per_cell)} / {t("칸", "cell")}</div>
      </div>}
    </div>
  );
}

export function MapLegend({ map }: { map: any }) {
  const { t } = useT();
  const tot = (map.classes as string[]).map((_, j) => map.cells.reduce((s: number, c: number[]) => s + c[j], 0));
  return <div className="row small" style={{ gap: 14, marginTop: 10 }}>
    {(map.classes as string[]).map((k, j) => (tot[j] > 0 || ["meta", "file", "free"].includes(k)) && <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <i style={{ width: 11, height: 11, borderRadius: 3, background: CLS_COLOR[k], display: "inline-block", border: k === "free" ? "1px solid #3A4B5E" : 0,
        backgroundImage: k === "overwritten" ? "linear-gradient(135deg, transparent 45%, #FF8A8A 45% 55%, transparent 55%)" : undefined }} />
      {t(...CLASS_LABEL[k])} <span className="mono" style={{ opacity: .75 }}>{tot[j].toLocaleString()}</span></span>)}
  </div>;
}

const MAPCOL: Record<string, string> = { "+": "#1F9D55", "?": "#2A3A4C", "-": "#E07B2E", B: "#D64545" };
/** Imaging rescue map: bytes proportional, tiny bad areas get a minimum visible width. */
export function SectorMap({ map, size }: { map: [number, number, string][]; size: number }) {
  const { t } = useT();
  return <div>
    <div style={{ display: "flex", height: 30, borderRadius: 6, overflow: "hidden", background: "#1A2633" }} role="img" aria-label={t("섹터 맵", "sector map")}>
      {map.map(([a, b, s], i) => <div key={i} title={`${a}–${b} ${s}`} style={{ background: MAPCOL[s], flexGrow: (b - a) / size, minWidth: s === "+" ? 0 : 4 }} />)}
    </div>
    <div className="row small" style={{ marginTop: 8, gap: 14 }}>
      {[["+", t("읽음", "read")], ["-", t("재시도 대기", "pending retry")], ["B", t("불량 섹터", "bad sector")], ["?", t("미시도", "untried")]].map(([k, l]) =>
        <span key={k} style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><i style={{ width: 11, height: 11, borderRadius: 3, background: MAPCOL[k], display: "inline-block" }} />{l}</span>)}
    </div>
  </div>;
}

/** Hex rows with structure-template fields; hovering a byte or a field highlights both. */
export function HexView({ hex, offset, fields = [], hover, setHover, changed }: { hex: string; offset: number; fields?: any[]; hover?: any;
  setHover?: (f: any) => void; changed?: Set<number> }) {
  const bytes = useMemo(() => (hex.match(/../g) ?? []).map((x) => parseInt(x, 16)), [hex]);
  const fieldOf = (abs: number) => fields.find((f) => abs >= f.offset && abs < f.offset + f.size);
  return <div className="hexv" onMouseLeave={() => setHover?.(null)}>
    {Array.from({ length: Math.ceil(bytes.length / 16) }, (_, r) => <div className="r" key={r}>
      <span className="o">{(offset + r * 16).toString(16).padStart(8, "0")}</span>
      {bytes.slice(r * 16, r * 16 + 16).map((b, i) => {
        const abs = offset + r * 16 + i; const f = fieldOf(abs);
        return <span key={i} className={`b ${i === 7 ? "g" : ""} ${b === 0 ? "z" : ""} ${f ? "f" : ""} ${hover && f === hover ? "h" : ""} ${changed?.has(abs) ? "chg" : ""}`}
          onMouseEnter={() => setHover?.(f ?? null)}>{b.toString(16).padStart(2, "0")}</span>;
      })}
      <span className="a">{bytes.slice(r * 16, r * 16 + 16).map((b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : "·")).join("")}</span>
    </div>)}
  </div>;
}

/** Recoverability meter: share of a deleted file's blocks that are still free vs reallocated. */
export function RecoverMeter({ blocks, reallocated, grade }: { blocks: number; reallocated: number; grade: string }) {
  const free = Math.max(0, blocks - reallocated);
  if (!blocks) return <div className="meter" title="no block info"><i style={{ width: "100%", background: "repeating-linear-gradient(45deg, var(--gD) 0 4px, transparent 4px 8px)" }} /></div>;
  return <div className="meter" title={`${free}/${blocks}`}><i style={{ width: `${(free / blocks) * 100}%`, background: `var(--g${grade})` }} /><i style={{ width: `${(reallocated / blocks) * 100}%`, background: "var(--gC)", opacity: .55 }} /></div>;
}

/** Block map of one file system. Small or mostly empty volumes are zoomed to the allocated extent by default,
 * otherwise their data collapses into a few cells. */
export function useBlockMap(evId: number | null, off: number | null | undefined, cells = 1024) {
  const [zoom, setZoom] = useState(true);
  const base = evId && off != null ? `/api/evidence/${evId}/blockmap?offset=${off}&cells=${cells}` : null;
  const full = useApi<any>(base, [base]);
  const ue = full.data?.used_end ?? 0, bc = full.data?.fs_block_count ?? full.data?.block_count ?? 0;
  const canZoom = !!full.data && ue > 0 && ue < bc * 0.6;
  const end = canZoom ? Math.min(bc, Math.ceil(ue * 1.04) + 1) : 0;
  const z = useApi<any>(base && canZoom && zoom ? `${base}&start=0&end=${end}` : null, [base, canZoom, zoom, end]);
  const data = canZoom && zoom ? z.data ?? full.data : full.data;
  return { data, loading: full.loading || z.loading, error: full.error ?? z.error, canZoom, zoom, setZoom,
    zoomed: canZoom && zoom && !!z.data };
}

export function ZoomToggle({ m }: { m: ReturnType<typeof useBlockMap> }) {
  const { t } = useT();
  if (!m.canZoom) return null;
  return <button className="chip" onClick={() => m.setZoom(!m.zoom)} title={t("할당된 영역이 볼륨 앞부분에 몰려 있습니다", "Allocation ends early in the volume")}>
    {m.zoom ? t(`사용 구간 확대 중 · 전체 ${((m.data?.used_end ?? 0) / (m.data?.fs_block_count || 1) * 100).toFixed(1)}%`, `Zoomed to used extent · ${((m.data?.used_end ?? 0) / (m.data?.fs_block_count || 1) * 100).toFixed(1)}% of volume`)
      : t("사용 구간 확대", "Zoom to used extent")}</button>;
}
