import type { Outreach } from "../lib/types";
import { CHANNEL, O_LABEL } from "../lib/constants";
import { fmtDay, initial, plural } from "../lib/format";
import { useStore } from "../state/store";

export function OutreachRow({ o }: { o: Outreach }) {
  const { openOutreach } = useStore();
  const who = o.contact_name || "Company line";
  return (
    <li className="row row-o" data-rise>
      <span className="fare fare-mid fare-md" aria-hidden="true" data-coin><b>{initial(o.company)}</b></span>
      <div className="row-main">
        <button type="button" className="row-open" onClick={() => openOutreach(o.id)}>
          <span className="row-title">{who}</span>
        </button>
        <span className="row-sub">{[o.contact_role, o.company].filter(Boolean).join(" · ")}</span>
        <span className="row-skills">{o.job_title || "Introduction, no specific posting"}</span>
      </div>
      <div className="row-tags">
        <span className="tag">{CHANNEL[o.channel]}</span>
        <span className={`tag ${o.status === "replied" || o.status === "meeting" ? "tag-hot" : ""}`}>{O_LABEL[o.status]}</span>
        {o.call_script && <span className="tag">Script ready</span>}
      </div>
      <div className="row-end">
        {o.due ? <span className="tag tag-alert">Follow up now</span>
          : o.status === "contacted" && o.follow_up_on ? <span className="row-src">Follow up {fmtDay(o.follow_up_on)}</span> : null}
        {o.attempts > 0 && <span className="row-src">{o.attempts} {plural(o.attempts, "attempt", "attempts")}</span>}
      </div>
    </li>
  );
}
