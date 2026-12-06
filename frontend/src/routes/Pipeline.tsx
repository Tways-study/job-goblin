import { useRef, useState } from "react";
import { useStore } from "../state/store";
import { STATUSES } from "../lib/constants";
import { useEntrance } from "../motion/gsap";
import { ScoreDisc } from "../components/ScoreDisc";
import { Empty } from "../components/Empty";
import type { Status } from "../lib/types";

export function Pipeline() {
  const { jobs, status, setStatus, openJob, landed } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<Status | null>(null);
  const tracked = jobs.filter(j => j.status);
  useEntrance(ref);
  if (!tracked.length) {
    return (
      <div ref={ref} className="view">
        <Empty title="No applications yet" actions={<a className="btn btn-red" href="#/jobs">Browse jobs</a>}>
          <p>Open any job and choose a stage, or use “Prepare application” to start one. Entries appear here.</p>
        </Empty>
      </div>
    );
  }
  return (
    <div ref={ref} className="view">
      <div className="lanes">
        {STATUSES.map(([key, label]) => {
          const items = tracked.filter(j => j.status === key);
          return (
            <section key={key} className={`lane stage-${key} ${over === key ? "is-over" : ""}`} aria-label={label} data-rise
              onDragOver={(e) => { e.preventDefault(); setOver(key); }} onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); const id = +e.dataTransfer.getData("text/plain"); if (id) setStatus(id, key); }}>
              <h2 className="lane-head"><span>{label}</span><span className="tabular">{items.length}</span></h2>
              {items.length ? (
                <ul className="lane-list">
                  {items.map(j => (
                    <li key={j.id} className={`entry ${landed === j.id ? "landed" : ""}`} draggable
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", String(j.id)); e.currentTarget.classList.add("dragging"); }}
                      onDragEnd={(e) => e.currentTarget.classList.remove("dragging")}>
                      <div className="entry-top">
                        <button type="button" className="entry-open" onClick={() => openJob(j.id)}>
                          <span className="entry-title">{j.title}</span><span className="entry-co">{j.company}</span>
                        </button>
                        <ScoreDisc score={j.score} min={status?.min_score} />
                      </div>
                      <select aria-label={`Move ${j.title} to`} value={j.status!} onChange={(e) => setStatus(j.id, e.target.value as Status | "")}>
                        {STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                        <option value="">Remove from board</option>
                      </select>
                    </li>
                  ))}
                </ul>
              ) : <p className="lane-empty">Drop an entry here</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
