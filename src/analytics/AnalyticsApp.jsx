import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { OPT_OUT } from "../witapp/track.js";

// Private dashboard for the Will It Translate pages: who came, from where, and what they did.
// Everything is computed by wit_stats() in Supabase, which only the owner can call
// (supabase/004_wit_analytics.sql).

const RANGES = [[7, "7 days"], [30, "30 days"], [90, "90 days"], [3650, "All time"]];
const BLUE = "#3987e5", EDGE = "#2a3444", MIST = "#94a3b8";
const control = "rounded-[var(--radius-ui)] border border-edge bg-surface text-ink";

const EVENT_NAMES = {
  team: "Switched team", skill: "Switched skill", mode: "Changed view", profile: "Opened a profile",
  search: "Searched a hitter", section: "Scrolled to a section", outbound: "Followed a link", replay: "Replayed the walkthrough",
};
const SKILL_NAMES = {
  k_pct: "Strikeouts", bb_pct: "Walks", chase: "Chase", z_contact: "Contact", hard_hit: "Hard-hit", barrel: "Barrels",
};
const PAGE_NAMES = { teams: "Pick your team", writeup: "Write-up" };

export default function AnalyticsApp() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="wit">
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-edge pb-5">
          <div>
            <p className="text-sm text-mist">Will It Translate</p>
            <h1 className="wit-title mt-1 text-4xl text-ink">Analytics</h1>
          </div>
          {session && (
            <button type="button" onClick={() => supabase.auth.signOut()} className={`${control} inline-flex items-center gap-2 px-3 py-2 text-sm`}>
              <LogOut size={16} aria-hidden="true" /> Sign out
            </button>
          )}
        </header>
        {import.meta.env.DEV && location.search.includes("demo") ? <Report s={DEMO} /> :
          session === undefined ? null : session ? <Dashboard /> : <SignIn />}
      </main>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setError(`Sign in failed: ${error.message}`);
  };
  return (
    <form onSubmit={submit} className="mx-auto mt-10 grid max-w-sm gap-3 rounded-[var(--radius-ui)] border border-edge bg-surface p-5">
      <h2 className="text-xl text-ink">Sign in</h2>
      <input className={`${control} px-3 py-2.5`} type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className={`${control} px-3 py-2.5`} type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button className="rounded-[var(--radius-ui)] bg-ink px-3 py-2.5 text-night">Sign in</button>
      {error && <p className="text-sm text-ink">{error}</p>}
    </form>
  );
}

function Dashboard() {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    setError("");
    const since = new Date(Date.now() - days * 864e5).toISOString();
    supabase.rpc("wit_stats", { p_since: since }).then(({ data, error }) => {
      if (!live) return;
      if (error) setError(error.message.includes("wit_stats") || error.code === "PGRST202"
        ? "The analytics tables aren't set up yet. Run supabase/004_wit_analytics.sql in the Supabase SQL editor."
        : `Couldn't load the numbers: ${error.message}`);
      else setStats(data);
    });
    return () => { live = false; };
  }, [days]);

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Date range" className="flex rounded-[var(--radius-ui)] border border-edge p-0.5">
          {RANGES.map(([d, label]) => (
            <button key={d} type="button" aria-pressed={days === d} onClick={() => setDays(d)}
              className={`rounded-[5px] px-3 py-1.5 text-sm ${days === d ? "bg-surface text-ink" : "text-mist hover:text-ink"}`}>{label}</button>
          ))}
        </div>
        <OptOut />
      </div>

      {error && <p className="mt-8 rounded-[var(--radius-ui)] border border-edge bg-surface p-5 text-ink">{error}</p>}
      {!error && !stats && <p className="mt-8 text-mist">Loading…</p>}
      {!error && stats && <Report s={stats} />}
    </>
  );
}

// Keeps Keenan's own visits out of the numbers, for this browser.
function OptOut() {
  const read = () => { try { return localStorage.getItem(OPT_OUT) === "1"; } catch { return false; } };
  const [off, setOff] = useState(read);
  const toggle = () => {
    try { off ? localStorage.removeItem(OPT_OUT) : localStorage.setItem(OPT_OUT, "1"); } catch { /* storage blocked */ }
    setOff(read());
  };
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-mist">
      <input type="checkbox" checked={off} onChange={toggle} className="h-4 w-4 accent-[#3987e5]" />
      Don't count my visits on this browser
    </label>
  );
}

function Report({ s }) {
  const t = s.totals;
  const [teams, setTeams] = useState({});
  useEffect(() => {
    fetch("/will-it-translate/teams/teams.json").then((r) => r.json())
      .then((d) => setTeams(Object.fromEntries(d.teams.map((x) => [x.abbr, x.name])))).catch(() => {});
  }, []);
  if (!t.views) {
    return (
      <p className="mt-8 max-w-2xl rounded-[var(--radius-ui)] border border-edge bg-surface p-5 text-ink">
        No visits in this range yet. Share{" "}
        <span className="text-mist">keenanjajeh.com/will-it-translate/teams/?utm_source=linkedin</span>{" "}
        so LinkedIn visits are counted even when the app hides where they came from.
      </p>
    );
  }
  const f = s.funnel;
  const secs = t.median_seconds;
  return (
    <>
      <section className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Totals">
        <Big label="Page views" value={t.views} />
        <Big label="People" value={t.visitors} note="unique browsers" />
        <Big label="From LinkedIn" value={t.linkedin} note={`${pctOf(t.linkedin, t.views)} of views`} />
        <Big label="Median time on page" value={secs == null ? "–" : duration(secs)} />
      </section>

      <Card title="Views per day" className="mt-3">
        <Days rows={s.by_day} />
      </Card>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Card title="How far visitors got on Pick your team">
          <Funnel steps={[
            ["Opened the page", f.opened],
            ["Used a control", f.interacted],
            ["Opened a profile", f.profile],
            ["Reached the report card", f.report_card],
          ]} />
        </Card>
        <Card title="Where they came from"><Bars rows={s.sources} /></Card>
        <Card title="Teams they looked at"><Bars rows={s.teams} label={(r) => teams[r.name] ?? r.name} /></Card>
        <Card title="What they did"><Bars rows={s.events} label={(r) => EVENT_NAMES[r.name] ?? r.name} note={(r) => `${r.sessions} visits`} /></Card>
        <Card title="Profiles opened"><Bars rows={s.profiles} /></Card>
        <Card title="Skills chosen"><Bars rows={s.skills} label={(r) => SKILL_NAMES[r.name] ?? r.name} /></Card>
        <Card title="Links followed"><Bars rows={s.outbound} /></Card>
        <Card title="Devices and pages">
          <Bars rows={s.devices} />
          <div className="mt-4 border-t border-edge pt-4"><Bars rows={s.pages} label={(r) => PAGE_NAMES[r.name] ?? r.name} /></div>
        </Card>
      </div>
    </>
  );
}

// Made-up numbers to check the layout on the dev server (?demo). Not part of the build.
const DEMO = import.meta.env.DEV ? {
  totals: { views: 412, visitors: 318, sessions: 365, linkedin: 241, median_seconds: 74 },
  funnel: { opened: 340, interacted: 221, profile: 132, report_card: 97 },
  by_day: Array.from({ length: 14 }, (_, i) => ({ day: `2026-12-${String(15 + i).padStart(2, "0")}`, views: [12, 88, 64, 41, 30, 22, 25, 18, 20, 31, 14, 17, 9, 21][i], visitors: 10 })),
  pages: [{ name: "teams", n: 340 }, { name: "writeup", n: 72 }],
  sources: [{ name: "linkedin", n: 241 }, { name: "direct", n: 98 }, { name: "google", n: 31 }, { name: "keenanjajeh.com", n: 28 }, { name: "github", n: 14 }],
  devices: [{ name: "phone", n: 251 }, { name: "desktop", n: 140 }, { name: "tablet", n: 21 }],
  events: [{ name: "team", n: 388, sessions: 170 }, { name: "skill", n: 260, sessions: 150 }, { name: "profile", n: 210, sessions: 132 }, { name: "section", n: 400, sessions: 300 }, { name: "outbound", n: 44, sessions: 39 }, { name: "replay", n: 12, sessions: 11 }],
  teams: [{ name: "CLT", n: 300 }, { name: "IOW", n: 61 }, { name: "OMA", n: 22 }, { name: "SWB", n: 19 }],
  skills: [{ name: "chase", n: 90 }, { name: "bb_pct", n: 70 }, { name: "hard_hit", n: 55 }],
  profiles: [{ name: "Sam Antonacci", n: 64 }, { name: "Braden Montgomery", n: 41 }, { name: "Kyle Teel", n: 30 }],
  outbound: [{ name: "writeup", n: 25 }, { name: "github", n: 12 }, { name: "forecast-csv", n: 7 }],
} : null;

const pctOf = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : "0%");
const duration = (s) => (s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, "0")}s`);

function Card({ title, children, className = "" }) {
  return (
    <section className={`rounded-[var(--radius-ui)] border border-edge bg-surface p-5 ${className}`}>
      <h2 className="mb-4 text-mist">{title}</h2>
      {children}
    </section>
  );
}

function Big({ label, value, note }) {
  return (
    <div className="rounded-[var(--radius-ui)] border border-edge bg-surface p-5">
      <p className="text-sm text-mist">{label}</p>
      <p className="wit-title wit-num mt-2 text-4xl text-ink">{value}</p>
      {note && <p className="mt-1 text-sm text-mist">{note}</p>}
    </div>
  );
}

// A ranked list with a bar per row, scaled to the largest.
function Bars({ rows, label = (r) => r.name, note }) {
  if (!rows?.length) return <p className="text-sm text-mist">Nothing yet.</p>;
  const max = Math.max(...rows.map((r) => r.n));
  return (
    <ul className="grid gap-2.5">
      {rows.map((r) => (
        <li key={r.name ?? "none"}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-ink">{label(r) ?? "–"}</span>
            <span className="wit-num shrink-0 text-mist">{r.n}{note ? ` · ${note(r)}` : ""}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-edge">
            <div className="h-1.5 rounded-full" style={{ width: `${(100 * r.n) / max}%`, background: BLUE }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Funnel({ steps }) {
  const top = steps[0][1] || 1;
  return (
    <ol className="grid gap-3">
      {steps.map(([name, n]) => (
        <li key={name}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-ink">{name}</span>
            <span className="wit-num text-mist">{n} · {pctOf(n, top)}</span>
          </div>
          <div className="mt-1 h-3 rounded-[4px] bg-edge">
            <div className="h-3 rounded-[4px]" style={{ width: `${(100 * n) / top}%`, background: BLUE }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

// Daily views as bars; hovering a bar shows the day, views and people.
function Days({ rows }) {
  if (!rows?.length) return <p className="text-sm text-mist">Nothing yet.</p>;
  const max = Math.max(...rows.map((r) => r.views));
  const W = 100 / rows.length;
  return (
    <div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="block h-44 w-full" role="img"
        aria-label={`Views per day, from ${rows[0].day} to ${rows.at(-1).day}`}>
        <line x1="0" x2="100" y1="40" y2="40" stroke={EDGE} vectorEffect="non-scaling-stroke" />
        {rows.map((r, i) => {
          const h = (38 * r.views) / max;
          return (
            <rect key={r.day} x={i * W + W * 0.15} width={W * 0.7} y={40 - h} height={h} fill={BLUE} rx="0.6">
              <title>{`${r.day}: ${r.views} views, ${r.visitors} people`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-between text-xs text-mist" style={{ color: MIST }}>
        <span>{rows[0].day}</span>
        <span>peak {max} views</span>
        <span>{rows.at(-1).day}</span>
      </div>
    </div>
  );
}
