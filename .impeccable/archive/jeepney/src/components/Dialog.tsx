import { useEffect, useRef, type ReactNode } from "react";
import { pauseSmoother } from "../motion/gsap";

/** A native modal <dialog>: top layer, Esc and light dismiss for free, smoother paused while open. */
export function Dialog({ open, onClose, className, labelledBy, children }:
  { open: boolean; onClose: () => void; className: string; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { d.showModal(); pauseSmoother(true); }
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    const d = ref.current; if (!d) return;
    const onClose = () => { pauseSmoother(false); onCloseRef.current(); };
    d.addEventListener("close", onClose);
    // Safari lacks <dialog closedby>: dismiss when a press both starts and ends outside the box.
    let down = false;
    const outside = (e: PointerEvent) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    const pd = (e: PointerEvent) => { down = outside(e); };
    const pu = (e: PointerEvent) => { if (down && outside(e)) d.close(); };
    const native = "closedBy" in HTMLDialogElement.prototype;
    if (!native) { d.addEventListener("pointerdown", pd); d.addEventListener("pointerup", pu); }
    return () => { d.removeEventListener("close", onClose); d.removeEventListener("pointerdown", pd); d.removeEventListener("pointerup", pu); };
  }, []);

  return (
    <dialog ref={ref} className={className} aria-labelledby={labelledBy} {...({ closedby: "any" } as Record<string, string>)}>
      {open ? children : null}
    </dialog>
  );
}
