import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Mail, MapPin, UserRound } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { links, person } from "../data/portfolioData.js";
import { LinePlate, Route, lineColor } from "./ui.jsx";
import "./referrals.css";

// Each person's code is in the link, either /r/#<code> or the older /r/<code>/.
// Supabase checks it before returning anything.
const slug = location.hash.slice(1) || location.pathname.split("/").filter(Boolean)[1] || "";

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
        <div className="ref-board__rule" />
        <div className="mx-auto max-w-xl px-4 pb-7 pt-6">
          <p className="ref-sign text-[13px] tracking-[0.12em] text-[#b9c0c4]">{person.name} · Referral list{name ? ` for ${name}` : ""}</p>
          <h1 className="ref-sign mt-3 text-[30px] sm:text-[38px]">Roles I'd appreciate a referral for</h1>
          {jobs?.length > 0 && (
            <p className="mt-4 text-[#d6dadc]">
              {jobs.length} {jobs.length === 1 ? "role" : "roles"} at {companyCount} {companyCount === 1 ? "company" : "companies"}.
              {referred > 0 && ` ${referred} referred so far. Thank you.`}
            </p>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 pb-16">
        <div className="-mt-px grid gap-3 border-b border-[var(--rule)] py-5">
          <a href="/Keenan-Jajeh-Resume.pdf" download className="ref-btn ref-btn--solid">
            <Download size={20} aria-hidden /> Download my resume
          </a>
          <div className="grid grid-cols-2 gap-3">
            <a href={`mailto:${links.email}`} className="ref-btn"><Mail size={19} aria-hidden /> Email</a>
            <a href={links.linkedin} target="_blank" rel="noopener noreferrer" className="ref-btn"><UserRound size={19} aria-hidden /> LinkedIn</a>
          </div>
          <p className="ref-muted text-center text-[15px]">{links.email}</p>
        </div>

        {error && <Notice title="This link isn't working">Ask Keenan to send you a new one.</Notice>}
        {!error && jobs === null && <p className="ref-muted py-10 text-center">Loading roles...</p>}
        {jobs?.length === 0 && (
          <Notice title={slug ? "No roles on your list right now" : "This link is missing its code"}>
            {slug ? "Keenan will add roles here as he finds them." : "Ask Keenan to send you the full link."}
          </Notice>
        )}

        {jobs?.length > 0 && (
          <p className="ref-muted pb-1 pt-6 text-[15px]">
            Open a posting to see the full description. When you refer Keenan, mark it here so he knows.
          </p>
        )}

        {Object.entries(groups).map(([company, list]) => (
          <section key={company} className="ref-group mt-6" aria-label={company}>
            <LinePlate company={company} count={list.length} />
            {list.map((job) => <JobCard key={job.id} job={job} onChange={(patch) => patchJob(job.id, patch)} />)}
          </section>
        ))}
      </main>
    </div>
  );
}

function Notice({ title, children }) {
  return (
    <div className="ref-card mt-8 rounded-md p-5">
      <p className="text-lg font-bold">{title}</p>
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
    <article className="ref-card p-4 sm:p-5">
      <h3 className="text-[21px] font-bold leading-snug">{job.title}</h3>
      {job.location && (
        <p className="ref-muted mt-1 flex items-center gap-1.5"><MapPin size={16} aria-hidden /> {job.location}</p>
      )}

      <div className="mt-5">
        <Route stop={job.status} color={lineColor(job.company)} />
      </div>
      {mine && (
        <p className="mt-3 text-[15px] font-bold text-[var(--go)]">
          {job.referred_by === "self" ? "You referred Keenan for this role" : `Referred through ${job.referred_by}`}
        </p>
      )}

      {job.job_id && (
        <button onClick={copy} className="mt-4 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg border border-dashed border-[#a9b1b5] bg-[var(--tile)] px-4 text-left">
          <span className="min-w-0">
            <span className="ref-muted block text-[12px] font-bold uppercase tracking-[0.08em]">Job ID</span>
            <span className="ref-mono block truncate">{job.job_id}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-[15px] font-bold">
            {copied ? <><Check size={17} aria-hidden /> Copied</> : <><Copy size={17} aria-hidden /> Copy</>}
          </span>
        </button>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="ref-btn ref-btn--solid">
          <ExternalLink size={18} aria-hidden /> Open posting
        </a>
        {isNew && !form && (
          <button onClick={() => { setForm({ who: "self", name: "" }); setMessage(""); }} className="ref-btn ref-btn--go">
            Mark as referred
          </button>
        )}
        {isNew && form && <span className="flex items-center justify-center text-center font-bold">Who referred Keenan?</span>}
        {!isNew && mine && (
          <button onClick={undo} disabled={busy} className={`ref-btn ${confirmUndo ? "ref-btn--warn" : "ref-btn--quiet"}`}>
            {confirmUndo ? "Tap again to undo" : "Undo referral"}
          </button>
        )}
        {!isNew && !mine && <span className="ref-muted flex items-center justify-center font-bold">{job.status}</span>}
      </div>

      {isNew && form && (
        <div className="mt-3 grid gap-3 rounded-lg bg-[var(--tile)] p-3">
          <div className="grid grid-cols-2 gap-3">
            {choice("self", "I did")}
            {choice("other", "Someone I know")}
          </div>
          {form.who === "other" && (
            <label className="grid gap-1">
              <span className="text-[15px] font-bold">Their name <span className="ref-muted font-normal">(optional)</span></span>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100}
                autoComplete="off" className="ref-field min-h-[52px] text-[17px]" />
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => setForm(null)} className="ref-btn ref-btn--quiet">Cancel</button>
            <button onClick={confirmReferral} disabled={busy} className="ref-btn ref-btn--go">
              {busy ? "Saving..." : "Confirm"}
            </button>
          </div>
        </div>
      )}
      {message && <p className="mt-3 text-[15px] font-bold" role="status">{message}</p>}
    </article>
  );
}
