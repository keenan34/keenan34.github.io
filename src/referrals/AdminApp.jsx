import { useEffect, useMemo, useState } from "react";
import { Link, LogOut, Pencil, Save, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase.js";

const COMPANIES = ["IBM", "CDW", "KPMG", "Hollister", "Hexaware", "Cognizant", "Infosys", "TCS", "Wipro"];
const STATUSES = ["Not sent", "Sent to uncle", "Referred", "Applied", "Interviewing", "Offer", "Rejected", "Closed"];
const PRIORITIES = ["High", "Medium", "Low"];
const RANK = { High: 0, Medium: 1, Low: 2 };
const LIMITS = { url: 2000, company: 100, title: 200, job_id: 100, location: 150, contact: 300, notes: 5000 };
const EMPTY = { url: "", company: "", title: "", job_id: "", location: "", contact: "", priority: "Medium", notes: "", show_shared: true };

const input = "w-full rounded-md border border-white/20 bg-white/5 px-3 py-2 text-sm text-ink";
const fmt = (d) => (d ? new Date(d).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");

// Trim, cap lengths, require a real http(s) URL and the required fields.
function clean(job) {
  const out = {};
  for (const [k, v] of Object.entries(job)) out[k] = typeof v === "string" ? v.trim().slice(0, LIMITS[k] ?? 50) : v;
  try {
    const u = new URL(out.url);
    if (!/^https?:$/.test(u.protocol)) throw 0;
    out.url = u.href;
  } catch {
    return { error: "Enter a valid http(s) job URL." };
  }
  if (!out.company || !out.title) return { error: "Company and job title are required." };
  for (const k of ["job_id", "location", "contact", "notes"]) out[k] ||= null;
  return { job: out };
}

// Read company, job ID and title from the link alone, since many job sites block page fetches.
const JOB_BOARDS = /(^|\.)(linkedin|indeed|glassdoor|ziprecruiter|monster|dice|simplyhired)\.com$/;
const HOST_NOISE = new Set(["www", "careers", "career", "jobs", "job", "apply", "boards", "hire", "recruiting", "com", "org", "net", "co", "io", "in"]);
const PATH_NOISE = /^(jobs?|careers?|details?|en|en-us|en_us|us|global|search|apply|position|posting|requisition|external|view|opening|openings)$/i;

function guessFromUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean).map((p) => decodeURIComponent(p));

  let company = "";
  if (!JOB_BOARDS.test(host)) {
    const known = COMPANIES.find((c) => host.split(/[.-]/).includes(c.toLowerCase()));
    // Hosted boards put the company in the subdomain (Workday) or the first path segment (Greenhouse, Lever).
    const slug = /myworkdayjobs\.com$/.test(host) ? host.split(".")[0]
      : /(greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com)$/.test(host) ? parts[0]
      : host.split(".").filter((p) => !HOST_NOISE.has(p)).slice(-1)[0];
    company = known || (slug ? slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : "");
  }

  const q = u.searchParams;
  const job_id = q.get("jobId") || q.get("job_id") || q.get("gh_jid") || q.get("currentJobId") || q.get("jk") || q.get("reqId")
    || (u.pathname.match(/(?:^|[^a-z0-9])((?:JR|REQ|R)-?\d{4,})(?!\d)/i) || u.pathname.match(/\b(\d{5,})\b/) || [])[1] || "";

  // Longest path segment that reads like words, minus any ID bits.
  const words = parts
    .filter((p) => !PATH_NOISE.test(p) && /[a-z]{3,}.*[-_ ].*[a-z]{2,}/i.test(p))
    .map((p) => p.split(/[-_ ]+/).filter((w) => !/\d{3,}/.test(w) && !/^(JR|REQ|R)$/i.test(w)).join(" "))
    .sort((a, b) => b.length - a.length)[0] || "";
  const title = words.replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 200);

  return { company: company.slice(0, 100), job_id: String(job_id).slice(0, 100), title };
}

export default function AdminApp() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="h-full overflow-y-auto">
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8">
        {session === undefined ? null : session ? <Tracker /> : <SignIn />}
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
    if (error) setError("Sign in failed.");
  };
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-sm gap-3">
      <h1 className="font-display text-2xl font-bold">Referral Tracker</h1>
      <input className={input} type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className={input} type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button className="min-h-11 rounded-md bg-sign-ink font-semibold text-sign">Sign in</button>
      {error && <p className="text-sm text-line-orange">{error}</p>}
    </form>
  );
}

function Tracker() {
  const [jobs, setJobs] = useState([]);
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState({ company: "", status: "" });
  const [copied, setCopied] = useState(false);

  const load = async () => {
    const { data, error } = await supabase.from("jobs").select("*");
    if (error) setError(error.message);
    else setJobs(data);
  };
  useEffect(() => {
    load();
    supabase.from("settings").select("share_slug").maybeSingle().then(({ data }) => setSlug(data?.share_slug ?? ""));
  }, []);

  const shareUrl = slug ? `${location.origin}/r/${slug}/` : "";
  const copyShare = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const counts = {
    Total: jobs.length,
    Sent: jobs.filter((j) => j.status === "Sent to uncle").length,
    Referred: jobs.filter((j) => j.status === "Referred").length,
    Applied: jobs.filter((j) => j.status === "Applied").length,
    Interviewing: jobs.filter((j) => j.status === "Interviewing").length,
  };

  const visible = useMemo(
    () => jobs
      .filter((j) => (!filter.company || j.company === filter.company) && (!filter.status || j.status === filter.status))
      .sort((a, b) => RANK[a.priority] - RANK[b.priority] || new Date(b.created_at) - new Date(a.created_at)),
    [jobs, filter],
  );
  const companies = [...new Set(jobs.map((j) => j.company))].sort();

  const update = async (id, patch) => {
    const { data, error } = await supabase.from("jobs").update(patch).eq("id", id).select().single();
    if (error) return setError(error.message), false;
    setJobs((all) => all.map((j) => (j.id === id ? data : j)));
    return true;
  };
  const remove = async (job) => {
    if (!confirm(`Delete ${job.title} at ${job.company}?`)) return;
    const { error } = await supabase.from("jobs").delete().eq("id", job.id);
    if (error) setError(error.message);
    else setJobs((all) => all.filter((j) => j.id !== job.id));
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Referral Tracker</h1>
        <div className="flex gap-2">
          {shareUrl && (
            <button onClick={copyShare} className="flex items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm">
              <Link size={16} /> {copied ? "Copied" : "Copy share link"}
            </button>
          )}
          <button onClick={() => supabase.auth.signOut()} className="flex items-center gap-2 rounded-md border border-white/20 px-3 py-2 text-sm">
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Object.entries(counts).map(([label, n]) => (
          <div key={label} className="rounded-lg bg-sign p-3">
            <div className="text-2xl font-bold">{n}</div>
            <div className="text-xs text-mist">{label}</div>
          </div>
        ))}
      </div>

      <AddForm onAdded={(job) => setJobs((all) => [job, ...all])} />
      {error && <p className="my-3 text-sm text-line-orange">{error}</p>}

      <div className="my-4 flex flex-wrap gap-3">
        <select className={`${input} w-auto`} value={filter.company} onChange={(e) => setFilter({ ...filter, company: e.target.value })}>
          <option value="">All companies</option>
          {companies.map((c) => <option key={c}>{c}</option>)}
        </select>
        <select className={`${input} w-auto`} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="text-mist">
            <tr>{["Priority", "Role", "Contact", "Status", "Shared", "Added", "Status changed", ""].map((h) => <th key={h} className="p-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {visible.map((job) => <Row key={job.id} job={job} onUpdate={update} onDelete={remove} />)}
          </tbody>
        </table>
        {visible.length === 0 && <p className="p-4 text-mist">No jobs yet.</p>}
      </div>
    </>
  );
}

function CompanyField({ value, onChange }) {
  const other = value !== "" && !COMPANIES.includes(value);
  const [custom, setCustom] = useState(other);
  return (
    <div className="grid gap-2">
      <select className={input} value={custom || other ? "__other" : value}
        onChange={(e) => {
          const v = e.target.value;
          setCustom(v === "__other");
          onChange(v === "__other" ? "" : v);
        }}>
        <option value="">Company *</option>
        {COMPANIES.map((c) => <option key={c}>{c}</option>)}
        <option value="__other">Other...</option>
      </select>
      {(custom || other) && <input className={input} placeholder="Company name" maxLength={100} value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

function AddForm({ onAdded }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  // Best effort, and only into empty fields: first whatever the link itself says,
  // then the page's own title via fetch-meta. Runs on paste and again on blur.
  const autofill = async (url) => {
    const guess = guessFromUrl(url);
    if (!guess) return;
    const fill = (g) => setForm((f) => ({
      ...f,
      company: f.company || g.company || "",
      title: f.title || g.title || "",
      job_id: f.job_id || g.job_id || "",
    }));
    fill(guess);
    try {
      const { data, error } = await supabase.functions.invoke("fetch-meta", { body: { url } });
      if (error) console.warn("fetch-meta:", error.message);
      else if (data?.title || data?.company) {
        // The page title beats one pieced together from the URL.
        setForm((f) => ({ ...f, title: data.title && f.title === (guess.title || "") ? data.title : f.title }));
        fill(data);
      }
    } catch { /* manual entry */ }
  };

  const submit = async (e) => {
    e.preventDefault();
    const { job, error } = clean(form);
    if (error) return setError(error);
    const { data, error: dbError } = await supabase.from("jobs").insert(job).select().single();
    if (dbError) return setError(dbError.message);
    setError("");
    setForm(EMPTY);
    setFormKey((k) => k + 1);
    onAdded(data);
  };

  return (
    <form key={formKey} onSubmit={submit} className="grid gap-3 rounded-xl border border-white/15 bg-sign p-4 sm:grid-cols-2 lg:grid-cols-3">
      <input className={`${input} sm:col-span-2 lg:col-span-3`} type="url" placeholder="Job URL *" required maxLength={2000}
        value={form.url} onChange={set("url")} onBlur={() => autofill(form.url)}
        onPaste={(e) => autofill(e.clipboardData.getData("text").trim())} />
      <CompanyField value={form.company} onChange={(v) => setForm((f) => ({ ...f, company: v }))} />
      <input className={input} placeholder="Job title *" required maxLength={200} value={form.title} onChange={set("title")} />
      <input className={input} placeholder="Job ID / Req ID" maxLength={100} value={form.job_id} onChange={set("job_id")} />
      <input className={input} placeholder="Location" maxLength={150} value={form.location} onChange={set("location")} />
      <input className={input} placeholder="Referral contact" maxLength={300} value={form.contact} onChange={set("contact")} />
      <select className={input} value={form.priority} onChange={set("priority")}>
        {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
      </select>
      <textarea className={`${input} sm:col-span-2 lg:col-span-3`} rows={2} placeholder="Private notes (never shown on the shared page)"
        maxLength={5000} value={form.notes} onChange={set("notes")} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={form.show_shared} onChange={set("show_shared")} /> Show on shared page
      </label>
      <button className="min-h-11 rounded-md bg-sign-ink font-semibold text-sign lg:col-start-3">Add job</button>
      {error && <p className="text-sm text-line-orange sm:col-span-2 lg:col-span-3">{error}</p>}
    </form>
  );
}

function Row({ job, onUpdate, onDelete }) {
  const [edit, setEdit] = useState(null);
  const [error, setError] = useState("");
  const set = (k) => (e) => setEdit((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const save = async () => {
    const fields = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, edit[k] ?? ""]));
    const { job: patch, error } = clean(fields);
    if (error) return setError(error);
    if (await onUpdate(job.id, patch)) {
      setEdit(null);
      setError("");
    }
  };

  const status = (
    <select className={`${input} w-auto`} value={job.status} onChange={(e) => onUpdate(job.id, { status: e.target.value })}>
      {STATUSES.map((s) => <option key={s}>{s}</option>)}
    </select>
  );

  if (edit) {
    return (
      <tr className="border-t border-white/10 align-top">
        <td colSpan={8} className="p-2">
          <div className="grid gap-2 sm:grid-cols-3">
            <input className={`${input} sm:col-span-3`} value={edit.url} onChange={set("url")} maxLength={2000} />
            <CompanyField value={edit.company} onChange={(v) => setEdit((f) => ({ ...f, company: v }))} />
            <input className={input} value={edit.title} onChange={set("title")} maxLength={200} placeholder="Job title" />
            <input className={input} value={edit.job_id ?? ""} onChange={set("job_id")} maxLength={100} placeholder="Job ID" />
            <input className={input} value={edit.location ?? ""} onChange={set("location")} maxLength={150} placeholder="Location" />
            <input className={input} value={edit.contact ?? ""} onChange={set("contact")} maxLength={300} placeholder="Referral contact" />
            <select className={input} value={edit.priority} onChange={set("priority")}>
              {PRIORITIES.map((p) => <option key={p}>{p}</option>)}
            </select>
            <textarea className={`${input} sm:col-span-3`} rows={2} value={edit.notes ?? ""} onChange={set("notes")} maxLength={5000} placeholder="Private notes" />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={edit.show_shared} onChange={set("show_shared")} /> Show on shared page
            </label>
            <div className="flex gap-2 sm:col-start-3">
              <button onClick={save} className="flex items-center gap-1 rounded-md bg-sign-ink px-3 py-2 font-semibold text-sign"><Save size={16} /> Save</button>
              <button onClick={() => setEdit(null)} className="flex items-center gap-1 rounded-md border border-white/20 px-3 py-2"><X size={16} /> Cancel</button>
            </div>
            {error && <p className="text-sm text-line-orange sm:col-span-3">{error}</p>}
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-t border-white/10 align-top">
      <td className="p-2">{job.priority}</td>
      <td className="p-2">
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline-offset-2 hover:underline">{job.title}</a>
        <div className="text-mist">{[job.company, job.location, job.job_id].filter(Boolean).join(" · ")}</div>
        {job.notes && <div className="mt-1 whitespace-pre-wrap text-xs text-mist">{job.notes}</div>}
      </td>
      <td className="p-2 text-mist">{job.contact}</td>
      <td className="p-2">{status}</td>
      <td className="p-2">
        <input type="checkbox" checked={job.show_shared} onChange={(e) => onUpdate(job.id, { show_shared: e.target.checked })} aria-label="Show on shared page" />
      </td>
      <td className="p-2 text-mist">{fmt(job.created_at)}</td>
      <td className="p-2 text-mist">{fmt(job.status_changed_at)}</td>
      <td className="p-2">
        <div className="flex gap-1">
          <button onClick={() => setEdit({ ...job })} aria-label="Edit" className="rounded p-2 hover:bg-white/10"><Pencil size={16} /></button>
          <button onClick={() => onDelete(job)} aria-label="Delete" className="rounded p-2 hover:bg-white/10"><Trash2 size={16} /></button>
        </div>
      </td>
    </tr>
  );
}
