// Job Goblin GUI. No framework, no build step. All DOM is built with textContent (scraped job
// text is untrusted), never innerHTML on data.

const $ = (s, r = document) => r.querySelector(s);
const main = $("#main");
const STATUSES = [
  ["saved", "Saved"], ["prepared", "Prepared"], ["submitted", "Applied"],
  ["interview", "Interview"], ["offer", "Offer"], ["rejected", "Rejected"],
];
const STATUS_LABEL = Object.fromEntries(STATUSES);
const SOURCE_LABEL = { ats: "Company boards", remoteok: "RemoteOK", jobspy: "Indeed & Glassdoor", kalibrr: "Kalibrr", jobstreet: "JobStreet",
  greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", indeed: "Indeed", glassdoor: "Glassdoor" };
const SKILL_CASE = { aws: "AWS", sql: "SQL", nosql: "NoSQL", "ci/cd": "CI/CD", graphql: "GraphQL", postgresql: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB",
  "node.js": "Node.js", typescript: "TypeScript", javascript: "JavaScript", "rest apis": "REST APIs", api: "API", apis: "APIs", php: "PHP", html: "HTML", css: "CSS",
  gcp: "GCP", ".net": ".NET", "c#": "C#", "c++": "C++", "vue.js": "Vue.js", "next.js": "Next.js", ios: "iOS", ui: "UI", ux: "UX", aws: "AWS", devops: "DevOps", llm: "LLMs", ai: "AI", ml: "ML" };
const safeUrl = (u) => (/^https?:\/\//i.test(u || "") ? u : null);
const skillName = (s) => SKILL_CASE[s.toLowerCase()] || (s ? s[0].toUpperCase() + s.slice(1) : s);

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  jobs: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  board: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="M5 12.5 10 17.5 19 7"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 17l.7 2.3L22 20l-2.3.7L19 23l-.7-2.3L16 20l2.3-.7z"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
function icon(name) {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", "i");
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = ICONS[name] || "";
  return s;
}

// h("div.card#id", {onclick, dataset, ...attrs}, child, child...)
function h(tag, props, ...kids) {
  const m = tag.match(/^([a-z0-9]+)((?:[.#][\w-]+)*)$/i);
  const el = document.createElement(m[1]);
  for (const part of (m[2].match(/[.#][\w-]+/g) || [])) {
    if (part[0] === ".") el.classList.add(part.slice(1)); else el.id = part.slice(1);
  }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.classList.add(...String(v).split(" ").filter(Boolean));
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k === "value" || k === "checked" || k === "disabled" || k === "selected") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat(Infinity)) {
    if (k == null || k === false) continue;
    el.append(k.nodeType ? k : document.createTextNode(String(k)));
  }
  return el;
}

async function api(method, path, body) {
  const opt = { method, headers: {} };
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(body); }
  const r = await fetch("/api" + path, opt);
  let data = null;
  try { data = await r.json(); } catch { /* empty */ }
  if (!r.ok) {
    const d = data?.detail;
    throw new Error(typeof d === "string" ? d : Array.isArray(d) ? d.map(x => x.msg).join("; ") : `Request failed (${r.status})`);
  }
  return data;
}

function toast(msg, bad = false) {
  const t = h("div.toast", { class: bad ? "bad" : "" }, msg);
  $("#toasts").append(t);
  setTimeout(() => t.remove(), bad ? 7000 : 4200);
}

// ---------------------------------------------------------------- state
// Name of the active AI provider ("Claude" or "Meta"), as reported by /api/status.
const ai = () => S.status?.provider_label || "AI";
const needKeyMsg = () => `Add your ${ai()} API key first.`;
const S = {
  status: null, jobs: [], outreach: [], settings: null, route: "today",
  f: { q: "", region: "all", intern: false, min: 0, source: "all", sort: "match" },
  insightRegion: "all",
};

async function loadStatus() { S.status = await api("GET", "/status"); renderChrome(); }
async function loadOutreach() { S.outreach = await api("GET", "/outreach"); }
async function loadJobs() { S.jobs = await api("GET", "/jobs"); }

// ---------------------------------------------------------------- helpers
function ago(iso) {
  if (!iso) return "";
  const d = (Date.now() - new Date(iso).getTime()) / 864e5;
  if (d < 1) return "today";
  if (d < 2) return "yesterday";
  if (d < 30) return `${Math.floor(d)}d ago`;
  return `${Math.floor(d / 30)}mo ago`;
}
function tintOf(name) {
  let n = 0; for (const c of name || "?") n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return `var(--tint-${(n % 6) + 1})`;
}
function logo(name) { return h("div.logo", { style: `background:${tintOf(name)}`, "aria-hidden": "true" }, (name || "?").trim()[0]?.toUpperCase()); }
function ring(score, size = "") {
  const lg = size === true || size === "lg";
  const good = score != null && score >= (S.status?.min_score ?? 60);
  const C = 2 * Math.PI * 19;
  const wrap = h("div.ring", { class: `${good ? "good" : ""} ${score == null ? "none" : ""} ${lg ? "lg" : size === "sm" ? "sm" : ""}`,
    role: "img", "aria-label": score == null ? "Not scored yet" : `Match score ${score} out of 100` });
  wrap.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="track" cx="22" cy="22" r="19"/><circle class="val" cx="22" cy="22" r="19" stroke-dasharray="${C}" stroke-dashoffset="${score == null ? C : C * (1 - score / 100)}"/></svg>`;
  wrap.append(h("b", {}, score == null ? "–" : score));
  return wrap;
}
function chipsFor(j) {
  return [
    j.internship && h("span.chip.accent", {}, "Internship"),
    j.remote && h("span.chip", {}, "Remote"),
    j.salary && h("span.chip", {}, j.salary),
  ];
}
function mdLite(text) {
  const root = h("div.prose");
  let ul = null;
  const inline = (s) => {
    const out = []; let last = 0;
    for (const m of s.matchAll(/\*\*(.+?)\*\*/g)) {
      out.push(s.slice(last, m.index)); out.push(h("strong", {}, m[1])); last = m.index + m[0].length;
    }
    out.push(s.slice(last)); return out;
  };
  for (const raw of (text || "").split("\n")) {
    const line = raw.trim();
    if (!line) { ul = null; continue; }
    const b = line.match(/^[-*•]\s+(.*)/) || line.match(/^\d+[.)]\s+(.*)/);
    if (b) { if (!ul) { ul = h("ul"); root.append(ul); } ul.append(h("li", {}, inline(b[1]))); continue; }
    ul = null;
    const hd = line.match(/^#{1,4}\s+(.*)/);
    if (hd) root.append(h("h3", {}, inline(hd[1].replace(/\*\*/g, ""))));
    else root.append(h("p", {}, inline(line)));
  }
  return root;
}
function tagInput(values, onChange, placeholder, label = placeholder) {
  let vals = [...values];
  const wrap = h("div.tags");
  const input = h("input", { type: "text", placeholder, "aria-label": label });
  const draw = () => {
    wrap.replaceChildren(...vals.map((v, i) => h("span.chip", {}, v,
      h("button", { type: "button", "aria-label": `Remove ${v}`, onclick: () => { vals.splice(i, 1); onChange(vals); draw(); input.focus(); } }, icon("x")))), input);
  };
  const add = () => { const v = input.value.trim().replace(/,$/, ""); if (v && !vals.includes(v)) { vals.push(v); onChange(vals); } input.value = ""; draw(); input.focus(); };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
    else if (e.key === "Backspace" && !input.value && vals.length) { vals.pop(); onChange(vals); draw(); input.focus(); }
  });
  input.addEventListener("blur", () => { if (input.value.trim()) add(); });
  draw();
  return wrap;
}

// ---------------------------------------------------------------- chrome
const ROUTES = {
  today: { title: "Today", icon: "home", sub: () => "What's new, what fits you, and what to do next." },
  jobs: { title: "Jobs", icon: "jobs", sub: () => "Every role found, ranked by how well it fits your resume." },
  pipeline: { title: "Pipeline", icon: "board", sub: () => "Drag applications between stages as they move." },
  outreach: { title: "Outreach", icon: "phone", sub: () => "Cold calls, emails and messages: planned, drafted and followed up." },
  insights: { title: "Market insights", icon: "chart", sub: () => "What employers are asking for, compared with what you have." },
  profile: { title: "Profile & settings", icon: "user", sub: () => "Your resume, your search, and your API key." },
};
function renderChrome() {
  const st = S.status; if (!st) return;
  const tracked = Object.entries(st.applications).filter(([k]) => k !== "rejected").reduce((a, [, v]) => a + v, 0);
  const counts = { jobs: st.jobs.total, pipeline: tracked, outreach: st.outreach?.due || 0 };
  $("#nav").replaceChildren(...Object.entries(ROUTES).map(([k, r]) =>
    h("a", { href: `#/${k}`, "aria-current": S.route === k ? "page" : null },
      icon(r.icon), r.title === "Profile & settings" ? "Profile" : r.title === "Market insights" ? "Insights" : r.title,
      counts[k] ? h("span.count", {}, counts[k]) : null)));
  const dot = (ok) => h("span.dot", { class: ok ? "ok" : "bad" });
  $("#side-foot").replaceChildren(h("div.foot-card", {},
    h("div", {}, dot(st.has_key), st.has_key ? `${ai()} connected` : "No API key"),
    h("div", {}, dot(st.has_profile), st.has_profile ? "Resume read" : "No resume yet"),
    h("div.mono", { style: "font-size:12px;margin-top:4px" }, `AI spend $${st.usage.cost_usd.toFixed(2)}`)));
  const r = ROUTES[S.route];
  $("#page-title").textContent = r.title;
  $("#page-sub").textContent = r.sub();
  document.title = `${r.title} · Job Goblin`;
}

// ---------------------------------------------------------------- tasks
let busy = false;
async function runTask(label, start, onDone) {
  if (busy) { toast("Something is already running."); return; }
  busy = true;
  const pill = $("#task-pill");
  pill.hidden = false;
  pill.replaceChildren(h("span.spin"), label);
  for (const b of ["#btn-scrape", "#btn-score"]) $(b).setAttribute("aria-busy", "true");
  try {
    let t = await start();
    while (t.status === "running") {
      await new Promise(r => setTimeout(r, 1200));
      t = await api("GET", `/tasks/${t.id}`);
    }
    if (t.status === "error") throw new Error(t.error || "Task failed");
    await onDone?.(t.result);
  } catch (e) {
    toast(e.message, true);
  } finally {
    busy = false; pill.hidden = true;
    for (const b of ["#btn-scrape", "#btn-score"]) $(b).removeAttribute("aria-busy");
  }
}
async function refreshAll() { await Promise.all([loadStatus(), loadJobs()]); render(); }

function doScrape() {
  return runTask("Finding jobs…", () => api("POST", "/scrape", { limit: 20 }), async (rows) => {
    await refreshAll(); showReport(rows);
  });
}
function doScore() {
  if (!S.status.has_key) { toast(needKeyMsg()); location.hash = "#/profile"; return; }
  if (!S.status.has_profile) { toast("Upload your resume first so jobs can be scored against it.", true); location.hash = "#/profile"; return; }
  return runTask("Scoring matches…", () => api("POST", "/score"), async (r) => {
    await refreshAll(); toast(r.scored ? `Scored ${r.scored} jobs.` : "Nothing new to score.");
  });
}
$("#btn-scrape").addEventListener("click", doScrape);
$("#btn-score").addEventListener("click", doScore);

function showReport(rows) {
  const d = $("#report");
  const total = rows.reduce((a, r) => a + r.new, 0);
  d.replaceChildren(
    h("h1#report-title", {}, total ? `${total} new jobs found` : "No new jobs this time"),
    ...rows.map(r => h("div.run-row", {},
      h("strong", {}, SOURCE_LABEL[r.name] || r.name),
      r.error ? h("span.chip.bad", {}, "Failed") : h("span.chip.accent", {}, `${r.new} new · ${r.fetched} seen`),
      r.error ? h("div.err", {}, friendlyError(r)) : null)),
    h("div.foot", {}, h("button.btn.primary", { type: "button", onclick: () => d.close() }, "Done")));
  d.showModal();
}
function friendlyError(r) {
  const e = r.error;
  if (/403/.test(e)) return "The site blocked the request (HTTP 403). It often does this to automated visitors.";
  return e.slice(0, 220);
}

// ---------------------------------------------------------------- router
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let lastRoute = null, enterTimer;
function render() {
  const route = (location.hash.match(/^#\/(\w+)/) || [, "today"])[1];
  S.route = ROUTES[route] ? route : "today";
  const entering = lastRoute !== S.route;   // first paint or a new screen, not a re-render of the same one
  const swap = () => {
    renderChrome();
    main.replaceChildren();
    if (entering) {  // staggered entrances key off this flag, and only live for the first second
      document.body.dataset.enter = "1";
      clearTimeout(enterTimer);
      enterTimer = setTimeout(() => delete document.body.dataset.enter, 1200);
    }
    ({ today: viewToday, jobs: viewJobs, pipeline: viewPipeline, outreach: viewOutreach, insights: viewInsights, profile: viewProfile })[S.route]();
  };
  const crossfade = entering && lastRoute !== null && document.startViewTransition && !reduceMotion();
  lastRoute = S.route;
  if (crossfade) document.startViewTransition(swap); else swap();
}
function countUp(el, n) {
  if (reduceMotion() || n < 3) return;
  const t0 = performance.now(), dur = 700;
  el.style.display = "inline-block"; el.style.minWidth = `${String(n).length}ch`;
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    el.textContent = Math.round(n * (1 - Math.pow(1 - p, 4)));
    if (p < 1) requestAnimationFrame(tick);
  };
  el.textContent = "0"; requestAnimationFrame(tick);
}
function skeleton() {
  return h("div.skel-grid", { "aria-hidden": "true" }, h("div.skel.tall"), h("div.skel"), h("div.skel"));
}
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });

// ---------------------------------------------------------------- Today
function jobCard(j, i = 0) {
  const stat = j.status && j.status !== "saved" ? STATUS_LABEL[j.status] : null;
  return h("button.job", { type: "button", style: `--i:${Math.min(i, 11)}`, onclick: () => openJob(j.id), "aria-label": `${j.title} at ${j.company}` },
    h("div.job-top", {}, logo(j.company),
      h("div.job-main", {}, h("div.job-title", {}, j.title), h("div.job-co", {}, `${j.company}${j.location ? " · " + j.location : ""}`)),
      ring(j.score)),
    h("div.job-mid", {}, h("div.chips", {}, chipsFor(j)),
      j.skills.length ? h("div.chips", {}, j.skills.slice(0, 4).map(s => h("span.chip", {}, skillName(s)))) : null),
    h("div.job-foot", {}, h("span", {}, `${SOURCE_LABEL[j.source] || j.source} · ${ago(j.first_seen)}`),
      j.status ? h("span.status", { style: "color:var(--accent)" }, STATUS_LABEL[j.status]) : null));
}

// The story: a student's search, told as a problem, a fix, and a funnel of real numbers.
function storySection(st, tracked) {
  const { total, scored, good } = st.jobs;
  const stages = [
    [total, "roles collected", "from every board, in one place"],
    [scored, "scored 0–100", "against my resume, with reasons"],
    [good, `worth my time (${st.min_score}+)`, "the only ones I read closely"],
    [tracked, "applications in motion", "forms filled, I press Submit"],
  ];
  const top = Math.max(total, 1);
  return h("section.section.story", { "aria-labelledby": "story-title" },
    h("div.head", {}, h("h2", { id: "story-title" }, "Why this exists")),
    h("div.story-grid", {},
      h("article.card", {}, h("h3", {}, "The grind"),
        h("p", {}, "I’m a student looking for an internship and an entry-level job. Every board has its own form, “entry level” roles ask for years of experience, and I couldn’t tell which postings were worth an hour of effort. Most days I applied blind.")),
      h("article.card", {}, h("h3", {}, "The fix"),
        h("p", {}, "So I built this. It gathers openings in one place and scores each one against my resume, showing why it fits and which skills I’m missing. When I pick one, it fills in the form and stops. I review everything and press Submit myself.")),
      h("article.card", {}, h("h3", {}, "The call"),
        h("p", {}, "Applying online is only half the job. Cold calling, emailing and messaging people directly is essential for landing an internship or starting a career, because many roles are filled before they are ever posted. This finds the openings and drafts the script, the voicemail and the email. The calling is still on me."),
        h("a.link", { href: "#/outreach" }, "Open Outreach →"))),
    h("ol.funnel", { "aria-label": "My search so far" }, stages.map(([n, label, note]) =>
      h("li", { style: `--w:${Math.max(4, Math.round(n / top * 100))}%` },
        h("span.funnel-n.mono", {}, n), h("span.funnel-label", {}, h("b", {}, label), h("small", {}, note))))));
}

function nextUp() {
  const st = S.status, top = S.jobs.find(j => j.score != null && j.score >= st.min_score && !j.status);
  const due = st.outreach?.due || 0;
  if (due) return { title: "Follow up today", body: `${due} ${due === 1 ? "person is" : "people are"} waiting on a follow-up from you. A short, friendly nudge is often what gets the reply.`, action: h("a.btn.accent", { href: "#/outreach" }, "Open outreach") };
  if (!st.jobs.total) return { title: "Find your first roles", body: "Pulls from company boards, RemoteOK, Indeed, Kalibrr and more. Internships are included.", action: h("button.btn.accent", { type: "button", onclick: doScrape }, "Find new jobs") };
  if (!st.has_key) return { title: `Connect ${ai()}`, body: "Needed to score jobs and write cover letters. Your key stays on this computer.", action: h("a.btn.accent", { href: "#/profile" }, "Add API key") };
  if (!st.has_profile) return { title: "Add your resume", body: `A PDF is enough. ${ai()} reads it once so every job can be scored against you.`, action: h("a.btn.accent", { href: "#/profile" }, "Upload resume") };
  if (!st.jobs.scored) return { title: "Score your matches", body: `${ai()} rates each role from 0 to 100 against your resume.`, action: h("button.btn.accent", { type: "button", onclick: doScore }, "Score matches") };
  if (top) return { title: "Apply to your best match", body: `${top.title} at ${top.company} scores ${top.score}.`, action: h("button.btn.accent", { type: "button", onclick: () => openJob(top.id) }, "Review it") };
  return { title: "You’re caught up", body: "Everything that fits is already in your pipeline. Check back after the next search.", action: h("button.btn", { type: "button", onclick: doScrape }, "Search again") };
}

function viewToday() {
  const st = S.status, jobs = S.jobs;
  const week = jobs.filter(j => (Date.now() - new Date(j.first_seen)) < 7 * 864e5).length;
  const tracked = Object.entries(st.applications).filter(([k]) => k !== "rejected").reduce((a, [, v]) => a + v, 0);
  const plural = (n, a, b) => (n === 1 ? a : b);
  let headline;
  if (!st.jobs.total) headline = ["Let’s find your first roles."];
  else if (!st.jobs.scored) headline = [h("em", {}, st.jobs.total), ` ${plural(st.jobs.total, "job", "jobs")} found. Score them to see which fit you.`];
  else if (!st.jobs.good) headline = ["No strong matches yet. ", h("em", {}, st.jobs.scored), " scored so far."];
  else headline = [h("em", {}, st.jobs.good), ` ${plural(st.jobs.good, "role fits", "roles fit")} you well.`];
  const fact = (n, label, href) => h(href ? "a.chip" : "span.chip", href ? { href } : {}, h("b", {}, n), ` ${label}`);
  const lede = h("section.lede", { "aria-label": "Summary" },
    h("p.lede-text", {}, headline),
    h("div.lede-facts", {},
      fact(st.jobs.total, "jobs collected", "#/jobs"), fact(st.jobs.scored, "scored"), fact(week, "new this week"),
      fact(tracked, plural(tracked, "application in motion", "applications in motion"), "#/pipeline")));
  main.append(lede);
  const num = lede.querySelector("em"); if (num) countUp(num, +num.textContent);

  const ranked = jobs.filter(j => j.score != null).slice(0, 6);
  const list = ranked.length ? ranked : jobs.slice().sort((a, b) => new Date(b.first_seen) - new Date(a.first_seen)).slice(0, 6);
  const left = h("div.today-main");
  if (list.length) {
    left.append(h("section", {}, h("div.head", {}, h("h2", {}, ranked.length ? "Best matches" : "Latest finds"),
      h("a", { href: "#/jobs" }, "See all jobs →")), h("div.jobs", {}, list.map(jobCard))));
  } else {
    left.append(h("div.empty", {}, h("h3", {}, "Nothing here yet"), h("p", {}, "Press “Find new jobs” and the first results will show up in a minute.")));
  }
  const n = nextUp();
  const rail = h("aside.today-rail", { "aria-label": "Next step and pipeline" },
    h("section.next", {}, h("h2", {}, n.title), h("p", {}, n.body), h("div", {}, n.action)),
    h("section.rail-card", {}, h("div.card-head", {}, h("h2", {}, "Pipeline"), h("a.link", { href: "#/pipeline" }, "Open board")),
      h("div.list-rows", {}, STATUSES.map(([k, l]) => h("a.row", { href: "#/pipeline", class: st.applications[k] ? "" : "zero" }, h("span", {}, l), h("span.mono", {}, st.applications[k]))))));
  main.append(h("div.today", {}, left, rail));
  main.append(storySection(st, tracked));
}

// ---------------------------------------------------------------- Jobs
function filteredJobs() {
  const f = S.f; const q = f.q.trim().toLowerCase();
  let r = S.jobs.filter(j =>
    (f.region === "all" || j.region === f.region) && (!f.intern || j.internship) &&
    (!f.min || (j.score ?? -1) >= f.min) && (f.source === "all" || j.source === f.source) &&
    (!q || `${j.title} ${j.company} ${j.location} ${j.skills.join(" ")}`.toLowerCase().includes(q)));
  if (f.sort === "match") r.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || new Date(b.first_seen) - new Date(a.first_seen));
  else if (f.sort === "new") r.sort((a, b) => new Date(b.first_seen) - new Date(a.first_seen));
  else r.sort((a, b) => a.company.localeCompare(b.company));
  return r;
}
let searchTimer;
function viewJobs() {
  const f = S.f;
  const results = h("div"), meta = h("p.result-meta", { "aria-live": "polite" });
  const update = () => {
    const r = filteredJobs();
    meta.textContent = `${r.length} of ${S.jobs.length} jobs`;
    results.replaceChildren(r.length ? h("div.jobs", {}, r.slice(0, 300).map(jobCard)) :
      S.jobs.length ? h("div.empty", {}, h("h3", {}, "No jobs match these filters"), h("p", {}, "Loosen the minimum score or clear the search."),
        h("button.btn", { type: "button", onclick: () => { Object.assign(S.f, { q: "", region: "all", intern: false, min: 0, source: "all" }); render(); } }, "Clear filters"))
        : h("div.empty", {}, h("h3", {}, "No jobs yet"), h("p", {}, "Run a search to fill this list."),
          h("button.btn.primary", { type: "button", onclick: doScrape }, "Find new jobs")));
    if (r.length > 300) results.append(h("p.note", { style: "margin-top:14px" }, "Showing the first 300. Narrow the filters to see the rest."));
  };
  const search = h("input", { type: "search", id: "q", placeholder: "Search title, company, skill", value: f.q, "aria-label": "Search jobs",
    oninput: (e) => { f.q = e.target.value; clearTimeout(searchTimer); searchTimer = setTimeout(update, 90); } });
  const seg = h("div.seg", { role: "group", "aria-label": "Region" }, [["all", "All"], ["ph", "Philippines"], ["remote", "Remote"]].map(([k, l]) =>
    h("button", { type: "button", "aria-pressed": String(f.region === k), onclick: (e) => {
      f.region = k; e.currentTarget.parentElement.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); update(); } }, l)));
  const minOut = h("output", {}, f.min);
  const sources = [...new Set(S.jobs.map(j => j.source))].sort();
  main.append(h("div.filters", {},
    h("div.search", {}, icon("search"), search, h("kbd", {}, "/")), seg,
    h("button.chip-btn", { type: "button", "aria-pressed": String(f.intern), onclick: (e) => { f.intern = !f.intern; e.currentTarget.setAttribute("aria-pressed", String(f.intern)); update(); } }, "Internships"),
    h("label.range", {}, "Min score", h("input", { type: "range", min: 0, max: 95, step: 5, value: f.min, oninput: (e) => { f.min = +e.target.value; minOut.textContent = f.min; update(); } }), minOut),
    h("select", { "aria-label": "Source", onchange: (e) => { f.source = e.target.value; update(); } },
      h("option", { value: "all" }, "All sources"), sources.map(s => h("option", { value: s, selected: f.source === s }, SOURCE_LABEL[s] || s))),
    h("select", { "aria-label": "Sort", onchange: (e) => { f.sort = e.target.value; update(); } },
      [["match", "Best match"], ["new", "Newest"], ["co", "Company A–Z"]].map(([k, l]) => h("option", { value: k, selected: f.sort === k }, l)))),
    meta, results);
  update();
}

// ---------------------------------------------------------------- Pipeline
async function setStatus(id, status) {
  try {
    if (status === "") await api("DELETE", `/jobs/${id}/application`);
    else await api("PATCH", `/jobs/${id}/application`, { status });
    const j = S.jobs.find(x => x.id === id); if (j) j.status = status || null;
    await loadStatus();
    if (S.route === "pipeline") {
      const sl = $(".board")?.scrollLeft || 0;
      render();
      const b = $(".board");
      if (b) { b.scrollLeft = sl; const c = $(`.pcard[data-id="${id}"]`); c?.classList.add("landed"); c?.querySelector("select")?.focus(); }
    }
  } catch (e) { toast(e.message, true); }
}
function viewPipeline() {
  const tracked = S.jobs.filter(j => j.status);
  if (!tracked.length) {
    main.append(h("div.empty", {}, h("h3", {}, "No applications yet"),
      h("p", {}, "Open any job and choose a stage, or use “Prepare application” to start one. Cards appear here."),
      h("a.btn.primary", { href: "#/jobs" }, "Browse jobs")));
    return;
  }
  const board = h("div.board");
  for (const [key, label] of STATUSES) {
    const items = tracked.filter(j => j.status === key);
    const col = h("section.col", { "aria-label": label, dataset: { status: key } },
      h("h2", {}, label, h("span", {}, items.length)),
      items.length ? items.map(j => h("div.pcard", { draggable: "true", dataset: { id: j.id },
        ondragstart: (e) => { e.dataTransfer.setData("text/plain", String(j.id)); e.currentTarget.classList.add("dragging"); },
        ondragend: (e) => e.currentTarget.classList.remove("dragging") },
        h("div.pcard-top", {}, h("button.open", { type: "button", onclick: () => openJob(j.id) }, h("span.t", {}, j.title), h("span.c", {}, j.company)), ring(j.score, "sm")),
        h("select", { "aria-label": `Move ${j.title} to`, onchange: (e) => setStatus(j.id, e.target.value) },
          STATUSES.map(([k, l]) => h("option", { value: k, selected: k === j.status }, l)), h("option", { value: "" }, "Remove from board"))))
        : h("div.col-empty", {}, "Drop a card here"));
    col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("over"); });
    col.addEventListener("dragleave", () => col.classList.remove("over"));
    col.addEventListener("drop", (e) => { e.preventDefault(); col.classList.remove("over"); const id = +e.dataTransfer.getData("text/plain"); if (id) setStatus(id, key); });
    board.append(col);
  }
  main.append(board);
}

// ---------------------------------------------------------------- Insights
async function viewInsights() {
  main.append(skeleton());
  let r;
  try { r = await api("GET", "/insights"); } catch (e) { main.replaceChildren(h("div.empty", {}, h("h3", {}, "Could not load insights"), h("p", {}, e.message))); return; }
  if (S.route !== "insights") return;
  const refresh = () => {
    if (!S.status.has_key) { toast(needKeyMsg(), true); location.hash = "#/profile"; return; }
    if (!S.status.has_profile) { toast("Upload your resume first.", true); location.hash = "#/profile"; return; }
    runTask("Analysing the market…", () => api("POST", "/insights/refresh"), async () => { await loadStatus(); render(); toast("Analysis updated."); });
  };
  if (!r.extracted) {
    main.replaceChildren(h("div.empty", {}, h("h3", {}, "No market data yet"),
      h("p", {}, `${ai()} reads each posting once, pulls out the skills it asks for, and compares them with your resume. Collect some jobs first, then run the analysis.`),
      h("div.actions", {}, h("button.btn", { type: "button", onclick: doScrape }, "Find new jobs"), h("button.btn.accent", { type: "button", onclick: refresh }, "Analyse the market"))));
    return;
  }
  const reg = r.regions[S.insightRegion];
  const rows = reg.gap.slice(0, 15), max = Math.max(1, ...rows.map(x => x.pct));
  const have = reg.gap.filter(x => x.have).length;
  const seg = h("div.seg", { role: "group", "aria-label": "Region" }, [["all", "All"], ["ph", "Philippines"], ["remote", "Remote"]].map(([k, l]) =>
    h("button", { type: "button", "aria-pressed": String(S.insightRegion === k), onclick: () => { S.insightRegion = k; render(); } }, l)));
  const bars = h("div.bars", {}, rows.map((x, i) => {
    const d = reg.trend[x.skill];
    return h("div.bar", { class: x.have ? "" : "miss", style: `--i:${i}` },
      h("div.name", { title: skillName(x.skill) }, skillName(x.skill)),
      h("div.track", { role: "img", "aria-label": `${skillName(x.skill)} appears in ${x.pct}% of jobs. ${x.have ? "You have this skill." : "Skill gap."}` }, h("div.fill", { style: `width:${(x.pct / max) * 100}%` })),
      h("div.pct", {}, d ? h("span.delta", { class: d > 0 ? "up" : "down" }, `${d > 0 ? "▲" : "▼"}${Math.abs(d)}`) : null, `${x.pct}%`));
  }));
  const sal = Object.entries(r.salary);
  main.replaceChildren(
    h("div.filters", {}, seg, h("span.note", {}, `${reg.total_jobs} jobs analysed in the last ${r.days} days`),
      h("div", { style: "margin-left:auto" }, h("button.btn", { type: "button", onclick: refresh }, icon("spark"), "Refresh analysis"))),
    h("div.two", {},
      h("div.grid", {}, 
      h("section.card", {}, h("div.card-head", {}, h("h2", {}, "Skills employers ask for"), h("p", {}, r.has_profile ? `You cover ${have} of the top ${reg.gap.length}` : "Upload a resume to see your gaps")),
        h("div.legend", {}, h("span", {}, h("i"), "You have it"), h("span", {}, h("i.m"), "Gap")), bars),
        h("section.card", {}, h("div.card-head", {}, h("h2", {}, "Pay")), sal.length ? h("div.list-rows", {}, sal.map(([cur, v]) =>
          h("div.row", {}, h("span", {}, `${cur} median`), h("strong.mono", {}, Math.round(v.median).toLocaleString())))) : h("p.note", {}, "Few postings list a salary, so there is nothing to compare yet."),
          sal.length ? h("p.note", { style: "margin-top:10px" }, "Midpoint of listed ranges. Currencies are never mixed.") : null)),
      h("div.grid", {},
        h("section.card", {}, h("div.card-head", {}, h("h2", {}, "What to do about it"),
          r.summary_at ? h("p", {}, `Written ${ago(r.summary_at)}`) : null),
          r.summary ? mdLite(r.summary) : h("p.note", {}, `Press “Refresh analysis” for ${ai()}'s advice on what to learn next and which roles fit you now.`)),
        h("section.card", {}, h("div.card-head", {}, h("h2", {}, "Hiring most")),
          h("div.list-rows", {}, r.companies.slice(0, 6).map(([c, n]) => h("div.row", {}, h("span", {}, c), h("span.mono", {}, n))))))));
}

// ---------------------------------------------------------------- Profile & settings
async function viewProfile() {
  const st = S.status;
  main.append(skeleton());
  let cfg; try { cfg = await api("GET", "/settings"); } catch (e) { main.replaceChildren(h("div.empty", {}, h("h3", {}, "Could not load settings"), h("p", {}, e.message))); return; }
  const usage = await api("GET", "/usage").catch(() => []);
  const prefs = await api("GET", "/preferences").catch(() => null);
  if (S.route !== "profile") return;
  const p = st.profile;

  const file = h("input", { type: "file", accept: "application/pdf", hidden: true, id: "resume-file",
    onchange: (e) => e.target.files[0] && uploadResume(e.target.files[0]) });
  const drop = h("div.drop", { tabindex: "0", role: "button", "aria-label": "Upload resume PDF",
    onclick: () => file.click(), onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); file.click(); } },
    ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); }, ondragleave: () => drop.classList.remove("over"),
    ondrop: (e) => { e.preventDefault(); drop.classList.remove("over"); const f = e.dataTransfer.files[0]; if (f) uploadResume(f); } },
    icon("upload"), h("strong", {}, st.has_resume ? "Replace resume" : "Drop your resume PDF here"), h("span.note", {}, "or click to choose a file"));

  async function uploadResume(f) {
    const fd = new FormData(); fd.append("file", f);
    try {
      await api("POST", "/resume", fd); toast("Resume saved.");
      await loadStatus();
      if (S.status.has_key) readResume(); else { toast("Add your API key, then read the resume."); render(); }
    } catch (e) { toast(e.message, true); }
  }
  const readResume = () => runTask("Reading resume…", () => api("POST", "/profile/build"), async (r) => { await loadStatus(); render(); toast(`Found ${r.skills} skills.`); });

  const keyInput = h("input", { type: "password", id: "key", placeholder: st.has_key ? "Key saved. Paste a new one to replace it" : "sk-ant-… or LLM_…", autocomplete: "off", "aria-label": "AI API key" });
  const saveKey = async () => {
    try { await api("PUT", "/settings/key", { key: keyInput.value }); keyInput.value = ""; toast("API key saved."); await loadStatus(); render(); }
    catch (e) { toast(e.message, true); }
  };

  const draft = JSON.parse(JSON.stringify(cfg));
  const srcToggle = (k) => h("label.toggle", {}, h("span", {}, SOURCE_LABEL[k] || k),
    h("input", { type: "checkbox", checked: draft.sources?.[k] !== false, onchange: (e) => { draft.sources[k] = e.target.checked; } }));
  const saveSearch = async () => {
    try { await api("PUT", "/settings", draft); toast("Search settings saved."); await loadStatus(); } catch (e) { toast(e.message, true); }
  };
  draft.sources ||= {}; draft.scoring ||= {};

  main.replaceChildren(
    h("div.cols-2", {},
      h("div.grid", {},
        h("section.card", {}, h("div.card-head", {}, h("h2", {}, "Resume")),
          p ? h("div", { style: "margin-bottom:16px;display:grid;gap:6px" },
            h("strong", { style: "font-size:17px" }, p.name || "Your profile"), p.headline ? h("span.note", {}, p.headline) : null,
            h("span.note", {}, [p.location, p.years ? `${p.years} yrs experience` : ""].filter(Boolean).join(" · "))) : null,
          drop, file,
          st.has_resume && st.has_key ? h("div.actions", { style: "margin-top:12px" }, h("button.btn.small", { type: "button", onclick: readResume }, icon("spark"), p ? "Read it again" : "Read resume")) : null,
          p?.skills?.length ? h("div", { style: "margin-top:18px" }, h("div.label", { style: "margin-bottom:8px" }, `Skills ${ai()} found (edit freely)`),
            tagInput(p.skills, async (v) => { try { await api("PATCH", "/profile", { skills: v }); } catch (e) { toast(e.message, true); } }, "Add a skill")) : null),
        prefs ? preferencesCard(prefs) : null,
        h("section.card", {}, h("div.card-head", {}, h("h2", {}, "AI API key"),
          h("span.chip", { class: st.has_key ? "accent" : "bad" }, st.has_key ? "Connected" : "Missing")),
          h("p.note", { style: "margin-bottom:12px" }, `Used for scoring, cover letters and insights (${ai()}, model ${st.model}). Your resume and job text are sent to that provider. A Claude (sk-ant-) or Meta (LLM_) key works; saving one switches to it. Stored in .env on this computer only.`),
          h("div.actions", {}, h("div", { style: "flex:1 1 240px" }, keyInput), h("button.btn.primary", { type: "button", onclick: saveKey }, "Save key"))),
        h("section.card", {}, h("div.card-head", {}, h("h2", {}, "AI usage"), h("p.mono", {}, `$${st.usage.cost_usd.toFixed(2)} · ${st.usage.calls} calls`)),
          usage.length ? h("div.list-rows", {}, usage.map(u => h("div.row", {}, h("span", {}, u.purpose), h("span.mono", {}, `${u.calls} · $${u.cost_usd.toFixed(3)}`)))) : h("p.note", {}, "Nothing yet."))),
      h("section.card", {}, h("div.card-head", {}, h("h2", {}, "Your search")),
        h("div.form-grid", {},
          h("div.field", {}, h("span", {}, "Roles you want"), tagInput(draft.target_roles || [], v => draft.target_roles = v, "e.g. backend developer")),
          h("div.field", {}, h("span", {}, "Keywords that boost a match"), tagInput(draft.keywords || [], v => draft.keywords = v, "e.g. python")),
          h("div.field", {}, h("span", {}, "Hide titles containing"), tagInput(draft.exclude_title_keywords || [], v => draft.exclude_title_keywords = v, "e.g. sales")),
          h("div", {}, h("label.toggle", {}, h("span", {}, "Include internships"), h("input", { type: "checkbox", checked: draft.include_internships !== false, onchange: (e) => draft.include_internships = e.target.checked })),
            Object.keys(SOURCE_LABEL).map(srcToggle)),
          h("label.field", {}, h("span", {}, "A “strong match” starts at"), h("input", { type: "text", inputmode: "numeric", value: String(draft.scoring.min_score ?? 60), style: "max-width:120px",
            oninput: (e) => draft.scoring.min_score = Math.max(0, Math.min(100, parseInt(e.target.value) || 60)) })),
          h("div.actions", {}, h("button.btn.primary", { type: "button", onclick: saveSearch }, "Save search settings"),
            h("span.note", {}, "Applies to the next search. config.yaml.bak keeps your previous version.")),
          h("p.note", {}, "Company boards to watch are still edited in config.yaml (ats_boards)."))))
  );
}

// ---------------------------------------------------------------- Job drawer
const drawer = $("#drawer");
// Safari lacks <dialog closedby>: add click-outside dismissal (press and release both outside).
if (!("closedBy" in HTMLDialogElement.prototype)) {
  for (const dlg of document.querySelectorAll("dialog[closedby=any]")) {
    const outside = (e) => { const r = dlg.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    let down = false;
    dlg.addEventListener("pointerdown", (e) => { down = outside(e); });
    dlg.addEventListener("pointerup", (e) => { if (down && outside(e)) dlg.close(); });
  }
}

async function openJob(id) {
  let j;
  try { j = await api("GET", `/jobs/${id}`); } catch (e) { toast(e.message, true); return; }
  drawJob(j);
  if (!drawer.open) drawer.showModal();
  drawer.querySelector(".drawer-body")?.scrollTo(0, 0);
}

const FIT_FILL = { excellent: 100, good: 75, fair: 50, limited: 25 };

// The word carries the rating; the bar only repeats it, so it is hidden from screen readers.
function matchSection(j) {
  return h("section", { "aria-labelledby": "match-heading" },
    h("h2#match-heading", {}, j.score == null ? "Match breakdown" : `${j.score}% match`),
    h("div", {}, j.match.map(m => h("details.fit", { class: m.rating || "unknown" },
      h("summary", {}, h("span.fit-title", {}, m.title), h("span.fit-label", {}, m.label),
        h("span.fit-bar", { "aria-hidden": "true" }, h("span", { style: `inline-size:${FIT_FILL[m.rating] || 0}%` }))),
      h("p.note", {}, m.note)))));
}

function preferencesCard(prefs) {
  const draft = { ...prefs, settings: [...prefs.settings], cities: [...prefs.cities] };
  const pay = h("input", { type: "text", id: "target-pay", name: "target_pay", inputmode: "numeric", autocomplete: "off", placeholder: "30,000", value: prefs.target_pay ?? "" });
  const currency = h("select", { id: "pay-currency", name: "currency" }, ["PHP", "USD"].map(c => h("option", { value: c, selected: prefs.currency === c }, c)));
  const setting = (key, label) => h("label.toggle", {}, h("span", {}, label),
    h("input", { type: "checkbox", name: "settings", value: key, checked: draft.settings.includes(key),
      onchange: (e) => { draft.settings = e.target.checked ? [...draft.settings, key] : draft.settings.filter(x => x !== key); } }));
  const save = async (e) => {
    e.preventDefault();
    const raw = pay.value.replace(/[,\s]/g, "");
    if (raw && !(Number(raw) > 0)) { toast("Target pay must be a number above zero.", true); pay.focus(); return; }
    try {
      await api("PUT", "/preferences", { ...draft, target_pay: raw ? Number(raw) : null, currency: currency.value });
      toast("Preferences saved.");
    } catch (err) { toast(err.message, true); }
  };
  return h("section.card", {}, h("div.card-head", {}, h("h2#prefs-heading", {}, "What you want")),
    h("form.form-grid", { "aria-labelledby": "prefs-heading", onsubmit: save },
      h("p.note", {}, "Used for the pay and location bars on each job. Saved only on this computer."),
      h("div.pay-row", {},
        h("div.field", {}, h("label.label", { for: "target-pay" }, "Target monthly pay"), pay),
        h("div.field", {}, h("label.label", { for: "pay-currency" }, "Currency"), currency)),
      h("fieldset.plain", {}, h("legend.label", {}, "Work settings you accept"),
        setting("remote", "Remote"), setting("hybrid", "Hybrid"), setting("onsite", "On-site")),
      h("div.field", {}, h("span", {}, "Preferred cities"), tagInput(draft.cities, v => draft.cities = v, "e.g. Makati", "Preferred cities")),
      h("div.actions", {}, h("button.btn.primary", { type: "submit" }, "Save preferences"))));
}

function drawJob(j) {
  const a = j.application;
  const letter = h("textarea", { rows: 12, "aria-label": "Cover letter", placeholder: `Press “Prepare application” and ${ai()} drafts a letter from your resume.` }, a?.cover_letter || "");
  const notes = h("textarea", { rows: 3, "aria-label": "Notes", placeholder: "Contacts, deadlines, how the call went…" }, a?.notes || "");
  const save = async (body, msg) => { try { await api("PATCH", `/jobs/${j.id}/application`, body); toast(msg); await refreshAll(); } catch (e) { toast(e.message, true); } };

  const prepare = h("button.btn.accent", { type: "button", onclick: (e) => {
    if (!S.status.has_key) { toast(needKeyMsg(), true); drawer.close(); location.hash = "#/profile"; return; }
    if (!S.status.has_profile) { toast("Upload your resume first.", true); drawer.close(); location.hash = "#/profile"; return; }
    runTask("Writing application…", () => api("POST", `/jobs/${j.id}/prepare`), async () => { await refreshAll(); toast("Cover letter and answers are ready."); openJob(j.id); });
  } }, icon("spark"), a?.cover_letter ? `Rewrite with ${ai()}` : "Prepare application");

  const fill = h("button.btn", { type: "button", "aria-disabled": a?.cover_letter ? null : "true", onclick: async () => {
    if (!a?.cover_letter) { toast("Press “Prepare application” first, so there is a cover letter to fill in."); return; }
    try { await api("POST", `/jobs/${j.id}/apply`); toast("Opening your browser. It fills the form and stops. You press Submit."); }
    catch (e) { toast(e.message, true); }
  } }, icon("play"), "Fill form in browser");

  const sel = h("select", { "aria-label": "Application stage", onchange: async (e) => { await setStatus(j.id, e.target.value); toast(e.target.value ? `Marked ${STATUS_LABEL[e.target.value]}.` : "Removed from pipeline."); } },
    h("option", { value: "", selected: !j.status }, "Not tracking"), STATUSES.map(([k, l]) => h("option", { value: k, selected: j.status === k }, l)));

  drawer.replaceChildren(
    h("header.drawer-head", {},
      h("div.row", {}, logo(j.company),
        h("div", { style: "flex:1;min-width:0" }, h("h1#drawer-title", {}, j.title),
          h("p.co", {}, `${j.company}${j.location ? " · " + j.location : ""} · ${SOURCE_LABEL[j.source] || j.source} · ${ago(j.first_seen)}`)),
        ring(j.score, true),
        h("button.btn.icon-btn.quiet", { type: "button", "aria-label": "Close", onclick: () => drawer.close() }, icon("x"))),
      h("div.chips", {}, chipsFor(j)),
      h("div.actions", {}, safeUrl(j.url) ? h("a.btn", { href: safeUrl(j.url), target: "_blank", rel: "noopener noreferrer" }, "Open posting", icon("ext")) : null, prepare, fill, planOutreach(j), sel)),
    h("div.drawer-body", {},
      matchSection(j),
      h("section", {}, h("h2", {}, "Why it fits"),
        j.reasons.length ? h("ul.bullets", {}, j.reasons.map(r => h("li", {}, icon("check"), h("span", {}, r))))
          : h("p.note", {}, j.score == null ? "Not scored yet. Use “Score matches” at the top of the page." : `No notes from ${ai()} for this one.`)),
      j.missing.length ? h("section", {}, h("h2", {}, "Skills to brush up on"), h("div.chips", {}, j.missing.map(m => h("span.chip.warn", {}, skillName(m))))) : null,
      h("section", {}, h("h2", {}, "Cover letter"), letter,
        h("div.actions", { style: "margin-top:10px" },
          h("button.btn.small", { type: "button", onclick: () => save({ cover_letter: letter.value }, "Cover letter saved.") }, "Save edits"),
          h("button.btn.small.quiet", { type: "button", onclick: async () => { await navigator.clipboard.writeText(letter.value).then(() => toast("Copied."), () => toast("Could not copy.", true)); } }, icon("copy"), "Copy"))),
      a && Object.keys(a.answers).length ? h("section", {}, h("h2", {}, "Likely screening questions"),
        h("div.grid", { style: "gap:8px" }, Object.entries(a.answers).map(([q, ans]) => h("details.qa", {}, h("summary", {}, q), h("p", {}, ans))))) : null,
      h("section", {}, h("h2", {}, "Notes"), notes,
        h("div.actions", { style: "margin-top:10px" }, h("button.btn.small", { type: "button", onclick: () => save({ notes: notes.value }, "Notes saved.") }, "Save notes"))),
      h("section", {}, h("h2", {}, "Job description"), h("div.desc", { tabindex: "0", role: "region", "aria-label": "Job description" }, j.description || "No description was captured for this posting."))));
}


// ---------------------------------------------------------------- Outreach (cold calls, emails, messages)
const O_STATUS = [["planned", "To contact"], ["contacted", "Contacted"], ["replied", "Replied"], ["meeting", "Meeting set"], ["closed", "Closed"]];
const O_LABEL = Object.fromEntries(O_STATUS);
const CHANNEL = { call: "Call", email: "Email", linkedin: "LinkedIn" };
const fmtDay = (d) => (d ? new Date(d + "T00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");

function planOutreach(j) {
  const ex = S.outreach.find(o => o.job_id === j.id);
  return h("button.btn", { type: "button", onclick: () => { drawer.close(); ex ? openOutreach(ex.id) : newOutreach({ job_id: j.id, company: j.company }); } },
    icon("phone"), ex ? "Open outreach" : "Plan outreach");
}

function outreachCard(o, i = 0) {
  const who = o.contact_name || "Company line";
  const follow = o.due ? h("span.chip.bad", {}, `Follow up now`) : o.status === "contacted" && o.follow_up_on ? h("span.chip", {}, `Follow up ${fmtDay(o.follow_up_on)}`) : null;
  return h("button.job", { type: "button", style: `--i:${Math.min(i, 11)}`, onclick: () => openOutreach(o.id), "aria-label": `${who} at ${o.company}` },
    h("div.job-top", {}, logo(o.company),
      h("div.job-main", {}, h("div.job-title", {}, who), h("div.job-co", {}, [o.contact_role, o.company].filter(Boolean).join(" · ")))),
    h("div.job-mid", {}, h("div.chips", {}, h("span.chip", {}, CHANNEL[o.channel]),
      h("span.chip", { class: o.status === "replied" || o.status === "meeting" ? "accent" : "" }, O_LABEL[o.status]), follow,
      o.attempts ? h("span.chip", {}, `${o.attempts} ${o.attempts === 1 ? "attempt" : "attempts"}`) : null,
      o.call_script ? h("span.chip.accent", {}, "Script ready") : null)),
    h("div.job-foot", {}, h("span", {}, o.job_title || "Introduction, no specific posting")));
}

function practiceCard() {
  const tips = [
    "Open with who you are and why you are calling, in one sentence. Then ask: “Do you have two minutes?”",
    "Ask for advice, a short chat, or who the right person is. Asking for a job outright makes it easy to say no.",
    "Have one real reason for this company ready, and one concrete thing you have built.",
    "On voicemail: your name, one reason, your number twice, under 30 seconds.",
    "Follow up in 3 to 7 days. Stop after two or three attempts on a channel, and take a no gracefully.",
    "Use the business numbers and addresses people publish for work. Respect “no” and any do-not-call rules where you live.",
  ];
  return h("details.qa", { style: "margin-top:36px" }, h("summary", {}, "How to cold call well"),
    h("ul.bullets", { style: "padding:0 18px 16px" }, tips.map(x => h("li", {}, icon("check"), h("span", {}, x)))));
}

function viewOutreach() {
  const items = S.outreach;
  main.append(h("div.filters", {}, h("button.btn.primary", { type: "button", onclick: () => newOutreach() }, icon("phone"), "New outreach"),
    items.length ? h("span.note", {}, `${items.length} ${items.length === 1 ? "person" : "people"} tracked`) : null));
  if (!items.length) {
    main.append(h("div.empty", {}, h("h3", {}, "No outreach yet"),
      h("p", {}, `Many internships are filled before they are posted. Add a recruiter, hiring manager or engineer you want to reach, and ${ai()} drafts the call script, the voicemail and the email.`),
      h("button.btn.accent", { type: "button", onclick: () => newOutreach() }, "Add your first contact")));
  } else {
    const groups = [
      ["Follow up now", items.filter(o => o.due)],
      ["To contact", items.filter(o => o.status === "planned")],
      ["Waiting for a reply", items.filter(o => o.status === "contacted" && !o.due)],
      ["In conversation", items.filter(o => o.status === "replied" || o.status === "meeting")],
      ["Closed", items.filter(o => o.status === "closed")],
    ].filter(([, l]) => l.length);
    for (const [title, list] of groups) {
      main.append(h("section.section", { style: "margin-top:36px" }, h("div.head", { style: "justify-content:flex-start;gap:10px" }, h("h2", {}, title), h("span.chip", {}, list.length)), h("div.jobs", {}, list.map(outreachCard))));
    }
  }
  main.append(practiceCard());
}

function newOutreach(pre = {}) {
  const d = $("#onew");
  const f = { company: pre.company || "", job_id: pre.job_id ?? "", contact_name: "", contact_role: "", contact_email: "", contact_phone: "", channel: "call" };
  const err = h("p.note", { role: "alert", style: "color:var(--danger);min-height:1.5em;margin-top:10px" });
  const company = h("input", { type: "text", value: f.company, required: true, autocomplete: "off", oninput: (e) => { f.company = e.target.value; } });
  const field = (key, label, props = {}) => h("label.field", {}, h("span", {}, label),
    h("input", { type: "text", value: f[key], autocomplete: "off", oninput: (e) => { f[key] = e.target.value; }, ...props }));
  const jobs = S.jobs.slice(0, 200);
  const jobSel = h("select", { "aria-label": "Linked job", onchange: (e) => {
    f.job_id = e.target.value;
    const j = S.jobs.find(x => x.id === +e.target.value);
    if (j && !company.value.trim()) { company.value = j.company; f.company = j.company; }
  } }, h("option", { value: "" }, "No specific posting"),
    jobs.map(j => h("option", { value: j.id, selected: String(j.id) === String(f.job_id) }, `${j.title} · ${j.company}`.slice(0, 90))));
  const chan = h("select", { "aria-label": "Main channel", onchange: (e) => { f.channel = e.target.value; } },
    Object.entries(CHANNEL).map(([k, l]) => h("option", { value: k, selected: k === f.channel }, l)));
  const submit = async (e) => {
    e.preventDefault(); err.textContent = "";
    try {
      const body = { ...f, job_id: f.job_id === "" ? null : +f.job_id };
      const o = await api("POST", "/outreach", body);
      S.outreach.unshift(o); await loadStatus(); d.close();
      if (S.route === "outreach") render(); else location.hash = "#/outreach";
      openOutreach(o.id);
    } catch (x) { err.textContent = x.message; }
  };
  d.replaceChildren(h("form", { onsubmit: submit, novalidate: true },
    h("h1#onew-title", {}, "New outreach"),
    h("p.note", { style: "margin:-6px 0 16px" }, "Add someone you found, such as a recruiter, hiring manager or engineer. Details stay on this computer."),
    h("div.form-grid", { style: "gap:14px" },
      h("label.field", {}, h("span", {}, "Company"), company),
      h("div.field-row", {}, field("contact_name", "Contact name"), field("contact_role", "Their role")),
      h("div.field-row", {}, field("contact_email", "Email", { type: "email", inputmode: "email" }), field("contact_phone", "Phone", { type: "tel", inputmode: "tel" })),
      h("div.field-row", {}, h("label.field", {}, h("span", {}, "Main channel"), chan), h("label.field", {}, h("span", {}, "Linked job (optional)"), jobSel))),
    err,
    h("div.foot", { style: "gap:8px" }, h("button.btn", { type: "button", onclick: () => d.close() }, "Cancel"), h("button.btn.primary", { type: "submit" }, "Create"))));
  d.showModal();
  company.focus();
}

function openOutreach(id) {
  const o = S.outreach.find(x => x.id === id);
  if (!o) return;
  drawOutreach(o);
  if (!drawer.open) drawer.showModal();
  drawer.querySelector(".drawer-body")?.scrollTo(0, 0);
}

async function patchOutreach(o, body, msg) {
  try { Object.assign(o, await api("PATCH", `/outreach/${o.id}`, body)); await loadStatus(); if (msg) toast(msg); return true; }
  catch (e) { toast(e.message, true); return false; }
}

function drawOutreach(o) {
  const who = o.contact_name || "Company line";
  const days = h("select", { "aria-label": "Follow up in" }, [3, 5, 7, 10].map(n => h("option", { value: n, selected: n === 5 }, `Follow up in ${n} days`)));
  const log = (kind, label) => h("button.btn.small", { type: "button", onclick: async () => {
    try { Object.assign(o, await api("POST", `/outreach/${o.id}/log`, { kind, days: +days.value })); await loadStatus(); toast(`Logged. Follow-up set for ${fmtDay(o.follow_up_on)}.`); drawOutreach(o); }
    catch (e) { toast(e.message, true); }
  } }, label);

  const text = (key, rows, ph) => h("textarea", { rows, placeholder: ph, "aria-label": key.replace(/_/g, " "), value: o[key] });
  const t = { call_script: text("call_script", 11, `Your call script appears here. Press “Write with ${ai()}”, or write your own.`),
    voicemail: text("voicemail", 5, "A voicemail under 30 seconds."), email_subject: h("input", { type: "text", value: o.email_subject, "aria-label": "Email subject", placeholder: "Subject" }),
    email_body: text("email_body", 8, "A short email."), linkedin_note: text("linkedin_note", 3, "A connection note, 300 characters or fewer."),
    follow_up_text: text("follow_up_text", 4, "A follow-up to send a few days later.") };
  const count = h("span.note.mono", {}, `${t.linkedin_note.value.length}/300`);
  t.linkedin_note.addEventListener("input", () => { count.textContent = `${t.linkedin_note.value.length}/300`; });
  const copy = (get) => h("button.btn.small.quiet", { type: "button", onclick: () => navigator.clipboard.writeText(get()).then(() => toast("Copied."), () => toast("Could not copy.", true)) }, icon("copy"), "Copy");
  const sec = (title, body, getCopy, extra) => h("section", {}, h("div.sec-head", {}, h("h2", {}, title), h("div.actions", {}, extra, copy(getCopy))), body);

  const c = {};
  const cf = (key, label, props = {}) => h("label.field", {}, h("span", {}, label), (c[key] = h("input", { type: "text", value: o[key], autocomplete: "off", ...props })));
  const follow = h("input", { type: "date", value: o.follow_up_on || "", "aria-label": "Follow-up date" });
  const notes = h("textarea", { rows: 4, "aria-label": "Notes", value: o.notes, placeholder: "What they said, names to ask for, best time to call…" });

  const gen = h("button.btn.accent", { type: "button", onclick: () => {
    if (!S.status.has_key) { toast(needKeyMsg(), true); drawer.close(); location.hash = "#/profile"; return; }
    if (!S.status.has_profile) { toast("Upload your resume first.", true); drawer.close(); location.hash = "#/profile"; return; }
    runTask("Writing outreach…", () => api("POST", `/outreach/${o.id}/generate`), async () => { await loadOutreach(); openOutreach(o.id); toast("Drafts ready. Read them aloud once before you use them."); });
  } }, icon("spark"), o.call_script ? `Rewrite with ${ai()}` : `Write with ${ai()}`);

  let armed = false, armTimer;
  const del = h("button.btn.small.quiet", { type: "button", style: "color:var(--danger)", onclick: async (e) => {
    if (!armed) { armed = true; e.currentTarget.textContent = "Click again to delete"; armTimer = setTimeout(() => { armed = false; e.currentTarget.textContent = "Delete"; }, 4000); return; }
    clearTimeout(armTimer);
    try { await api("DELETE", `/outreach/${o.id}`); S.outreach = S.outreach.filter(x => x.id !== o.id); await loadStatus(); drawer.close(); toast("Deleted."); }
    catch (x) { toast(x.message, true); }
  } }, "Delete");

  const statusSel = h("select", { "aria-label": "Status", onchange: async (e) => { await patchOutreach(o, { status: e.target.value }, `Marked ${O_LABEL[e.target.value]}.`); drawOutreach(o); } },
    O_STATUS.map(([k, l]) => h("option", { value: k, selected: o.status === k }, l)));

  drawer.replaceChildren(
    h("header.drawer-head", {},
      h("div.row", {}, logo(o.company),
        h("div", { style: "flex:1;min-width:0" }, h("h1#drawer-title", {}, who),
          h("p.co", {}, [o.contact_role, o.company, o.job_title].filter(Boolean).join(" · "))),
        h("button.btn.icon-btn.quiet", { type: "button", "aria-label": "Close", onclick: () => drawer.close() }, icon("x"))),
      h("div.chips", {}, h("span.chip", {}, CHANNEL[o.channel]), o.due ? h("span.chip.bad", {}, "Follow up now") : null,
        o.attempts ? h("span.chip", {}, `${o.attempts} ${o.attempts === 1 ? "attempt" : "attempts"}`) : null),
      h("div.actions", {}, gen, statusSel)),
    h("div.drawer-body", {},
      h("section", {}, h("h2", {}, "Log an attempt"),
        h("div.actions", {}, log("call", "I called"), log("voicemail", "Left voicemail"), log("email", "I emailed"), log("message", "I messaged"), days),
        h("div.actions", { style: "margin-top:12px" }, h("label.field", { style: "flex:0 1 220px" }, h("span", {}, "Follow-up date"), follow),
          h("button.btn.small", { type: "button", style: "align-self:end", onclick: () => patchOutreach(o, { follow_up_on: follow.value }, "Follow-up date saved.").then(() => drawOutreach(o)) }, "Save date"))),
      sec("Call script", t.call_script, () => t.call_script.value),
      sec("Voicemail", t.voicemail, () => t.voicemail.value),
      sec("Email", h("div.grid", { style: "gap:8px" }, t.email_subject, t.email_body), () => `${t.email_subject.value}\n\n${t.email_body.value}`),
      sec("LinkedIn note", t.linkedin_note, () => t.linkedin_note.value, count),
      sec("Follow-up message", t.follow_up_text, () => t.follow_up_text.value),
      h("div.actions", {}, h("button.btn.primary", { type: "button", onclick: () => patchOutreach(o, {
        call_script: t.call_script.value, voicemail: t.voicemail.value, email_subject: t.email_subject.value,
        email_body: t.email_body.value, linkedin_note: t.linkedin_note.value, follow_up_text: t.follow_up_text.value }, "Drafts saved.") }, "Save drafts")),
      h("section", {}, h("h2", {}, "Contact"),
        h("div.form-grid", { style: "gap:12px" }, h("div.field-row", {}, cf("contact_name", "Name"), cf("contact_role", "Role")),
          h("div.field-row", {}, cf("contact_email", "Email", { type: "email", inputmode: "email" }), cf("contact_phone", "Phone", { type: "tel", inputmode: "tel" })),
          h("div.field-row", {}, cf("company", "Company"), h("label.field", {}, h("span", {}, "Main channel"), h("select", { id: "o-channel" }, Object.entries(CHANNEL).map(([k, l]) => h("option", { value: k, selected: o.channel === k }, l)))))),
        h("div.actions", { style: "margin-top:12px" }, h("button.btn.small", { type: "button", onclick: async () => {
          if (await patchOutreach(o, { contact_name: c.contact_name.value, contact_role: c.contact_role.value, contact_email: c.contact_email.value,
            contact_phone: c.contact_phone.value, company: c.company.value, channel: $("#o-channel").value }, "Contact saved.")) drawOutreach(o);
        } }, "Save contact"), del)),
      h("section", {}, h("h2", {}, "Notes"), notes,
        h("div.actions", { style: "margin-top:10px" }, h("button.btn.small", { type: "button", onclick: () => patchOutreach(o, { notes: notes.value }, "Notes saved.") }, "Save notes")))));
}
drawer.addEventListener("close", () => { if (S.route === "outreach") render(); else if (S.route === "today") render(); });

// ---------------------------------------------------------------- keyboard
document.addEventListener("keydown", (e) => {
  if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && !document.querySelector("dialog[open]")) {
    e.preventDefault();
    if (S.route !== "jobs") { location.hash = "#/jobs"; setTimeout(() => $("#q")?.focus(), 60); } else $("#q")?.focus();
  }
});

// ---------------------------------------------------------------- boot
(async function boot() {
  try { await Promise.all([loadStatus(), loadJobs(), loadOutreach()]); }
  catch (e) { main.append(h("div.empty", {}, h("h3", {}, "Can't reach the Job Goblin server"), h("p", {}, e.message))); return; }
  render();
})();
