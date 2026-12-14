// Data helpers for the "pick your team" page. The JSON comes from `wit export-app` and holds
// the registered prereg-2027-all forecast; nothing here changes a number, only formats it.

export const DATA_URL = "/will-it-translate/teams/teams.json";

// Chart colors: the write-up's site theme (validated against the night background).
// Orange is the 2026 Triple-A rate, blue the 2027 MLB projection, as in the write-up.
export const C = {
  aaa: "#d95926",
  mlb: "#3987e5",
  ink: "#e8edf2",
  mist: "#94a3b8",
  edge: "#2a3444",
  night: "#0b0f19",
  surface: "#121925",
};

// Value positions inside each hitter's metric array (see `values` in the JSON).
export const TRIALS = 0, AAA = 1, MED = 2, P10 = 3, P90 = 4;

// Plain-English definitions for someone who has never seen these stats.
export const SKILLS = {
  k_pct: {
    short: "Strikeouts",
    trials: "plate appearances",
    what: "How often his turn at bat ends in a strikeout.",
  },
  bb_pct: {
    short: "Walks",
    trials: "plate appearances",
    what: "How often his turn at bat ends in a walk (four balls). Intentional walks don't count.",
  },
  chase: {
    short: "Chase",
    trials: "pitches outside the strike zone",
    what: "How often he swings at pitches outside the strike zone.",
  },
  z_contact: {
    short: "Contact",
    trials: "swings at strikes",
    what: "When he swings at a pitch in the strike zone, how often he hits it (fair or foul) instead of missing.",
  },
  hard_hit: {
    short: "Hard-hit",
    trials: "balls in play",
    what: "How often a ball he puts in play comes off the bat at 95 mph or faster.",
  },
  barrel: {
    short: "Barrels",
    trials: "balls in play",
    what: "How often he hits the ball at the ideal speed and angle, the kind of contact that usually becomes an extra-base hit or a home run.",
  },
};


export const pct = (x, d = 1) => (x == null ? "–" : `${(100 * x).toFixed(d)}%`);
export const pts = (x) => `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(100 * x).toFixed(1)} pts`;

export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

export function linear([d0, d1], [r0, r1]) {
  const s = (x) => r0 + ((x - d0) / (d1 - d0)) * (r1 - r0);
  s.domain = [d0, d1];
  s.ticks = (n = 5) => niceTicks(d0, d1, n);
  return s;
}

export function niceTicks(lo, hi, n) {
  const raw = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-12; t += step) out.push(+t.toFixed(10));
  return out;
}

// A fixed x range per skill, shared by every team, so switching teams never rescales the axis.
// The x range for one team: just wide enough for its hitters, its averages and any real MLB
// results with a solid sample, so the chart has no dead space. A lone tiny sample can fall
// outside it; the chart pins that mark to the edge.
export function teamDomain(rows, metric) {
  const vals = [metric.leagueAAA, metric.leagueMLB];
  for (const h of rows) {
    const v = h.m[metric.key];
    vals.push(v[P10], v[P90]);
    if (v[AAA] != null && v[TRIALS] >= 50) vals.push(v[AAA]);
    const mlb = h.mlb?.m[metric.key];
    if (mlb && mlb[0] >= 50 && mlb[1] != null) vals.push(mlb[1]);
  }
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.05;
  return [Math.max(0, lo - pad), Math.min(1, hi + pad)];
}

export function metricDomains(data) {
  const out = {};
  for (const m of data.metrics) {
    const vals = [];
    for (const h of data.hitters) {
      const v = h.m[m.key];
      vals.push(v[P10], v[P90]);
      if (v[AAA] != null && v[TRIALS] >= 50) vals.push(v[AAA]);
    }
    vals.sort((a, b) => a - b);
    let lo = quantile(vals, 0.01), hi = quantile(vals, 0.99);
    const pad = (hi - lo) * 0.04;
    lo = Math.max(0, lo - pad);
    hi = Math.min(1, hi + pad);
    out[m.key] = [lo, hi];
  }
  return out;
}

// Gaussian kernel density of every hitter's projected rate, for the "where he sits" strips.
export function density(values, [lo, hi], n = 96) {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = sorted.reduce((s, v) => s + v, 0) / sorted.length;
  const sd = Math.sqrt(sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / sorted.length);
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  const bw = 0.9 * Math.min(sd, iqr / 1.34) * sorted.length ** -0.2;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const x = lo + ((hi - lo) * i) / (n - 1);
    let y = 0;
    for (const v of sorted) y += Math.exp(-0.5 * ((x - v) / bw) ** 2);
    pts.push([x, y / (sorted.length * bw * Math.sqrt(2 * Math.PI))]);
  }
  return pts;
}

// Share of all hitters this projection beats, with the skill's good direction.
export function betterThan(all, value, higherIsBetter) {
  let n = 0;
  for (const v of all) if (higherIsBetter ? v < value : v > value) n++;
  return n / all.length;
}

export const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// "#CLT/chase/680757" -> { team, metric, player }
export function readHash() {
  const [team, metric, player] = decodeURIComponent(location.hash.slice(1)).split("/");
  return { team: team || null, metric: metric || null, player: player ? Number(player) : null };
}

export function writeHash({ team, metric, player }) {
  const parts = [team, metric, player].filter((p) => p != null && p !== "");
  history.replaceState(null, "", `#${parts.join("/")}`);
}

export const MIN_TRIPLE_A_PA = 50;

// Leave room for the plot on phones while keeping compound surnames together.
export function mobileName(name) {
  const compact = name.replace(/^(\S)\S*\s+/, "$1. ");
  return compact.length > 13 ? compact.slice(0, 12) + "…" : compact;
}
