import { useRef, useState, type FormEvent } from "react";
import { useStore } from "../state/store";
import { api } from "../lib/api";
import { CHANNEL } from "../lib/constants";
import type { Outreach } from "../lib/types";
import { Dialog } from "./Dialog";

function Form() {
  const { newOutreach: pre, closeNewOutreach, jobs, setOutreach, loadStatus, openOutreach } = useStore();
  const [err, setErr] = useState("");
  const company = useRef<HTMLInputElement>(null);
  const f = useRef<Record<string, HTMLInputElement | HTMLSelectElement | null>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    const v = (k: string) => f.current[k]?.value ?? "";
    try {
      const o = await api<Outreach>("POST", "/outreach", {
        company: company.current!.value, job_id: v("job_id") === "" ? null : +v("job_id"), channel: v("channel"),
        contact_name: v("contact_name"), contact_role: v("contact_role"), contact_email: v("contact_email"), contact_phone: v("contact_phone"),
      });
      setOutreach(l => [o, ...l]); await loadStatus(); closeNewOutreach();
      if (!location.hash.startsWith("#/outreach")) location.hash = "#/outreach";
      openOutreach(o.id);
    } catch (x) { setErr((x as Error).message); }
  };
  const field = (k: string, label: string, type = "text", inputMode?: "email" | "tel") => (
    <label className="field"><span>{label}</span><input ref={el => { f.current[k] = el; }} type={type} inputMode={inputMode} autoComplete="off" /></label>
  );
  return (
    <form onSubmit={submit} noValidate>
      <div className="stripes" aria-hidden="true"><i /><i /><i /></div>
      <h1 id="onew-title" className="modal-title">New outreach</h1>
      <p className="note mb-4">Add someone you found, such as a recruiter, hiring manager or engineer. Details stay on this computer.</p>
      <div className="form">
        <label className="field"><span>Company</span><input ref={company} type="text" required autoComplete="off" defaultValue={pre?.company || ""} autoFocus /></label>
        <div className="field-row">{field("contact_name", "Contact name")}{field("contact_role", "Their role")}</div>
        <div className="field-row">{field("contact_email", "Email", "email", "email")}{field("contact_phone", "Phone", "tel", "tel")}</div>
        <div className="field-row">
          <label className="field"><span>Main channel</span><select ref={el => { f.current.channel = el; }} defaultValue="call">{Object.entries(CHANNEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          <label className="field"><span>Linked job (optional)</span>
            <select ref={el => { f.current.job_id = el; }} defaultValue={pre?.job_id != null ? String(pre.job_id) : ""}
              onChange={(e) => { const j = jobs.find(x => x.id === +e.target.value); if (j && !company.current!.value.trim()) company.current!.value = j.company; }}>
              <option value="">No specific posting</option>
              {jobs.slice(0, 200).map(j => <option key={j.id} value={j.id}>{`${j.title} · ${j.company}`.slice(0, 90)}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p className="form-err" role="alert">{err}</p>
      <div className="modal-foot"><button type="button" className="btn" onClick={closeNewOutreach}>Cancel</button><button type="submit" className="btn btn-ink">Create</button></div>
    </form>
  );
}

export function NewOutreachDialog() {
  const { newOutreach, closeNewOutreach } = useStore();
  return <Dialog open={!!newOutreach} onClose={closeNewOutreach} className="modal" labelledBy="onew-title"><Form /></Dialog>;
}
