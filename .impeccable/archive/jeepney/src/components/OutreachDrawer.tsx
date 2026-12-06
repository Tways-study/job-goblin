import { useRef, useState } from "react";
import { useStore } from "../state/store";
import { api } from "../lib/api";
import { CHANNEL, O_LABEL, O_STATUS } from "../lib/constants";
import { fmtDay, plural } from "../lib/format";
import { Icon } from "../lib/icons";
import type { Outreach, OStatus } from "../lib/types";
import { Dialog } from "./Dialog";

type DraftKey = "call_script" | "voicemail" | "email_subject" | "email_body" | "linkedin_note" | "follow_up_text";

function Body({ o }: { o: Outreach }) {
  const { status, ai, toast, loadStatus, loadOutreach, setOutreach, runTask, closeDrawer } = useStore();
  const [days, setDays] = useState(5);
  const [li, setLi] = useState(o.linkedin_note.length);
  const [armed, setArmed] = useState(false);
  const t = useRef<Partial<Record<DraftKey, HTMLTextAreaElement | HTMLInputElement | null>>>({});
  const c = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});
  const follow = useRef<HTMLInputElement>(null);
  const notes = useRef<HTMLTextAreaElement>(null);
  const who = o.contact_name || "Company line";

  const apply = (n: Outreach) => setOutreach(list => list.map(x => (x.id === n.id ? n : x)));
  const patch = async (b: object, msg?: string) => {
    try { apply(await api<Outreach>("PATCH", `/outreach/${o.id}`, b)); await loadStatus(); if (msg) toast(msg); return true; }
    catch (e) { toast((e as Error).message, true); return false; }
  };
  const log = async (kind: string) => {
    try { const n = await api<Outreach>("POST", `/outreach/${o.id}/log`, { kind, days }); apply(n); await loadStatus(); toast(`Logged. Follow-up set for ${fmtDay(n.follow_up_on)}.`); }
    catch (e) { toast((e as Error).message, true); }
  };
  const val = (k: DraftKey) => t.current[k]?.value || "";
  const copy = (s: string) => navigator.clipboard.writeText(s).then(() => toast("Copied."), () => toast("Could not copy.", true));
  const ta = (k: DraftKey, rows: number, ph: string) => (
    <textarea ref={el => { t.current[k] = el; }} rows={rows} placeholder={ph} aria-label={k.replace(/_/g, " ")} defaultValue={o[k]}
      onInput={k === "linkedin_note" ? (e) => setLi(e.currentTarget.value.length) : undefined} />
  );
  const sec = (title: string, body: React.ReactNode, get: () => string, extra?: React.ReactNode) => (
    <section><div className="d-head"><h2 className="d-title">{title}</h2><div className="actions">{extra}
      <button type="button" className="btn btn-sm btn-quiet" onClick={() => copy(get())}><Icon name="copy" />Copy</button></div></div>{body}</section>
  );
  const cf = (k: string, label: string, type = "text") => (
    <label className="field"><span>{label}</span><input ref={el => { c.current[k] = el; }} type={type} autoComplete="off" defaultValue={(o as any)[k]} /></label>
  );

  return (
    <>
      <header className="drawer-head">
        <div className="stripes" aria-hidden="true"><i /><i /><i /></div>
        <div className="drawer-row">
          <div className="min-w-0 flex-1">
            <h1 id="drawer-title" className="drawer-title">{who}</h1>
            <p className="drawer-co">{[o.contact_role, o.company, o.job_title].filter(Boolean).join(" · ")}</p>
          </div>
          <button type="button" className="btn btn-icon btn-quiet" aria-label="Close" onClick={closeDrawer}><Icon name="x" /></button>
        </div>
        <div className="tags-row">
          <span className="tag">{CHANNEL[o.channel]}</span>
          {o.due && <span className="tag tag-alert">Follow up now</span>}
          {o.attempts > 0 && <span className="tag">{o.attempts} {plural(o.attempts, "attempt", "attempts")}</span>}
        </div>
        <div className="actions">
          <button type="button" className="btn btn-red" onClick={() => {
            if (!status?.has_key) { toast(`Add your ${ai} API key first.`, true); closeDrawer(); location.hash = "#/profile"; return; }
            if (!status.has_profile) { toast("Upload your resume first.", true); closeDrawer(); location.hash = "#/profile"; return; }
            runTask("Writing outreach…", () => api("POST", `/outreach/${o.id}/generate`), async () => { await loadOutreach(); toast("Drafts ready. Read them aloud once before you use them."); });
          }}><Icon name="spark" />{o.call_script ? `Rewrite with ${ai}` : `Write with ${ai}`}</button>
          <select aria-label="Status" value={o.status} onChange={(e) => patch({ status: e.target.value }, `Marked ${O_LABEL[e.target.value as OStatus]}.`)}>
            {O_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      </header>
      <div className="drawer-body" key={o.updated_at || ""}>
        <section>
          <h2 className="d-title">Log an attempt</h2>
          <div className="actions">
            <button type="button" className="btn btn-sm" onClick={() => log("call")}>I called</button>
            <button type="button" className="btn btn-sm" onClick={() => log("voicemail")}>Left voicemail</button>
            <button type="button" className="btn btn-sm" onClick={() => log("email")}>I emailed</button>
            <button type="button" className="btn btn-sm" onClick={() => log("message")}>I messaged</button>
            <select aria-label="Follow up in" value={days} onChange={e => setDays(+e.target.value)}>{[3, 5, 7, 10].map(n => <option key={n} value={n}>Follow up in {n} days</option>)}</select>
          </div>
          <div className="actions mt-3 items-end">
            <label className="field basis-56"><span>Follow-up date</span><input ref={follow} type="date" defaultValue={o.follow_up_on || ""} /></label>
            <button type="button" className="btn btn-sm" onClick={() => patch({ follow_up_on: follow.current!.value }, "Follow-up date saved.")}>Save date</button>
          </div>
        </section>
        {sec("Call script", ta("call_script", 11, `Your call script appears here. Press “Write with ${ai}”, or write your own.`), () => val("call_script"))}
        {sec("Voicemail", ta("voicemail", 5, "A voicemail under 30 seconds."), () => val("voicemail"))}
        {sec("Email", <div className="grid gap-2"><input ref={el => { t.current.email_subject = el; }} type="text" defaultValue={o.email_subject} aria-label="Email subject" placeholder="Subject" />{ta("email_body", 8, "A short email.")}</div>,
          () => `${val("email_subject")}\n\n${val("email_body")}`)}
        {sec("LinkedIn note", ta("linkedin_note", 3, "A connection note, 300 characters or fewer."), () => val("linkedin_note"), <span className={`note tabular ${li > 300 ? "text-red" : ""}`}>{li}/300</span>)}
        {sec("Follow-up message", ta("follow_up_text", 4, "A follow-up to send a few days later."), () => val("follow_up_text"))}
        <div className="actions"><button type="button" className="btn btn-ink" onClick={() => patch({
          call_script: val("call_script"), voicemail: val("voicemail"), email_subject: val("email_subject"),
          email_body: val("email_body"), linkedin_note: val("linkedin_note"), follow_up_text: val("follow_up_text") }, "Drafts saved.")}>Save drafts</button></div>
        <section>
          <h2 className="d-title">Contact</h2>
          <div className="form">
            <div className="field-row">{cf("contact_name", "Name")}{cf("contact_role", "Role")}</div>
            <div className="field-row">{cf("contact_email", "Email", "email")}{cf("contact_phone", "Phone", "tel")}</div>
            <div className="field-row">{cf("company", "Company")}
              <label className="field"><span>Main channel</span><select ref={el => { c.current.channel = el; }} defaultValue={o.channel}>{Object.entries(CHANNEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            </div>
          </div>
          <div className="actions mt-3">
            <button type="button" className="btn btn-sm" onClick={() => patch(Object.fromEntries(Object.entries(c.current).map(([k, el]) => [k, el?.value ?? ""])), "Contact saved.")}>Save contact</button>
            <button type="button" className="btn btn-sm btn-quiet text-red" onClick={async () => {
              if (!armed) { setArmed(true); setTimeout(() => setArmed(false), 4000); return; }
              try { await api("DELETE", `/outreach/${o.id}`); setOutreach(l => l.filter(x => x.id !== o.id)); await loadStatus(); closeDrawer(); toast("Deleted."); }
              catch (x) { toast((x as Error).message, true); }
            }}>{armed ? "Click again to delete" : "Delete"}</button>
          </div>
        </section>
        <section>
          <h2 className="d-title">Notes</h2>
          <textarea ref={notes} rows={4} aria-label="Notes" defaultValue={o.notes} placeholder="What they said, names to ask for, best time to call…" />
          <div className="actions mt-2.5"><button type="button" className="btn btn-sm" onClick={() => patch({ notes: notes.current!.value }, "Notes saved.")}>Save notes</button></div>
        </section>
      </div>
    </>
  );
}

export function OutreachDrawer() {
  const { drawer, closeDrawer, outreach } = useStore();
  const o = drawer?.kind === "outreach" ? outreach.find(x => x.id === drawer.id) : undefined;
  return (
    <Dialog open={!!o} onClose={closeDrawer} className="drawer" labelledBy="drawer-title">
      {o && <Body o={o} />}
    </Dialog>
  );
}
