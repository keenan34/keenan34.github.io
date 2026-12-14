// Anonymous usage events for the Will It Translate pages, stored in Supabase through the
// log_wit_event function (supabase/004_wit_analytics.sql). No cookies, names or IPs: a visitor
// is a random id kept in this browser, a session is one page load.
//
// Nothing is sent when:
// - the page isn't on keenanjajeh.com (local previews, screenshots, video recordings)
// - the visitor asks not to be tracked (Global Privacy Control or Do Not Track)
// - this browser was excluded from the dashboard ("Don't count my visits")

const API = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const OPT_OUT = "wit.notrack";

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function enabled() {
  if (!API || !KEY) return false;
  if (!/(^|\.)keenanjajeh\.com$/.test(location.hostname)) return false;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === "1") return false;
  return read(OPT_OUT) !== "1";
}

// A random v4 UUID. crypto.randomUUID needs a secure page and a recent browser, so fall back
// to getRandomValues where it is missing.
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function visitorId() {
  let id = read("wit.visitor");
  if (!id) {
    id = uuid();
    try { localStorage.setItem("wit.visitor", id); } catch { /* private mode: one visit, one id */ }
  }
  return id;
}

// Where the visit came from: ?utm_source= or ?ref= first (the LinkedIn post link uses it,
// since LinkedIn's app often hides the referrer), then the referring site.
function source() {
  const q = new URLSearchParams(location.search);
  const tagged = q.get("utm_source") || q.get("ref");
  if (tagged) return tagged.toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40) || null;
  let host = "";
  try { host = new URL(document.referrer).hostname; } catch { return "direct"; }
  if (!host) return "direct";
  if (/(^|\.)keenanjajeh\.com$/.test(host)) return "keenanjajeh.com";
  if (/linkedin\.com$|lnkd\.in$/.test(host)) return "linkedin";
  if (/google\./.test(host)) return "google";
  if (/(^|\.)(x|twitter|t)\.(com|co)$/.test(host)) return "x";
  if (/github\.com$/.test(host)) return "github";
  return host.replace(/^www\./, "").slice(0, 40);
}

function device() {
  if (matchMedia("(max-width: 639px)").matches) return "phone";
  if (matchMedia("(max-width: 1023px)").matches) return "tablet";
  return "desktop";
}

let state = null;

// Start a session for a page ("teams" or "writeup"); logs the view.
export function startTracking(page, detail) {
  if (state || !enabled()) return;
  state = { page, visitor: visitorId(), session: uuid(), source: source(), device: device(), shown: Date.now(), active: 0, since: Date.now() };
  send("view", detail);
  // Time on page counts only while the tab is visible; it's sent once, when the visitor leaves.
  document.addEventListener("visibilitychange", () => {
    if (!state) return;
    if (document.visibilityState === "hidden") {
      state.active += Date.now() - state.since;
      send("leave", null, Math.min(86400, Math.round(state.active / 1000)));
    } else {
      state.since = Date.now();
    }
  });
}

// Log one interaction, e.g. track("team", "IOW") or track("skill", "chase").
export function track(event, detail) {
  if (state) send(event, detail);
}

function send(event, detail = null, seconds = null) {
  const body = {
    p_visitor: state.visitor, p_session: state.session, p_page: state.page, p_event: event,
    p_detail: detail == null ? null : String(detail).slice(0, 80), p_seconds: seconds,
    p_source: event === "view" ? state.source : null, p_device: event === "view" ? state.device : null,
  };
  // keepalive lets the "leave" event finish even as the tab closes.
  fetch(`${API}/rest/v1/rpc/log_wit_event`, {
    method: "POST",
    keepalive: true,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => {});
}

// Logs each section the first time it scrolls into view.
export function watchSections(root, ids) {
  if (!state) return () => {};
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting && !seen.has(e.target.id)) {
        seen.add(e.target.id);
        track("section", e.target.id);
      }
    }
  // Long sections can span several screens. Count when the start enters view.
  }, { root, rootMargin: "0px 0px -24px 0px" });
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el) io.observe(el);
  }
  return () => io.disconnect();
}

// A short, readable name for a followed link, for the analytics dashboard.
export function linkName(a) {
  const u = new URL(a.href, location.href);
  if (u.hostname.endsWith("github.com")) return u.pathname.includes("prereg") ? "github-tag" : "github";
  if (u.pathname.endsWith(".csv")) return "forecast-csv";
  if (u.pathname.endsWith(".json")) return "manifest";
  if (u.pathname.startsWith("/will-it-translate/") && !u.pathname.includes("/teams")) return "writeup";
  if (/(^|\.)keenanjajeh\.com$/.test(u.hostname) && u.pathname === "/") return "home";
  return u.hostname.replace(/^www\./, "").slice(0, 40);
}
