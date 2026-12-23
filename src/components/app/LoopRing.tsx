"use client";

import { shortAddress } from "@/config/brand";

/* The giving loop on a ring: each member gives to the next one clockwise. Arrows draw in order (CSS, still under reduced motion). */
export function LoopRing({ loop, me = "" }: { loop: string[]; me?: string }) {
  const n = loop.length;
  if (n < 2) return null;
  const R = 120;
  const C = 160;
  const pts = loop.map((_, i) => {
    const a = (2 * Math.PI * i) / n - Math.PI / 2;
    return { x: C + R * Math.cos(a), y: C + R * Math.sin(a) };
  });
  return (
    <svg viewBox="0 0 320 320" className="sl-loop mx-auto w-full max-w-[340px]" role="img" aria-label={`Giving loop of ${n} members`}>
      <circle cx={C} cy={C} r={R} fill="none" stroke="#28365E" strokeWidth="1" strokeDasharray="3 5" />
      {pts.map((p, i) => {
        const q = pts[(i + 1) % n];
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2;
        const cx = C + (mx - C) * 1.18;
        const cy = C + (my - C) * 1.18;
        return <path key={`a${i}`} d={`M${p.x} ${p.y} Q${cx} ${cy} ${q.x} ${q.y}`} fill="none" stroke="#FAD17A" strokeWidth="1.6" pathLength={1} style={{ ["--i" as string]: i }} markerEnd="url(#sl-arrow)" />;
      })}
      <defs>
        <marker id="sl-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#FAD17A" />
        </marker>
      </defs>
      {pts.map((p, i) => (
        <g key={`n${i}`}>
          <circle cx={p.x} cy={p.y} r={n > 16 ? 5 : 8} fill={loop[i].toLowerCase() === me ? "#FAD17A" : "#4C7CB9"} />
          {n <= 12 ? (
            <text x={C + (p.x - C) * 1.2} y={C + (p.y - C) * 1.2 + 3} textAnchor="middle" fontSize="9" fontFamily="ui-monospace, Menlo, monospace" fill="#A8B3C2">
              {shortAddress(loop[i], 4, 3)}
            </text>
          ) : null}
        </g>
      ))}
    </svg>
  );
}
