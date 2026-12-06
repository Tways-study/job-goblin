import type { ReactNode } from "react";

/** Tiny markdown subset (headings, bullets, **bold**) rendered as React text nodes only. */
export function MdLite({ text }: { text: string }) {
  const inline = (s: string) => {
    const out: ReactNode[] = []; let last = 0, k = 0;
    for (const m of s.matchAll(/\*\*(.+?)\*\*/g)) { out.push(s.slice(last, m.index)); out.push(<strong key={k++}>{m[1]}</strong>); last = (m.index ?? 0) + m[0].length; }
    out.push(s.slice(last)); return out;
  };
  const blocks: ReactNode[] = []; let ul: ReactNode[] | null = null; let k = 0;
  const flush = () => { if (ul) { blocks.push(<ul key={k++}>{ul}</ul>); ul = null; } };
  for (const raw of (text || "").split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    const b = line.match(/^[-*•]\s+(.*)/) || line.match(/^\d+[.)]\s+(.*)/);
    if (b) { (ul ||= []).push(<li key={k++}>{inline(b[1])}</li>); continue; }
    flush();
    const hd = line.match(/^#{1,4}\s+(.*)/);
    blocks.push(hd ? <h3 key={k++}>{inline(hd[1].replace(/\*\*/g, ""))}</h3> : <p key={k++}>{inline(line)}</p>);
  }
  flush();
  return <div className="prose">{blocks}</div>;
}
