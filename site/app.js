/* Job Goblin landing page.
   Every panel on this page is computed from the SAMPLE data below: made-up companies, made-up listings,
   and a made-up resume. Scores come from a small keyword scorer in the spirit of the app's free prefilter,
   not from an AI call. The page says so on its face (rail footer, panel notes). */
(() => {
  "use strict";
  const REPO = "https://github.com/Tways-study/job-goblin";
  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  // ---------------------------------------------------------------- sample data
  let seed = 20261206;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  const RESUME = ["Python", "Django", "SQL", "React", "TypeScript", "HTML/CSS", "Git", "REST APIs"];
  const SOURCES = [["greenhouse", 14], ["lever", 9], ["ashby", 6], ["remoteok", 22], ["indeed", 27], ["kalibrr", 13], ["jobstreet", 17]];
  const COMPANIES = ["Bayanihan Labs", "Sampaguita Systems", "Kalesa Cloud", "Banca Payments", "Tarsier AI", "Mabuhay Logistics",
    "Bahay Health", "Habagat Software", "Ube Studios", "Parol Analytics", "Lakbay Travel Tech", "Tala Robotics", "Sari Commerce",
    "Ilog Networks", "Kubo Security", "Tinikling Games"];
  const PLACES = ["Makati", "Taguig", "Pasig", "Cebu City", "Quezon City", "Ortigas", "Remote, PH", "Remote, global"];
  const ROLES = [
    ["Backend Developer Intern", ["Python", "Django", "SQL", "REST APIs", "Git"], 1],
    ["Junior Backend Developer", ["Python", "SQL", "Docker", "REST APIs"], 2],
    ["Frontend Developer Intern", ["React", "TypeScript", "HTML/CSS", "Git"], 1],
    ["Full-Stack Developer Intern", ["React", "Python", "SQL", "Git"], 1],
    ["Data Analyst Intern", ["SQL", "Python", "Excel", "Tableau"], 3],
    ["QA Automation Intern", ["Python", "Selenium", "Git"], 2],
    ["Mobile Developer", ["Kotlin", "Swift", "Firebase"], 3],
    ["DevOps Engineer", ["AWS", "Terraform", "Kubernetes", "Docker"], 4],
    ["Senior Java Engineer", ["Java", "Spring", "Kafka", "AWS"], 4],
    ["Machine Learning Engineer", ["Python", "PyTorch", "MLOps", "AWS"], 3],
    ["Salesforce Developer", ["Apex", "Salesforce", "SQL"], 3],
    ["UI Designer", ["Figma", "Design systems"], 3],
    ["IT Support Specialist", ["Windows", "Networking"], 4],
    ["Sales Engineer", ["Presales", "Communication"], 3],
    ["Unity Game Developer", ["C#", "Unity"], 3],
    ["PHP Developer", ["PHP", "Laravel", "MySQL"], 4],
    ["Data Engineer", ["Python", "Spark", "Airflow", "SQL"], 3],
    ["Cloud Engineer", ["Azure", "Networking", "Terraform"], 3],
    ["React Native Developer", ["React Native", "TypeScript", "Firebase"], 3],
  ];
  const BAG = ROLES.flatMap((r) => Array(r[2]).fill(r));
  const MIN_SCORE = 70;

  const jobs = [];
  for (const [source, n] of SOURCES) {
    for (let i = 0; i < n; i++) {
      const [title, skills] = pick(BAG);
      const have = skills.filter((s) => RESUME.includes(s));
      const junior = /Intern|Junior/.test(title);
      let score = (have.length / skills.length) * 66 + (junior ? 10 : 0) - (/Senior/.test(title) ? 30 : 0) + (rnd() * 20 - 12);
      score = Math.round(clamp(score, 3, 96));
      const pay = rnd() < 0.45 ? Math.round((junior ? 16 : 35) + rnd() * 30) * 1000 : null;
      jobs.push({ title, skills, have, gap: skills.filter((s) => !RESUME.includes(s)), score, source,
        company: pick(COMPANIES), place: pick(PLACES), pay, culture: Math.round(55 + rnd() * 40), id: jobs.length });
    }
  }
  const N = jobs.length;
  const ranked = [...jobs].sort((a, b) => b.score - a.score);
  const keep = ranked.filter((j) => j.score >= MIN_SCORE);
  const keepSet = new Set(keep.map((j) => j.id));

  // ---------------------------------------------------------------- small pieces
  const tier = (s) => (s >= 80 ? "top" : s >= MIN_SCORE ? "good" : s >= 40 ? "mid" : "low");
  function gauge(score, size = "") {
    const g = el("span", `gauge gauge-${tier(score)} ${size}`);
    g.setAttribute("role", "img");
    g.setAttribute("aria-label", `Match ${score} out of 100`);
    g.style.setProperty("--s", score);
    const b = el("b", null, String(score)); b.setAttribute("aria-hidden", "true");
    g.append(b);
    return g;
  }
  const payText = (j) => (j.pay ? `PHP ${Math.round(j.pay / 1000)}K / mo` : "Pay not listed");

  // ---------------------------------------------------------------- today ledger
  const ledger = $("#today-ledger");
  for (const j of keep.slice(0, 4)) {
    const li = el("li", "lrow");
    li.append(gauge(j.score));
    const m = el("span", "lrow-main");
    m.append(el("span", "lrow-title", j.title), el("span", "lrow-sub", `${j.company} · ${j.place}`));
    li.append(m, el("span", "lrow-src", j.source));
    ledger.append(li);
  }

  // ---------------------------------------------------------------- hunt log
  const log = $("#hunt-log");
  const logLines = SOURCES.map(([s, n]) => {
    const li = el("li", "log-line");
    li.append(el("span", "log-src", s.padEnd(11, " ")), el("span", "log-n", `${String(n).padStart(3, " ")} listings`), el("span", "log-ok", "ok"));
    log.append(li);
    return { li, n };
  });
  const doneLine = el("li", "log-line log-done", `saved ${N} new · deduped by company + title + place`);
  log.append(doneLine);
  const huntCount = $("#hunt-count");

  // ---------------------------------------------------------------- the wall
  const wall = $("#wall");
  const cells = jobs.map((j) => {
    const c = el("div", "cell");
    c.append(gauge(j.score, "gauge-sm"), el("span", "cell-title", j.title));
    wall.append(c);
    return c;
  });
  // survivors get proper rows that fly out of their wall cells
  const list = el("ol", "keep-list");
  const keepRows = keep.map((j) => {
    const li = el("li", "krow");
    li.append(gauge(j.score));
    const m = el("span", "krow-main");
    m.append(el("span", "krow-title", j.title), el("span", "krow-sub", `${j.company} · ${j.place} · ${payText(j)}`));
    li.append(m);
    list.append(li);
    return { li, j };
  });
  wall.append(list);
  const sr = $("#wall-sr");
  for (const j of keep) sr.append(el("li", null, `${j.title} at ${j.company}, match ${j.score}`));
  $("#score-n").textContent = N;
  const scoreDone = $("#score-done");

  let geo = null;
  function layout() {
    const W = wall.clientWidth, H = wall.clientHeight;
    const cols = W > 980 ? 4 : W > 620 ? 3 : 2;
    const rows = Math.ceil(N / cols);
    const cw = W / cols, ch = H / rows;
    wall.classList.toggle("is-tiny", ch < 17);
    wall.style.setProperty("--ch", `${ch}px`);
    cells.forEach((c, i) => {
      c.style.inlineSize = `${cw - 6}px`;
      c.style.blockSize = `${ch - 2}px`;
      c.style.translate = `${(i % cols) * cw}px ${Math.floor(i / cols) * ch}px`;
    });
    const listW = Math.min(W, 760);
    const rowH = Math.min(58, H / Math.max(keep.length, 1));
    list.style.inlineSize = `${listW}px`;
    keepRows.forEach((r, k) => { r.li.style.blockSize = `${rowH - 4}px`; r.li.style.top = `${k * rowH}px`; });
    geo = { cw, ch, cols, listW, rowH };
  }

  // ---------------------------------------------------------------- why drawer
  const drawer = $("#drawer");
  const pickList = $("#pick-list");
  function fitRow(name, pct, label) {
    const d = el("div", `fit ${pct >= 70 ? "fit-good" : pct >= 40 ? "fit-fair" : "fit-low"}`);
    const top = el("div", "fit-top");
    top.append(el("span", "fit-name", name), el("span", "fit-label", label));
    const bar = el("span", "fit-bar"); const fill = el("i"); fill.style.setProperty("--w", `${pct}%`);
    bar.append(fill); d.append(top, bar);
    return d;
  }
  function showDrawer(j) {
    drawer.replaceChildren();
    const head = el("header", "dr-head");
    const t = el("div");
    t.append(el("h3", "dr-title", j.title), el("p", "dr-co", `${j.company} · ${j.place} · found on ${j.source}`));
    head.append(t, gauge(j.score, "gauge-lg"));
    const skillPct = Math.round((j.have.length / j.skills.length) * 100);
    const payPct = j.pay ? clamp(Math.round((j.pay / 25000) * 70), 10, 100) : 0;
    const remote = /Remote/.test(j.place);
    const fits = el("div", "fits");
    fits.append(
      fitRow("Skills and experience", skillPct, skillPct >= 70 ? "Strong" : skillPct >= 40 ? "Partial" : "Thin"),
      fitRow("Pay", payPct, j.pay ? `${payText(j)} vs PHP 25K target` : "Not listed"),
      fitRow("Culture", j.culture, j.culture >= 75 ? "Good" : "Fair"),
      fitRow("Location", remote ? 95 : 80, remote ? "Remote" : "Metro commute"));
    const why = el("div", "dr-sec");
    why.append(el("h4", "dr-h", "Why it fits"));
    const ul = el("ul", "dr-list");
    ul.append(el("li", null, `Resume covers ${j.have.join(", ")}`));
    if (/Intern|Junior/.test(j.title)) ul.append(el("li", null, "Entry level, open to students"));
    ul.append(el("li", null, remote ? "Fully remote, no commute" : `On-site in ${j.place}`));
    why.append(ul);
    const gaps = el("div", "dr-sec");
    gaps.append(el("h4", "dr-h", "Skills to brush up on"));
    const tags = el("p", "tags");
    if (j.gap.length) j.gap.forEach((g) => tags.append(el("span", "tag", g)));
    else tags.append(el("span", "dr-none", "None. Every listed skill is on the resume."));
    gaps.append(tags);
    drawer.append(head, fits, why, gaps);
  }
  keep.slice(0, 6).forEach((j, k) => {
    const b = el("button", "pick");
    b.type = "button";
    b.append(gauge(j.score, "gauge-sm"), el("span", "pick-title", j.title), el("span", "pick-co", j.company));
    b.setAttribute("aria-pressed", k === 0 ? "true" : "false");
    b.addEventListener("click", () => {
      pickList.querySelectorAll(".pick").forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      showDrawer(j);
    });
    pickList.append(b);
  });
  showDrawer(keep[0]);

  // ---------------------------------------------------------------- apply form
  const target = keep.find((j) => /Backend/.test(j.title)) || keep[0];
  const LETTER = `Dear ${target.company} team,\n\nI am a third-year IT student applying for the ${target.title} role. I build REST APIs in Python and Django, model data in SQL, and ship with Git. I would like to bring that to your team and learn from it.\n\nThank you for your time.`;
  const F = { name: $("#f-name"), email: $("#f-email"), file: $("#f-file"), letter: $("#f-letter"), cursor: $("#cursor") };
  const type = (s, t) => s.slice(0, Math.round(s.length * clamp(t)));
  const submit = $("#submit"), note = $("#submit-note");
  const REPLIES = ["That one is yours. The goblin stops here.", "Still yours. It will not press it for you.", "Nothing was sent. This is a sample form."];
  let replies = 0, noteTimer;
  submit.addEventListener("click", () => {
    note.textContent = REPLIES[replies++ % REPLIES.length];
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => (note.textContent = ""), 4200);
  });

  // ---------------------------------------------------------------- inside: insights + pipeline, computed
  const demand = $("#demand");
  const counts = {};
  jobs.forEach((j) => j.skills.forEach((s) => (counts[s] = (counts[s] || 0) + 1)));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6);
  for (const [s, n] of top) {
    const li = el("li", `dm ${RESUME.includes(s) ? "dm-have" : "dm-gap"}`);
    const bar = el("span", "dm-bar"); const i = el("i"); i.style.setProperty("--w", `${Math.round((n / top[0][1]) * 100)}%`); bar.append(i);
    li.append(el("span", "dm-name", s), bar, el("span", "dm-n", `${n}${RESUME.includes(s) ? "" : " · gap"}`));
    demand.append(li);
  }
  const lanes = $("#lanes");
  const STAGES = [["Saved", 3], ["Prepared", 1], ["Applied", 2], ["Interview", 1], ["Offer", 0], ["Rejected", 1]];
  for (const [name, n] of STAGES) {
    const li = el("li", `lane-mini stage-${name.toLowerCase()}`);
    li.style.setProperty("--n", n);
    li.append(el("span", "lane-name", name), el("span", "lane-n", String(n)));
    lanes.append(li);
  }

  // ---------------------------------------------------------------- run: copy + prompt
  // ---------------------------------------------------------------- reel
  const rv = $("#reel-video"), rp = $("#reel-play");
  if (rv && rp) {
    let active = false;
    const setActive = (on) => { active = on; rp.setAttribute("aria-pressed", String(on)); rp.textContent = on ? "Pause" : "Play with sound"; };
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting) { if (!active) rv.play().catch(() => {}); } else rv.pause();
      }, { threshold: 0.35 }).observe(rv);
    }
    rp.addEventListener("click", async () => {
      if (active) { rv.pause(); setActive(false); return; }
      try { rv.muted = false; rv.currentTime = 0; rv.controls = true; await rv.play(); setActive(true); }
      catch { rv.muted = true; rv.controls = false; rp.textContent = "Couldn't start. Try again"; }
    });
    rv.addEventListener("pause", () => { if (active && !rv.ended) { setActive(false); rv.muted = true; rv.controls = false; } });
  }

  const copyBtn = $("#copy"), tip = copyBtn.nextElementSibling;
  let copyTimer;
  async function copyInstall() {
    clearTimeout(copyTimer);
    let ok = true;
    try { await navigator.clipboard.writeText($("#install").innerText.trim()); } catch { ok = false; }
    copyBtn.toggleAttribute("data-copied", ok);
    tip.textContent = "";
    requestAnimationFrame(() => (tip.textContent = ok ? "Copied" : "Copy failed"));
    copyTimer = setTimeout(() => { copyBtn.removeAttribute("data-copied"); tip.textContent = ""; }, 2000);
    return ok;
  }
  copyBtn.addEventListener("click", copyInstall);
  const out = $("#prompt-out"), cmd = $("#cmd");
  const say = (text, cls = "") => { out.append(el("li", cls, text)); while (out.children.length > 6) out.firstElementChild.remove(); };
  $("#prompt").addEventListener("submit", async (e) => {
    e.preventDefault();
    const c = cmd.value.trim().toLowerCase();
    cmd.value = "";
    if (!c) return;
    say(`$ ${c}`, "echo");
    if (c === "github" || c === "code") { say("opening the repo…"); location.href = REPO; }
    else if (c === "clone" || c === "install") say((await copyInstall()) ? "install commands copied. paste them in your terminal." : "copy blocked by the browser. select the commands above.");
    else if (c === "help") say("github  open the code    clone  copy the install commands    submit  try it");
    else if (c === "submit") say("nice try. the goblin never submits.");
    else if (c === "hunt" || c === "scrape") say("that runs on your machine. type clone to get it.");
    else say(`command not found: ${c}. type help`);
  });

  // ---------------------------------------------------------------- status bar location
  const where = $("#sb-where");
  const navLinks = [...document.querySelectorAll(".nav a")];
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    where.textContent = e.target.dataset.where;
    const id = e.target.id || "score";
    navLinks.forEach((a) => { const on = a.hash === `#${id}`; a.classList.toggle("is-here", on); on ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"); });
  }), { rootMargin: "-45% 0px -50% 0px" });
  document.querySelectorAll("[data-where]").forEach((s) => io.observe(s));

  // ---------------------------------------------------------------- scroll-driven frames
  const sc = window.ScrollCraft;
  const reduce = !!(sc && sc.reduce);
  sc && sc.mount(document.body);
  const acts = { hunt: $("#hunt"), score: $("#score"), apply: $("#apply") };
  const P = (a) => (reduce ? 1 : parseFloat(getComputedStyle(a).getPropertyValue("--sc-p")) || 0);

  function hunt(p) {
    const t = clamp(p / 0.82) * (logLines.length + 1);
    let total = 0;
    logLines.forEach(({ li, n }, i) => {
      const f = clamp(t - i);
      li.classList.toggle("on", f > 0);
      total += Math.round(n * f);
    });
    doneLine.classList.toggle("on", t >= logLines.length + 0.5);
    huntCount.textContent = total;
  }

  let last = { s: -1 };
  function score(p) {
    if (!geo) return;
    const fill = clamp((p - 0.06) / 0.36);
    const col = clamp((p - 0.48) / 0.3), t = ease(col);
    if (Math.abs(p - last.s) < 0.0005) return;
    last.s = p;
    cells.forEach((c, i) => {
      const j = jobs[i];
      const g = clamp(fill * 1.7 - (i / N) * 0.7);
      c.firstChild.style.setProperty("--s", Math.round(j.score * g));
      c.firstChild.firstChild.textContent = Math.round(j.score * g);
      if (keepSet.has(j.id)) c.style.opacity = col > 0 ? 0 : 1;
      else { c.style.opacity = String(1 - t * 0.96); c.style.transform = `translateY(${t * 18}px)`; }
    });
    keepRows.forEach(({ li, j }, k) => {
      const i = j.id;
      const sx = (geo.cw - 6) / geo.listW, sy = (geo.ch - 2) / (geo.rowH - 4);
      const dx = (i % geo.cols) * geo.cw, dy = Math.floor(i / geo.cols) * geo.ch - k * geo.rowH;
      li.style.opacity = col > 0 ? 1 : 0;
      li.style.transform = `translate(${dx * (1 - t)}px, ${dy * (1 - t)}px) scale(${sx + (1 - sx) * t}, ${sy + (1 - sy) * t})`;
    });
    wall.classList.toggle("is-sorted", t >= 1);
    const done = p >= 0.8 ? `${keep.length} strong matches. The other ${N - keep.length} can wait.` : "";
    if (scoreDone.textContent !== done) scoreDone.textContent = done;
  }

  function apply(p) {
    F.name.value = type("Sample Applicant", (p - 0.03) / 0.08);
    F.email.value = type("you@example.com", (p - 0.11) / 0.08);
    F.file.classList.toggle("on", p > 0.2);
    F.letter.value = type(LETTER, (p - 0.24) / 0.46);
    F.letter.scrollTop = F.letter.scrollHeight;
    const c = ease(clamp((p - 0.72) / 0.14));
    F.cursor.style.setProperty("--c", c);
    F.cursor.classList.toggle("on", p > 0.7);
    submit.classList.toggle("is-hover", c >= 1);
  }

  const seen = { hunt: -1, score: -1, apply: -1 };
  const run = (k, fn) => { const p = P(acts[k]); if (Math.abs(p - seen[k]) > 0.0004) { seen[k] = p; fn(p); } };
  function frame() {
    run("hunt", hunt);
    run("score", score);
    run("apply", apply);
    if (!reduce) requestAnimationFrame(frame);
  }
  layout();
  addEventListener("resize", () => { layout(); last.s = -1; seen.score = -1; if (reduce) frame(); });
  document.fonts && document.fonts.ready.then(() => { layout(); last.s = -1; seen.score = -1; if (reduce) frame(); });
  frame();
})();
