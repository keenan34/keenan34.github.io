import { useEffect, useRef, useState } from "react";
import { animate, motion, useInView } from "framer-motion";
import { Check, Download, Lock } from "lucide-react";
import { C } from "./data.js";

const COVERAGE = 82; // % of real 2025-26 MLB results inside the 80% ranges (validation)
const link = "text-ink underline decoration-mist underline-offset-4 hover:decoration-ink";

// "Can you trust it?" as pictures: what it's built on, how often the ranges were right,
// what it beat, and proof it was locked in before the season.
export default function Proof({ metrics, sha }) {
  return (
    <section className="wit-defer mt-20" aria-labelledby="proof">
      <h2 id="proof" className="wit-title text-[clamp(2rem,5vw,2.75rem)] text-ink">Can you trust it?</h2>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <Card title="Built on">
          <div className="grid grid-cols-3 gap-3">
            <Counter to={5.6} decimals={1} suffix="M" label="pitches" />
            <Counter to={565} label="hitters" />
            <Counter to={30} label="teams" />
          </div>
          <p className="mt-3 text-sm text-mist">Every Triple-A and MLB pitch, 2023 to 2026.</p>
        </Card>

        <Card title="Tested on what really happened">
          <DotGrid filled={COVERAGE} />
          <p className="mt-3 text-sm text-mist">
            <span className="font-semibold text-ink">{COVERAGE} of 100</span> real MLB results landed inside the forecast range. The goal was 80.
          </p>
        </Card>

        <Card title="Beat the standard forecasts">
          <ul className="flex flex-wrap gap-2">
            {metrics.map((m, i) => (
              <motion.li key={m.key} className="inline-flex items-center gap-1.5 rounded-[var(--radius-ui)] border border-edge px-2.5 py-1.5 text-sm text-ink"
                initial={{ opacity: 0, y: 8 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                transition={{ delay: 0.12 * i }}>
                <Check size={15} color={C.mlb} aria-hidden="true" /> {m.label}
              </motion.li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-mist">More accurate on all 6 skills, forecasting 2025 and 2026.</p>
        </Card>

        <Card title="Locked in before the season">
          <motion.div className="flex items-center gap-3"
            initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }}>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-edge">
              <Lock size={20} color={C.ink} aria-hidden="true" />
            </span>
            <p className="text-ink">Saved publicly in December 2026. Scored after the 2027 season, good or bad.</p>
          </motion.div>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a className={`inline-flex items-center gap-1 ${link}`} href="/will-it-translate/prereg_2027_all/aaa_2027.csv">
              <Download size={14} aria-hidden="true" /> Forecast file
            </a>
            <a className={link} href="https://github.com/keenan34/will-it-translate/tree/prereg-2027-all">Proof on GitHub</a>
          </p>
          <p className="mt-2 break-all text-xs text-mist">Fingerprint {sha.slice(0, 16)}…</p>
        </Card>
      </div>
    </section>
  );
}

function Card({ title, children }) {
  return (
    <motion.div className="flex flex-col rounded-[var(--radius-ui)] border border-edge bg-surface p-5"
      initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.5 }}>
      <h3 className="mb-4 font-semibold text-mist">{title}</h3>
      {children}
    </motion.div>
  );
}

function Counter({ to, decimals = 0, suffix = "", label }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true });
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!seen) return;
    const c = animate(0, to, { duration: 1.4, ease: "easeOut", onUpdate: setValue });
    return () => c.stop();
  }, [seen, to]);
  return (
    <div ref={ref}>
      <p className="wit-title wit-num text-4xl text-ink">{value.toFixed(decimals)}{suffix}</p>
      <p className="text-sm text-mist">{label}</p>
    </div>
  );
}

// 100 dots, one per forecast range: filled when the real result landed inside it.
function DotGrid({ filled }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  return (
    <svg ref={ref} viewBox="0 0 200 40" className="block w-full max-w-[420px]" role="img"
      aria-label={`${filled} of 100 dots filled: results inside the range`}>
      {Array.from({ length: 100 }, (_, i) => {
        const cx = 4 + (i % 25) * 8, cy = 4 + Math.floor(i / 25) * 10;
        const hit = i < filled;
        return (
          <motion.circle key={i} cx={cx} cy={cy} r={3}
            fill={hit ? C.mlb : "transparent"} stroke={hit ? C.mlb : C.mist} strokeOpacity={hit ? 1 : 0.6} strokeWidth={1}
            initial={{ opacity: 0, scale: 0 }} animate={seen ? { opacity: 1, scale: 1 } : {}}
            transition={{ delay: i * 0.012, type: "spring", stiffness: 400, damping: 20 }} />
        );
      })}
    </svg>
  );
}
