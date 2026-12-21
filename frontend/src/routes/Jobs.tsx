import { useMemo, useRef, useState, useEffect } from "react";
import { useStore } from "../state/store";
import { SOURCE_LABEL } from "../lib/constants";
import { Icon } from "../lib/icons";
import { useEntrance, refreshEffects } from "../motion/gsap";
import { JobRow } from "../components/JobRow";
import { Empty } from "../components/Empty";
import type { Filters } from "../lib/types";

const CAP = 300;

export function Jobs() {
  const { jobs, filters: f, setFilters, doScrape } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(f.q);
  useEffect(() => { const t = setTimeout(() => setFilters({ q }), 90); return () => clearTimeout(t); }, [q, setFilters]);

  const results = useMemo(() => {
    const needle = f.q.trim().toLowerCase();
    const r = jobs.filter(j =>
      (f.region === "all" || j.region === f.region) && (!f.intern || j.internship) &&
      (!f.min || (j.score ?? -1) >= f.min) && (f.source === "all" || j.source === f.source) &&
      (f.tier === "all" || j.trust_tier === f.tier) && (!f.hideFlagged || j.flags.length === 0) &&
      (!needle || `${j.title} ${j.company} ${j.location} ${j.skills.join(" ")}`.toLowerCase().includes(needle)));
    const t = (x: string | null) => new Date(x || 0).getTime();
    if (f.sort === "match") r.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || t(b.first_seen) - t(a.first_seen));
    else if (f.sort === "new") r.sort((a, b) => t(b.first_seen) - t(a.first_seen));
    else r.sort((a, b) => a.company.localeCompare(b.company));
    return r;
  }, [jobs, f]);

  const sources = useMemo(() => [...new Set(jobs.map(j => j.source))].sort(), [jobs]);
  useEntrance(ref);
  useEffect(() => { refreshEffects(); }, [results.length]);

  const clear = () => { setQ(""); setFilters({ q: "", region: "all", intern: false, min: 0, source: "all", tier: "all", hideFlagged: false }); };

  return (
    <div ref={ref} className="view">
      <div className="toolbar" role="search" data-rise>
        <label className="search">
          <Icon name="search" />
          <input id="q" type="search" placeholder="Search title, company, skill" aria-label="Search jobs" value={q} onChange={e => setQ(e.target.value)} />
          <kbd aria-hidden="true">/</kbd>
        </label>
        <div className="seg" role="group" aria-label="Region">
          {([["all", "All"], ["ph", "Philippines"], ["remote", "Remote"]] as [Filters["region"], string][]).map(([k, l]) =>
            <button key={k} type="button" aria-pressed={f.region === k} onClick={() => setFilters({ region: k })}>{l}</button>)}
        </div>
        <button type="button" className="toggle-btn" aria-pressed={f.intern} onClick={() => setFilters({ intern: !f.intern })}>Internships</button>
        <label className="range">Min score
          <input type="range" min={0} max={95} step={5} value={f.min} onChange={e => setFilters({ min: +e.target.value })} />
          <output className="tabular">{f.min}</output>
        </label>
        <select aria-label="Source" value={f.source} onChange={e => setFilters({ source: e.target.value })}>
          <option value="all">All sources</option>
          {sources.map(s => <option key={s} value={s}>{SOURCE_LABEL[s] || s}</option>)}
        </select>
        <select aria-label="Source trust" value={f.tier} onChange={e => setFilters({ tier: e.target.value as Filters["tier"] })}>
          <option value="all">Any trust level</option><option value="verified">Verified</option><option value="listed">Listed</option><option value="unverified">Unverified</option>
        </select>
        <button type="button" className="toggle-btn" aria-pressed={f.hideFlagged} onClick={() => setFilters({ hideFlagged: !f.hideFlagged })}>Hide flagged</button>
        <select aria-label="Sort" value={f.sort} onChange={e => setFilters({ sort: e.target.value as Filters["sort"] })}>
          <option value="match">Best match</option><option value="new">Newest</option><option value="co">Company A–Z</option>
        </select>
      </div>
      <p className="result-meta" aria-live="polite">
        <b className="tabular">{results.length}</b> of {jobs.length} entries
        <span className="kbd-hint" aria-hidden="true"> · <kbd>j</kbd>/<kbd>k</kbd> move · <kbd>Enter</kbd> open · <kbd>s</kbd> save</span>
      </p>
      {results.length ? (
        <>
          <ol className="rows">{results.slice(0, CAP).map(j => <JobRow key={j.id} job={j} />)}</ol>
          {results.length > CAP && <p className="note mt-4">Showing the first {CAP}. Narrow the filters to see the rest.</p>}
        </>
      ) : jobs.length ? (
        <Empty title="No jobs match these filters" actions={<button type="button" className="btn" onClick={clear}>Clear filters</button>}>
          <p>Loosen the minimum score or clear the search.</p>
        </Empty>
      ) : (
        <Empty title="No jobs yet" actions={<button type="button" className="btn btn-red" onClick={doScrape}>Find new jobs</button>}>
          <p>Run a search to fill this list.</p>
        </Empty>
      )}
    </div>
  );
}
