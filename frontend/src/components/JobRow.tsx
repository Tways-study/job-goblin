import type { Job } from "../lib/types";
import { SOURCE_LABEL, STATUS_LABEL, TIER_LABEL } from "../lib/constants";
import { ago, skillName } from "../lib/format";
import { useStore } from "../state/store";
import { ScoreDisc } from "./ScoreDisc";

export function JobRow({ job }: { job: Job }) {
  const { status, openJob, setStatus, landed, toast } = useStore();
  const meta = [job.internship && "Internship", job.remote && "Remote", job.salary].filter(Boolean) as string[];
  return (
    <li className={`row ${landed === job.id ? "landed" : ""}`} data-rise>
      <ScoreDisc score={job.score} min={status?.min_score} />
      <div className="row-main">
        <button type="button" className="row-open" data-job-id={job.id} onClick={() => openJob(job.id)}>
          <span className="row-title">{job.title}</span>
        </button>
        <span className="row-sub">{job.company}{job.location ? ` · ${job.location}` : ""}</span>
        {job.skills.length > 0 && <span className="row-skills">{job.skills.slice(0, 4).map(skillName).join(" · ")}</span>}
      </div>
      <div className="row-tags">
        {meta.map(m => <span key={m} className={`tag ${m === "Internship" ? "tag-hot" : ""}`}>{m}</span>)}
        {job.trust_tier && <span className={`tag tag-tier tag-${job.trust_tier}`}>{TIER_LABEL[job.trust_tier]}</span>}
        {job.flags.length > 0 && <span className="tag tag-flag" title={job.flags.map(f => f.reason).join(" ")}>⚠ {job.flags.length} red flag{job.flags.length > 1 ? "s" : ""}</span>}
      </div>
      <div className="row-end">
        <span className="row-src">{SOURCE_LABEL[job.source] || job.source} · {ago(job.first_seen)}</span>
        {job.status
          ? <span className={`stage-label stage-${job.status}`}>{STATUS_LABEL[job.status]}</span>
          : <button type="button" className="btn btn-xs" onClick={async () => { await setStatus(job.id, "saved"); toast(`Saved ${job.title}.`); }}>Save</button>}
      </div>
    </li>
  );
}
