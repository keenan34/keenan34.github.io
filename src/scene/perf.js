// Load timings for diagnosing slow starts. Shown only when the URL has ?perf.
const on = new URLSearchParams(location.search).has("perf");
const lines = [];
let box;

export function perf(label, detail = "") {
  if (!on) return;
  lines.push(`${Math.round(performance.now())} ms  ${label}${detail ? `  (${detail})` : ""}`);
  if (!box) {
    box = document.createElement("pre");
    box.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;margin:0;padding:8px 10px;"
      + "background:#000c;color:#fff;font:12px/1.5 monospace;border-radius:6px;user-select:text";
    document.body.append(box);
  }
  box.textContent = `${navigator.userAgent.match(/(Firefox|Chrome|Safari)\/[\d.]+/)?.[0] ?? ""}\n${lines.join("\n")}`;
}
