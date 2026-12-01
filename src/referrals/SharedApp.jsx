import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Mail, MapPin, UserRound } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { links, person } from "../data/portfolioData.js";
import "./referrals.css";

// Each person's code is in the link: /r/?<code>, or the older /r/#<code> and /r/<code>/.
// Supabase checks it before returning anything.
const slug = location.search.slice(1).split("&")[0] || location.hash.slice(1)
  || location.pathname.split("/").filter(Boolean)[1] || "";

export default function SharedApp() {
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    supabase.rpc("get_shared_jobs", { slug }).then(({ data, error }) => {
      if (error) setError(true);
      else setJobs(data);
    });
  }, []);

  const groups = {};
  for (const j of jobs ?? []) (groups[j.company] ??= []).push(j);
  const patchJob = (id, patch) => setJobs((all) => all.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  const name = jobs?.[0]?.person_name;
  const referred = (jobs ?? []).filter((j) => j.referred_by).length;
  const companyCount = Object.keys(groups).length;

  return (
    <div className="ref">
      <header className="ref-board">
        <div className="mx-auto max-w-xl px-4 pb-7 pt-7 lg:max-w-4xl lg:px-8 lg:pb-12 lg:pt-14 lg:text-center">
          <h1 className="ref-title ref-hero">{person.name}: Roles I'd appreciate a referral for</h1>
          {jobs?.length > 0 && (
            <p className="ref-muted mx-auto mt-3 max-w-2xl">
              {name && `Hi ${name}. `}
              {jobs.length} {jobs.length === 1 ? "role" : "roles"} at {companyCount} {companyCount === 1 ? "company" : "companies"}.
              {referred > 0 && ` ${referred} referred so far. Thank you.`}
              {" "}When you refer Keenan for a role, mark it below.
            </p>
          )}
        </div>
      </header>

      {/* One centered column. On desktop the contact links sit in a single row of three. */}
      <main className="mx-auto max-w-xl px-4 pb-16 lg:max-w-4xl lg:px-8">
        <aside className="grid gap-3 py-6 lg:grid-cols-3 lg:py-8">
          <a href="/Keenan-Jajeh-Resume.pdf" download className="ref-btn ref-btn--solid">
            <Download size={20} aria-hidden /> Download my resume
          </a>
          <div className="grid grid-cols-2 gap-3 lg:contents">
            <a href={`mailto:${links.email}`} className="ref-btn"><Mail size={19} aria-hidden /> Email</a>
            <a href={links.linkedin} target="_blank" rel="noopener noreferrer" className="ref-btn"><UserRound size={19} aria-hidden /> LinkedIn</a>
          </div>
          <p className="ref-muted ref-small text-center lg:col-span-3">{links.email}</p>
        </aside>

        <div>

        {error && <Notice title="This link isn't working">Ask Keenan to send you a new one.</Notice>}
        {!error && jobs === null && <p className="ref-muted py-10 text-center">Loading roles...</p>}
        {jobs?.length === 0 && (
          <Notice title={slug ? "No roles on your list right now" : "This link is missing its code"}>
            {slug ? "Keenan will add roles here as he finds them." : "Ask Keenan to send you the full link."}
          </Notice>
        )}

        {Object.entries(groups).map(([company, list]) => (
          <section key={company} className="mt-8 grid gap-3 first-of-type:mt-2 lg:gap-4" aria-label={company}>
            <h2 className="ref-h2">{company}</h2>
            {list.map((job) => <JobCard key={job.id} job={job} onChange={(patch) => patchJob(job.id, patch)} />)}
          </section>
        ))}
        </div>
      </main>
    </div>
  );
}

function Notice({ title, children }) {
  return (
    <div className="ref-card mt-2 p-5">
      <p className="ref-h2">{title}</p>
      <p className="ref-muted mt-1">{children}</p>
    </div>
  );
}

function JobCard({ job, onChange }) {
  const [copied, setCopied] = useState(false);
  // null, or the referral form: who = "self" | "other", plus the other person's name.
  const [form, setForm] = useState(null);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const safeUrl = /^https?:\/\//i.test(job.url) ? job.url : undefined;
  const isNew = job.status === "New";
  const mine = job.status === "Referred" && job.referred_by;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(job.job_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard blocked; the ID is still visible to copy by hand */ }
  };

  const call = async (fn, args, onOk, okMessage) => {
    setBusy(true);
    const { data, error } = await supabase.rpc(fn, { slug, job: job.id, ...args });
    setBusy(false);
    if (!error && data === "ok") {
      onOk();
      setMessage(okMessage);
    } else if (data === "rate_limited") setMessage("Too many changes on this role. Try again in 10 minutes.");
    else setMessage("That didn't save. Check your connection and try again.");
  };

  const confirmReferral = () => {
    const by = form.who === "self" ? "self" : form.name.trim().slice(0, 100) || "a friend";
    call("mark_referred", { by }, () => {
      onChange({ status: "Referred", referred_by: by });
      setForm(null);
    }, "Marked as referred. Thank you!");
  };

  const undo = () => {
    if (!confirmUndo) {
      setConfirmUndo(true);
      setTimeout(() => setConfirmUndo(false), 5000);
      return;
    }
    setConfirmUndo(false);
    call("undo_referred", {}, () => onChange({ status: "New", referred_by: null }), "Referral removed.");
  };

  const choice = (who, label) => (
    <button type="button" onClick={() => setForm({ ...form, who })} aria-pressed={form?.who === who} className="ref-btn">
      {label}
    </button>
  );

  return (
    // Every card has the same rows: title and status, details, referral note, then actions.
    // On desktop the actions move into a fixed-width column on the right.
    <article className="ref-card flex flex-col p-4 sm:p-5 lg:grid lg:grid-cols-[1fr_260px] lg:gap-10 lg:p-6">
      <div className="min-w-0">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <h3 className="ref-h2">{job.title}</h3>
        <p className={`ref-small shrink-0 font-bold sm:pt-1 ${isNew ? "ref-muted" : ""}`}>{isNew ? "Waiting for referral" : "Referred"}</p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4">
        <div className="min-w-0">
          <dt className="ref-muted ref-small">Location</dt>
          <dd className="flex items-center gap-1.5 truncate"><MapPin size={16} aria-hidden className="shrink-0" /> {job.location || "Not listed"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="ref-muted ref-small">Job ID</dt>
          <dd>
            {job.job_id ? (
              <button onClick={copy} className="flex min-h-[28px] max-w-full items-center gap-2 text-left" aria-label={`Copy job ID ${job.job_id}`}>
                <span className="ref-mono truncate">{job.job_id}</span>
                {copied ? <Check size={17} aria-hidden className="shrink-0" /> : <Copy size={17} aria-hidden className="shrink-0" />}
              </button>
            ) : "Not listed"}
          </dd>
        </div>
      </dl>

      {mine && (
        <p className="ref-small ref-muted mt-4">
          {job.referred_by === "self" ? "You referred Keenan for this role" : `Referred through ${job.referred_by}`}
        </p>
      )}

      </div>

      <div className="pt-5 lg:self-center lg:pt-0">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <a href={safeUrl} target="_blank" rel="noopener noreferrer"
            className={`ref-btn ref-btn--solid ${(isNew && !form) || mine ? "" : "col-span-2 lg:col-span-1"}`}>
            <ExternalLink size={18} aria-hidden /> Open posting
          </a>
          {isNew && !form && (
            <button onClick={() => { setForm({ who: "self", name: "" }); setMessage(""); }} className="ref-btn ref-btn--accent">
              Mark as referred
            </button>
          )}
          {mine && (
            <button onClick={undo} disabled={busy} className={`ref-btn ${confirmUndo ? "ref-btn--solid" : "ref-btn--quiet"}`}>
              {confirmUndo ? "Tap again to undo" : "Undo referral"}
            </button>
          )}
        </div>
      {isNew && form && (
        <div className="mt-4 grid gap-3">
          <p className="font-bold">Who referred Keenan?</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            {choice("self", "I did")}
            {choice("other", "Someone I know")}
          </div>
          {form.who === "other" && (
            <label className="grid gap-1">
              <span className="ref-small font-bold">Their name <span className="ref-muted font-normal">(optional)</span></span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100}
                autoComplete="off" className="ref-field min-h-[52px]" />
            </label>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
            <button onClick={() => setForm(null)} className="ref-btn ref-btn--quiet">Cancel</button>
            <button onClick={confirmReferral} disabled={busy} className="ref-btn ref-btn--accent">
              {busy ? "Saving..." : "Confirm"}
            </button>
          </div>
        </div>
      )}
        {message && <p className="ref-small mt-3 font-bold" role="status">{message}</p>}
      </div>
    </article>
  );
}
