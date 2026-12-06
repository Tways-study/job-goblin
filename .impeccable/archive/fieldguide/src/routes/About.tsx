import { useRef } from "react";
import { useStore } from "../state/store";
import { useEntrance } from "../motion/gsap";

export function About() {
  const { status, tracked } = useStore();
  const ref = useRef<HTMLDivElement>(null);
  useEntrance(ref);
  const { total, scored, good } = status!.jobs;
  const stages: [number, string, string][] = [
    [total, "roles collected", "from every board, in one place"],
    [scored, "scored 0–100", "against my resume, with reasons"],
    [good, `worth my time (${status!.min_score}+)`, "the only ones I read closely"],
    [tracked, "applications in motion", "forms filled, I press Submit"],
  ];
  const top = Math.max(total, 1);
  return (
    <div ref={ref} className="view reading">
      <section className="chapter">
        <h2 className="chapter-title chapter-xl" data-paint data-speed="0.95">The grind</h2>
        <p className="lede" data-rise>I’m a student looking for an internship and an entry-level job. Every board has its own form, “entry level” roles ask for years of experience, and I couldn’t tell which postings were worth an hour of effort. Most days I applied blind.</p>
      </section>
      <section className="chapter">
        <h2 className="chapter-title chapter-xl" data-paint data-speed="0.95">The fix</h2>
        <p className="lede" data-rise>So I built this. It gathers openings in one place and scores each one against my resume, showing why it fits and which skills I’m missing. When I pick one, it fills in the form and stops. I review everything and press Submit myself.</p>
      </section>
      <section className="chapter">
        <h2 className="chapter-title chapter-xl" data-paint data-speed="0.95">The call</h2>
        <p className="lede" data-rise>Applying online is only half the job. Cold calling, emailing and messaging people directly is essential for landing an internship or starting a career, because many roles are filled before they are ever posted. This finds the openings and drafts the script, the voicemail and the email. The calling is still on me.</p>
        <a className="link mt-4 inline-flex" href="#/outreach">Open Outreach</a>
      </section>
      <section className="chapter" aria-labelledby="funnel-h">
        <h2 id="funnel-h" className="chapter-title" data-paint>My search so far</h2>
        <ol className="funnel">
          {stages.map(([n, label, note]) => (
            <li key={label} data-rise>
              <span className="funnel-n tabular">{n}</span>
              <span className="funnel-label"><b>{label}</b><small>{note}</small></span>
              <span className="funnel-bar" aria-hidden="true"><i style={{ inlineSize: `${Math.max(2, Math.round(n / top * 100))}%` }} /></span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
