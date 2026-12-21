import { useEffect, useRef, useState } from "react";
import { useStore } from "../state/store";
import { api } from "../lib/api";
import { SOURCE_LABEL, STATUSES, STATUS_LABEL, TIER_LABEL } from "../lib/constants";
import { ago, safeUrl, skillName } from "../lib/format";
import { Icon } from "../lib/icons";
import type { JobDetail, Status } from "../lib/types";
import { GoblinLoader } from "./Loaders";
import { Dialog } from "./Dialog";
import { ScoreDisc } from "./ScoreDisc";

const FIT_FILL: Record<string, number> = { excellent: 100, good: 75, fair: 50, limited: 25 };

export function JobDrawer() {
  const { drawer, closeDrawer, status, ai, toast, refreshAll, runTask, setStatus, outreach, openOutreach, openNewOutreach } = useStore();
  const open = drawer?.kind === "job";
  const [j, setJ] = useState<JobDetail | null>(null);
  const [reload, setReload] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const letter = useRef<HTMLTextAreaElement>(null);
  const notes = useRef<HTMLTextAreaElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) { setJ(null); setConfirming(false); return; }
    api<JobDetail>("GET", `/jobs/${drawer.id}`).then(d => { setJ(d); body.current?.scrollTo(0, 0); }, (e: Error) => { toast(e.message, true); closeDrawer(); });
  }, [open, drawer?.nonce, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const a = j?.application;
  const save = async (b: object, msg: string) => { try { await api("PATCH", `/jobs/${j!.id}/application`, b); toast(msg); await refreshAll(); } catch (e) { toast((e as Error).message, true); } };
  const needSetup = () => {
    if (!status?.has_key) { toast(`Add your ${ai} API key first.`, true); closeDrawer(); location.hash = "#/profile"; return true; }
    if (!status.has_profile) { toast("Upload your resume first.", true); closeDrawer(); location.hash = "#/profile"; return true; }
    return false;
  };
  const fill = async (confirm: boolean) => {
    try { await api("POST", `/jobs/${j!.id}/apply`, { confirm_flagged: confirm }); setConfirming(false); toast("Opening your browser. It fills the form and stops. You press Submit."); }
    catch (e) { toast((e as Error).message, true); }
  };
  const dismiss = async (code: string) => {
    try { const r = await api<{ flags: JobDetail["flags"] }>("POST", `/jobs/${j!.id}/flags/${code}/dismiss`); setJ({ ...j!, flags: r.flags }); if (!r.flags.length) setConfirming(false); await refreshAll(); }
    catch (e) { toast((e as Error).message, true); }
  };
  const ex = j ? outreach.find(o => o.job_id === j.id) : undefined;

  return (
    <Dialog open={open} onClose={closeDrawer} className="drawer" labelledBy="drawer-title">
      {!j ? <div className="drawer-loading" aria-busy="true"><GoblinLoader size="md" label="Loading job" />Loading…</div> : (
        <>
          <header className="drawer-head">
            <div className="stripes" aria-hidden="true"><i /><i /><i /></div>
            <div className="drawer-row">
              <div className="min-w-0 flex-1">
                <h1 id="drawer-title" className="drawer-title">{j.title}</h1>
                <p className="drawer-co">{j.company}{j.location ? ` · ${j.location}` : ""} · {SOURCE_LABEL[j.source] || j.source} · {ago(j.first_seen)}</p>
              </div>
              <ScoreDisc score={j.score} min={status?.min_score} size="lg" />
              <button type="button" className="btn btn-icon btn-quiet" aria-label="Close" onClick={closeDrawer}><Icon name="x" /></button>
            </div>
            <div className="tags-row">
              {j.trust_tier && <span className={`tag tag-tier tag-${j.trust_tier}`}>{TIER_LABEL[j.trust_tier]}</span>}
              {j.internship && <span className="tag tag-hot">Internship</span>}{j.remote && <span className="tag">Remote</span>}{j.salary && <span className="tag">{j.salary}</span>}
            </div>
            <div className="actions">
              {safeUrl(j.url) && <a className="btn" href={safeUrl(j.url)} target="_blank" rel="noopener noreferrer">Open posting<Icon name="ext" /></a>}
              <button type="button" className="btn btn-red" onClick={() => { if (needSetup()) return;
                runTask("Writing application…", () => api("POST", `/jobs/${j.id}/prepare`), async () => { await refreshAll(); toast("Cover letter and answers are ready."); setReload(r => r + 1); }); }}>
                <Icon name="spark" />{a?.cover_letter ? `Rewrite with ${ai}` : "Prepare application"}
              </button>
              <button type="button" className="btn" aria-disabled={a?.cover_letter ? undefined : true} onClick={async () => {
                if (!a?.cover_letter) { toast("Press “Prepare application” first, so there is a cover letter to fill in."); return; }
                if (j.flags.length) { setConfirming(true); return; }
                await fill(false);
              }}><Icon name="play" />Fill form in browser</button>
              <button type="button" className="btn" onClick={() => { closeDrawer(); ex ? openOutreach(ex.id) : openNewOutreach({ job_id: j.id, company: j.company }); }}>
                <Icon name="phone" />{ex ? "Open outreach" : "Plan outreach"}
              </button>
              <select aria-label="Application stage" value={j.status || ""} onChange={async (e) => {
                const v = e.target.value as Status | ""; await setStatus(j.id, v); setJ({ ...j, status: v || null });
                toast(v ? `Marked ${STATUS_LABEL[v]}.` : "Removed from pipeline.");
              }}>
                <option value="">Not tracking</option>
                {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </div>
          </header>

          <div className="drawer-body" ref={body}>
            {j.flags.length > 0 && (
              <section aria-labelledby="flags-h" className="flag-box">
                <h2 id="flags-h" className="d-title">Check this one carefully</h2>
                <ul className="bullets">{j.flags.map(f => (
                  <li key={f.code}><span>{f.reason}{f.severity === "hard" && " (not scored)"}</span>
                    <button type="button" className="btn btn-xs btn-quiet" onClick={() => dismiss(f.code)}>Dismiss</button></li>))}</ul>
                {confirming && (
                  <div className="actions" role="alert">
                    <p className="note">This posting has red flags. Fill the form anyway? You still press Submit yourself.</p>
                    <button type="button" className="btn btn-sm btn-red" onClick={() => fill(true)}>Fill anyway</button>
                    <button type="button" className="btn btn-sm btn-quiet" onClick={() => setConfirming(false)}>Cancel</button>
                  </div>)}
              </section>
            )}
            <section aria-labelledby="match-h">
              <h2 id="match-h" className="d-title">{j.score == null ? "Match breakdown" : `${j.score}% match`}</h2>
              {j.match.map(m => (
                <details key={m.key} className={`fit fit-${m.rating || "unknown"}`}>
                  <summary><span className="fit-title">{m.title}</span><span className="fit-label">{m.label}</span>
                    <span className="fit-bar" aria-hidden="true"><i style={{ inlineSize: `${FIT_FILL[m.rating || ""] || 0}%` }} /></span></summary>
                  <p className="note">{m.note}</p>
                </details>
              ))}
            </section>
            <section aria-labelledby="why-h">
              <h2 id="why-h" className="d-title">Why it fits</h2>
              {j.reasons.length ? <ul className="bullets">{j.reasons.map(r => <li key={r}><Icon name="check" /><span>{r}</span></li>)}</ul>
                : <p className="note">{j.score == null ? "Not scored yet. Use “Score matches” at the top of the page." : `No notes from ${ai} for this one.`}</p>}
            </section>
            {j.missing.length > 0 && (
              <section aria-labelledby="miss-h"><h2 id="miss-h" className="d-title">Skills to brush up on</h2>
                <div className="tags-row">{j.missing.map(m => <span key={m} className="tag tag-warn">{skillName(m)}</span>)}</div></section>
            )}
            <section aria-labelledby="cl-h">
              <h2 id="cl-h" className="d-title">Cover letter</h2>
              <textarea ref={letter} rows={12} aria-labelledby="cl-h" defaultValue={a?.cover_letter || ""} key={`cl-${a?.updated_at}`}
                placeholder={`Press “Prepare application” and ${ai} drafts a letter from your resume.`} />
              <div className="actions mt-2.5">
                <button type="button" className="btn btn-sm" onClick={() => save({ cover_letter: letter.current!.value }, "Cover letter saved.")}>Save edits</button>
                <button type="button" className="btn btn-sm btn-quiet" onClick={() => navigator.clipboard.writeText(letter.current!.value).then(() => toast("Copied."), () => toast("Could not copy.", true))}><Icon name="copy" />Copy</button>
              </div>
            </section>
            {a && Object.keys(a.answers).length > 0 && (
              <section aria-labelledby="qa-h"><h2 id="qa-h" className="d-title">Likely screening questions</h2>
                {Object.entries(a.answers).map(([q, ans]) => <details key={q} className="qa"><summary>{q}</summary><p>{ans}</p></details>)}</section>
            )}
            <section aria-labelledby="notes-h">
              <h2 id="notes-h" className="d-title">Notes</h2>
              <textarea ref={notes} rows={3} aria-labelledby="notes-h" defaultValue={a?.notes || ""} key={`n-${a?.updated_at}`} placeholder="Contacts, deadlines, how the call went…" />
              <div className="actions mt-2.5"><button type="button" className="btn btn-sm" onClick={() => save({ notes: notes.current!.value }, "Notes saved.")}>Save notes</button></div>
            </section>
            <section aria-labelledby="desc-h">
              <h2 id="desc-h" className="d-title">Job description</h2>
              <div className="desc" tabIndex={0} role="region" aria-labelledby="desc-h">{j.description || "No description was captured for this posting."}</div>
            </section>
          </div>
        </>
      )}
    </Dialog>
  );
}
