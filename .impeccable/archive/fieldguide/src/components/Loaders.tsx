import type { RouteKey } from "../lib/constants";
import { GoblinMark } from "../lib/icons";

/**
 * The logo as a reloader: the goblin outline holds still while a solid copy fills it from the bottom,
 * then it starts over. The native <progress> is the semantic source of truth (indeterminate, labelled); the mark is only the picture.
 * Reduced motion slows the fill to a crawl instead of stopping it, so the user can still tell work is happening.
 */
export function GoblinLoader({ size = "md", label = "Loading" }: { size?: "sm" | "md" | "lg"; label?: string }) {
  return (
    <span className={`goblin-loader goblin-loader-${size}`}>
      <GoblinMark className="gl-base" />
      <GoblinMark className="gl-fill" />
      <progress className="sr-only" aria-label={label} />
    </span>
  );
}

const bar = (w: string, key?: number) => <i key={key} className="sk sk-line" style={{ inlineSize: w }} />;

function SkRows({ n = 6 }: { n?: number }) {
  return (
    <ol className="rows sk-rows" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <li key={i} className="row sk-row">
          <span className="sk sk-tally" />
          <span className="row-main">{bar(`${62 - (i % 3) * 9}%`)}{bar(`${40 + (i % 2) * 12}%`)}</span>
          <span className="sk sk-tag" />
          <span className="row-end"><i className="sk sk-line" style={{ inlineSize: 80 }} /><i className="sk sk-btn" /></span>
        </li>
      ))}
    </ol>
  );
}

function SkToolbar() {
  return (
    <div className="toolbar sk-toolbar" aria-hidden="true">
      <i className="sk sk-input" /><i className="sk sk-seg" /><i className="sk sk-seg" />
    </div>
  );
}

function SkLanes() {
  return (
    <div className="lanes" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="lane">
          <div className="lane-head">{bar("46%")}</div>
          {i < 2 && <div className="entry"><span className="sk sk-line" style={{ inlineSize: "80%" }} /><span className="sk sk-line" style={{ inlineSize: "55%" }} /></div>}
        </div>
      ))}
    </div>
  );
}

function SkReading() {
  return (
    <div className="reading sk-reading" aria-hidden="true">
      <i className="sk sk-title" />
      <div className="sk-bars">{[88, 72, 60, 44, 38, 30].map((w, i) => (
        <div key={i} className="sk-bar"><i className="sk sk-line" style={{ inlineSize: 90 }} /><i className="sk sk-line" style={{ inlineSize: `${w}%` }} /></div>
      ))}</div>
    </div>
  );
}

function SkDoc() {
  return (
    <div className="doc" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="doc-sec">
          <div className="doc-label">{bar("60%")}</div>
          <div className="doc-body sk-fields"><i className="sk sk-input" /><i className="sk sk-input" />{i === 0 && <i className="sk sk-drop" />}</div>
        </div>
      ))}
    </div>
  );
}

function SkToday() {
  return (
    <div aria-hidden="true">
      <div className="sk-headline"><i className="sk sk-display" /><i className="sk sk-display" style={{ inlineSize: "38%" }} /></div>
      <div className="today-grid">
        <SkRows n={6} />
        <div className="today-side"><i className="sk sk-plate" /><i className="sk sk-plate" style={{ blockSize: 210 }} /></div>
      </div>
    </div>
  );
}

/** Route-shaped placeholder shown until the first data has arrived. Decorative; the loader announces the wait. */
export function RouteSkeleton({ route }: { route: RouteKey }) {
  return (
    <div className="view sk-view" aria-busy="true">
      <div className="sk-status"><GoblinLoader size="md" label="Loading your search" /><span>Fetching your search…</span></div>
      {route === "today" ? <SkToday />
        : route === "jobs" ? <><SkToolbar /><SkRows n={8} /></>
        : route === "outreach" ? <SkRows n={5} />
        : route === "pipeline" ? <SkLanes />
        : route === "profile" ? <SkDoc />
        : <SkReading />}
    </div>
  );
}
