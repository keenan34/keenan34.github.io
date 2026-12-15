// Data helpers for the /blue-demons-value/ page. The JSON comes from
// tools/bigeast/fetch_bigeast.py, which computes every number; this file only formats.

export const DATA_URL = "/blue-demons-value/data.json";

export const LEAGUES = { mens: "Men's", womens: "Women's" };

export const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
export const num = (x, d = 1) => x.toFixed(d);
export const signed = (x, d = 1) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d)}`;
export const int = (x) => Math.round(x).toLocaleString("en-US");
export const money = (x) => x.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function ordinal(n) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th";
  return `${n}${s}`;
}

export function dateLabel(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

// "Gina Davorija" -> "G. Davorija", for narrow screens and chart labels.
export function shortName(name) {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first[0]}. ${rest.join(" ")}` : name;
}

export function lastName(name) {
  return name.split(" ").slice(1).join(" ") || name;
}

// Round tick steps (1, 2, 5 x 10^n) in about `count` steps, widened outward so the first and
// last ticks enclose [lo, hi]; charts use them as the axis domain.
export function ticks(lo, hi, count = 5) {
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => raw <= s);
  const out = [];
  for (let v = Math.floor(lo / step) * step; v < hi + step - 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}
