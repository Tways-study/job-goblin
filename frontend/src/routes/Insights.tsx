import { useEffect, useRef, useState } from "react";
import { useStore } from "../state/store";
import { api } from "../lib/api";
import { ago, skillName } from "../lib/format";
import { Icon } from "../lib/icons";
import { MdLite } from "../lib/md";
import { useEntrance } from "../motion/gsap";
import { RouteSkeleton } from "../components/Loaders";
import { Empty } from "../components/Empty";

interface Gap { skill: string; pct: number; have: boolean }
interface Region { total_jobs: number; gap: Gap[]; trend: Record<string, number> }
interface Report { extracted: number; days: number; regions: Record<string, Region>; salary: Record<string, { median: number }>;
  summary: string; summary_at: string | null; companies: [string, number][]; has_profile: boolean }

export function Insights() {
  const { status, ai, runTask, loadStatus, toast, doScrape, insightRegion, setInsightRegion } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const [r, setR] = useState<Report | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => { api<Report>("GET", "/insights").then(setR, (e: Error) => setErr(e.message)); }, [tick]);
  useEntrance(ref, [!!r, insightRegion]);

  const refresh = () => {
    if (!status?.has_key) { toast(`Add your ${ai} API key first.`, true); location.hash = "#/profile"; return; }
    if (!status.has_profile) { toast("Upload your resume first.", true); location.hash = "#/profile"; return; }
    runTask("Analysing the market…", () => api("POST", "/insights/refresh"), async () => { await loadStatus(); setTick(t => t + 1); toast("Analysis updated."); });
  };

  if (err) return <div ref={ref} className="view"><Empty title="Could not load insights"><p>{err}</p></Empty></div>;
  if (!r) return <div ref={ref}><RouteSkeleton route="insights" /></div>;
  if (!r.extracted) {
    return (
      <div ref={ref} className="view">
        <Empty title="No market data yet" actions={<><button type="button" className="btn" onClick={doScrape}>Find new jobs</button><button type="button" className="btn btn-red" onClick={refresh}>Analyse the market</button></>}>
          <p>{ai} reads each posting once, pulls out the skills it asks for, and compares them with your resume. Collect some jobs first, then run the analysis.</p>
        </Empty>
      </div>
    );
  }
  const reg = r.regions[insightRegion];
  const rows = reg.gap.slice(0, 15), max = Math.max(1, ...rows.map(x => x.pct));
  const have = reg.gap.filter(x => x.have).length;
  const sal = Object.entries(r.salary);

  return (
    <div ref={ref} className="view reading">
      <div className="toolbar" data-rise>
        <div className="seg" role="group" aria-label="Region">
          {([["all", "All"], ["ph", "Philippines"], ["remote", "Remote"]] as const).map(([k, l]) =>
            <button key={k} type="button" aria-pressed={insightRegion === k} onClick={() => setInsightRegion(k)}>{l}</button>)}
        </div>
        <span className="note">{reg.total_jobs} jobs analysed in the last {r.days} days</span>
        <button type="button" className="btn ml-auto" onClick={refresh}><Icon name="spark" />Refresh analysis</button>
      </div>

      <section className="chapter" aria-labelledby="skills-h">
        <h2 id="skills-h" className="chapter-title" data-paint>Skills employers ask for</h2>
        <p className="chapter-sub" data-rise>{r.has_profile ? `You cover ${have} of the top ${reg.gap.length}.` : "Upload a resume to see your gaps."}</p>
        <p className="legend" data-rise><span><i className="sw sw-have" />You have it</span><span><i className="sw sw-gap" />Gap</span></p>
        <ol className="bars">
          {rows.map(x => {
            const d = reg.trend[x.skill];
            return (
              <li key={x.skill} className={`bar ${x.have ? "bar-have" : "bar-gap"}`} data-rise>
                <span className="bar-name" title={skillName(x.skill)}>{skillName(x.skill)}</span>
                <span className="bar-track" role="img" aria-label={`${skillName(x.skill)} appears in ${x.pct}% of jobs. ${x.have ? "You have this skill." : "Skill gap."}`}>
                  <span className="bar-fill" style={{ inlineSize: `${(x.pct / max) * 100}%` }} />
                </span>
                <span className="bar-pct tabular">
                  {d ? <span className={`delta ${d > 0 ? "up" : "down"}`}>{d > 0 ? "▲" : "▼"}{Math.abs(d)}</span> : null}{x.pct}%
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="chapter" aria-labelledby="advice-h">
        <h2 id="advice-h" className="chapter-title" data-paint>What to do about it</h2>
        {r.summary_at && <p className="chapter-sub" data-rise>Written {ago(r.summary_at)}</p>}
        <div data-rise>{r.summary ? <MdLite text={r.summary} /> : <p className="note">Press “Refresh analysis” for {ai}'s advice on what to learn next and which roles fit you now.</p>}</div>
      </section>

      <div className="chapter-pair">
        <section className="chapter" aria-labelledby="pay-h">
          <h2 id="pay-h" className="chapter-title" data-paint>Pay</h2>
          {sal.length ? <>
            <dl className="ledger">{sal.map(([cur, v]) => <div key={cur} data-rise><dt>{cur} median</dt><dd className="tabular">{Math.round(v.median).toLocaleString()}</dd></div>)}</dl>
            <p className="note mt-3">Midpoint of listed ranges. Currencies are never mixed.</p>
          </> : <p className="note">Few postings list a salary, so there is nothing to compare yet.</p>}
        </section>
        <section className="chapter" aria-labelledby="hire-h">
          <h2 id="hire-h" className="chapter-title" data-paint>Hiring most</h2>
          <dl className="ledger">{r.companies.slice(0, 6).map(([c, n]) => <div key={c} data-rise><dt>{c}</dt><dd className="tabular">{n}</dd></div>)}</dl>
        </section>
      </div>
    </div>
  );
}
