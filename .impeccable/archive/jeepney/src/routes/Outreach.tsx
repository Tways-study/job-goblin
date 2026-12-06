import { useRef } from "react";
import { useStore } from "../state/store";
import { Icon } from "../lib/icons";
import { plural } from "../lib/format";
import { useEntrance } from "../motion/gsap";
import { OutreachRow } from "../components/OutreachRow";
import { Empty } from "../components/Empty";

const TIPS = [
  "Open with who you are and why you are calling, in one sentence. Then ask: “Do you have two minutes?”",
  "Ask for advice, a short chat, or who the right person is. Asking for a job outright makes it easy to say no.",
  "Have one real reason for this company ready, and one concrete thing you have built.",
  "On voicemail: your name, one reason, your number twice, under 30 seconds.",
  "Follow up in 3 to 7 days. Stop after two or three attempts on a channel, and take a no gracefully.",
  "Use the business numbers and addresses people publish for work. Respect “no” and any do-not-call rules where you live.",
];

export function OutreachView() {
  const { outreach: items, ai, openNewOutreach } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useEntrance(ref);
  const groups = [
    ["Follow up now", items.filter(o => o.due)],
    ["To contact", items.filter(o => o.status === "planned")],
    ["Waiting for a reply", items.filter(o => o.status === "contacted" && !o.due)],
    ["In conversation", items.filter(o => o.status === "replied" || o.status === "meeting")],
    ["Closed", items.filter(o => o.status === "closed")],
  ].filter(([, l]) => (l as unknown[]).length) as [string, typeof items][];

  return (
    <div ref={ref} className="view">
      <div className="toolbar" data-rise>
        <button type="button" className="btn btn-red" onClick={() => openNewOutreach()}><Icon name="plus" />New outreach</button>
        {items.length > 0 && <span className="note">{items.length} {plural(items.length, "person", "people")} tracked</span>}
      </div>
      {!items.length ? (
        <Empty title="No outreach yet" actions={<button type="button" className="btn btn-red" onClick={() => openNewOutreach()}>Add your first contact</button>}>
          <p>Many internships are filled before they are posted. Add a recruiter, hiring manager or engineer you want to reach, and {ai} drafts the call script, the voicemail and the email.</p>
        </Empty>
      ) : groups.map(([title, list]) => (
        <section key={title} className="group" aria-label={title}>
          <div className="sec-head"><h2 className="sec-title">{title}</h2><span className="sec-meta tabular">{list.length}</span></div>
          <ol className="rows">{list.map(o => <OutreachRow key={o.id} o={o} />)}</ol>
        </section>
      ))}
      <section className="tips" aria-labelledby="tips-h" data-rise>
        <h2 id="tips-h" className="sec-title">How to cold call well</h2>
        <ol>{TIPS.map(t => <li key={t}>{t}</li>)}</ol>
      </section>
    </div>
  );
}
