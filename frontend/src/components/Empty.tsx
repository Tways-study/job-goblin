import { useRef, type ReactNode } from "react";
import { GoblinMark } from "../lib/icons";
import { gsap, reduceMotion, useGSAP } from "../motion/gsap";

/** The goblin peeks over the route line once, then holds still: one moment, no loop. */
export function Empty({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (reduceMotion()) return;
    gsap.from(".peek-goblin", { yPercent: 70, duration: 0.9, ease: "back.out(1.6)", delay: 0.15 });
    gsap.to(".peek-goblin", { rotation: -6, duration: 0.18, yoyo: true, repeat: 3, delay: 1.0, ease: "sine.inOut", transformOrigin: "50% 100%" });
  }, { scope: ref });
  return (
    <div className="empty" ref={ref}>
      <div className="peek"><GoblinMark className="peek-goblin" /></div>
      <h2 className="empty-title">{title}</h2>
      <p className="prompt" aria-hidden="true">goblin@burrow:~$ <span className="caret" /></p>
      {children && <div className="empty-body">{children}</div>}
      {actions && <div className="actions justify-center">{actions}</div>}
    </div>
  );
}
