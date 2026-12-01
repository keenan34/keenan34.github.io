import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Mail, MapPin, UserRound } from "lucide-react";
import { supabase } from "../lib/supabase.js";
import { links, person } from "../data/portfolioData.js";

// Each person's code is in the link, either /r/#<code> or the older /r/<code>/.
// Supabase checks it before returning anything.
const slug = location.hash.slice(1) || location.pathname.split("/").filter(Boolean)[1] || "";

const BADGE = {
  New: "bg-white/10 text-ink",
  Referred: "bg-line-green text-white",
  Applied: "bg-line-blue text-white",
  Interviewing: "bg-line-purple text-white",
};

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

  return (
    <div className="h-full overflow-y-auto">
      <main className="mx-auto max-w-xl px-4 pb-16 pt-8">
        <header className="mb-8">
          <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
            {person.name}: Roles I'd appreciate a referral for
          </h1>
          <p className="mt-3 text-mist">Thank you for helping{jobs?.[0]?.person_name ? `, ${jobs[0].person_name}` : ""}. Tap a role to open the posting, or copy its job ID.</p>
          <div className="mt-5 grid gap-3">
            <a href="/Keenan-Jajeh-Resume.pdf" download
              className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-sign-ink px-4 font-semibold text-sign">
              <Download size={20} /> Download my resume
            </a>
            <div className="grid grid-cols-2 gap-3">
              <a href={`mailto:${links.email}`}
                className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/20 px-3 text-sm">
                <Mail size={18} /> Email
              </a>
              <a href={links.linkedin} target="_blank" rel="noopener noreferrer"
                className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-white/20 px-3 text-sm">
                <UserRound size={18} /> LinkedIn
              </a>
            </div>
            <p className="text-center text-sm text-mist">{links.email}</p>
          </div>
        </header>

        {error && <p className="text-mist">This link isn't working right now. Please let Keenan know.</p>}
        {!error && jobs === null && <p className="text-mist">Loading roles...</p>}
        {jobs?.length === 0 && <p className="text-mist">No open roles right now. Thank you for checking.</p>}

        {Object.entries(groups).map(([company, list]) => (
          <section key={company} className="mb-8">
            <h2 className="mb-3 border-b border-white/15 pb-2 font-display text-xl font-bold">{company}</h2>
            <div className="grid gap-4">
              {list.map((job) => <JobCard key={job.id} job={job} onChange={(patch) => patchJob(job.id, patch)} />)}
            </div>
          </section>
        ))}
      </main>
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
    } else if (data === "rate_limited") setMessage("Too many changes for now. Please try again in a few minutes.");
    else setMessage("That didn't go through. Please try again later.");
  };

  const confirmReferral = () => {
    const by = form.who === "self" ? "self" : form.name.trim().slice(0, 100) || "a friend";
    call("mark_referred", { by }, () => {
      onChange({ status: "Referred", referred_by: by });
      setForm(null);
    }, "Thank you! Marked as referred.");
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

  const referredLine = job.status === "Referred" && job.referred_by
    && (job.referred_by === "self" ? "You referred this" : `Referred through ${job.referred_by}`);
  const choice = (who, label) => (
    <button type="button" onClick={() => setForm({ ...form, who })} aria-pressed={form?.who === who}
      className={`min-h-12 rounded-lg px-3 font-semibold ${form?.who === who ? "bg-sign-ink text-sign" : "border border-white/25"}`}>
      {label}
    </button>
  );

  return (
    <article className="rounded-xl border border-white/15 bg-sign p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-lg font-semibold leading-snug">{job.title}</h3>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${BADGE[job.status] ?? BADGE.New}`}>
          {job.status}
        </span>
      </div>
      <p className="mt-1 text-mist">{job.company}</p>
      {job.location && <p className="mt-1 flex items-center gap-1 text-sm text-mist"><MapPin size={14} /> {job.location}</p>}

      {job.job_id && (
        <button onClick={copy}
          className="mt-3 flex min-h-12 w-full items-center justify-between rounded-lg bg-white/5 px-4 text-left">
          <span className="text-sm"><span className="text-mist">Job ID </span><span className="font-mono">{job.job_id}</span></span>
          <span className="flex items-center gap-1 text-sm">{copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy</>}</span>
        </button>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <a href={safeUrl} target="_blank" rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-sign-ink px-3 font-semibold text-sign">
          <ExternalLink size={18} /> Open posting
        </a>
        {job.status === "New" && !form && (
          <button onClick={() => { setForm({ who: "self", name: "" }); setMessage(""); }}
            className="min-h-12 rounded-lg border border-white/25 px-3 font-semibold">
            Mark as referred
          </button>
        )}
        {job.status === "New" && form && (
          <span className="flex min-h-12 items-center justify-center text-sm text-mist">Who referred Keenan?</span>
        )}
        {job.status !== "New" && (
          job.status === "Referred" && job.referred_by ? (
            <button onClick={undo} disabled={busy}
              className={`min-h-12 rounded-lg px-3 font-semibold ${confirmUndo ? "bg-line-orange text-white" : "border border-white/25"}`}>
              {confirmUndo ? "Tap again to undo" : "Undo referral"}
            </button>
          ) : (
            <span className="flex min-h-12 items-center justify-center text-sm text-mist">{job.status}</span>
          )
        )}
      </div>

      {referredLine && <p className="mt-2 text-sm text-mist">{referredLine}</p>}

      {job.status === "New" && form && (
        <div className="mt-3 grid gap-3 rounded-lg bg-white/5 p-3">
          <div className="grid grid-cols-2 gap-3">
            {choice("self", "I did")}
            {choice("other", "Someone I know")}
          </div>
          {form.who === "other" && (
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100}
              placeholder="Their name (optional)" autoComplete="off"
              className="min-h-12 rounded-lg border border-white/20 bg-night px-3 text-base text-ink" />
          )}
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => setForm(null)} className="min-h-12 rounded-lg border border-white/25 px-3">Cancel</button>
            <button onClick={confirmReferral} disabled={busy}
              className="min-h-12 rounded-lg bg-line-green px-3 font-semibold text-white">
              {busy ? "Saving..." : "Confirm"}
            </button>
          </div>
        </div>
      )}
      {message && <p className="mt-2 text-sm text-mist" role="status">{message}</p>}
    </article>
  );
}
