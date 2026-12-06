import { useEffect, useRef, useState, type FormEvent } from "react";
import { useStore } from "../state/store";
import { api } from "../lib/api";
import { SOURCE_LABEL } from "../lib/constants";
import { Icon } from "../lib/icons";
import { useEntrance } from "../motion/gsap";
import { TagInput } from "../components/TagInput";
import { RouteSkeleton } from "../components/Loaders";
import { Empty } from "../components/Empty";

interface Prefs { target_pay: number | null; currency: string; settings: string[]; cities: string[] }
interface Usage { purpose: string; calls: number; cost_usd: number }
type Cfg = Record<string, any>;

function Section({ id, title, aside, children }: { id: string; title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="doc-sec" aria-labelledby={id} data-rise>
      <div className="doc-label"><h2 id={id} className="sec-title">{title}</h2>{aside}</div>
      <div className="doc-body">{children}</div>
    </section>
  );
}

function PreferencesForm({ prefs }: { prefs: Prefs }) {
  const { toast } = useStore();
  const [settings, setSettings] = useState(prefs.settings);
  const cities = useRef(prefs.cities);
  const pay = useRef<HTMLInputElement>(null);
  const cur = useRef<HTMLSelectElement>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const raw = pay.current!.value.replace(/[,\s]/g, "");
    if (raw && !(Number(raw) > 0)) { toast("Target pay must be a number above zero.", true); pay.current!.focus(); return; }
    try { await api("PUT", "/preferences", { ...prefs, settings, cities: cities.current, target_pay: raw ? Number(raw) : null, currency: cur.current!.value }); toast("Preferences saved."); }
    catch (err) { toast((err as Error).message, true); }
  };
  const box = (k: string, l: string) => (
    <label className="check"><input type="checkbox" checked={settings.includes(k)} onChange={(e) => setSettings(s => e.target.checked ? [...s, k] : s.filter(x => x !== k))} />{l}</label>
  );
  return (
    <form className="form" onSubmit={save} aria-labelledby="prefs-h">
      <p className="note">Used for the pay and location bars on each job. Saved only on this computer.</p>
      <div className="field-row">
        <label className="field"><span>Target monthly pay</span><input ref={pay} type="text" inputMode="numeric" autoComplete="off" placeholder="30,000" defaultValue={prefs.target_pay ?? ""} /></label>
        <label className="field"><span>Currency</span><select ref={cur} defaultValue={prefs.currency}>{["PHP", "USD"].map(c => <option key={c}>{c}</option>)}</select></label>
      </div>
      <fieldset className="field"><legend>Work settings you accept</legend><div className="checks">{box("remote", "Remote")}{box("hybrid", "Hybrid")}{box("onsite", "On-site")}</div></fieldset>
      <div className="field"><span>Preferred cities</span><TagInput values={prefs.cities} onChange={v => { cities.current = v; }} placeholder="e.g. Makati" label="Preferred cities" /></div>
      <div className="actions"><button type="submit" className="btn btn-ink">Save preferences</button></div>
    </form>
  );
}

export function ProfileView() {
  const { status: st, ai, toast, loadStatus, runTask } = useStore();
  const s = st!;
  const ref = useRef<HTMLDivElement>(null);
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [usage, setUsage] = useState<Usage[]>([]);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const key = useRef<HTMLInputElement>(null);
  const draft = useRef<Cfg>({});

  useEffect(() => {
    api<Cfg>("GET", "/settings").then(c => { draft.current = JSON.parse(JSON.stringify(c)); draft.current.sources ||= {}; draft.current.scoring ||= {}; setCfg(c); }, (e: Error) => setErr(e.message));
    api<Usage[]>("GET", "/usage").then(setUsage, () => {});
    api<Prefs>("GET", "/preferences").then(setPrefs, () => {});
  }, []);
  useEntrance(ref, [!!cfg]);

  const readResume = () => runTask<{ skills: number }>("Reading resume…", () => api("POST", "/profile/build"), async (r) => { await loadStatus(); toast(`Found ${r.skills} skills.`); });
  const upload = async (f: File) => {
    const fd = new FormData(); fd.append("file", f);
    try {
      await api("POST", "/resume", fd); toast("Resume saved."); await loadStatus();
      if (s.has_key) readResume(); else toast("Add your API key, then read the resume.");
    } catch (e) { toast((e as Error).message, true); }
  };
  const saveKey = async () => {
    try { await api("PUT", "/settings/key", { key: key.current!.value }); key.current!.value = ""; toast("API key saved."); await loadStatus(); }
    catch (e) { toast((e as Error).message, true); }
  };
  const saveSearch = async () => {
    try { await api("PUT", "/settings", draft.current); toast("Search settings saved."); await loadStatus(); } catch (e) { toast((e as Error).message, true); }
  };

  if (err) return <div ref={ref} className="view"><Empty title="Could not load settings"><p>{err}</p></Empty></div>;
  if (!cfg) return <div ref={ref}><RouteSkeleton route="profile" /></div>;
  const p = s.profile, d = draft.current;

  return (
    <div ref={ref} className="view doc">
      <Section id="resume-h" title="Resume">
        {p && (
          <div className="who">
            <p className="who-name">{p.name || "Your profile"}</p>
            {p.headline && <p className="note">{p.headline}</p>}
            <p className="note">{[p.location, p.years ? `${p.years} yrs experience` : ""].filter(Boolean).join(" · ")}</p>
          </div>
        )}
        <div className={`drop ${over ? "is-over" : ""}`} tabIndex={0} role="button" aria-label="Upload resume PDF"
          onClick={() => file.current?.click()} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.current?.click(); } }}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) upload(f); }}>
          <Icon name="upload" /><strong>{s.has_resume ? "Replace resume" : "Drop your resume PDF here"}</strong><span className="note">or click to choose a file</span>
        </div>
        <input ref={file} type="file" accept="application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        {s.has_resume && s.has_key && <div className="actions mt-3"><button type="button" className="btn btn-sm" onClick={readResume}><Icon name="spark" />{p ? "Read it again" : "Read resume"}</button></div>}
        {p?.skills?.length ? (
          <div className="field mt-5"><span>Skills {ai} found (edit freely)</span>
            <TagInput values={p.skills} placeholder="Add a skill" onChange={async (v) => { try { await api("PATCH", "/profile", { skills: v }); } catch (e) { toast((e as Error).message, true); } }} />
          </div>
        ) : null}
      </Section>

      {prefs && <Section id="prefs-h" title="What you want"><PreferencesForm prefs={prefs} /></Section>}

      <Section id="key-h" title="AI API key" aside={<span className={`tag ${s.has_key ? "tag-hot" : "tag-alert"}`}>{s.has_key ? "Connected" : "Missing"}</span>}>
        <p className="note mb-3">Used for scoring, cover letters and insights ({ai}, model {s.model}). Your resume and job text are sent to that provider. A Claude (sk-ant-), Meta (LLM_) or Gemini (AIza) key works; saving one switches to it. Stored in .env on this computer only.</p>
        <div className="actions">
          <input ref={key} className="grow basis-60" type="password" autoComplete="off" aria-label="AI API key" placeholder={s.has_key ? "Key saved. Paste a new one to replace it" : "sk-ant-…, LLM_… or AIza…"} />
          <button type="button" className="btn btn-ink" onClick={saveKey}>Save key</button>
        </div>
      </Section>

      <Section id="usage-h" title="AI usage" aside={<span className="note tabular">${s.usage.cost_usd.toFixed(2)} · {s.usage.calls} calls</span>}>
        {usage.length ? <dl className="ledger">{usage.map(u => <div key={u.purpose}><dt>{u.purpose}</dt><dd className="tabular">{u.calls} · ${u.cost_usd.toFixed(3)}</dd></div>)}</dl> : <p className="note">Nothing yet.</p>}
      </Section>

      <Section id="search-h" title="Your search">
        <div className="form">
          <div className="field"><span>Roles you want</span><TagInput values={d.target_roles || []} onChange={v => { d.target_roles = v; }} placeholder="e.g. backend developer" label="Roles you want" /></div>
          <div className="field"><span>Keywords that boost a match</span><TagInput values={d.keywords || []} onChange={v => { d.keywords = v; }} placeholder="e.g. python" label="Keywords that boost a match" /></div>
          <div className="field"><span>Hide titles containing</span><TagInput values={d.exclude_title_keywords || []} onChange={v => { d.exclude_title_keywords = v; }} placeholder="e.g. sales" label="Hide titles containing" /></div>
          <fieldset className="field"><legend>Sources</legend>
            <div className="switches">
              <label className="switch"><span>Include internships</span><input type="checkbox" defaultChecked={d.include_internships !== false} onChange={e => { d.include_internships = e.target.checked; }} /></label>
              {Object.keys(SOURCE_LABEL).map(k => (
                <label key={k} className="switch"><span>{SOURCE_LABEL[k]}</span><input type="checkbox" defaultChecked={d.sources?.[k] !== false} onChange={e => { d.sources[k] = e.target.checked; }} /></label>
              ))}
            </div>
          </fieldset>
          <label className="field"><span>A “strong match” starts at</span>
            <input type="text" inputMode="numeric" className="max-w-30" defaultValue={String(d.scoring?.min_score ?? 60)} onChange={e => { d.scoring.min_score = Math.max(0, Math.min(100, parseInt(e.target.value) || 60)); }} />
          </label>
          <div className="actions"><button type="button" className="btn btn-ink" onClick={saveSearch}>Save search settings</button><span className="note">Applies to the next search. config.yaml.bak keeps your previous version.</span></div>
          <p className="note">Company boards to watch are still edited in config.yaml (ats_boards).</p>
        </div>
      </Section>
    </div>
  );
}
