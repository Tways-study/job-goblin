import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { useGSAP } from "@gsap/react";
import type { RefObject } from "react";

gsap.registerPlugin(ScrollTrigger, ScrollSmoother, useGSAP);

export { gsap, ScrollTrigger, ScrollSmoother, useGSAP };

export const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Create the page smoother once. Users who ask for less motion get native scrolling and no effects. */
export function useSmoother() {
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const s = ScrollSmoother.create({
        wrapper: "#smooth-wrapper", content: "#smooth-content",
        smooth: 1.2, effects: true, smoothTouch: 0.1, normalizeScroll: false,
      });
      return () => s.kill();
    });
    return () => mm.revert();
  }, []);
}

/** Scroll an element into view through the smoother when there is one, so keyboard triage never fights it. */
export function scrollToEl(el: Element | null, center = true) {
  if (!el) return;
  const s = ScrollSmoother.get();
  if (s) s.scrollTo(el, !reduceMotion(), center ? "center center" : "top 120px");
  else el.scrollIntoView({ block: center ? "center" : "start", behavior: reduceMotion() ? "auto" : "smooth" });
}
export function scrollToTop() {
  const s = ScrollSmoother.get();
  if (s) s.scrollTo(0, false); else window.scrollTo(0, 0);
}
export function pauseSmoother(paused: boolean) { ScrollSmoother.get()?.paused(paused); }

/** Re-scan parallax/lag targets after a route renders, then let ScrollTrigger re-measure. */
export function refreshEffects() {
  const s = ScrollSmoother.get();
  if (s) {
    s.effects().forEach(t => t.kill());
    s.effects("[data-speed], [data-lag]");
  }
  ScrollTrigger.refresh();
}

/**
 * The one authored entrance: the painted headline wipes on left to right, rows settle up,
 * score marks drop in like an ink stamp. Everything is visible by default; reduced motion skips it.
 */
let played = false;
export function useEntrance(scope: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  useGSAP(() => {
    refreshEffects();
    if (reduceMotion()) return;
    const first = !played; played = true;
    const q = gsap.utils.selector(scope);
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    const paint = q("[data-paint]"), rise = first ? q("[data-rise]").slice(0, 24) : [], coin = q("[data-coin]").slice(0, first ? 24 : 6);
    if (paint.length) tl.from(paint, { clipPath: "inset(0 100% 0 0)", duration: 1.1, stagger: 0.12, clearProps: "clipPath" });
    if (rise.length) tl.from(rise, { y: 16, autoAlpha: 0, duration: 0.7, stagger: 0.035 }, paint.length ? "-=0.75" : 0);
    if (coin.length) tl.from(coin, { scale: 1.4, autoAlpha: 0, rotation: -4, duration: 0.5, stagger: 0.035, ease: "expo.out" }, rise.length ? "<0.05" : 0);
  }, { scope, dependencies: deps });
}

/** Count a number up from zero (skipped for reduced motion and tiny numbers). */
export function countUp(el: HTMLElement | null, n: number) {
  if (!el || reduceMotion() || n < 3) return;
  const o = { v: 0 };
  el.style.minWidth = `${String(n).length}ch`;
  gsap.to(o, { v: n, duration: 0.9, ease: "power3.out", onUpdate: () => { el.textContent = String(Math.round(o.v)); } });
}
