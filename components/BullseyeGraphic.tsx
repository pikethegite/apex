"use client";
import { useState } from "react";
import type { Bullseye } from "@/lib/analysis";

/** Concentric target: outer ring = first milestones, centre = final goal. Achieved rings glow lime. */
export function BullseyeGraphic({ be, size = 360, compact }: { be: Bullseye; size?: number; compact?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const ms = be.ring; const n = ms.length; const c = size / 2;
  const radii = ms.map((_, i) => c - 6 - (i * (c - 6 - size * 0.12)) / Math.max(1, n - 1));
  return <div className="relative inline-block" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <defs><radialGradient id="bg"><stop offset="0" stopColor="rgba(198,255,61,.25)" /><stop offset="1" stopColor="rgba(198,255,61,0)" /></radialGradient></defs>
      <circle cx={c} cy={c} r={c} fill="url(#bg)" />
      {ms.map((m, i) => {
        const r = radii[i]; const circ = 2 * Math.PI * r; const isGoal = i === n - 1;
        return <g key={m.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ cursor: "pointer" }}>
          <circle cx={c} cy={c} r={r} fill={isGoal ? (be.percent >= 100 ? "var(--color-lime)" : "var(--color-panel2)") : "none"} stroke="var(--color-line)" strokeWidth={compact ? 3 : 5} />
          {!isGoal && <circle cx={c} cy={c} r={r} fill="none" stroke="var(--color-lime)" strokeWidth={compact ? 3 : 5} strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ * (1 - m.progress)} transform={`rotate(-90 ${c} ${c})`} opacity={m.done ? 1 : 0.55} style={{ transition: "stroke-dashoffset 1s" }} />}
          {!compact && !isGoal && <circle cx={c} cy={c - r} r={6} fill={m.done ? "var(--color-lime)" : hover === i ? "var(--color-ink)" : "var(--color-line)"} />}
        </g>;
      })}
    </svg>
    <div className="absolute inset-0 grid place-items-center pointer-events-none text-center">
      <div>{hover !== null && !compact ? <><div className="text-sm font-bold max-w-[50%] mx-auto">{ms[hover].label}</div><div className="text-xs text-mute">{ms[hover].detail}</div></>
        : <><div className={compact ? "text-3xl font-black" : "text-5xl font-black"}>{be.percent}%</div><div className="text-[10px] uppercase tracking-widest text-mute">to target</div></>}</div>
    </div>
  </div>;
}
