/** 루페 (Loupe), the DFC cat. HackNyang family silhouette + brown inner ears + dark visor; DFC's own slate tabby coat,
 * loupe lens and evidence tag. Moods change only what the visor shows (docs/DESIGN.md). */
export type Mood = "idle" | "scan" | "found" | "lost" | "think";

const LIT = "#35D0BA", DIM = "#2A3A4C";

export function Cat({ mood = "idle", size, title, className = "cat" }: { mood?: Mood; size?: number; title?: string; className?: string }) {
  const lit = (i: number) => (mood === "found" ? LIT : mood === "lost" ? DIM : i === 1 ? LIT : DIM);
  return (
    <svg className={className} viewBox="0 0 128 112" width={size} height={size ? size * 0.875 : undefined} role="img" aria-label={title ?? "루페 (DFC cat)"}>
      {title && <title>{title}</title>}
      {/* evidence tag on a string from the right ear */}
      <path d="M116 10 Q123 20 120 30" fill="none" stroke="#C9D3DD" strokeWidth="1.6" />
      <g transform="rotate(14 121 38)">
        <rect x="113" y="29" width="16" height="20" rx="3" fill="#F2B233" />
        <circle cx="121" cy="33.5" r="1.9" fill="#0F1720" />
        <rect x="116" y="38" width="10" height="2" rx="1" fill="#0F1720" opacity=".55" />
        <rect x="116" y="42" width="7" height="2" rx="1" fill="#0F1720" opacity=".55" />
      </g>
      {/* head (family silhouette), slate tabby */}
      <path d="M10 6 L42 30 Q64 22 86 30 L118 6 Q124 40 118 60 Q122 104 64 106 Q6 104 10 60 Q4 40 10 6 Z" fill="#5B6B7C" />
      <path d="M18 16 L36 32 L20 42 Z" fill="#7A4A2E" />
      <path d="M110 16 L92 32 L108 42 Z" fill="#7A4A2E" />
      {/* forehead stripes = sector bands */}
      <path d="M55 27 Q57 36 59 41 L62 41 Q61 34 60 26 Z" fill="#3B4757" />
      <path d="M64 25 L64 43 L67 43 L68 25 Z" fill="#3B4757" />
      <path d="M73 26 Q71 34 70 41 L73 41 Q75 36 77 27 Z" fill="#3B4757" />
      <path d="M12 74 L24 72 L24 75 L13 78 Z M116 74 L104 72 L104 75 L115 78 Z" fill="#3B4757" />
      {/* visor */}
      <rect x="20" y="47" width="70" height="36" rx="12" fill="#0F1720" />
      {[0, 1, 2].map((i) => <rect key={i} x={30 + i * 13} y={59} width={9} height={12} rx={2} fill={lit(i)} />)}
      {mood === "scan" && <rect x="28" y="53" width="2.5" height="24" rx="1" fill={LIT} opacity=".9">
        <animate attributeName="x" values="28;68;28" dur="1.6s" repeatCount="indefinite" />
      </rect>}
      {/* loupe lens */}
      <circle cx="94" cy="65" r="19" fill="#0F1720" stroke="#C9D3DD" strokeWidth="4" />
      <circle cx="94" cy="65" r="15" fill="none" stroke="#22303F" strokeWidth="1" />
      {mood === "idle" && <><rect x="86" y="57" width="16" height="16" rx="3" fill={LIT} /><path d="M86 61 h16 M86 65 h16 M86 69 h16" stroke="#0F1720" strokeWidth="1" opacity=".35" /></>}
      {mood === "scan" && <rect x="86" y="57" width="16" height="16" rx="3" fill={LIT} opacity=".55"><animate attributeName="opacity" values=".25;.9;.25" dur="1.6s" repeatCount="indefinite" /></rect>}
      {mood === "found" && <path d="M86 65 L92 71 L103 58" fill="none" stroke={LIT} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />}
      {mood === "lost" && <path d="M88 59 L100 71 M100 59 L88 71" stroke="#FF8A8A" strokeWidth="4.5" strokeLinecap="round" />}
      {mood === "think" && <path d="M89 60 Q89 55 94.5 55 Q100 55 100 60 Q100 64 95 66 L95 69 M95 74 L95 74.5" fill="none" stroke="#F2B233" strokeWidth="4" strokeLinecap="round" />}
      <path d="M109 79 L118 90" stroke="#C9D3DD" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

/** Small mark for favicons/brand rows. */
export const catFavicon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 112"><path d="M10 6 L42 30 Q64 22 86 30 L118 6 Q124 40 118 60 Q122 104 64 106 Q6 104 10 60 Q4 40 10 6 Z" fill="#5B6B7C"/><path d="M18 16 L36 32 L20 42 Z M110 16 L92 32 L108 42 Z" fill="#7A4A2E"/><rect x="20" y="47" width="70" height="36" rx="12" fill="#0F1720"/><circle cx="94" cy="65" r="19" fill="#0F1720" stroke="#C9D3DD" stroke-width="4"/><rect x="86" y="57" width="16" height="16" rx="3" fill="#35D0BA"/><rect x="43" y="59" width="9" height="12" rx="2" fill="#35D0BA"/></svg>')}`;
