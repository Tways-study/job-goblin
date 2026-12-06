import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useStore } from "../state/store";
import { STATUSES } from "../lib/constants";
import { plural } from "../lib/format";
import { countUp, useEntrance } from "../motion/gsap";
import { JobRow } from "../components/JobRow";
import { Empty } from "../components/Empty";
import { Icon } from "../lib/icons";

function useNextStop(): { title: string; body: string; action: ReactNode } {
  const { status: st, jobs, ai, doScrape, doScore, openJob } = useStore();
  const s = st!;
  const top = jobs.find(j => j.score != null && j.score >= s.min_score && !j.status);
  const due = s.outreach?.due || 0;
  if (due) return { title: "Follow up today", body: `${due} ${due === 1 ? "person is" : "people are"} waiting on a follow-up from you. A short, friendly nudge is often what gets the reply.`, action: <a className="btn btn-ink" href="#/outreach">Open outreach</a> };
  if (!s.jobs.total) return { title: "Find your first roles", body: "Pulls from company boards, RemoteOK, Indeed, Kalibrr and more. Internships are included.", action: <button type="button" className="btn btn-ink" onClick={doScrape}>Find new jobs</button> };
  if (!s.has_key) return { title: `Connect ${ai}`, body: "Needed to score jobs and write cover letters. Your key stays on this computer.", action: <a className="btn btn-ink" href="#/profile">Add API key</a> };
  if (!s.has_profile) return { title: "Add your resume", body: `A PDF is enough. ${ai} reads it once so every job can be scored against you.`, action: <a className="btn btn-ink" href="#/profile">Upload resume</a> };
  if (!s.jobs.scored) return { title: "Score your matches", body: `${ai} rates each role from 0 to 100 against your resume.`, action: <button type="button" className="btn btn-ink" onClick={doScore}>Score matches</button> };
  if (top) return { title: "Apply to your best match", body: `${top.title} at ${top.company} scores ${top.score}.`, action: <button type="button" className="btn btn-ink" onClick={() => openJob(top.id)}>Review it</button> };
  return { title: "You’re caught up", body: "Everything that fits is already in your pipeline. Check back after the next search.", action: <button type="button" className="btn btn-ink" onClick={doScrape}>Search again</button> };
}

export function Today() {
  const { status: st, jobs, tracked } = useStore();
  const s = st!;
  const ref = useRef<HTMLDivElement>(null);
  const num = useRef<HTMLElement>(null);
  const next = useNextStop();
  const week = jobs.filter(j => j.first_seen && Date.now() - new Date(j.first_seen).getTime() < 7 * 864e5).length;

  let headline: ReactNode;
  if (!s.jobs.total) headline = "The burrow is empty. Go hunting.";
  else if (!s.jobs.scored) headline = <><em ref={num}>{s.jobs.total}</em> {plural(s.jobs.total, "job", "jobs")} found. Score them to see which fit.</>;
  else if (!s.jobs.good) headline = <>No strong matches yet. <em ref={num}>{s.jobs.scored}</em> scored so far.</>;
  else headline = <><em ref={num}>{s.jobs.good}</em> {plural(s.jobs.good, "shiny", "shinies")} worth a look.</>;

  const ranked = jobs.filter(j => j.score != null).slice(0, 6);
  const list = ranked.length ? ranked : [...jobs].sort((a, b) => new Date(b.first_seen || 0).getTime() - new Date(a.first_seen || 0).getTime()).slice(0, 6);

  useEntrance(ref);
  useEffect(() => { if (num.current) countUp(num.current, Number(num.current.textContent)); }, []);

  return (
    <div ref={ref} className="view">
      <section className="masthead" aria-label="Summary">
        <p className="headline" data-paint data-speed="0.92">{headline}</p>
        <p className="fare-strip" data-rise>
          <a href="#/jobs"><b>{s.jobs.total}</b> jobs collected</a>
          <span><b>{s.jobs.scored}</b> scored</span>
          <span><b>{week}</b> new this week</span>
          <a href="#/pipeline"><b>{tracked}</b> {plural(tracked, "application", "applications")} in motion</a>
        </p>
      </section>

      <div className="today-grid">
        <section aria-labelledby="best">
          <div className="sec-head">
            <h2 id="best" className="sec-title">{ranked.length ? "Best matches" : "Latest finds"}</h2>
            <span className="sec-meta">{list.length} of {s.jobs.total} entries</span>
            <a className="link" href="#/jobs">See all jobs</a>
          </div>
          {list.length ? <ol className="rows">{list.map(j => <JobRow key={j.id} job={j} />)}</ol>
            : <Empty title="Nothing here yet"><p>Press “Find new jobs” and the first results will show up in a minute.</p></Empty>}
        </section>

        <div className="today-side">
          <section className="next-stop" data-rise aria-labelledby="next">
            <h2 id="next">{next.title}</h2>
            <p>{next.body}</p>
            <div>{next.action}</div>
          </section>
          <section className="route" data-rise aria-labelledby="route-h">
            <div className="sec-head"><h2 id="route-h" className="sec-title">Pipeline</h2><a className="link" href="#/pipeline">Open board</a></div>
            <ol className="route-line">
              {STATUSES.map(([k, l]) => (
                <li key={k} className={`route-stop stage-${k} ${s.applications[k] ? "" : "is-zero"}`} style={{ "--n": s.applications[k] } as CSSProperties}>
                  <a href="#/pipeline"><span className="route-tab" aria-hidden="true" /><span>{l}</span><span className="tabular">{s.applications[k]}</span></a>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>

      <a className="closing" href="#/about" data-rise>
        <span>Why I built this <Icon name="arrow" /></span>
        <span className="closing-sub">The grind, the fix, and the funnel so far.</span>
      </a>
    </div>
  );
}
