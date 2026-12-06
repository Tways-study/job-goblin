/* Job Goblin, down the burrow: one fixed canvas, one spacer, one unbroken camera.
   The world is drawn in code. Listings are SAMPLE data (made-up companies, keyword scorer), same as the overview page. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const REPO = "https://github.com/Tways-study/job-goblin";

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


  const keepIdx = new Map(keep.map((j, k) => [j.id, k]));
  $("#keep-n").textContent = keep.length;
  $("#rest-n").textContent = N - keep.length;

  // ---------------------------------------------------------------- the camera
  const C = { ink: "#e6efe0", soft: "#8d9e89", lime: "#b6ff3c", bg: "#0a0e0a", pit: "#070a07", surface: "#0e140e", line: "#243024", edge: "#5c7157" };
  const GOBLIN = new Path2D("M12 143 A16 16 0 0 1 28 127 L0 53 L52 93 A56 56 0 0 1 148 93 L200 53 L172 127 A16 16 0 0 1 188 143 L188 187 A16 16 0 0 1 172 203 L28 203 A16 16 0 0 1 12 187 Z M67 109 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z M107 109 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 Z M40 146 h96 a8 8 0 0 1 0 16 h-96 a8 8 0 0 1 0-16 Z");
  // scroll progress -> camera depth, in screen-heights. Plateaus are the lingers.
  const PATH = [[0, 0], [0.105, 0], [0.3, 2.4], [0.4, 3.0], [0.5, 3.3], [0.705, 3.3], [0.79, 5.0], [0.86, 5.45], [0.935, 5.45], [1, 6.2]];
  function camAt(p) {
    for (let i = 1; i < PATH.length; i++) if (p <= PATH[i][0]) { const [p0, y0] = PATH[i - 1], [p1, y1] = PATH[i]; return lerp(y0, y1, smooth(clamp((p - p0) / (p1 - p0)))); }
    return PATH[PATH.length - 1][1];
  }
  const WAYPOINTS = [["surface", 0], ["shaft", 0.2], ["hoard", 0.36], ["scoring", 0.55], ["bench", 0.8], ["reel", 0.9], ["door", 0.98]];

  // ---------------------------------------------------------------- canvas
  const cv = $("#world"), ctx = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1, small = false;
  const wob = (y) => Math.sin(y * 7.3) * 0.5 + Math.sin(y * 13.1 + 1.7) * 0.3 + Math.sin(y * 29 + 0.4) * 0.2;
  const HW = [[0.25, 0.045], [0.5, 0.06], [1.4, 0.08], [2.2, 0.11], [2.7, 0.36], [3.0, 0.45], [3.9, 0.45], [4.25, 0.3], [4.55, 0.15], [4.95, 0.15], [5.2, 0.34], [5.7, 0.4], [7, 0.4]];
  function hw(y) {
    for (let i = 1; i < HW.length; i++) if (y <= HW[i][0]) { const [y0, w0] = HW[i - 1], [y1, w1] = HW[i]; return lerp(w0, w1, smooth(clamp((y - y0) / (y1 - y0)))); }
    return HW[HW.length - 1][1];
  }
  let rnd2 = 77; const r2 = () => ((rnd2 = (rnd2 * 1664525 + 1013904223) >>> 0) / 4294967296);
  const stars = Array.from({ length: 90 }, () => ({ x: r2(), y: r2() * 0.9 - 0.45, s: r2() * 1.4 + 0.4 }));
  const trees = Array.from({ length: 26 }, (_, i) => ({ x: i / 25 + (r2() - 0.5) * 0.04, h: 0.1 + r2() * 0.16, w: 0.025 + r2() * 0.03, far: i % 2 === 0 }));
  const flies = Array.from({ length: 14 }, () => ({ x: 0.5 + (r2() - 0.5) * 0.3, y: 0.1 + r2() * 0.25, ph: r2() * 6.28, sp: 0.4 + r2() }));
  const dust = Array.from({ length: 46 }, () => ({ x: r2(), y: r2(), z: 0.4 + r2() * 0.9, s: r2() * 1.6 + 0.5 }));
  // falling fragments in the shaft: the hunt, as text
  const FRAG = [...SOURCES.map((s) => s[0]), ...ROLES.map((r) => r[0])];
  const frags = Array.from({ length: 44 }, (_, i) => ({ t: FRAG[i % FRAG.length], x: (r2() - 0.5) * 2, y: 0.5 + r2() * 2.1, par: 0.85 + r2() * 0.5, v: 0.01 + r2() * 0.02 }));
  // the hoard: every listing floats in the cavern at its own depth
  const tiles = jobs.map((j) => {
    const win = keepIdx.has(j.id);
    return { j, win, x: win ? 0.2 + r2() * 0.6 : 0.06 + r2() * 0.88, off: win ? (r2() - 0.5) * 0.5 : (r2() - 0.5) * 1.1, par: win ? 1.08 : 0.55 + r2() * 0.62, ph: r2() * 6.28 };
  });

  function resize() {
    W = innerWidth; H = innerHeight; DPR = Math.max(1, Math.min(devicePixelRatio || 1, 2, Math.sqrt(4e6 / (W * H)))); small = W < 700;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  const font = (px, w = 500) => `${w} ${px}px "Geist Mono", ui-monospace, Menlo, monospace`;
  // reduced motion keeps the descent but flattens the parallax: layers drift at nearly one speed
  const sy = (wy, par, cam) => H * 0.5 + (wy - cam * (reduce ? 1 + (par - 1) * 0.25 : par)) * H;
  const glow = (x, y, r, a, col = "182,255,60") => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); };

  function gaugeCells(x, y, w, score, lit, col) {
    const cw = w / 10;
    for (let i = 0; i < 10; i++) { ctx.fillStyle = i < lit ? col : "rgba(141,158,137,0.22)"; ctx.fillRect(x + i * cw, y, Math.max(cw - 1.5, 1), Math.max(3, w * 0.06)); }
  }

  // one tile that can also become a row: d = 0 (floating tile) to 1 (a readable row)
  function drawTile(x, y, w, h, j, shown, d, glowOn, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(14,20,14,0.94)"; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = glowOn ? "rgba(182,255,60,0.9)" : "rgba(92,113,87,0.55)"; ctx.lineWidth = glowOn ? 1.4 : 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const hot = j.score >= MIN_SCORE, col = hot ? C.lime : C.soft, numW = lerp(Math.min(w * 0.24, 30), 50, d);
    ctx.fillStyle = col; ctx.font = font(lerp(Math.max(h * 0.36, 8), 22, d), 600); ctx.textBaseline = "middle"; ctx.textAlign = "center";
    ctx.fillText(String(Math.round(shown)), x + 8 + numW / 2, y + h * 0.4);
    gaugeCells(x + 8, y + h * 0.4 + lerp(h * 0.28, 15, d), numW, j.score, Math.round(shown / 10), col);
    ctx.textAlign = "left";
    const tx = x + numW + 18;
    if (w > 90) {
      ctx.fillStyle = C.ink; ctx.font = font(lerp(Math.max(h * 0.27, 7.5), 15, d), 560);
      ctx.save(); ctx.beginPath(); ctx.rect(tx, y, w - (tx - x) - 6, h); ctx.clip();
      ctx.fillText(j.title, tx, y + h * (d > 0.5 ? 0.36 : 0.4));
      if (d > 0.35) { ctx.globalAlpha = alpha * clamp((d - 0.35) / 0.4); ctx.fillStyle = C.soft; ctx.font = font(12, 500); ctx.fillText(`${j.company} · ${j.place}${j.pay ? ` · PHP ${Math.round(j.pay / 1000)}K` : ""}`, tx, y + h * 0.7); }
      ctx.restore();
    }
    ctx.restore();
  }

  // ---------------------------------------------------------------- the reel on the bench
  const reelV = $("#reel-src"), reelBtn = $("#reel-btn"), posterImg = new Image();
  posterImg.src = "../media/reel-poster.jpg";
  // redraw once the poster or first frame arrives (reduced motion only paints on scroll)
  posterImg.addEventListener("load", () => { lastDrawn = -1; }); reelV.addEventListener("loadeddata", () => { lastDrawn = -1; });
  const MON = { x: 0, y: 0, w: 0, h: 0 };
  let reelSound = false;
  const setReelSound = (on) => { reelSound = on; reelBtn.toggleAttribute("data-on", on); reelBtn.textContent = on ? "Pause the reel" : "Play the reel with sound"; };
  function reelGate(p) {
    const inBeat = p >= 0.87 && p <= 0.945;
    if (inBeat && !reduce) { if (!reelSound && reelV.paused) reelV.play().catch(() => {}); }
    else if (!reelV.paused) { reelV.pause(); if (reelSound) { setReelSound(false); reelV.muted = true; } }
  }
  reelBtn.addEventListener("click", async () => {
    if (reelSound) { reelV.pause(); reelV.muted = true; setReelSound(false); return; }
    try { reelV.muted = false; reelV.currentTime = 0; await reelV.play(); setReelSound(true); }
    catch { reelV.muted = true; reelBtn.textContent = "Couldn't start. Try again"; }
  });

  // ---------------------------------------------------------------- the frame
  let sp = 0, target = 0, vel = 0, tt = 0;
  function frame(now) {
    const tsec = reduce ? 0 : now / 1000;
    const cam = camAt(sp);
    ctx.fillStyle = "#080c08"; ctx.fillRect(0, 0, W, H);

    // sky + ground
    const gy = sy(0.25, 1, cam);
    if (gy > 0) {
      const g = ctx.createLinearGradient(0, gy - H * 1.1, 0, gy);
      g.addColorStop(0, "#050806"); g.addColorStop(0.7, "#0b1a12"); g.addColorStop(1, "#143222");
      ctx.fillStyle = g; ctx.fillRect(0, Math.min(0, gy - H * 1.1), W, gy - Math.min(0, gy - H * 1.1));
      ctx.fillStyle = "#cfe2c8";
      for (const s of stars) { const y = sy(s.y, 0.06, cam); if (y > -2 && y < gy) { ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(tsec * s.s + s.x * 40)); ctx.fillRect(s.x * W, y, s.s, s.s); } }
      ctx.globalAlpha = 1;
      const my = sy(-0.22, 0.12, cam); const mx = W * 0.74, mr = Math.min(W, H) * 0.06;
      glow(mx, my, mr * 5, 0.1, "205,230,200"); ctx.fillStyle = "#dbe9d3"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 7); ctx.fill();
      ctx.fillStyle = "#0b1a12"; ctx.beginPath(); ctx.arc(mx + mr * 0.35, my - mr * 0.1, mr * 0.92, 0, 7); ctx.fill();
      for (const far of [true, false]) {
        const par = far ? 0.55 : 0.85, base = sy(0.25, par, cam);
        ctx.fillStyle = far ? "#0a150e" : "#060b07"; ctx.beginPath(); ctx.moveTo(0, base + 4);
        for (const t of trees) if (t.far === far) { const x = t.x * W, th = t.h * H, tw = t.w * W * 1.4; ctx.lineTo(x - tw, base); ctx.lineTo(x, base - th); ctx.lineTo(x + tw, base); }
        ctx.lineTo(W, base + 4); ctx.fill();
      }
      ctx.fillStyle = "#050806"; ctx.fillRect(0, gy, W, H - gy);
      // the burrow mouth
      glow(W / 2, gy, Math.min(W, H) * 0.55, 0.3);
      ctx.fillStyle = "#020302"; ctx.beginPath(); ctx.ellipse(W / 2, gy, W * 0.052, H * 0.013, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(182,255,60,0.55)"; ctx.lineWidth = 1.2; ctx.stroke();
      for (const f of flies) { const fx = f.x * W + Math.sin(tsec * f.sp + f.ph) * 26, fy = gy - H * (0.06 + f.y * 0.5) + Math.cos(tsec * f.sp * 1.3 + f.ph) * 16; ctx.globalAlpha = 0.45 + 0.4 * Math.sin(tsec * 2 + f.ph); glow(fx, fy, 10, 0.9); ctx.globalAlpha = 1; }
    }

    // earth: strata, far walls, near walls
    for (let i = 0; i < 46; i++) {
      const wy = 0.5 + i * 0.15, y = sy(wy, 0.55, cam); if (y < -10 || y > H + 10) continue;
      ctx.strokeStyle = "rgba(92,113,87,0.07)"; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 0; x <= W; x += 40) { const yy = y + wob(x * 0.01 + i) * 9; x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
      ctx.stroke();
    }
    const wall = (par, scale, fill, edgeA) => {
      const y0 = Math.max(0.25, cam * par - 0.7), y1 = cam * par + 0.7;
      for (const side of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(side < 0 ? 0 : W, sy(y0, par, cam));
        for (let wy = y0; wy <= y1 + 0.04; wy += 0.04) ctx.lineTo(W * (0.5 + side * (hw(wy) * scale + 0.011 * wob(wy * 3 + side))), sy(wy, par, cam));
        ctx.lineTo(side < 0 ? 0 : W, sy(y1 + 0.04, par, cam)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
        if (edgeA) { ctx.strokeStyle = `rgba(92,113,87,${edgeA})`; ctx.lineWidth = 1; ctx.stroke(); }
      }
    };
    wall(0.7, 1.16, "#0a100a", 0);
    wall(1, 1, "#050805", 0.45);

    // the goblin at the mouth
    const gp = sy(0.25, 1, cam);
    if (gp > -H * 0.3) {
      const s = Math.min(W, H) * 0.0016 * (small ? 1.4 : 1), mw = 200 * s;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, gp + 2); ctx.clip();
      ctx.translate(W / 2 - mw / 2, gp - 80 * s + 6 * Math.sin(tsec * 1.2)); ctx.scale(s, s); ctx.translate(0, -53);
      ctx.fillStyle = "#050806"; ctx.fill(GOBLIN, "evenodd");
      ctx.strokeStyle = "rgba(182,255,60,0.35)"; ctx.lineWidth = 2 / s; ctx.stroke(GOBLIN);
      ctx.fillStyle = C.lime; for (const ex of [80, 120]) { ctx.beginPath(); ctx.arc(ex, 109, 12, 0, 7); ctx.fill(); }
      ctx.restore();
    }

    // the shaft: fragments of the hunt fall past
    ctx.font = font(small ? 9.5 : 11, 500); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const f of frags) {
      const wy = f.y + (reduce ? 0 : (tsec * f.v) % 2.3), y = sy(wy > 2.7 ? wy - 2.3 : wy, f.par, cam); if (y < -20 || y > H + 20) continue;
      const half = hw(2) * W * 0.9; ctx.globalAlpha = 0.2 + 0.4 * clamp(1 - Math.abs(f.par - 1));
      ctx.fillStyle = f.par > 1.1 ? C.ink : C.soft; ctx.fillText(f.t, W / 2 + f.x * half, y);
    }
    ctx.globalAlpha = 1; ctx.textAlign = "left";

    // the hoard
    const phase = clamp((sp - 0.4) / 0.07), collapse = smooth(clamp((sp - 0.52) / 0.1));
    const cavernY = sy(3.3, 1, cam);
    if (cavernY > -H && cavernY < H * 2) glow(W / 2, cavernY, Math.max(W, H) * 0.7, 0.05 + 0.1 * phase * (1 - collapse * 0.4));
    const bw = small ? 104 : 168, bh = small ? 36 : 52;
    const rowW = Math.min(W * (small ? 0.9 : 0.62), 620), rowH = Math.min(small ? 54 : 64, H * 0.1), rowX = (W - rowW) / 2, rowTop = H * (small ? 0.3 : 0.33);
    tiles.forEach((t, i) => {
      const sc = 0.6 + t.par * 0.5, w = bw * sc, h = bh * sc;
      const bob = reduce ? 0 : Math.sin(tsec * 0.6 + t.ph) * 5;
      let x = t.x * W - w / 2, y = sy(t.off + 3.3, t.par, cam) + (3.3 * t.par - 3.3) * 0 + bob - h / 2;
      y = H * 0.5 + (t.off + (3.3 - cam) * t.par) * H - h / 2 + bob;
      if (y > H + 60 || y < -80) { if (!t.win || collapse < 0.01) return; }
      const g = clamp(phase * 1.7 - (i / N) * 0.7);
      const shown = t.j.score * g;
      let alpha = (0.28 + 0.6 * clamp(t.par - 0.45)) * (t.win ? 1 : 1);
      if (!t.win) { y += collapse * collapse * H * 0.7; alpha *= 1 - collapse * 0.98; if (alpha < 0.01) return; drawTile(x, y, w, h, t.j, shown, 0, false, alpha); return; }
      const k = keepIdx.get(t.j.id), ty = H * 0.5 + ((rowTop + k * (rowH + 6)) / H - 0.5 + (3.3 - cam)) * H;
      const d = collapse;
      drawTile(lerp(x, rowX, d), lerp(y, ty, d), lerp(w, rowW, d), lerp(h, rowH, d), t.j, shown, d, phase >= 1, lerp(Math.max(alpha, 0.55), 1, d));
    });

    // the bench: desk, lamp, papers, and a door with light under it
    const deskY = sy(5.62, 1, cam);
    if (deskY < H + 40) {
      const lampX = W * 0.84, lampY = sy(5.05, 1, cam);
      glow(lampX, lampY, Math.min(W, H) * 0.7, 0.16, "182,255,60");
      ctx.fillStyle = "#0c120c"; ctx.fillRect(0, deskY, W, H - deskY + 80);
      ctx.strokeStyle = "rgba(92,113,87,0.7)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, deskY + 0.5); ctx.lineTo(W, deskY + 0.5); ctx.stroke();
      ctx.fillStyle = "#050805"; for (let i = 0; i < 7; i++) { const pw = (small ? 46 : 90) + (i % 3) * 14, px = W * (0.04 + i * 0.065) % W; ctx.fillRect(px, deskY - 8 - (i % 4) * 5, pw, 8 + (i % 4) * 5); }
      ctx.strokeStyle = C.lime; ctx.globalAlpha = 0.7; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lampX, deskY); ctx.lineTo(lampX - 12, lampY + 40); ctx.lineTo(lampX + 14, lampY); ctx.stroke(); ctx.globalAlpha = 1;
      const door = clamp((sp - 0.88) / 0.12), dx = W * 0.5, dw = Math.min(W * 0.2, 200), dtop = sy(5.0, 1, cam), dbot = deskY;
      ctx.fillStyle = "#040604"; ctx.fillRect(dx - dw / 2, dtop, dw, dbot - dtop);
      ctx.strokeStyle = "rgba(92,113,87,0.5)"; ctx.strokeRect(dx - dw / 2 + 0.5, dtop + 0.5, dw - 1, dbot - dtop - 1);
      const lh = (dbot - dtop) * (0.2 + 0.8 * door);
      const lg = ctx.createLinearGradient(0, dbot, 0, dbot - lh); lg.addColorStop(0, `rgba(182,255,60,${0.35 + 0.4 * door})`); lg.addColorStop(1, "rgba(182,255,60,0)");
      ctx.fillStyle = lg; ctx.fillRect(dx - dw * 0.1, dbot - lh, dw * 0.2, lh);
      glow(dx, dbot, dw * (1 + door * 2), 0.14 + 0.2 * door);

      // the monitor: the reel plays on a screen in the burrow
      const monA = smooth(clamp((sp - 0.865) / 0.015)) * (1 - smooth(clamp((sp - 0.942) / 0.012)));
      if (monA > 0.002) {
        const mw = small ? W * 0.88 : Math.min(W * 0.46, 660), mh = mw * 9 / 16, pad = small ? 8 : 12;
        const mx = (W - mw) / 2, my = deskY - mh - (small ? 26 : 40);
        MON.x = mx; MON.y = my; MON.w = mw; MON.h = mh;
        ctx.save(); ctx.globalAlpha = monA;
        glow(W / 2, my + mh / 2, mw * 0.85, 0.2);
        ctx.fillStyle = "#050805"; ctx.fillRect(W / 2 - mw * 0.1, my + mh, mw * 0.2, deskY - (my + mh));
        ctx.fillRect(W / 2 - mw * 0.18, deskY - 5, mw * 0.36, 5);
        ctx.fillStyle = "#070a07"; ctx.fillRect(mx - pad, my - pad, mw + pad * 2, mh + pad * 2);
        ctx.strokeStyle = "rgba(182,255,60,0.55)"; ctx.lineWidth = 1.5; ctx.strokeRect(mx - pad + 0.5, my - pad + 0.5, mw + pad * 2 - 1, mh + pad * 2 - 1);
        const started = reelV.readyState >= 2 && (!reelV.paused || reelV.currentTime > 0.05), src = started ? reelV : (posterImg.complete && posterImg.naturalWidth ? posterImg : null);
        if (src) ctx.drawImage(src, mx, my, mw, mh); else { ctx.fillStyle = "#0b1a12"; ctx.fillRect(mx, my, mw, mh); }
        ctx.fillStyle = "rgba(0,0,0,0.12)"; for (let y = my; y < my + mh; y += 3) ctx.fillRect(mx, y, mw, 1);
        ctx.restore();
      }
    }

    // dust in the light; speed of scrolling stirs it
    if (!reduce) {
      ctx.fillStyle = "#cfe2c8";
      for (const d of dust) { const x = ((d.x + tsec * 0.004 * d.z) % 1) * W, y = (((d.y + vel * 0.4 * d.z) % 1) + 1) % 1 * H; ctx.globalAlpha = 0.1 + 0.15 * d.z; ctx.fillRect(x, y, d.s, d.s); }
      ctx.globalAlpha = 1;
    }
    // vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
    v.addColorStop(0, "rgba(5,8,5,0)"); v.addColorStop(1, "rgba(5,8,5,0.72)"); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  // ---------------------------------------------------------------- copy windows
  const beats = [...document.querySelectorAll(".beat")].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out }));
  const R = 0.022;
  function beatOpacity(b, p) {
    let o = 1;
    if (b.a > 0) o *= smooth(clamp((p - b.a) / R));
    if (b.b < 1) o *= 1 - smooth(clamp((p - (b.b - R)) / R));
    return o;
  }
  const count = $("#count"), depth = $("#depth");
  const type = (s, t) => s.slice(0, Math.round(s.length * clamp(t)));
  const target0 = keep.find((j) => /Backend/.test(j.title)) || keep[0];
  $("#form-title").textContent = `Apply · ${target0.title}`;
  const LETTER = `Dear ${target0.company} team,\n\nI am a third-year IT student applying for the ${target0.title} role. I build REST APIs in Python and Django, model data in SQL, and ship with Git. I would like to bring that to your team and learn from it.\n\nThank you for your time.`;
  const F = { name: $("#f-name"), email: $("#f-email"), file: $("#f-file"), letter: $("#f-letter"), pointer: $("#pointer") };
  const submit = $("#submit"), note = $("#note");
  function updateCopy(p) {
    for (const b of beats) {
      const o = beatOpacity(b, p); b.el.style.opacity = o.toFixed(3);
      const on = o > 0.5; b.el.classList.toggle("on", on); b.el.inert = o < 0.05;
    }
    count.textContent = Math.round(N * smooth(clamp((p - 0.14) / 0.15)));
    depth.textContent = (camAt(p) * 3).toFixed(1);
    F.name.value = type("Sample Applicant", (p - 0.75) / 0.02);
    F.email.value = type("you@example.com", (p - 0.77) / 0.025);
    F.file.classList.toggle("on", p > 0.795);
    F.letter.value = type(LETTER, (p - 0.8) / 0.06);
    const c = smooth(clamp((p - 0.862) / 0.03));
    const bx = submit.offsetLeft + submit.offsetWidth * 0.55, by = submit.offsetTop + submit.offsetHeight * 0.45;
    F.pointer.style.transform = `translate(${bx - (1 - c) * 240}px, ${by - 10 + (1 - c) * 46}px)`;
    F.pointer.style.opacity = p > 0.845 ? "1" : "0";
    submit.classList.toggle("aim", c >= 1);
    reelGate(p);
    if (MON.w) { reelBtn.style.left = `${MON.x + 16}px`; reelBtn.style.top = `${MON.y + MON.h - 60}px`; }
    mapMark.style.top = `${p * 100}%`;
    mapLinks.forEach((a, i) => { const next = WAYPOINTS[i + 1] ? WAYPOINTS[i + 1][1] : 2, on = p >= WAYPOINTS[i][1] - 0.02 && p < next - 0.02; on ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current"); });
  }

  // ---------------------------------------------------------------- map (depth waypoints), controls
  const map = $("#map");
  const mapMark = Object.assign(document.createElement("i"), { className: "pin" }); map.append(mapMark);
  const mapLinks = WAYPOINTS.map(([name, p]) => {
    const li = document.createElement("li"), a = document.createElement("a");
    li.style.top = `${p * 100}%`; a.href = `#${name}`; a.textContent = name;
    a.addEventListener("click", (e) => { e.preventDefault(); const max = document.documentElement.scrollHeight - innerHeight; scrollTo({ top: p * max, behavior: reduce ? "auto" : "smooth" }); });
    li.append(a); map.append(li); return a;
  });
  const REPLIES = ["That one is yours. The goblin stops here.", "Still yours. It will not press it for you.", "Nothing was sent. This is a sample form."];
  let replies = 0, noteTimer;
  submit.addEventListener("click", () => { note.textContent = REPLIES[replies++ % REPLIES.length]; clearTimeout(noteTimer); noteTimer = setTimeout(() => (note.textContent = ""), 4200); });
  const copyBtn = $("#copy"), tip = copyBtn.nextElementSibling; let copyTimer;
  copyBtn.addEventListener("click", async () => {
    clearTimeout(copyTimer); let ok = true;
    try { await navigator.clipboard.writeText($("#install").innerText.trim()); } catch { ok = false; }
    copyBtn.toggleAttribute("data-copied", ok); tip.textContent = ""; requestAnimationFrame(() => (tip.textContent = ok ? "Copied" : "Copy failed"));
    copyTimer = setTimeout(() => { copyBtn.removeAttribute("data-copied"); tip.textContent = ""; }, 2000);
  });

  // text version panel
  const tv = $("#transcript"), tvOpen = $("#tv-open");
  let tvReturn = tvOpen;
  const setTv = (on) => {
    tv.hidden = !on; tvOpen.setAttribute("aria-expanded", String(on));
    document.querySelector(".beats").inert = on; document.querySelector(".map").inert = on;
    if (on) { tvReturn = document.activeElement || tvOpen; tv.focus(); } else tvReturn.focus();
  };
  tvOpen.addEventListener("click", () => setTv(tv.hidden));
  $("#tv-close").addEventListener("click", () => setTv(false));
  $("#skip-text").addEventListener("click", (e) => { e.preventDefault(); setTv(true); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !tv.hidden) setTv(false); });

  // ---------------------------------------------------------------- loop
  const maxScroll = () => Math.max(document.documentElement.scrollHeight - innerHeight, 1);
  let lastDrawn = -1, lastNow = 0, lastPaint = 0;
  function tick(now) {
    target = clamp(scrollY / maxScroll());
    const prev = sp; sp = reduce ? target : sp + (target - sp) * (1 - Math.pow(0.0009, (now - lastNow) / 1000 || 0.016)); lastNow = now;
    if (Math.abs(sp - target) < 0.00005) sp = target;
    vel = reduce ? 0 : lerp(vel, (sp - prev) * 40, 0.1);
    // idle (not scrolling, reel not playing): ease down to ~15 fps, the ambient drift does not need more
    const idle = sp === target && reelV.paused && !reduce;
    if (idle && now - lastPaint < 66) { requestAnimationFrame(tick); return; }
    if (!reduce || sp !== lastDrawn) { frame(now); updateCopy(sp); lastDrawn = sp; lastPaint = now; }
    requestAnimationFrame(tick);
  }
  addEventListener("resize", () => { resize(); lastDrawn = -1; });
  resize();
  if (location.hash) { const w = WAYPOINTS.find(([n]) => `#${n}` === location.hash); if (w) scrollTo(0, w[1] * maxScroll()); }
  document.fonts && document.fonts.ready.then(() => { lastDrawn = -1; });
  sp = target = clamp(scrollY / maxScroll());
  requestAnimationFrame(tick);
})();
