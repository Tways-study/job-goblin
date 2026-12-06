/* Job Goblin reel: one paused GSAP timeline, sought frame by frame.
 *
 * Rules that keep a frame-stepped render deterministic:
 *  - every motion is on `tl` (no CSS animations or transitions, no rAF effects);
 *  - anything that is a pure function of time (typing, counters, caret blink, beat pulse, grain, HUD)
 *    is computed in dynamic(t), which runs after each seek;
 *  - all randomness comes from a seeded generator.
 * Timing comes from cues.json, which music.py also reads.
 */
(async () => {
  const CUES = await (await fetch("cues.json")).json();
  await Promise.all([
    document.fonts.load('600 40px "Geist Mono Variable"'),
    document.fonts.load('400 30px "Archivo Variable"'),
  ]);
  await document.fonts.ready;

  const params = new URLSearchParams(location.search);
  const RENDER = params.has("render");
  if (RENDER) document.body.classList.add("render");

  gsap.defaults({ ease: "power3.out", lazy: false });
  gsap.ticker.lagSmoothing(0);
  const tl = gsap.timeline({ paused: true });

  const B = 60 / CUES.bpm;
  const S16 = B / 4;
  const LIME = "#b6ff3c", ONLIME = "#0a0e0a", INK = "#e6efe0", MUTED = "#8d9e89", GROUND = "#0a0e0a";
  const NS = "http://www.w3.org/2000/svg";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const stage = $("#stage");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);

  function mk(tag, cls, parent, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function svgEl(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // mulberry32
  function seeded(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R = seeded(20261206);
  const rs = (a) => (R() - 0.5) * 2 * a;

  // Layout position relative to the stage (offsets ignore transforms, so measure before animating).
  function pos(el) {
    let x = 0, y = 0, e = el;
    while (e && e !== stage) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
  }

  // The app's own icon paths (frontend/src/lib/icons.tsx).
  const ICON = {
    home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
    ext: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
    check: "M5 12.5 10 17.5 19 7",
    spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
    upload: "M12 16V4M7 9l5-5 5 5M4 20h16",
    play: "M7 4.5v15l12-7.5z",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  };
  $$("path[data-i]").forEach((p) => p.setAttribute("d", ICON[p.dataset.i]));

  // ------------------------------------------------------------ helpers on the timeline
  const inn = (target, from, to, at) => { gsap.set(target, from); return tl.to(target, to, at); };
  const ft = (target, from, to, at) => tl.fromTo(target, from, { ...to, immediateRender: false }, at);
  const showScene = (sel, a, b) => {
    tl.set(sel, { visibility: "visible" }, a);
    if (b != null) tl.set(sel, { visibility: "hidden" }, b);
  };
  const flash = (t, peak = 0.6, dur = 0.35) => ft("#flash", { opacity: peak }, { opacity: 0, duration: dur, ease: "power2.out" }, t);
  function shake(t, amp = 16, dur = 0.45) {
    const n = Math.max(3, Math.round((dur * 60) / 3));
    const kf = [];
    for (let i = 0; i < n; i++) {
      const d = 1 - i / n;
      kf.push({ x: rs(amp * d), y: rs(amp * d), rotation: rs(amp * 0.03 * d), duration: dur / n, ease: "none" });
    }
    kf.push({ x: 0, y: 0, rotation: 0, duration: dur / n, ease: "power1.out" });
    tl.to(["#shake", "#shake2"], { keyframes: kf }, t);
  }
  const camTo = (px, py, s, t, dur, ease = "power3.inOut") =>
    tl.to("#cam", { x: (960 - px) * s, y: (540 - py) * s, scale: s, duration: dur, ease }, t);
  const camReset = (t) => tl.set("#cam", { x: 0, y: 0, scale: 1, rotation: 0 }, t);
  const drawPath = (p) => { p.setAttribute("pathLength", "1"); gsap.set(p, { strokeDasharray: 1, strokeDashoffset: 1 }); };
  function splitChars(el, text, cls = "ch") {
    return [...text].map((c) => mk("span", cls, el, c === " " ? "&nbsp;" : c));
  }

  // ------------------------------------------------------------ background grid with registration ticks
  const grid = $("#grid");
  const hLines = [], vLines = [], ticks = [];
  for (let y = 60; y <= 1080; y += 80) hLines.push(svgEl("line", { x1: 0, x2: 1920, y1: y, y2: y }, grid));
  for (let x = 0; x <= 1920; x += 80) vLines.push(svgEl("line", { y1: 0, y2: 1080, x1: x, x2: x }, grid));
  for (let y = 60; y <= 1080; y += 160)
    for (let x = 0; x <= 1920; x += 160) {
      const g = svgEl("path", { d: `M${x - 6} ${y}h12M${x} ${y - 6}v12`, class: "tick" }, grid);
      ticks.push(g);
    }
  gsap.set(hLines, { scaleX: 0, svgOrigin: "960 540" });
  gsap.set(vLines, { scaleY: 0, svgOrigin: "960 540" });
  gsap.set(ticks, { scale: 0, transformOrigin: "50% 50%" });
  tl.to(hLines, { scaleX: 1, duration: 1.1, ease: "expo.inOut", stagger: { each: 0.03, from: "center" } }, 0.05);
  tl.to(vLines, { scaleY: 1, duration: 1.1, ease: "expo.inOut", stagger: { each: 0.02, from: "center" } }, 0.15);
  tl.to(ticks, { scale: 1, duration: 0.3, ease: "back.out(3)", stagger: { each: 0.012, from: "random" } }, 0.7);

  // HUD
  gsap.set("#hud", { autoAlpha: 0 });
  gsap.set("#hud .cm", { scale: 0 });
  tl.to("#hud", { autoAlpha: 1, duration: 0.4 }, 0.5);
  tl.to("#hud .cm", { scale: 1, duration: 0.5, ease: "back.out(2)", stagger: 0.06 }, 0.5);

  // ============================================================ 0–4 s  BOOT
  showScene("#s-intro", 0, 4.0);
  const eyes = $$("#s-intro .eyes i");
  const eyesBox = $("#s-intro .eyes");
  const line = $(".prompt-line"), typed = $("#s-intro .typed"), caret = $("#s-intro .caret");
  typed.textContent = CUES.typing.text;
  const lineW = line.offsetWidth;
  line.style.left = `${960 - lineW / 2}px`;
  const caretOrigin = { x: 960 - lineW / 2 + caret.offsetLeft + caret.offsetWidth / 2, y: 500 + caret.offsetTop + caret.offsetHeight / 2 };
  typed.textContent = "";

  gsap.set(eyes, { scale: 0 });
  tl.to(eyes, { scale: 1, duration: 0.55, ease: "back.out(3)", stagger: 0.09 }, 0.3);
  for (const t of [1.5, 2.75]) tl.to(eyes, { scaleY: 0.08, duration: 0.06, ease: "power2.in", yoyo: true, repeat: 1 }, t);
  inn(line, { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "power3.inOut" }, 0.5);
  inn(".intro-sub", { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.6 }, 1.1);
  // Enter
  tl.to(".pl-hl", { scaleX: 1, duration: 0.12, ease: "power2.out" }, CUES.enter);
  tl.set([".prompt-line", ".prompt-line .pr"], { color: ONLIME }, CUES.enter + 0.03);
  tl.set(caret, { backgroundColor: ONLIME }, CUES.enter + 0.03);
  tl.to(".intro-sub", { autoAlpha: 0, y: -10, duration: 0.15 }, CUES.enter);
  tl.to(eyes, { y: -60, autoAlpha: 0, duration: 0.3, ease: "power2.in", stagger: 0.04 }, CUES.enter + 0.08);
  gsap.set("#s-intro", { transformOrigin: `${caretOrigin.x}px ${caretOrigin.y}px` });
  tl.to("#s-intro", { scale: 11, duration: 0.42, ease: "power4.in" }, 3.56);
  tl.to("#s-intro", { filter: "blur(5px)", duration: 0.3, ease: "power2.in" }, 3.68);
  flash(3.94, 0.9, 0.4);

  // ============================================================ 4–8 s  HUNT
  showScene("#s-hunt", 3.98, 8.0);
  const slams = $$("#s-hunt .slam");
  gsap.set(slams, { yPercent: 110 });
  slams.forEach((s, i) => {
    ft(s, { yPercent: 115, scale: 1.3, rotation: i % 2 ? 3 : -3, filter: "blur(14px)" },
      { yPercent: 0, scale: 1, rotation: 0, filter: "blur(0px)", duration: 0.4, ease: "expo.out" }, 4 + i * B);
  });
  ft(".slams", { scale: 1.05 }, { scale: 1, duration: 0.35, ease: "expo.out" }, 4.5);
  tl.fromTo(".slams", { scale: 1.06 }, { scale: 1, duration: 0.35, ease: "expo.out", immediateRender: false }, 5.0);
  tl.to(slams, { yPercent: -115, duration: 0.32, ease: "power3.in", stagger: 0.05 }, 5.35);
  shake(4.0, 22, 0.5);

  const SOURCES = ["Greenhouse", "Lever", "Ashby", "RemoteOK", "Indeed", "Glassdoor", "Kalibrr", "JobStreet"];
  const srcBox = $("#s-hunt .sources");
  const srcTags = SOURCES.map((n) => mk("span", "tag", srcBox, n));
  const srcHome = [];
  gsap.set(srcTags, { scale: 0 });
  srcTags.forEach((tg, i) => {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const x = Math.cos(a) * 790, y = Math.sin(a) * 405;
    srcHome.push({ x, y });
    const t0 = CUES.pops[i];
    tl.fromTo(tg, { x: 0, y: 0, scale: 0.2, rotation: rs(40) },
      { x, y, scale: 1, rotation: rs(10), duration: 0.75, ease: "back.out(1.5)", immediateRender: false }, t0);
    tl.to(tg, { x: x * 1.07 + rs(40), y: y * 1.1 + rs(30), rotation: `+=${rs(8)}`, duration: 6.2 - (t0 + 0.75), ease: "sine.inOut" }, t0 + 0.75);
  });

  const sparkBox = $("#s-hunt .sparks");
  for (let i = 0; i < 30; i++) {
    const s = mk("i", "", sparkBox);
    const a = R() * Math.PI * 2, d = 260 + R() * 720;
    gsap.set(s, { scale: 0 });
    ft(s, { x: 0, y: 0, scale: 1.2 + R(), rotation: 0 },
      { x: Math.cos(a) * d, y: Math.sin(a) * d * 0.62, rotation: R() * 540, scale: 0, duration: 0.8 + R() * 0.5, ease: "expo.out" }, 4.0 + R() * 0.05);
  }

  // ============================================================ 5.4–12 s  LEDGER (counter lives in its header)
  showScene("#s-ledger", 5.4, 12.0);
  const JOBS = [
    { t: "Full-Stack Developer Intern", c: "Achieve Without Borders, Inc. (AWB) · Makati, Philippines", tag: "Internship", hot: true, src: "Indeed", s: 88 },
    { t: "Integration Reliability Engineer Intern", c: "Stripe · Singapore", tag: "Internship", hot: true, src: "Greenhouse", s: 82 },
    { t: "Full Stack Web Developer", c: "BHPH Car Sales & Rentals · Work from Home", tag: "PHP 31K–50K", src: "Indeed", s: 68 },
    { t: "Backend Developer Intern", c: "Circuit Solutions Incorporated · Ortigas", tag: "Internship", hot: true, src: "Indeed", s: 68 },
    { t: "Software Engineer React js and Node js", c: "NCS Philippines Inc. · Taguig", tag: null, src: "Kalibrr", s: 68 },
    { t: "Software Engineer", c: "Sprout Solutions · Pasig", tag: null, src: "Kalibrr", s: 64 },
  ];
  const UNSORTED = [3, 0, 5, 2, 1, 4]; // display order before ranking; JOBS is already ranked
  const ROW_H = 104;
  const rowsBox = $("#s-ledger .rows");
  const rows = UNSORTED.map((ji, slot) => {
    const j = JOBS[ji];
    const r = mk("div", "row" + (j.s >= 80 ? " top" : ""), rowsBox);
    r.innerHTML = `<i class="wash"></i><div class="sc"><b class="num">–</b><span class="gauge${j.s >= 80 ? " top" : ""}">${"<i></i>".repeat(10)}</span></div>
      <div class="tx"><div class="ti">${j.t}</div><div class="co">${j.c}</div></div>
      <div class="tg">${j.tag ? `<span class="tag${j.hot ? " tag-hot" : ""}">${j.tag}</span>` : ""}</div>
      <div class="src"><span class="age">${j.src} · 4d ago</span></div><i class="rl"></i>`;
    gsap.set(r, { y: slot * ROW_H });
    return { el: r, job: j, rank: ji, slot, num: $(".num", r), cells: $$(".gauge i", r) };
  });

  const counter = $("#counter");
  const cp = pos(counter);
  gsap.set(counter, { x: 960 - cp.cx, y: 520 - cp.cy, scale: 5.4, autoAlpha: 0, transformOrigin: "50% 50%" });
  gsap.set([".stats .sl", ".stats .sep", ".stats .stat:not(:first-child)", ".led-title", ".led-head .rule span", ".led-head .rule i"], { autoAlpha: 0 });
  tl.set(counter, { autoAlpha: 1 }, 5.45);
  ft(counter, { scale: 7, filter: "blur(12px)" }, { scale: 5.4, filter: "blur(0px)", duration: 0.4, ease: "expo.out" }, 5.45);
  inn(".count-label", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 5.6);
  tl.to(".count-label", { autoAlpha: 0, y: -16, duration: 0.2, ease: "power2.in" }, 6.3);
  tl.to(counter, { x: 0, y: 0, scale: 1, duration: 0.55, ease: "power4.inOut" }, 6.32);
  tl.to([".stats .sl", ".stats .sep", ".stats .stat:not(:first-child)"], { autoAlpha: 1, duration: 0.35, stagger: 0.06 }, 6.75);

  // Source tags fly into the ledger and stretch into rows
  srcTags.forEach((tg, i) => {
    if (i >= 6) {
      tl.to(tg, { x: srcHome[i].x * 2.4, y: srcHome[i].y * 2.4, autoAlpha: 0, duration: 0.45, ease: "power3.in" }, 6.3);
      return;
    }
    const land = CUES.pops[8 + i];
    const ty = 400 + i * ROW_H + ROW_H / 2 - 540;
    tl.to(tg, { x: 0, y: ty, rotation: 0, scale: 1.1, duration: 0.3, ease: "power3.in" }, land - 0.3);
    tl.to(tg, { scaleX: 24, scaleY: 0.06, autoAlpha: 0, duration: 0.28, ease: "power2.out" }, land);
  });
  rows.forEach((r) => {
    const land = CUES.pops[8 + r.slot];
    const parts = [$(".sc", r.el), $(".tx", r.el), $(".tg", r.el), $(".src", r.el)];
    gsap.set(parts, { clipPath: "inset(0% 50% 0% 50%)" });
    gsap.set($(".rl", r.el), { scaleX: 0, transformOrigin: "50% 50%" });
    gsap.set($(".wash", r.el), { scaleX: 1, opacity: 0 });
    tl.to($(".rl", r.el), { scaleX: 1, duration: 0.5, ease: "expo.out" }, land);
    ft($(".wash", r.el), { opacity: 1, scaleX: 0.2 }, { opacity: 0, scaleX: 1, duration: 0.6, ease: "power2.out" }, land);
    tl.to(parts, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out", stagger: 0.03 }, land + 0.04);
  });

  tl.to([".led-title", ".led-head .rule i"], { autoAlpha: 1, duration: 0.3 }, 6.95);
  inn(".led-head .rule span", { scaleX: 0 }, { scaleX: 1, autoAlpha: 1, duration: 0.7, ease: "expo.inOut" }, 6.95);

  // ============================================================ 8–12 s  RANK
  const ltB = $(".led-title .lt-b");
  ltB.textContent = "";
  const parts1 = splitChars(ltB, "Ranked against ");
  const em = mk("em", "", ltB);
  const parts2 = splitChars(em, "your resume");
  const parts3 = splitChars(ltB, ".");
  const ltChars = [...parts1, ...parts2, ...parts3];
  gsap.set(ltChars, { yPercent: 110 });
  tl.to(".led-title .lt-a", { yPercent: -110, duration: 0.3, ease: "power3.in" }, 7.85);
  tl.to(ltChars, { yPercent: 0, duration: 0.5, ease: "expo.out", stagger: 0.014 }, 8.0);

  rows.forEach((r, i) => {
    const t = CUES.scoreRows[i];
    const lit = Math.round(r.job.s / 10);
    tl.set(r.num, { color: r.job.s >= 80 ? LIME : INK }, t);
    ft(r.num, { scale: 1.6, transformOrigin: "0% 60%" }, { scale: 1, duration: 0.45, ease: "back.out(3)" }, t);
    r.cells.forEach((c, j) => {
      if (j < lit) ft(c, { scaleY: 0.1, opacity: 0.18 }, { scaleY: 1, opacity: 1, duration: 0.22, ease: "back.out(4)" }, t + j * 0.028);
    });
    ft($(".wash", r.el), { opacity: 0.9, scaleX: 1 }, { opacity: 0, duration: 0.55, ease: "power2.out" }, t);
    r.scoreAt = t;
  });

  // FLIP-style rank sort
  const SORT = 10.9;
  rows.forEach((r, k) => {
    const dir = Math.sign(r.rank - r.slot);
    tl.to(r.el, { y: r.rank * ROW_H, duration: 0.55, ease: "power3.inOut" }, SORT + k * 0.025);
    if (dir) tl.to(r.el, { keyframes: [{ x: dir < 0 ? 34 : -20, duration: 0.27, ease: "sine.out" }, { x: 0, duration: 0.28, ease: "sine.in" }] }, SORT + k * 0.025);
  });
  const topRow = rows.find((r) => r.rank === 0);
  tl.to(rows.filter((r) => r.rank !== 0).map((r) => r.el), { opacity: 0.32, duration: 0.3 }, 11.45);
  ft($(".wash", topRow.el), { opacity: 1, scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.45, ease: "expo.out" }, 11.45);
  camTo(330, 400 + ROW_H / 2, 1.7, 11.45, 0.55, "power3.in");
  tl.to("#s-ledger", { filter: "blur(3px)", duration: 0.2, ease: "power2.in" }, 11.8);
  camReset(12.0);

  // ============================================================ 12–16 s  READ (match breakdown)
  showScene("#s-drawer", 12.0, 16.2);
  flash(12.0, 0.75, 0.35);
  shake(12.0, 16, 0.4);
  const drTitle = $(".dr-title");
  const tMask = mk("span", "m", drTitle);
  const tChars = splitChars(tMask, "Full-Stack Developer Intern");
  gsap.set(tChars, { yPercent: 115 });
  tl.to(tChars, { yPercent: 0, duration: 0.55, ease: "expo.out", stagger: 0.012 }, 12.0);
  inn(".dr-meta", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "expo.out" }, 12.12);
  inn(".dr-tag .tag", { scale: 0, rotation: -12 }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(3)" }, 12.22);
  const big = $(".dr-score .big");
  inn(big, { scale: 2.6, rotation: -8, filter: "blur(18px)", autoAlpha: 0, transformOrigin: "100% 60%" },
    { scale: 1, rotation: 0, filter: "blur(0px)", autoAlpha: 1, duration: 0.5, ease: "expo.out" }, 12.0);
  const bigCells = [];
  const gBig = $(".g-big");
  for (let j = 0; j < 10; j++) {
    const c = mk("i", j < 9 ? "lit" : "", gBig);
    if (j < 9) c.style.background = LIME;
    bigCells.push(c);
  }
  gsap.set(bigCells, { scaleY: 0 });
  tl.to(bigCells, { scaleY: 1, duration: 0.3, ease: "back.out(4)", stagger: 0.03 }, 12.15);
  inn(".dr-btns .btn", { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "back.out(1.8)", stagger: 0.07 }, 12.25);
  inn(".dr-rule span", { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: "expo.inOut" }, 12.3);
  inn(".dr-rule i", { scaleY: 0 }, { scaleY: 1, duration: 0.3, ease: "back.out(3)", stagger: 0.4 }, 12.3);
  inn(".dr-bars .h", { autoAlpha: 0, x: -20 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 12.35);

  const BARS = [
    ["Skills & experience", "Excellent", 1.0, true],
    ["Compensation", "Not listed", 0, false],
    ["Wellbeing & culture", "Good", 0.75, true],
    ["Location & work setting", "Good", 0.8, true],
  ];
  const barsBox = $(".dr-bars");
  BARS.forEach(([lab, val, pct, go], i) => {
    const b = mk("div", "bar", barsBox, `<div class="bl"><span>${lab}</span><span class="bv${go ? " go" : ""}">${val}</span></div><div class="tr"><i class="fl"></i></div>`);
    const tr = $(".tr", b), fl = $(".fl", b), bv = $(".bv", b), lb = $(".bl span", b);
    if (!pct) tr.style.background = "repeating-linear-gradient(135deg, #243024 0 2px, transparent 2px 9px), #0e140e";
    inn(tr, { scaleX: 0 }, { scaleX: 1, duration: 0.55, ease: "expo.inOut" }, 12.35 + i * 0.07);
    inn(lb, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 12.4 + i * 0.07);
    gsap.set(bv, { autoAlpha: 0, y: 22 });
    const t = CUES.bars[i];
    tl.to(bv, { autoAlpha: 1, y: 0, duration: 0.4, ease: "back.out(3)" }, t);
    if (pct) ft(fl, { scaleX: 0 }, { scaleX: pct, duration: 0.55, ease: "expo.out" }, t);
    ft(tr, { scaleY: 1.6 }, { scaleY: 1, duration: 0.4, ease: "back.out(3)" }, t);
  });

  inn(".dr-why .h:not(.h2)", { autoAlpha: 0, x: -20 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 13.85);
  const WHY = ["Stack matches the skills on your resume", "Open to students and new grads", "Makati, inside your search area"];
  const checksBox = $(".checks");
  WHY.forEach((w, i) => {
    const li = mk("li", "", checksBox, `<svg viewBox="0 0 24 24"><path d="${ICON.check}"/></svg><span class="ct">${w}</span>`);
    const p = $("path", li);
    drawPath(p);
    const t = CUES.checks[i];
    tl.to(p, { strokeDashoffset: 0, duration: 0.3, ease: "power2.out" }, t);
    ft($("svg", li), { scale: 1.6 }, { scale: 1, duration: 0.4, ease: "back.out(3)" }, t);
    inn($(".ct", li), { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.45, ease: "expo.out" }, t + 0.05);
  });
  inn(".dr-why .h2", { autoAlpha: 0, x: -20 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 14.85);
  const gapsBox = $(".gaps");
  ["Odoo ERP", "Django or Flask", "PostgreSQL"].forEach((g, i) => {
    const tg = mk("span", "tag tag-wash", gapsBox, g);
    inn(tg, { scale: 0, rotation: i % 2 ? 14 : -14 }, { scale: 1, rotation: 0, duration: 0.55, ease: "back.out(3)" }, CUES.pops[14 + i]);
  });

  tl.fromTo("#cam", { scale: 1 }, { scale: 1.035, duration: 3.3, ease: "sine.inOut", immediateRender: false }, 12.1);
  const prepBtn = $("#prep-btn");
  const pb = pos(prepBtn);
  camTo(pb.cx, pb.cy, 1.75, 15.45, 0.55, "power3.inOut");
  const cur1 = $("#cursor1");
  gsap.set(cur1, { x: pb.cx + 520, y: pb.cy + 380, transformOrigin: "10% 10%" });
  tl.set(cur1, { opacity: 1 }, 15.3);
  tl.to(cur1, { x: pb.cx + 20, y: pb.cy - 4, duration: 0.6, ease: "power3.inOut" }, 15.3);
  tl.to(cur1, { scale: 0.82, duration: 0.06, yoyo: true, repeat: 1, ease: "power2.in" }, CUES.press);
  tl.to(prepBtn, { scale: 0.9, duration: 0.06, ease: "power2.in" }, CUES.press);
  tl.to(prepBtn, { scale: 1, duration: 0.5, ease: "elastic.out(1, 0.35)" }, CUES.press + 0.06);
  ft($(".ripple", prepBtn), { scale: 0, opacity: 1 }, { scale: 16, opacity: 0, duration: 0.5, ease: "power2.out" }, CUES.press);
  tl.to($(".spark", prepBtn), { rotation: 180, scale: 1.4, duration: 0.3, ease: "back.out(2)", transformOrigin: "50% 50%" }, CUES.press);
  flash(CUES.press, 0.25, 0.2);

  // Lime wipe into PREPARE
  gsap.set(".wipe", { xPercent: -101 });
  tl.fromTo(".wipe", { xPercent: -101 }, { xPercent: 0, duration: 0.16, ease: "power3.in", immediateRender: false }, 16.05);
  tl.to(".wipe", { xPercent: 101, duration: 0.24, ease: "power3.out" }, 16.21);
  camReset(16.2);

  // ============================================================ 16–20 s  PREPARE, then your call
  showScene("#s-prep", 16.2, 20.4);
  inn(".ticket", { autoAlpha: 0, scale: 0.6, transformOrigin: "0% 50%" }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: "back.out(2.2)" }, 16.25);
  $$(".frame").forEach((f, i) => {
    inn(f, { autoAlpha: 0, scale: 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.45, ease: "expo.out" }, 16.25 + i * 0.08);
    inn($$("i", f), { scale: 0 }, { scale: 1, duration: 0.4, ease: "back.out(3)", stagger: 0.04 }, 16.3 + i * 0.08);
  });
  inn(".p-h", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.08 }, 16.32);
  const skel = $(".skel");
  const skelBars = [100, 94, 88, 97, 58].map((w) => { const i = mk("i", "", skel); i.style.width = `${w}%`; return i; });
  gsap.set(skelBars, { scaleX: 0 });
  tl.to(skelBars, { scaleX: 1, duration: 0.4, ease: "expo.out", stagger: 0.07 }, 17.85);

  const FIELDS = [
    ["First name", '<i style="width:150px"></i>'],
    ["Last name", '<i style="width:210px"></i>'],
    ["Email", '<i style="width:330px"></i>'],
    ["Resume", `<svg class="icon" viewBox="0 0 24 24"><path d="${ICON.upload}"/></svg>resume.pdf`],
    ["Cover letter", "cover-letter.txt"],
  ];
  const fieldsBox = $(".fields");
  FIELDS.forEach(([lab, val], i) => {
    const f = mk("div", "field", fieldsBox, `<div class="fl-l">${lab}</div><div class="fl-b"><span class="val">${val}</span><svg class="ok" viewBox="0 0 24 24"><path d="${ICON.check}"/></svg><i class="fl-u"></i></div>`);
    inn(f, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "expo.out" }, 16.4 + i * 0.05);
    const t = CUES.fields[i];
    ft($(".fl-u", f), { scaleX: 0 }, { scaleX: 1, duration: 0.3, ease: "expo.out" }, t);
    inn($(".val", f), { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.35, ease: "expo.out" }, t + 0.04);
    const p = $(".ok path", f);
    drawPath(p);
    tl.to(p, { strokeDashoffset: 0, duration: 0.25, ease: "power2.out" }, t + 0.12);
    ft($(".fl-b", f), { borderColor: LIME }, { borderColor: "#5c7157", duration: 0.5 }, t);
  });
  const subBtn = $("#submit-btn");
  inn(subBtn, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "back.out(2)" }, 18.25);
  inn(".note", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.5, ease: "power2.out" }, 18.5);
  tl.to(".ticket .tk-a", { autoAlpha: 0, y: -18, duration: 0.2, ease: "power2.in" }, 18.4);
  ft(".ticket .tk-b", { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: "back.out(2)" }, 18.5);
  tl.to(".ticket .dots", { autoAlpha: 0, duration: 0.15 }, 18.4);
  tl.to(".ticket", { width: 410, duration: 0.3, ease: "power3.inOut" }, 18.4);

  // Breakdown: everything falls away except Submit
  const sb = pos(subBtn);
  tl.to([".p-letter", ".ticket", ".p-form .fields", ".p-form .p-h", ".p-form .frame"], { opacity: 0.12, filter: "blur(3px)", duration: 0.45, ease: "power2.out" }, 19.0);
  camTo(sb.cx, sb.cy, 1.6, 19.0, 0.95, "power2.inOut");
  const cur2 = $("#cursor2");
  gsap.set(cur2, { x: sb.cx + 560, y: sb.cy + 330, transformOrigin: "10% 10%" });
  tl.set(cur2, { opacity: 1 }, 19.05);
  tl.to(cur2, { x: sb.cx + 30, y: sb.cy - 2, duration: 0.7, ease: "power3.out" }, 19.05);
  tl.to(cur2, { x: sb.cx + 22, y: sb.cy - 14, duration: 0.13, ease: "power2.out" }, 19.8);
  tl.to(cur2, { x: sb.cx + 30, y: sb.cy - 2, scale: 0.82, duration: 0.07, ease: "power3.in" }, 19.93);
  tl.to(subBtn, { borderColor: LIME, backgroundColor: "#131a13", duration: 0.15 }, 19.7);
  for (const t of [19.0, 19.5]) ft(subBtn, { boxShadow: "0 0 0 0px rgba(182,255,60,0.55)" }, { boxShadow: "0 0 0 26px rgba(182,255,60,0)", duration: 0.5, ease: "power2.out" }, t);
  tl.to(subBtn, { scale: 0.9, duration: 0.07, ease: "power3.in" }, 19.93);
  tl.to(subBtn, { backgroundColor: LIME, color: ONLIME, duration: 0.05 }, 20.0);

  // ============================================================ 20–21 s  YOU CLICK SUBMIT
  showScene("#s-slam", 20.0, 21.2);
  gsap.set(".flood", { x: 960, y: 540 });
  gsap.set(".rings i", { x: 960, y: 540 });
  ft(".flood", { scale: 0 }, { scale: 13, duration: 0.45, ease: "expo.out" }, 20.0);
  $$(".rings i").forEach((r, i) => ft(r, { scale: 0, opacity: 1 }, { scale: 6 + i * 2.5, opacity: 0, duration: 0.8, ease: "expo.out" }, 20.0 + i * 0.08));
  const words = $$(".you .w");
  gsap.set(words, { yPercent: 110 });
  words.forEach((w, i) => ft(w, { yPercent: 115, scale: 1.35, rotation: i % 2 ? 4 : -4 }, { yPercent: 0, scale: 1, rotation: 0, duration: 0.38, ease: "expo.out" }, CUES.click + i * 0.25));
  ft(".you", { scale: 1.06 }, { scale: 1, duration: 0.3, ease: "expo.out" }, 20.25);
  tl.fromTo(".you", { scale: 1.08 }, { scale: 1, duration: 0.3, ease: "expo.out", immediateRender: false }, 20.5);
  shake(20.0, 30, 0.6);
  flash(20.0, 0.5, 0.3);
  tl.set("#hud", { "--hud": ONLIME, "--hud-ink": ONLIME, "--hud-acc": ONLIME }, 20.0);
  tl.set("#hud", { "--hud": MUTED, "--hud-ink": INK, "--hud-acc": LIME }, 21.05);
  camReset(20.4);
  tl.to("#s-slam", { yPercent: -100, duration: 0.32, ease: "power3.in" }, 20.82);

  // ============================================================ 21–24 s  TRACK (pipeline)
  showScene("#s-pipe", 20.8, 24.1);
  inn(".pp-t", { clipPath: "inset(0% 0% 100% 0%)", y: 40 }, { clipPath: "inset(0% 0% 0% 0%)", y: 0, duration: 0.5, ease: "expo.out" }, 21.0);
  inn(".pp-s", { clipPath: "inset(0% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "expo.out" }, 21.12);
  const STAGES = ["Saved", "Prepared", "Applied", "Interview", "Offer", "Rejected"];
  const LANE_W = 1600 / 6;
  const lanesBox = $(".lanes");
  const lanes = STAGES.map((s, i) => {
    const l = mk("div", "lane" + (s === "Offer" ? " offer" : ""), lanesBox, `<i class="lw"></i><i class="ln"></i><div class="lh"><span class="lbl">${s}</span><span class="c">0</span></div>`);
    l.style.left = `${i * LANE_W}px`;
    return { el: l, count: $(".c", l), base: 0 };
  });
  inn($$(".lane .ln"), { scaleY: 0 }, { scaleY: 1, duration: 0.6, ease: "expo.out", stagger: 0.05 }, 20.95);
  inn($$(".lane .lh"), { autoAlpha: 0, y: -24 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: "back.out(2)", stagger: 0.05 }, 21.0);
  // Illustrative cards only: generic roles, no companies, so no real listing is shown at a stage it never reached.
  const OTHERS = [
    [0, "Frontend Intern", "Example role", 64],
    [1, "QA Intern", "Example role", 68],
    [2, "Junior Developer", "Example role", 82],
    [3, "Data Analyst Intern", "Example role", 68],
    [5, "Support Engineer", "Example role", 58],
  ];
  const cardHTML = (t, c, s) => `<i class="cf"></i><div class="ct">${t}</div><div class="cc">${c}</div><div class="cs">${s}<span class="gauge${s >= 80 ? " top" : ""}">${Array.from({ length: 10 }, (_, j) => `<i${j < Math.round(s / 10) ? ' class="lit"' : ""}></i>`).join("")}</span></div>`;
  const dropTimes = [21.12, ...CUES.pops.slice(17, 21)];
  OTHERS.forEach(([li, t, c, s], k) => {
    const card = mk("div", "card", lanesBox, cardHTML(t, c, s));
    lanes[li].base += 1;
    const x = li * LANE_W + 17, y = 280;
    inn(card, { x, y: y - 120, autoAlpha: 0, rotation: rs(8) }, { y, autoAlpha: li === 5 ? 0.5 : 1, rotation: 0, duration: 0.5, ease: "back.out(2.2)" }, dropTimes[k]);
    lanes[li].dropAt = dropTimes[k];
  });
  const hero = mk("div", "card hero", lanesBox, cardHTML("Full-Stack Developer Intern", "Your application", 88));
  inn(hero, { x: 17, y: 75, scale: 0 }, { scale: 1, duration: 0.55, ease: "back.out(2.5)" }, 21.0);
  CUES.hops.forEach((h, k) => {
    const dx = (k + 1) * LANE_W + 17;
    tl.to(hero, { x: dx, duration: 0.32, ease: "power2.inOut" }, h - 0.32);
    tl.to(hero, { y: 75 - 80, duration: 0.16, ease: "power2.out", yoyo: true, repeat: 1 }, h - 0.32);
    tl.to(hero, { rotation: 7, duration: 0.16, ease: "sine.inOut", yoyo: true, repeat: 1 }, h - 0.32);
    ft(hero, { scaleY: 0.8, scaleX: 1.14 }, { scaleY: 1, scaleX: 1, duration: 0.5, ease: "elastic.out(1, 0.35)" }, h);
    ft($(".lw", lanes[k + 1].el), { opacity: 1 }, { opacity: k === 3 ? 0.55 : 0, duration: 0.5, ease: "power2.out" }, h);
  });
  const OFFER = CUES.hops[3];
  ft($(".cf", hero), { opacity: 0 }, { opacity: 1, duration: 0.12 }, OFFER);
  tl.set(hero, { attr: { class: "card hero won" } }, OFFER);
  tl.set($(".offer .lbl"), { attr: { class: "lbl on" } }, OFFER);
  shake(OFFER, 10, 0.35);
  flash(OFFER, 0.3, 0.3);
  const confBox = $(".confetti");
  const ox = 160 + 4 * LANE_W + 17 + 116, oy = 320 + 75 + 75;
  for (let i = 0; i < 34; i++) {
    const c = mk("i", "", confBox);
    const a = -Math.PI / 2 + rs(1.4), d = 180 + R() * 420;
    gsap.set(c, { x: ox, y: oy, scale: 0 });
    ft(c, { x: ox, y: oy, scale: 1, rotation: rs(90) },
      { x: ox + Math.cos(a) * d, y: oy + Math.sin(a) * d * 0.8 + 120, rotation: rs(720), scale: 0, duration: 0.9 + R() * 0.6, ease: "expo.out" }, OFFER + R() * 0.04);
  }
  tl.fromTo("#cam", { scale: 1 }, { scale: 1.05, duration: 3.0, ease: "sine.inOut", immediateRender: false }, 20.95);
  tl.to("#s-pipe", { scale: 0.92, autoAlpha: 0, filter: "blur(8px)", duration: 0.25, ease: "power3.in" }, 23.85);
  camReset(24.1);

  // ============================================================ 24–26 s  LOCAL (promises)
  showScene("#s-feat", 23.9, 26.0);
  inn(".cross .h", { scaleX: 0 }, { scaleX: 1, duration: 0.45, ease: "expo.out" }, 23.95);
  inn(".cross .v", { scaleY: 0 }, { scaleY: 1, duration: 0.45, ease: "expo.out" }, 24.0);
  const FEAT = [
    ["search", "8 job boards", "Greenhouse · Lever · Ashby · RemoteOK · Indeed · Glassdoor · Kalibrr · JobStreet"],
    ["spark", "Claude, Meta\nor Gemini", "Pick the AI model that scores your matches."],
    ["chart", "Shows its\nreasons", "Every score says why it fits and what to brush up on."],
    ["home", "Runs on\n127.0.0.1", "Your personal data stays in a local folder."],
  ];
  const quadsBox = $(".quads");
  const quads = FEAT.map(([ic, title, sub], i) => {
    const q = mk("div", "quad" + (i === 3 ? " paint" : ""), quadsBox,
      `<i class="qf"></i><svg class="qi" viewBox="0 0 24 24"><path d="${ICON[ic]}"/></svg>${title.split("\n").map((l) => `<div class="mask"><div class="qt">${l}</div></div>`).join("")}<div class="qs">${sub}</div>`);
    q.style.left = `${(i % 2) * 960}px`;
    q.style.top = `${Math.floor(i / 2) * 540}px`;
    const t = CUES.features[i];
    const qf = $(".qf", q);
    if (i === 3) {
      ft(qf, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.25, ease: "expo.out" }, t);
    } else {
      ft(qf, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: 0.12, ease: "power2.in" }, t);
      tl.to(qf, { scaleX: 0, transformOrigin: "100% 50%", duration: 0.22, ease: "power2.out" }, t + 0.12);
    }
    const p = $(".qi path", q);
    drawPath(p);
    tl.to(p, { strokeDashoffset: 0, duration: 0.4, ease: "power2.out" }, t + 0.06);
    inn($(".qi", q), { scale: 0.4, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(3)" }, t + 0.04);
    inn($$(".qt", q), { yPercent: 110 }, { yPercent: 0, duration: 0.45, ease: "expo.out", stagger: 0.06 }, t + 0.08);
    inn($(".qs", q), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.4 }, t + 0.18);
    return q;
  });
  quads.forEach((q, i) => {
    const ox = i % 2 ? "0%" : "100%", oy = i < 2 ? "100%" : "0%";
    tl.to(q, { scale: 0.2, autoAlpha: 0, filter: "blur(10px)", transformOrigin: `${ox} ${oy}`, duration: 0.25, ease: "power3.in" }, 25.75);
  });
  tl.to([".cross .h", ".cross .v"], { scale: 0, duration: 0.25, ease: "power3.in" }, 25.75);

  // ============================================================ 26–30 s  LOCKUP
  showScene("#s-logo", 25.75, 30.1);
  const wordG = $("#word");
  const clip = svgEl("clipPath", { id: "wordclip" }, $("#lockup"));
  svgEl("rect", { x: -20, y: -140, width: 760, height: 150 }, clip);
  wordG.setAttribute("clip-path", "url(#wordclip)");
  const letters = window.WORDMARK_LETTERS.map((g) => {
    const inner = svgEl("g", {}, wordG);
    return svgEl("path", { d: g.d }, inner);
  });
  const lg = CUES.logo;
  const mark = $("#mark");
  gsap.set("#lockup", { x: 522 });
  gsap.set(mark, { svgOrigin: "100 203" });
  ft(mark, { y: -560 }, { y: 0, duration: 0.24, ease: "power2.in" }, lg.head - 0.24);
  gsap.set(mark, { y: -560 });
  ft(mark, { scaleY: 0.7, scaleX: 1.22 }, { scaleY: 1, scaleX: 1, duration: 0.7, ease: "elastic.out(1, 0.33)" }, lg.head);
  shake(lg.head, 18, 0.4);
  flash(lg.head, 0.45, 0.3);
  const earL = $(".earL"), earR = $(".earR");
  gsap.set(earL, { svgOrigin: "40 110", scale: 0, rotation: -75 });
  gsap.set(earR, { svgOrigin: "160 110", scale: 0, rotation: 75 });
  tl.to([earL, earR], { scale: 1, rotation: 0, duration: 0.8, ease: "elastic.out(1.1, 0.4)", stagger: 0.04 }, lg.ears);
  const eyeEls = $$("#mark .eye");
  gsap.set(eyeEls[0], { svgOrigin: "80 109", scale: 0 });
  gsap.set(eyeEls[1], { svgOrigin: "120 109", scale: 0 });
  tl.to(eyeEls, { scale: 1, duration: 0.5, ease: "back.out(4)", stagger: 0.05 }, lg.eyes);
  tl.to(eyeEls, { x: 5, duration: 0.3, ease: "power2.inOut" }, 27.05);
  tl.to(eyeEls, { x: 0, duration: 0.3, ease: "power2.inOut" }, 27.9);
  tl.to(eyeEls, { fill: GROUND, duration: 0.25 }, lg.tagline);
  tl.to(eyeEls, { scaleY: 0.1, duration: 0.07, ease: "power2.in", yoyo: true, repeat: 1 }, lg.blink);
  const m1 = $(".m1"), m2 = $(".m2");
  gsap.set(m1, { svgOrigin: "40 155", scaleX: 0 });
  gsap.set(m2, { svgOrigin: "40 179", scaleX: 0 });
  tl.to(m1, { scaleX: 1, duration: 0.4, ease: "expo.out" }, lg.mouth[0]);
  tl.to(m2, { scaleX: 1, duration: 0.4, ease: "expo.out" }, lg.mouth[1]);
  for (const t of [lg.ears, lg.eyes, ...lg.mouth]) ft(mark, { scaleY: 0.94, scaleX: 1.04 }, { scaleY: 1, scaleX: 1, duration: 0.35, ease: "back.out(3)" }, t);
  tl.to("#lockup", { x: 0, duration: 0.65, ease: "power4.inOut" }, 26.85);
  gsap.set(letters, { y: 150, rotation: 0 });
  letters.forEach((l, i) => ft(l, { y: 150, rotation: 0 }, { y: 0, duration: 0.6, ease: "back.out(1.6)" }, lg.word + i * 0.05));
  // Stinger
  ft("#lockup", { scale: 1.06 }, { scale: 1, duration: 0.7, ease: "expo.out", transformOrigin: "50% 50%" }, lg.tagline);
  ft(".logo-glow", { opacity: 1, scale: 0.8 }, { opacity: 0.45, scale: 1, duration: 1.2, ease: "power2.out" }, lg.tagline);
  flash(lg.tagline, 0.35, 0.4);
  shake(lg.tagline, 10, 0.35);
  inn(".cta", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "back.out(2)" }, 28.95);
  tl.to("#black", { opacity: 1, duration: 0.5, ease: "power2.in" }, 29.5);
  tl.to("#hud", { autoAlpha: 0, duration: 0.4 }, 29.5);

  // ------------------------------------------------------------ time-driven bits
  const kicks = [];
  CUES.drums.forEach(([a, b]) => { for (let t = a; t < b - 1e-6; t += B) kicks.push(t); });
  kicks.push(26, 28);
  kicks.sort((a, b) => a - b);
  const lastAt = (arr, t) => { let v = -1e9; for (const k of arr) { if (k <= t + 1e-6) v = k; else break; } return v; };

  const grainEl = $("#grain");
  const grains = Array.from({ length: 8 }, () => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d"), img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.floor(R() * 255);
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return `url(${c.toDataURL()})`;
  });

  const SECTIONS = [[0, "00", "BOOT"], [4, "01", "HUNT"], [8, "02", "RANK"], [12, "03", "READ"], [16, "04", "PREPARE"], [19, "05", "YOUR CALL"], [21, "06", "TRACK"], [24, "07", "LOCAL"], [26, "08", "JOB GOBLIN"]];
  const secN = $("#sec-n"), secL = $("#sec-l"), tc = $("#tc"), barEl = $("#bar"), beatDots = $$(".beat i");
  const scored = $("#scored");
  const LETTER = "Dear Hiring Team,\n\nI'm applying for the Full-Stack Developer Intern role at Achieve Without Borders. I build web apps end to end, from the React front end to the API and the database behind it, and I'd like to do that work on your team.";
  const letterEl = $(".letter .lt"), lcaret = $(".lcaret");
  const TAG_A = "Hunts the listings. ", TAG_B = "You click Submit.";
  const tagEl = $(".tagline .tg"), tcaret = $(".tcaret");
  const tkSpark = $(".ticket .spark"), tkDots = $$(".ticket .dots i");
  const laneCounts = lanes.map((l) => l.count);
  let lastSec = -1;

  const blinkOn = (t) => Math.floor(t / B) % 2 === 0; // the caret blinks on the beat

  function dynamic(t) {
    // beat pulse + chromatic split on impacts
    const lk = lastAt(kicks, t);
    const pulse = t - lk < 0.6 ? Math.exp(-(t - lk) / 0.14) : 0;
    const li = lastAt(CUES.impacts, t);
    const ip = t - li < 0.8 ? Math.exp(-(t - li) / 0.18) : 0;
    stage.style.setProperty("--pulse", pulse.toFixed(3));
    stage.style.setProperty("--ca", `${(ip * 9).toFixed(2)}px`);
    grainEl.style.backgroundImage = grains[Math.floor(t * 24) % 8];

    // HUD
    let si = 0;
    for (let i = 0; i < SECTIONS.length; i++) if (t >= SECTIONS[i][0]) si = i;
    if (si !== lastSec) { secN.textContent = SECTIONS[si][1]; secL.textContent = SECTIONS[si][2]; lastSec = si; }
    const fr = Math.floor(t * 30 + 1e-6);
    tc.textContent = `00:${String(Math.floor(fr / 30)).padStart(2, "0")}:${String(fr % 30).padStart(2, "0")}`;
    barEl.textContent = `BAR ${String(Math.min(15, Math.floor(t / 2) + 1)).padStart(2, "0")}`;
    const bi = Math.floor(t / B + 1e-6) % 4;
    beatDots.forEach((d, i) => d.classList.toggle("on", i === bi));

    // intro typing; the eyes follow the caret
    const ty = CUES.typing;
    const n = t < ty.start ? 0 : Math.min(ty.text.length, Math.floor((t - ty.start) / ty.step + 1e-6) + 1);
    typed.textContent = ty.text.slice(0, n);
    const typing = t >= ty.start && t < CUES.enter + 0.5;
    caret.style.opacity = typing || blinkOn(t) ? 1 : 0;
    gsap.set(eyesBox, { x: -40 + 80 * (n / ty.text.length) });

    // counters
    const c = clamp((t - 5.5) / 0.75);
    const v = Math.round(easeOut(c) * 117);
    counter.textContent = t < 6.3 ? String(v).padStart(3, "0") : "117";
    scored.textContent = String(Math.round(40 * easeOut((t - 8.0) / 2.9)));
    for (const r of rows) r.num.textContent = t < r.scoreAt ? "–" : String(Math.round(r.job.s * easeOut((t - r.scoreAt) / 0.4)));
    big.textContent = String(Math.round(88 * easeOut((t - 12.0) / 0.4)));

    // cover letter
    const ln = t < 16.45 ? 0 : Math.min(LETTER.length, Math.floor((t - 16.45) * 160));
    letterEl.textContent = LETTER.slice(0, ln);
    lcaret.style.opacity = ln < LETTER.length || blinkOn(t) ? 1 : 0;
    tkSpark.style.transform = `rotate(${(t * 240) % 360}deg)`;
    const di = Math.floor(t / S16) % 3;
    tkDots.forEach((d, i) => (d.style.opacity = i === di ? 1 : 0.25));

    // pipeline counts
    const heroLane = CUES.hops.filter((h) => t >= h).length;
    lanes.forEach((l, i) => {
      const base = l.dropAt != null && t >= l.dropAt ? l.base : 0;
      const heroHere = t >= 21.0 && heroLane === i ? 1 : 0;
      laneCounts[i].textContent = String(base + heroHere);
    });

    // tagline
    const tn = t < CUES.logo.tagline + 0.05 ? 0 : Math.min(TAG_A.length + TAG_B.length, Math.floor((t - CUES.logo.tagline - 0.05) / 0.028) + 1);
    const a = TAG_A.slice(0, tn), b = TAG_B.slice(0, Math.max(0, tn - TAG_A.length));
    tagEl.innerHTML = "";
    tagEl.append(a);
    if (b) { const e = document.createElement("em"); e.textContent = b; tagEl.append(e); }
    tcaret.style.opacity = t < CUES.logo.tagline ? 0 : tn < TAG_A.length + TAG_B.length || blinkOn(t) ? 1 : 0;
  }

  function seek(t) {
    tl.seek(t, true);
    dynamic(t);
  }
  window.seek = seek;
  window.DURATION = CUES.duration;
  window.FPS = CUES.fps;

  if (RENDER) {
    seek(0);
    window.READY = true;
    return;
  }

  // Preview: fit the stage to the window, play with the music.
  const fit = () => { stage.style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})`; };
  fit();
  addEventListener("resize", fit);
  const start = parseFloat(params.get("t") || "0");
  // step forward to the requested frame so every tween initialises in order
  for (let f = 0; f <= Math.round(start * 60); f++) seek(f / 60);
  const audio = new Audio("out/music.wav");
  const btn = $("#play");
  let playing = false;
  btn.addEventListener("click", () => {
    if (playing) { audio.pause(); playing = false; btn.textContent = "▶ Play with sound"; return; }
    if (audio.ended || audio.currentTime >= CUES.duration - 0.05) audio.currentTime = 0;
    audio.play();
    playing = true;
    btn.textContent = "❚❚ Pause";
    const loop = () => {
      if (!playing) return;
      seek(audio.currentTime);
      if (audio.ended) { playing = false; btn.textContent = "↺ Replay"; return; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
  window.READY = true;
})();
