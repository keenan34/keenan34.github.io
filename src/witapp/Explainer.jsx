import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { RotateCcw } from "lucide-react";
import useWidth from "./useWidth.js";
import { AAA, C, MED, P10, P90, TRIALS, linear, pct } from "./data.js";

const STEP_MS = 2200;

// "How to read a row", animated: one real hitter's row is built up one piece at a time,
// with a single short caption per step. It plays when it scrolls into view.
export default function Explainer({ h, metric }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.6 });
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const [box, width] = useWidth(600);

  useEffect(() => {
    if (!seen) return;
    setStep(1);
    const timers = [2, 3, 4, 5].map((s, i) => setTimeout(() => setStep(s), STEP_MS * (i + 1)));
    return () => timers.forEach(clearTimeout);
  }, [seen, run, h.id, metric.key]);

  const v = h.m[metric.key];
  const vals = [v[AAA], v[P10], v[P90], metric.leagueMLB];
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.18;
  const x = linear([lo - pad, hi + pad], [24, width - 24]);
  const Y = 58;
  const ax = x(v[AAA]), mx = x(v[MED]), avg = x(metric.leagueMLB);
  const near = Math.abs(ax - mx) < 165; // centered labels would overlap
  const skill = metric.label.toLowerCase();
  const captions = [
    "",
    <>In 2026 Triple-A, <b>{h.name}</b> had a {skill} of <Em c={C.aaa}>{pct(v[AAA])}</Em>.</>,
    <>Moving up to MLB, the forecast for 2027 is <Em c={C.mlb}>{pct(v[MED])}</Em>.</>,
    <>He'll most likely land between <Em c={C.mlb}>{pct(v[P10])}</Em> and <Em c={C.mlb}>{pct(v[P90])}</Em>.</>,
    <>The MLB average is <Em c={C.ink}>{pct(metric.leagueMLB)}</Em>. {metric.higherIsBetter ? "Higher" : "Lower"} is better.</>,
    <>Every row in the chart below works like this.</>,
  ];

  return (
    <div ref={ref} className="rounded-[var(--radius-ui)] border border-edge bg-surface/60 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-mist">How to read the chart</p>
        <button type="button" onClick={() => { setStep(0); setRun((r) => r + 1); }}
          className="inline-flex items-center gap-1.5 text-sm text-mist hover:text-ink" aria-label="Replay the explanation">
          <RotateCcw size={14} aria-hidden="true" /> Replay
        </button>
      </div>
      <div ref={box}>
        <svg width={width} height={near ? 118 : 100} className="block" role="img"
          aria-label={`${h.name}: 2026 Triple-A ${skill} ${pct(v[AAA])}, 2027 MLB forecast ${pct(v[MED])}, likely range ${pct(v[P10])} to ${pct(v[P90])}, MLB average ${pct(metric.leagueMLB)}.`}>
          {step >= 4 && (
            <motion.line x1={avg} x2={avg} y1={18} y2={88} stroke={C.ink} strokeOpacity={0.7} strokeDasharray="5 4"
              initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6 }} />
          )}
          {step >= 4 && (
            <motion.text x={avg} y={12} fill={C.ink} fontSize="12" textAnchor="middle"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}>MLB average</motion.text>
          )}
          {step >= 3 && (
            <motion.rect y={Y - 7} height={14} rx={7} fill={C.mlb} fillOpacity={0.3}
              initial={{ x: mx, width: 0 }} animate={{ x: x(v[P10]), width: x(v[P90]) - x(v[P10]) }}
              transition={{ duration: 0.8, ease: "easeOut" }} />
          )}
          {step >= 2 && (
            <motion.line y1={Y} y2={Y} stroke={C.mist} strokeWidth={2} strokeOpacity={0.7}
              initial={{ x1: ax, x2: ax }} animate={{ x1: ax, x2: mx }} transition={{ duration: 1, ease: "easeInOut" }} />
          )}
          {step >= 1 && (
            <motion.circle cy={Y} cx={ax} r={8} fill={C.night} stroke={C.aaa} strokeWidth={3}
              initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 15 }} />
          )}
          {step >= 2 && (
            <motion.circle cy={Y} r={9} fill={C.mlb} stroke={C.surface} strokeWidth={3}
              initial={{ cx: ax }} animate={{ cx: mx }} transition={{ duration: 1, ease: "easeInOut" }} />
          )}
          {/* Labels stay once their piece is drawn, so the finished picture explains itself. */}
          {/* Two dots too close for side-by-side labels get stacked ones instead. */}
          {step >= 1 && (
            <Label x={ax} y={Y + 30} width={width} color={C.aaa} text={`2026 Triple-A ${pct(v[AAA])}`} />
          )}
          {step >= 2 && (
            <Label x={mx} y={near ? Y + 48 : Y + 30} width={width} color={C.mlb}
              text={`2027 forecast ${pct(v[MED])}`} delay={0.8} />
          )}
          {step >= 3 && (
            <Label x={(x(v[P10]) + x(v[P90])) / 2} y={Y - 14} width={width} color={C.mist} text="likely range" delay={0.6} />
          )}
        </svg>
      </div>
      <div className="min-h-[3.5rem] sm:min-h-[2.25rem]" aria-live="polite">
        <AnimatePresence mode="wait">
          <motion.p key={`${step}-${h.id}-${metric.key}`} className="text-lg leading-snug text-ink"
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
            {captions[step]}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((s) => (
          <span key={s} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${step >= s ? "bg-mist" : "bg-edge"}`} />
        ))}
      </div>
      <p className="sr-only">Based on {v[TRIALS]} {metric.trials} in Triple-A.</p>
    </div>
  );
}

// Centered on its mark, but nudged so it never runs off either edge.
function Label({ x, y, width, color, text, delay = 0 }) {
  const half = (text.length * 7.4) / 2;
  const cx = Math.max(4 + half, Math.min(width - 4 - half, x));
  return (
    <motion.text x={cx} y={y} fill={color} fontSize="13" fontWeight="600" textAnchor="middle"
      stroke={C.surface} strokeWidth={5} paintOrder="stroke" strokeLinejoin="round"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay }}>
      {text}
    </motion.text>
  );
}

function Em({ c, children }) {
  return <b style={{ color: c === C.ink ? undefined : c }} className="font-bold">{children}</b>;
}
