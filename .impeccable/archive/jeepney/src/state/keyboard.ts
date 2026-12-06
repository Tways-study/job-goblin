import { useEffect } from "react";
import { useStore } from "./store";
import { scrollToEl } from "../motion/gsap";

const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") || (document.activeElement as HTMLElement | null)?.isContentEditable;

/** Route-wide shortcuts. "/" jumps to search; j/k walk the visible job rows; s saves the focused one. */
export function useKeyboard() {
  const { route, jobs, setStatus, toast } = useStore();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing() || document.querySelector("dialog[open]")) return;
      if (e.key === "/") {
        e.preventDefault();
        if (route !== "jobs") { location.hash = "#/jobs"; setTimeout(() => document.getElementById("q")?.focus({ preventScroll: true }), 120); }
        else document.getElementById("q")?.focus({ preventScroll: true });
        return;
      }
      const rows = [...document.querySelectorAll<HTMLButtonElement>("#main .row-open[data-job-id]")];
      if (!rows.length) return;
      const i = rows.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        const next = rows[Math.max(0, Math.min(rows.length - 1, i < 0 ? 0 : i + (e.key === "j" ? 1 : -1)))];
        next.focus({ preventScroll: true });
        scrollToEl(next.closest(".row"));
      } else if (e.key === "s" && i >= 0) {
        e.preventDefault();
        const id = Number(rows[i].dataset.jobId);
        const j = jobs.find(x => x.id === id);
        if (j && !j.status) setStatus(id, "saved").then(() => toast(`Saved ${j.title}.`));
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [route, jobs, setStatus, toast]);
}
