/* ============================================================
   ESCAPE VELOCITY, game engine
   Depends on questions.js (window.BANK / AREA / OUTCOMES)
   ============================================================ */
(function () {
  "use strict";
  const BANK = window.BANK, AREA = window.AREA, OUTCOMES = window.OUTCOMES;
  const $ = s => document.querySelector(s);
  const screens = {
    start: $("#screen-start"), quiz: $("#screen-quiz"),
    result: $("#screen-result"), bank: $("#screen-bank")
  };
  function show(name) { for (const k in screens) screens[k].hidden = (k !== name); window.scrollTo(0, 0); }

  const ROCKET = $("#rocket-tpl").innerHTML;
  $("#landing-rocket").innerHTML = ROCKET.replace('class="rocket"', 'class="rocket rocket-hero"');
  // rail: a faint ghost rocket + a full-colour rocket revealed from the bottom
  $("#rail-rocket").innerHTML =
    `<div class="rocket-wrap">` +
    ROCKET.replace('class="rocket"', 'class="rocket ghost"') +
    ROCKET.replace('class="rocket"', 'class="rocket fill"') +
    `<div class="weld"></div>` +
    `</div>`;
  $("#big-rocket").innerHTML = ROCKET;
  const fillEl = $("#rail-rocket .fill");
  const wrapEl = $("#rail-rocket .rocket-wrap");
  const weldEl = $("#rail-rocket .weld");

  let cfg = { diff: "all", len: 10, time: 30 };
  let round = [], idx = 0, score = 0, streak = 0, answered = false, results = [], tLeft = 0, tHandle = null, started = 0;
  let life = { hint: 3, prune: 2 };
  let lastKey = "";

  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pool = () => cfg.diff === "all" ? BANK : BANK.filter(q => q.d === cfg.diff);
  function refreshCount() { const n = pool().length; $("#qcount").textContent = `${BANK.length} questions in the bank · ${n} match this difficulty`; }

  /* ---------- setup modal ---------- */
  const modal = $("#setup-modal");
  function openModal() { modal.hidden = false; }
  function closeModal() { modal.hidden = true; }
  $("#open-setup").addEventListener("click", openModal);
  $("#close-setup").addEventListener("click", closeModal);
  modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) closeModal(); });

  // tabs
  function selectTab(which) {
    const setup = which === "setup";
    $("#tab-setup").setAttribute("aria-selected", setup);
    $("#tab-manual").setAttribute("aria-selected", !setup);
    $("#pane-setup").hidden = !setup;
    $("#pane-manual").hidden = setup;
  }
  $("#tab-setup").addEventListener("click", () => selectTab("setup"));
  $("#tab-manual").addEventListener("click", () => selectTab("manual"));

  function wireChips(sel, key, cast) {
    $(sel).addEventListener("click", e => {
      const b = e.target.closest(".chip"); if (!b) return;
      [...$(sel).children].forEach(c => c.setAttribute("aria-pressed", c === b));
      cfg[key] = cast(b.dataset.v); if (key === "diff") refreshCount();
    });
  }
  wireChips("#diff-chips", "diff", v => v);
  wireChips("#len-chips", "len", v => +v);
  wireChips("#time-chips", "time", v => +v);

  $("#start-btn").addEventListener("click", () => { closeModal(); startRound(); });
  $("#again-btn").addEventListener("click", () => { show("start"); refreshCount(); });
  $("#bank-btn").addEventListener("click", () => { closeModal(); renderBank(false); show("bank"); });
  $("#bank-back").addEventListener("click", () => show("start"));
  $("#review-btn").addEventListener("click", () => { renderBank(true); show("bank"); });

  /* ---------- round ---------- */
  const keyOf = arr => arr.map(q => q.q).join("|");
  function startRound() {
    // draw a fresh, shuffled set; don't repeat the exact previous run
    let qs, attempt = 0;
    const cap = cfg.len > 0 ? cfg.len : pool().length;
    do {
      qs = shuffle(pool());
      if (cfg.len > 0) qs = qs.slice(0, Math.min(cfg.len, qs.length));
      attempt++;
    } while (keyOf(qs) === lastKey && attempt < 8 && pool().length > cap);
    lastKey = keyOf(qs);

    round = qs.map(q => {
      const order = shuffle(q.o.map((_, i) => i));
      return Object.assign({}, q, { order, aPos: order.indexOf(q.a), picked: null });
    });
    idx = 0; score = 0; streak = 0; results = []; life = { hint: 3, prune: 2 }; started = Date.now();
    prevBuilt = 0;
    fillEl.style.clipPath = "inset(100% 0 0 0)";
    weldEl.classList.remove("flash"); wrapEl.classList.remove("pop");
    $("#rail-pct").textContent = "0";
    show("quiz"); render();
  }

  let prevBuilt = 0;
  function builtFrac() {
    const correct = results.filter(r => r.correct).length;
    return round.length ? correct / round.length : 0;
  }
  function updateRocket(added) {
    const correct = results.filter(r => r.correct).length;
    const frac = builtFrac();
    // reveal the rocket from the bottom, one slice per correct answer
    fillEl.style.clipPath = `inset(${(1 - frac) * 100}% 0 0 0)`;
    $("#rail-pct").textContent = String(correct);
    if (added && correct > prevBuilt) {
      // spark a "weld" at the new seam and give the rocket a quick glow + bump
      weldEl.style.bottom = (frac * 100) + "%";
      weldEl.classList.remove("flash"); void weldEl.offsetWidth; weldEl.classList.add("flash");
      wrapEl.classList.remove("pop"); void wrapEl.offsetWidth; wrapEl.classList.add("pop");
    }
    prevBuilt = correct;
  }

  function render() {
    answered = false;
    const q = round[idx];
    $("#hud-node").textContent = `${idx + 1}/${round.length}`;
    $("#hud-score").textContent = score;
    $("#hud-streak").textContent = streak;

    const diffLabel = q.d.charAt(0).toUpperCase() + q.d.slice(1);
    $("#qmeta").innerHTML =
      `<span class="tag orange">${q.f}</span><span class="tag">${q.t}</span><span class="tag">${diffLabel}</span>`;
    $("#qtext").textContent = q.q;
    $("#qsub").textContent = q.q.indexOf("Assertion") >= 0 ? "Pick the single best option." : "";

    const opts = $("#opts"); opts.innerHTML = "";
    q.order.forEach((orig, pos) => {
      const btn = document.createElement("button");
      btn.className = "opt"; btn.dataset.pos = pos;
      btn.innerHTML = `<span class="key">${String.fromCharCode(65 + pos)}</span><span>${q.o[orig]}</span>`;
      btn.addEventListener("click", () => choose(pos));
      opts.appendChild(btn);
    });

    $("#feedback").className = "feedback";
    $("#hintbox").className = "hintbox";
    $("#next-btn").disabled = true;
    $("#next-btn").textContent = idx === round.length - 1 ? "Launch" : "Next";
    $("#n-hint").textContent = "x" + life.hint;
    $("#n-prune").textContent = "x" + life.prune;
    $("#life-hint").disabled = life.hint <= 0;
    $("#life-prune").disabled = life.prune <= 0 || q.o.length <= 2;
    startTimer();
  }

  function startTimer() {
    clearInterval(tHandle);
    const ring = $("#ring");
    const timer = document.querySelector(".timer");
    if (cfg.time === 0) { if (timer) timer.style.display = "none"; return; }
    if (timer) timer.style.display = "flex";
    ring.style.display = "grid"; tLeft = cfg.time;
    const upd = () => {
      const p = Math.max(0, tLeft / cfg.time * 100);
      ring.style.setProperty("--p", p);
      ring.classList.toggle("warn", tLeft <= Math.ceil(cfg.time * 0.25));
      $("#ring-t").textContent = tLeft;
    };
    upd();
    tHandle = setInterval(() => { tLeft--; upd(); if (tLeft <= 0) { clearInterval(tHandle); if (!answered) choose(-1); } }, 1000);
  }

  function choose(pos) {
    if (answered) return;
    answered = true; clearInterval(tHandle);
    const q = round[idx]; q.picked = pos;
    const correct = pos === q.aPos;
    const btns = [...$("#opts").children]; btns.forEach(b => b.disabled = true);

    const base = q.d === "easy" ? 10 : q.d === "medium" ? 15 : 20;
    let gained = 0;
    if (correct) {
      gained = base + (cfg.time > 0 ? Math.max(0, tLeft) : 0);
      score += gained; streak++;
      btns[pos].classList.add("sel-ok");
    } else {
      streak = 0;
      if (pos >= 0) btns[pos].classList.add("sel-bad");
      btns[q.aPos].classList.add("reveal");
    }
    $("#hud-score").textContent = score;
    $("#hud-streak").textContent = streak;

    const fb = $("#feedback"); fb.className = "feedback show " + (correct ? "good" : "bad");
    $("#verdict").innerHTML = correct
      ? `<svg class="i" viewBox="0 0 24 24" style="stroke:var(--go)"><path d="M20 6 9 17l-5-5"/></svg> Part secured · +${gained} thrust`
      : (pos < 0
        ? `<svg class="i" viewBox="0 0 24 24" style="stroke:var(--nogo)"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg> Countdown hit zero`
        : `<svg class="i" viewBox="0 0 24 24" style="stroke:var(--nogo)"><path d="M18 6 6 18M6 6l12 12"/></svg> Misfire`);
    $("#explain").textContent = q.e;

    results[idx] = { t: q.t, area: AREA[q.t], correct };
    updateRocket(correct);
    $("#next-btn").disabled = false; $("#next-btn").focus();
    $("#life-hint").disabled = true; $("#life-prune").disabled = true;
  }

  $("#life-hint").addEventListener("click", () => {
    if (answered || life.hint <= 0) return;
    life.hint--; $("#n-hint").textContent = "x" + life.hint;
    $("#hinttext").textContent = round[idx].h; $("#hintbox").className = "hintbox show";
    $("#life-hint").disabled = true;
  });
  $("#life-prune").addEventListener("click", () => {
    const q = round[idx];
    if (answered || life.prune <= 0 || q.o.length <= 2) return;
    life.prune--; $("#n-prune").textContent = "x" + life.prune;
    const wrong = q.order.map((_, p) => p).filter(p => p !== q.aPos);
    shuffle(wrong).slice(0, 2).forEach(p => $(`#opts .opt[data-pos="${p}"]`).classList.add("pruned"));
    $("#life-prune").disabled = true;
  });
  $("#next-btn").addEventListener("click", () => { if (idx < round.length - 1) { idx++; render(); } else finish(); });

  document.addEventListener("keydown", e => {
    if (!screens.quiz.hidden) {
      if (/^[1-4]$/.test(e.key)) { const b = $(`#opts .opt[data-pos="${+e.key - 1}"]`); if (b && !b.classList.contains("pruned")) b.click(); }
      else if (e.key.toLowerCase() === "g") $("#life-hint").click();
      else if (e.key.toLowerCase() === "j") $("#life-prune").click();
      else if (e.key === "Enter" && !$("#next-btn").disabled) $("#next-btn").click();
    }
  });

  /* ---------- finish → launch animation → results ---------- */
  function finish() {
    clearInterval(tHandle);
    const correct = results.filter(r => r.correct).length;
    const pct = Math.round(correct / round.length * 100);
    const win = pct >= 60;
    runLaunch(win, () => showResults(correct, pct, win));
  }

  function runLaunch(win, done) {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stage = $("#launch-stage");
    const big = $("#big-rocket").querySelector(".rocket");
    const cap = $("#launch-caption");
    // a win flies the finished rocket; a fail flies the half-built one it earned
    big.style.clipPath = win ? "inset(0 0 0 0)" : `inset(${(1 - builtFrac()) * 100}% 0 0 0)`;
    const flame = $("#big-rocket").querySelector(".flame");

    if (reduce) { done(); return; }

    stage.classList.add("show");
    cap.textContent = win ? "Liftoff" : "Launch failure";
    cap.className = "caption";
    big.setAttribute("class", "rocket");
    if (flame) { flame.style.transition = "opacity .4s, transform .5s"; flame.style.opacity = "0"; }

    // ignition after a beat
    setTimeout(() => {
      cap.classList.add("show");
      if (flame) { flame.style.opacity = "1"; flame.style.transform = "scaleY(1)"; }
      spawnSmoke(stage);
      big.classList.add(win ? "go-anim" : "fail-anim");
    }, 700);

    const total = 700 + (win ? 3200 : 3400) + 400;
    setTimeout(() => { stage.classList.remove("show"); big.setAttribute("class", "rocket"); done(); }, total);
  }

  function spawnSmoke(stage) {
    const scene = stage.querySelector(".scene");
    for (let i = 0; i < 10; i++) {
      const s = document.createElement("div");
      s.className = "smoke puff";
      const dx = -50 + (Math.random() * 120 - 60);
      s.style.setProperty("--dx", dx + "%");
      s.style.left = "50%";
      s.style.animationDelay = (Math.random() * 0.5) + "s";
      s.style.width = s.style.height = (20 + Math.random() * 30) + "px";
      scene.appendChild(s);
      setTimeout(() => s.remove(), 2200);
    }
  }

  function showResults(correct, pct, win) {
    const maxScore = round.reduce((s, q) => s + (q.d === "easy" ? 10 : q.d === "medium" ? 15 : 20) + (cfg.time > 0 ? cfg.time : 0), 0);
    const secs = Math.round((Date.now() - started) / 1000);
    const out = OUTCOMES.find(o => pct >= o.min);

    $("#outcome").className = "outcome " + (win ? "win" : "lose");
    $("#result-badge").innerHTML = win
      ? `<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>`
      : `<circle cx="12" cy="12" r="9"/><path d="M12 7v5M12 16v.01"/>`;
    $("#o-pct").textContent = pct + "% to orbit";
    $("#o-title").textContent = out.title;
    $("#o-desc").textContent = out.desc;
    $("#r-score").textContent = score; $("#r-max").textContent = maxScore;
    $("#r-correct").textContent = `${correct}/${round.length}`;
    $("#r-acc").textContent = pct + "%"; $("#r-time").textContent = secs + "s";

    const areas = {};
    results.forEach(r => { (areas[r.area] = areas[r.area] || { c: 0, n: 0 }); areas[r.area].n++; if (r.correct) areas[r.area].c++; });
    const bd = $("#breakdown"); bd.innerHTML = "";
    Object.keys(areas).forEach(name => {
      const v = areas[name], p = Math.round(v.c / v.n * 100);
      bd.insertAdjacentHTML("beforeend",
        `<div class="brow"><span class="bname">${name}</span><span class="btrack"><span class="bfill" style="width:${p}%"></span></span><span class="bval">${v.c}/${v.n}</span></div>`);
    });

    renderLeaderboard();
    show("result");
  }

  /* ---------- leaderboard ---------- */
  const LKEY = "escapevelocity_log_v1";
  const loadLead = () => { try { return JSON.parse(localStorage.getItem(LKEY) || "[]"); } catch (e) { return []; } };
  const saveLead = a => { try { localStorage.setItem(LKEY, JSON.stringify(a.slice(0, 10))); } catch (e) { } };
  let justSaved = -1;
  function renderLeaderboard() {
    const list = loadLead().sort((a, b) => b.score - a.score).slice(0, 8);
    const ol = $("#leaderboard"); ol.innerHTML = "";
    if (!list.length) { ol.innerHTML = `<li><span class="nm" style="color:var(--muted);font-weight:400">No flights logged yet, be the first off the pad.</span></li>`; return; }
    list.forEach((e, i) => {
      const li = document.createElement("li"); if (e.ts === justSaved) li.className = "me";
      li.innerHTML = `<span class="rk">${i + 1}</span><span class="nm">${e.name}</span><span class="sc">${e.score} · ${e.pct}%</span>`;
      ol.appendChild(li);
    });
  }
  $("#save-btn").addEventListener("click", () => {
    const name = ($("#who").value || "").trim().slice(0, 18) || "Pilot";
    const correct = results.filter(r => r.correct).length;
    const pct = Math.round(correct / round.length * 100);
    const ts = Date.now(); justSaved = ts;
    const a = loadLead(); a.push({ name, score, pct, ts }); a.sort((x, y) => y.score - x.score); saveLead(a);
    $("#who").value = ""; $("#save-btn").textContent = "Saved"; setTimeout(() => $("#save-btn").textContent = "Save", 1200);
    renderLeaderboard();
  });

  /* ---------- answer key ---------- */
  function renderBank(roundOnly) {
    const src = roundOnly ? round : BANK;
    const list = $("#bank-list"); list.innerHTML = "";
    $("#bank-title").textContent = roundOnly ? "Review This Flight" : "Answer Key";
    src.forEach((q, i) => {
      const correctText = q.o[q.a];
      const picked = roundOnly && q.picked != null && q.picked >= 0 ? q.o[q.order[q.picked]] : null;
      list.insertAdjacentHTML("beforeend",
        `<div class="bq">` +
        `<span class="tag orange">${q.f}</span> <span class="tag">${q.t}</span> <span class="tag">${q.d}</span>` +
        `<div class="qh">${i + 1}. ${q.q}</div>` +
        `<div class="ba">Answer: ${correctText}</div>` +
        (picked && picked !== correctText ? `<div style="color:var(--nogo);font-size:14px">You chose: ${picked}</div>` : "") +
        `<div class="be">${q.e}</div></div>`);
    });
  }

  refreshCount();
})();
