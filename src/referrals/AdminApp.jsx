import { useEffect, useMemo, useState } from "react";
import { Link, LogOut, Pencil, Save, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import "./referrals.css";

const COMPANIES = ["IBM", "CDW", "KPMG", "Hollister", "Hexaware", "Cognizant", "Infosys", "TCS", "Wipro"];
const STATUSES = ["Not sent", "Sent", "Referred", "Applied", "Interviewing", "Offer", "Rejected", "Closed"];
const LIMITS = { url: 2000, company: 100, title: 200, job_id: 100, location: 150, contact: 300, notes: 5000 };
const EMPTY = { url: "", company: "", title: "", job_id: "", location: "", contact: "", notes: "", show_shared: true };

const input = "ref-field";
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

// Work out the company from the job link's domain, e.g. kpmg.wd1.myworkdayjobs.com is KPMG.
const JOB_BOARDS = /(^|\.)(linkedin|indeed|glassdoor|ziprecruiter|monster|dice|simplyhired)\.com$/;
const HOST_NOISE = new Set(["www", "careers", "career", "jobs", "job", "apply", "boards", "hire", "recruiting", "com", "org", "net", "co", "io", "in"]);

function companyFromUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return ""; }
  const host = u.hostname.toLowerCase();
  if (JOB_BOARDS.test(host)) return "";
  const known = COMPANIES.find((c) => host.split(/[.-]/).includes(c.toLowerCase()));
  if (known) return known;
  // Hosted boards put the company in the subdomain (Workday) or the first path segment (Greenhouse, Lever).
  const slug = /myworkdayjobs\.com$/.test(host) ? host.split(".")[0]
    : /(greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com)$/.test(host) ? u.pathname.split("/").filter(Boolean)[0]
    : host.split(".").filter((p) => !HOST_NOISE.has(p)).slice(-1)[0];
  return (slug ?? "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 100);
}

export default function AdminApp() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <div className="ref">
      <header className="ref-board">
        <div className="ref-board__rule" />
        <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-3 px-4 pb-5 pt-5">
          <div>
            <h1 className="ref-title">Referral tracker</h1>
          </div>
          {session && (
            <button onClick={() => supabase.auth.signOut()} className="ref-btn ref-btn--small">
              <LogOut size={16} aria-hidden /> Sign out
            </button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6">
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
    if (error) setError(`Sign in failed: ${error.message}`);
  };
  return (
    <form onSubmit={submit} className="ref-card mx-auto mt-6 grid max-w-sm gap-3 p-5">
      <h2 className="ref-h2">Sign in</h2>
      <input className={input} type="email" placeholder="Email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input className={input} type="password" placeholder="Password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button className="ref-btn ref-btn--solid">Sign in</button>
      {error && <p className="ref-small font-bold">{error}</p>}
    </form>
  );
}

function Tracker() {
  const [tab, setTab] = useState("jobs");
  const [jobs, setJobs] = useState([]);
  const [people, setPeople] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState({ company: "", status: "" });

  useEffect(() => {
    Promise.all([
      supabase.from("jobs").select("*"),
      supabase.from("people").select("*").order("created_at"),
      supabase.from("assignments").select("*"),
    ]).then(([j, p, a]) => {
      const failed = [j, p, a].find((r) => r.error);
      if (failed) return setError(failed.error.message);
      setJobs(j.data);
      setPeople(p.data);
      setAssignments(a.data);
    });
  }, []);

  const counts = {
    Total: jobs.length,
    Sent: jobs.filter((j) => j.status === "Sent").length,
    Referred: jobs.filter((j) => j.status === "Referred").length,
    Applied: jobs.filter((j) => j.status === "Applied").length,
    Interviewing: jobs.filter((j) => j.status === "Interviewing").length,
  };

  const visible = useMemo(
    () => jobs
      .filter((j) => (!filter.company || j.company === filter.company) && (!filter.status || j.status === filter.status))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
    [jobs, filter],
  );
  const companies = [...new Set(jobs.map((j) => j.company))].sort();

  // "Masood uncle" or "Masood uncle via Ali", for each person who referred a job.
  const referralsFor = (jobId) => assignments
    .filter((a) => a.job === jobId && a.referred_at)
    .map((a) => {
      const name = people.find((p) => p.id === a.person)?.name ?? "Someone";
      return a.referred_by && a.referred_by !== "self" ? `${name} via ${a.referred_by}` : name;
    });

  // When a job's contact is someone in People, put the job on that person's list.
  const assignToContact = async (job) => {
    const person = people.find((p) => p.name === job.contact);
    if (!person || assignments.some((a) => a.person === person.id && a.job === job.id)) return;
    const { data, error } = await supabase.from("assignments").insert({ person: person.id, job: job.id }).select().single();
    if (error) setError(error.message);
    else setAssignments((all) => [...all, data]);
  };

  const update = async (id, patch) => {
    const { data, error } = await supabase.from("jobs").update(patch).eq("id", id).select().single();
    if (error) return setError(error.message), false;
    setJobs((all) => all.map((j) => (j.id === id ? data : j)));
    if ("contact" in patch) await assignToContact(data);
    return true;
  };
  const remove = async (job) => {
    if (!confirm(`Delete ${job.title} at ${job.company}?`)) return;
    const { error } = await supabase.from("jobs").delete().eq("id", job.id);
    if (error) return setError(error.message);
    setJobs((all) => all.filter((j) => j.id !== job.id));
    setAssignments((all) => all.filter((a) => a.job !== job.id));
  };

  const tabButton = (key, label) => (
    <button onClick={() => setTab(key)} role="tab" aria-selected={tab === key} className="ref-tab">
      {label}
    </button>
  );

  return (
    <>
      <div className="mb-6 flex gap-2" role="tablist">
        {tabButton("jobs", "Jobs")}
        {tabButton("people", `People (${people.length})`)}
      </div>
      {error && <p className="my-3 ref-small font-bold">{error}</p>}

      {tab === "people" ? (
        <People jobs={jobs} people={people} setPeople={setPeople}
          assignments={assignments} setAssignments={setAssignments} setError={setError} />
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {Object.entries(counts).map(([label, n]) => (
              <div key={label}>
                <div className="ref-title">{n}</div>
                <div className="ref-muted ref-small">{label}</div>
              </div>
            ))}
          </div>

          <AddForm people={people} onAdded={(job) => { setJobs((all) => [job, ...all]); assignToContact(job); }} />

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
            <table className="ref-table w-full min-w-[960px] text-left ref-small">
              <thead className="ref-muted">
                <tr>{["Role", "Contact", "Referred by", "Status", "Shared", "Added", "Status changed", ""].map((h) => <th key={h}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {visible.map((job) => (
                  <Row key={job.id} job={job} people={people} referrals={referralsFor(job.id)} onUpdate={update} onDelete={remove} />
                ))}
              </tbody>
            </table>
            {visible.length === 0 && <p className="p-4 ref-muted">No jobs yet.</p>}
          </div>
        </>
      )}
    </>
  );
}

// 16 random letters and digits for a person's link.
function newSlug() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => chars[b % chars.length]).join("");
}

function People({ jobs, people, setPeople, assignments, setAssignments, setError }) {
  const [name, setName] = useState("");

  const add = async (e) => {
    e.preventDefault();
    const clean = name.trim().slice(0, 100);
    if (!clean) return;
    const { data, error } = await supabase.from("people").insert({ name: clean, slug: newSlug() }).select().single();
    if (error) return setError(error.message);
    setPeople((all) => [...all, data]);
    setName("");
  };

  return (
    <>
      <form onSubmit={add} className="mb-6 flex flex-wrap gap-3">
        <input className={`${input} min-w-0 flex-1`} placeholder="Person's name, e.g. Ali at Infosys" maxLength={100}
          value={name} onChange={(e) => setName(e.target.value)} required />
        <button className="ref-btn ref-btn--solid">Add person</button>
      </form>
      {people.length === 0 && <p className="ref-muted">No people yet. Add someone to get a link for them.</p>}
      <div className="grid gap-4">
        {people.map((person) => (
          <Person key={person.id} person={person} jobs={jobs} setError={setError}
            assignments={assignments.filter((a) => a.person === person.id)}
            onChange={(p) => setPeople((all) => all.map((x) => (x.id === p.id ? p : x)))}
            onDelete={() => {
              setPeople((all) => all.filter((x) => x.id !== person.id));
              setAssignments((all) => all.filter((a) => a.person !== person.id));
            }}
            onAssign={(job, on, row) => setAssignments((all) => on
              ? [...all, row]
              : all.filter((a) => !(a.person === person.id && a.job === job)))} />
        ))}
      </div>
    </>
  );
}

function Person({ person, jobs, assignments, setError, onChange, onDelete, onAssign }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  // A "?" link, since LinkedIn turns "#" into a hashtag.
  const link = `${location.origin}/r/?${person.slug}`;
  const referred = assignments.filter((a) => a.referred_at).length;

  const save = async (patch) => {
    const { data, error } = await supabase.from("people").update(patch).eq("id", person.id).select().single();
    if (error) setError(error.message);
    else onChange(data);
  };
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const rename = () => {
    const name = prompt("Name", person.name)?.trim().slice(0, 100);
    if (name) save({ name });
  };
  const rotate = () => {
    if (confirm(`Make a new link for ${person.name}? Their current link will stop working.`)) save({ slug: newSlug() });
  };
  const remove = async () => {
    if (!confirm(`Remove ${person.name}? Their link stops working and their referral records are deleted.`)) return;
    const { error } = await supabase.from("people").delete().eq("id", person.id);
    if (error) setError(error.message);
    else onDelete();
  };
  const toggle = async (job, on) => {
    const a = assignments.find((x) => x.job === job.id);
    if (!on && a?.referred_at && !confirm(`${person.name} marked ${job.title} as referred. Remove it from their list anyway?`)) return;
    const { data, error } = on
      ? await supabase.from("assignments").insert({ person: person.id, job: job.id }).select().single()
      : await supabase.from("assignments").delete().eq("person", person.id).eq("job", job.id);
    if (error) setError(error.message);
    else onAssign(job.id, on, data);
  };

  const list = [...jobs].sort((a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title));

  return (
    <section className="ref-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ref-h2">{person.name}{!person.active && <span className="ml-2 ref-small ref-muted">(link off)</span>}</h2>
          <p className="ref-small ref-muted">{assignments.length} jobs shared, {referred} referred</p>
        </div>
        <div className="flex flex-wrap gap-2 ref-small">
          <button onClick={copy} className="ref-btn ref-btn--small"><Link size={16} /> {copied ? "Copied" : "Copy link"}</button>
          <button onClick={() => setOpen(!open)} className="ref-btn ref-btn--small">{open ? "Done" : "Choose jobs"}</button>
          <button onClick={rename} aria-label="Rename" className="ref-btn ref-btn--small"><Pencil size={16} /></button>
          <button onClick={() => save({ active: !person.active })} className="ref-btn ref-btn--small">{person.active ? "Turn link off" : "Turn link on"}</button>
          <button onClick={rotate} className="ref-btn ref-btn--small">New link</button>
          <button onClick={remove} aria-label="Remove person" className="ref-btn ref-btn--small"><Trash2 size={16} /></button>
        </div>
      </div>

      {open && (
        <ul className="mt-4 grid gap-1">
          {list.length === 0 && <li className="ref-small ref-muted">Add jobs in the Jobs tab first.</li>}
          {list.map((job) => {
            const a = assignments.find((x) => x.job === job.id);
            const hidden = !job.show_shared ? "not shared" : ["Closed", "Rejected"].includes(job.status) ? job.status : "";
            return (
              <li key={job.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-[var(--radius)] px-2 py-2 hover:bg-[var(--bg)]">
                  <input type="checkbox" className="size-5 accent-[var(--text)]" checked={!!a} onChange={(e) => toggle(job, e.target.checked)} />
                  <span className="flex-1 ref-small">
                    <span className="font-semibold">{job.title}</span>
                    <span className="ref-muted"> · {job.company}</span>
                    {hidden && <span className="ref-muted"> (hidden: {hidden})</span>}
                  </span>
                  {a?.referred_at && (
                    <span className="ref-small font-bold">
                      Referred{a.referred_by && a.referred_by !== "self" ? ` via ${a.referred_by}` : ""}, {fmt(a.referred_at)}
                    </span>
                  )}
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// A dropdown of known values with an "Other..." choice that opens a text box.
function PickField({ options, value, onChange, empty, other, maxLength }) {
  const typed = value !== "" && !options.includes(value);
  const [custom, setCustom] = useState(typed);
  return (
    <div className="grid gap-2">
      <select className={input} value={custom || typed ? "__other" : value}
        onChange={(e) => {
          const v = e.target.value;
          setCustom(v === "__other");
          onChange(v === "__other" ? "" : v);
        }}>
        <option value="">{empty}</option>
        {options.map((o) => <option key={o}>{o}</option>)}
        <option value="__other">Other...</option>
      </select>
      {(custom || typed) && <input className={input} placeholder={other} maxLength={maxLength} value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}

const CompanyField = (props) => <PickField {...props} options={COMPANIES} empty="Company *" other="Company name" maxLength={100} />;
const ContactField = ({ people, ...props }) => (
  <PickField {...props} options={people.map((p) => p.name)} empty="Referral contact" other="Who is referring you" maxLength={300} />
);

function AddForm({ people, onAdded }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [formKey, setFormKey] = useState(0);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  // Fill the company from the link if it is still empty. Runs on paste and on blur.
  const autofill = (url) => {
    const company = companyFromUrl(url);
    if (company) setForm((f) => ({ ...f, company: f.company || company }));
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
    <form key={formKey} onSubmit={submit} className="grid gap-3 ref-card p-4 sm:grid-cols-2 lg:grid-cols-3">
      <input className={`${input} sm:col-span-2 lg:col-span-3`} type="url" placeholder="Job URL *" required maxLength={2000}
        value={form.url} onChange={set("url")} onBlur={() => autofill(form.url)}
        onPaste={(e) => autofill(e.clipboardData.getData("text").trim())} />
      <CompanyField value={form.company} onChange={(v) => setForm((f) => ({ ...f, company: v }))} />
      <input className={input} placeholder="Job title *" required maxLength={200} value={form.title} onChange={set("title")} />
      <input className={input} placeholder="Job ID / Req ID" maxLength={100} value={form.job_id} onChange={set("job_id")} />
      <input className={input} placeholder="Location" maxLength={150} value={form.location} onChange={set("location")} />
      <ContactField people={people} value={form.contact} onChange={(v) => setForm((f) => ({ ...f, contact: v }))} />
      <textarea className={`${input} sm:col-span-2 lg:col-span-3`} rows={2} placeholder="Private notes (never shown on the shared page)"
        maxLength={5000} value={form.notes} onChange={set("notes")} />
      <label className="flex items-center gap-2 ref-small">
        <input type="checkbox" checked={form.show_shared} onChange={set("show_shared")} /> Show on shared page
      </label>
      <button className="ref-btn ref-btn--solid lg:col-start-3">Add job</button>
      {error && <p className="ref-small font-bold sm:col-span-2 lg:col-span-3">{error}</p>}
    </form>
  );
}

function Row({ job, people, referrals, onUpdate, onDelete }) {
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
      {STATUSES.map((s) => <option key={s} value={s}>{s === "Sent" && job.contact ? `Sent to ${job.contact}` : s}</option>)}
    </select>
  );

  if (edit) {
    return (
      <tr className="align-top">
        <td colSpan={8} className="p-2">
          <div className="grid gap-2 sm:grid-cols-3">
            <input className={`${input} sm:col-span-3`} value={edit.url} onChange={set("url")} maxLength={2000} />
            <CompanyField value={edit.company} onChange={(v) => setEdit((f) => ({ ...f, company: v }))} />
            <input className={input} value={edit.title} onChange={set("title")} maxLength={200} placeholder="Job title" />
            <input className={input} value={edit.job_id ?? ""} onChange={set("job_id")} maxLength={100} placeholder="Job ID" />
            <input className={input} value={edit.location ?? ""} onChange={set("location")} maxLength={150} placeholder="Location" />
            <ContactField people={people} value={edit.contact ?? ""} onChange={(v) => setEdit((f) => ({ ...f, contact: v }))} />
            <textarea className={`${input} sm:col-span-3`} rows={2} value={edit.notes ?? ""} onChange={set("notes")} maxLength={5000} placeholder="Private notes" />
            <label className="flex items-center gap-2 ref-small">
              <input type="checkbox" checked={edit.show_shared} onChange={set("show_shared")} /> Show on shared page
            </label>
            <div className="flex gap-2 sm:col-start-3">
              <button onClick={save} className="ref-btn ref-btn--small ref-btn--solid"><Save size={16} /> Save</button>
              <button onClick={() => setEdit(null)} className="ref-btn ref-btn--small"><X size={16} /> Cancel</button>
            </div>
            {error && <p className="ref-small font-bold sm:col-span-3">{error}</p>}
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="align-top">
      <td className="p-2">
        <span className="ref-muted">{job.company}</span>
        <a href={job.url} target="_blank" rel="noopener noreferrer" className="block font-bold underline-offset-2 hover:underline">{job.title}</a>
        <div className="ref-muted">{[job.location, job.job_id].filter(Boolean).join(" · ")}</div>
        {job.notes && <div className="mt-1 whitespace-pre-wrap ref-small ref-muted">{job.notes}</div>}
      </td>
      <td className="p-2 ref-muted">{job.contact}</td>
      <td className="p-2 ref-muted">{referrals.join(", ")}</td>
      <td className="p-2">{status}</td>
      <td className="p-2">
        <input type="checkbox" className="size-5 accent-[var(--text)]" checked={job.show_shared} onChange={(e) => onUpdate(job.id, { show_shared: e.target.checked })} aria-label="Show on shared page" />
      </td>
      <td className="p-2 ref-muted">{fmt(job.created_at)}</td>
      <td className="p-2 ref-muted">{fmt(job.status_changed_at)}</td>
      <td className="p-2">
        <div className="flex gap-1">
          <button onClick={() => setEdit({ ...job })} aria-label="Edit" className="ref-btn ref-btn--small ref-btn--quiet"><Pencil size={16} /></button>
          <button onClick={() => onDelete(job)} aria-label="Delete" className="ref-btn ref-btn--small ref-btn--quiet"><Trash2 size={16} /></button>
        </div>
      </td>
    </tr>
  );
}
