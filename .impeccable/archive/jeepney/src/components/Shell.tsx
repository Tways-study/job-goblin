import { useEffect, type ReactNode } from "react";
import { useStore } from "../state/store";
import { ROUTES, type RouteKey } from "../lib/constants";
import { GoblinMark, Icon } from "../lib/icons";
import { scrollToTop, useSmoother } from "../motion/gsap";
import { Toasts } from "./Toasts";

function Rail() {
  const { status, route, tracked, ai } = useStore();
  const counts: Partial<Record<RouteKey, number>> = { jobs: status?.jobs.total, pipeline: tracked, outreach: status?.outreach?.due };
  return (
    <nav className="rail" aria-label="Primary">
      <a className="brand" href="#/today" aria-label="Job Goblin, Today">
        <GoblinMark className="brand-mark" />
        <span className="brand-name">Job<br />Goblin</span>
      </a>
      <ul className="nav">
        {(Object.entries(ROUTES) as [RouteKey, (typeof ROUTES)[RouteKey]][]).filter(([, r]) => r.inNav).map(([k, r]) => (
          <li key={k}>
            <a href={`#/${k}`} aria-current={route === k ? "page" : undefined}>
              <Icon name={r.icon} /><span>{r.nav}</span>
              {counts[k] ? <span className="nav-count">{counts[k]}</span> : null}
            </a>
          </li>
        ))}
      </ul>
      {status && (
        <div className="rail-foot">
          <p><span className={`lamp ${status.has_key ? "on" : "off"}`} />{status.has_key ? `${ai} connected` : "No API key"}</p>
          <p><span className={`lamp ${status.has_profile ? "on" : "off"}`} />{status.has_profile ? "Resume read" : "No resume yet"}</p>
          <p className="tabular">AI spend ${status.usage.cost_usd.toFixed(2)}</p>
          <a href="#/about" className="rail-about">Why this exists</a>
        </div>
      )}
    </nav>
  );
}

function TopBar() {
  const { route, busy, doScrape, doScore } = useStore();
  const r = ROUTES[route];
  return (
    <header className="topbar">
      <div className="min-w-0">
        <h1 className="page-title" data-lag="0.15">{r.title}</h1>
        <p className="page-sub">{r.sub}</p>
      </div>
      <div className="actions">
        <button type="button" className="btn" onClick={doScore} aria-busy={!!busy}>Score matches</button>
        <button type="button" className="btn btn-red" onClick={doScrape} aria-busy={!!busy}>Find new jobs</button>
      </div>
    </header>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { route } = useStore();
  useSmoother();
  useEffect(() => {
    document.title = `${ROUTES[route].title} · Job Goblin`;
    scrollToTop();
  }, [route]);
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
      <Rail />
      <Toasts />
      <div id="smooth-wrapper">
        <div id="smooth-content">
          <main id="main" tabIndex={-1}>
            <TopBar />
            <div className="stripes" aria-hidden="true"><i /><i /><i /></div>
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
