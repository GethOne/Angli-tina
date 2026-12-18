/* Do hloubi duše: hlavní logika aplikace */
(function () {
  "use strict";
  const D = window.DATA;
  const KEY = "duse-v1";
  const DAY = 86400000;
  const $app = document.getElementById("app");

  // ---------- Stav ----------
  const defaults = () => ({
    cards: {},          // id -> FSRS stav
    custom: [],         // vlastní slova z čtení
    xp: 0,
    days: {},           // "YYYY-MM-DD" -> {xp, n}
    textsRead: [],
    settings: { vib: 3, sound: true, newPerDay: 4, reminder: "07:00", reading: "under" },
    pausedUntil: 0,
    introSeen: false,
    lastActive: null
  });
  let S = load();
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) {
        const d = defaults();
        return Object.assign(d, raw, { settings: Object.assign(d.settings, raw.settings || {}) });
      }
    } catch (e) { /* poškozená data: začni znovu */ }
    return defaults();
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

  const todayKey = (t) => { const d = new Date(t || Date.now()); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const allWords = () => D.words.concat(S.custom);
  const wordById = (id) => allWords().find(w => w.id === id);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Úrovně a vrstvy ----------
  const TITLES = [[0, "Student"], [300, "Praktikant"], [1000, "Terapeut"], [2500, "Supervizor"]];
  function level() {
    const lvl = Math.floor(S.xp / 100) + 1;
    let title = TITLES[0][1];
    TITLES.forEach(([x, t]) => { if (S.xp >= x) title = t; });
    return { lvl, title, inLvl: S.xp % 100 };
  }
  function layerWords(id) { return D.words.filter(w => w.layer === id); }
  function currentLayer() {
    // vrstva se otevře, když jsou všechna slova předchozí vrstvy aspoň jednou viděná
    let cur = 1;
    for (const L of D.layers) {
      if (!L.ready) break;
      cur = L.id;
      const ws = layerWords(L.id);
      if (!ws.every(w => S.cards[w.id])) break;
    }
    return cur;
  }
  const layerById = (id) => D.layers.find(l => l.id === id);

  // ---------- Týden (pružná série) ----------
  function weekDays() {
    const now = new Date();
    const dow = (now.getDay() + 6) % 7; // pondělí = 0
    const out = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + i);
      const k = todayKey(d.getTime());
      out.push({ k, label: "PÚSČPSN"[i], done: !!S.days[k], today: i === dow });
    }
    return out;
  }
  const WEEK_GOAL = 4;

  // ---------- Zpětná vazba: vibrace a zvuk ----------
  const VIB = [null, [8], [18], [35], [60], [100]];
  const VIB_NAMES = ["Vypnuto", "Velmi jemné", "Jemné", "Střední", "Silné", "Velmi silné"];
  function buzz(kind) {
    const base = VIB[S.settings.vib];
    if (base && navigator.vibrate) {
      const p = kind === "bad" ? [base[0], 70, base[0]] : kind === "win" ? [base[0], 60, base[0], 60, base[0] * 2] : base;
      navigator.vibrate(p);
    }
    if (S.settings.sound) tone(kind);
  }
  let actx;
  function tone(kind) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = kind === "bad" ? [220] : kind === "win" ? [523, 659, 784] : [660];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "sine"; o.frequency.value = f;
        const t = actx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) { /* bez zvuku */ }
  }

  // ---------- Výslovnost (britská) ----------
  let voice = null;
  function pickVoice() {
    if (!("speechSynthesis" in window)) return;
    const vs = speechSynthesis.getVoices();
    voice = vs.find(v => v.lang === "en-GB" && /female|google/i.test(v.name)) || vs.find(v => v.lang === "en-GB") || vs.find(v => /^en/.test(v.lang)) || null;
  }
  if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function speak(text, slow) {
    if (!("speechSynthesis" in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-GB"; if (voice) u.voice = voice;
    u.rate = slow ? 0.6 : 0.9;
    speechSynthesis.speak(u);
  }

  // ---------- XP a dny ----------
  function addXp(n) {
    const k = todayKey();
    const before = level().lvl;
    S.xp += n;
    S.days[k] = S.days[k] || { xp: 0, n: 0 };
    S.days[k].xp += n;
    save();
    if (level().lvl > before) { toast("Nová úroveň " + level().lvl + "! " + level().title); buzz("win"); }
  }
  function markActive() {
    const k = todayKey();
    let bonus = 0;
    if (S.lastActive && S.lastActive !== k) {
      const gap = (new Date(k) - new Date(S.lastActive)) / DAY;
      if (gap >= 3) bonus = 20;
    }
    S.lastActive = k;
    S.days[k] = S.days[k] || { xp: 0, n: 0 };
    save();
    return bonus;
  }

  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------- Fronta karet ----------
  function dueCards() {
    const now = Date.now();
    return Object.keys(S.cards).filter(id => S.cards[id].due <= now && wordById(id))
      .sort((a, b) => S.cards[a].due - S.cards[b].due);
  }
  function newToday() {
    const k = todayKey();
    return Object.values(S.cards).filter(c => c.first && todayKey(c.first) === k).length;
  }
  function freshWords(n) {
    const cur = currentLayer();
    const pool = allWords().filter(w => !S.cards[w.id] && (w.layer || 99) <= cur);
    pool.sort((a, b) => (a.layer || 99) - (b.layer || 99));
    return pool.slice(0, n);
  }

  /* Sestaví dnešní výpravu: nová slova (představení + souboj), opakování, mikroúkol */
  function buildSession(mini) {
    const items = [];
    const due = dueCards();
    const nNew = mini ? (due.length ? 0 : 1) : Math.max(0, S.settings.newPerDay - newToday());
    const fresh = freshWords(nNew);
    fresh.forEach(w => items.push({ t: "learn", id: w.id }));
    const reviews = due.slice(0, mini ? 1 : 10);
    reviews.forEach(id => items.push({ t: Math.random() < 0.5 ? "flash" : "quiz", id }));
    if (!mini) {
      fresh.forEach(w => items.push({ t: "quiz", id: w.id, first: true }));
      const known = Object.keys(S.cards).filter(id => wordById(id) && !reviews.includes(id) && !fresh.some(f => f.id === id));
      if (known.length) items.push({ t: "fill", id: shuffle(known)[0] });
    } else if (fresh.length) {
      items.push({ t: "quiz", id: fresh[0].id, first: true });
    }
    // když není co dělat, nabídni volný trénink
    if (!items.length) {
      const known = shuffle(Object.keys(S.cards).filter(id => wordById(id))).slice(0, mini ? 1 : 5);
      known.forEach(id => items.push({ t: "quiz", id, practice: true }));
    }
    return items;
  }

  function grade(id, g, practice) {
    if (practice) return;
    const prev = S.cards[id] || { first: Date.now() };
    S.cards[id] = Object.assign(window.FSRS.review(prev, g), { first: prev.first || Date.now() });
    const k = todayKey();
    S.days[k] = S.days[k] || { xp: 0, n: 0 };
    S.days[k].n += 1;
    save();
  }

  // ---------- Pomocné UI ----------
  function h(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  function on(sel, ev, fn) { $app.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }
  const speakBtn = (text) => `<button class="icon-btn speak" data-say="${esc(text)}" aria-label="Přehrát výslovnost">🔊</button><button class="icon-btn speak slow" data-say="${esc(text)}" data-slow="1" aria-label="Přehrát pomalu">🐢</button>`;
  function bindSpeak() { on("[data-say]", "click", e => { e.stopPropagation(); speak(e.currentTarget.dataset.say, !!e.currentTarget.dataset.slow); }); }
  function nav(active) {
    const items = [["home", "🏠", "Domů"], ["map", "🗺️", "Mapa"], ["read", "📜", "Čtení"], ["stats", "📈", "Pokrok"], ["settings", "⚙️", "Nastavení"]];
    return `<nav class="tabbar">${items.map(([k, i, l]) => `<button data-go="${k}" class="${k === active ? "on" : ""}" aria-label="${l}"><span>${i}</span><small>${l}</small></button>`).join("")}</nav>`;
  }
  function bindNav() { on("[data-go]", "click", e => go(e.currentTarget.dataset.go)); }

  // ---------- Obrazovky ----------
  const screens = {};
  function go(name, arg) { (screens[name] || screens.home)(arg); }

  screens.intro = () => {
    h(`<section class="screen intro">
      <div class="glyph">◎</div>
      <h1>Do hloubi duše</h1>
      <p class="lead">Jsi průzkumník, který proniká do lidské duše. Čím hlouběji se dostaneš, tím víc duše mluví anglicky.</p>
      <p>Každý den jeden krátký sestup: pár slov, pár soubojů se stíny. Pět minut stačí, minuta taky.</p>
      <p class="soft">Tady se nedá prohrát. Vynechaný den nic nebere. Po pauze tě průvodce přivítá zpátky.</p>
      <button class="primary big" id="start">Vstoupit</button>
    </section>`);
    on("#start", "click", () => { S.introSeen = true; save(); go("home"); });
  };

  screens.home = () => {
    if (!S.introSeen) return screens.intro();
    const L = layerById(currentLayer());
    const lv = level();
    const wk = weekDays();
    const doneWk = wk.filter(d => d.done).length;
    const due = dueCards().length;
    const nNew = Math.max(0, S.settings.newPerDay - newToday());
    const paused = S.pausedUntil > Date.now();
    const doneToday = !!(S.days[todayKey()] && S.days[todayKey()].n);
    h(`<section class="screen home">
      <header class="hero">
        <canvas class="avatar" id="avatar" aria-hidden="true"></canvas>
        <div class="layer-tag">Vrstva ${L.id} · ${esc(L.sub)}</div>
        <h1>${esc(L.name)}</h1>
        <div class="lvl"><span>Úroveň ${lv.lvl} · ${lv.title}</span><span>${S.xp} XP</span></div>
        <div class="bar"><i style="width:${lv.inLvl}%"></i></div>
      </header>
      ${paused ? `<p class="note">Máš pauzu do ${new Date(S.pausedUntil).toLocaleDateString("cs-CZ")}. Klidně si ale zahraj.</p>` : ""}
      <button class="primary huge" id="now">${doneToday ? "Ještě jedno kolo" : "Co teď?"}<small>${doneToday ? "Dnes už máš splněno ✓" : (nNew ? nNew + " nových slov, " : "") + due + " k opakování"}</small></button>
      ${window.ROOMS[L.id] ? `<button class="explore" id="explore"><span>🚪</span><span><b>Prozkoumat: ${esc(window.ROOMS[L.id].title)}</b><small>${roomNewCount(L.id) ? roomNewCount(L.id) + " neobjevených slov" : "vše objeveno ✓"}</small></span></button>` : ""}
      <button class="ghost" id="mini">Těžký den? Jen 1 minuta</button>
      <div class="week">
        <div class="week-head"><span>Tento týden</span><span>${doneWk} / ${WEEK_GOAL} dní${doneWk >= WEEK_GOAL ? " ✓" : ""}</span></div>
        <div class="dots">${wk.map(d => `<div class="dot ${d.done ? "done" : ""} ${d.today ? "today" : ""}"><b>${d.done ? "●" : "○"}</b><small>${d.label}</small></div>`).join("")}</div>
      </div>
      <div id="install" hidden><button class="ghost" id="installBtn">📲 Přidat na plochu</button></div>
    </section>${nav("home")}`);
    on("#now", "click", () => startSession(false));
    on("#mini", "click", () => startSession(true));
    on("#explore", "click", () => go("room", L.id));
    const av = $app.querySelector("#avatar"); if (av) window.drawSprite(av, "player", 4);
    if (deferredPrompt) { $app.querySelector("#install").hidden = false; on("#installBtn", "click", doInstall); }
    bindNav();
  };

  // ---------- Výprava (sezení) ----------
  let run = null;
  function startSession(mini) {
    const bonus = markActive();
    run = { items: buildSession(mini), i: 0, xp: 0, ok: 0, total: 0, mini, startLvl: level().lvl };
    if (bonus) { addXp(bonus); run.xp += bonus; toast("Vítej zpátky! +" + bonus + " XP"); }
    step();
  }
  function progressBar() {
    const left = run.items.length - run.i;
    return `<div class="sess-top"><button class="icon-btn" id="quit" aria-label="Ukončit">✕</button><div class="bar thin"><i style="width:${Math.round(run.i / run.items.length * 100)}%"></i></div><span class="left">${left}</span></div>`;
  }
  function bindQuit() { on("#quit", "click", () => finish(true)); }
  function next(xp) { if (xp) { run.xp += xp; addXp(xp); } run.i += 1; step(); }

  function step() {
    if (run.i >= run.items.length) return finish(false);
    const it = run.items[run.i];
    const w = wordById(it.id);
    if (!w) return next(0);
    ({ learn: showLearn, flash: showFlash, quiz: showQuiz, fill: showFill })[it.t](it, w);
  }

  function showLearn(it, w) {
    h(`<section class="screen sess">${progressBar()}
      <div class="kicker">Nové slovo</div>
      <div class="card">
        <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div>
        <div class="meaning">${esc(w.cs)}</div>
        <div class="ex">${esc(w.ex)} ${speakBtn(w.ex)}</div>
        <div class="ex-cs">${esc(w.exCs)}</div>
      </div>
      <button class="primary big" id="ok">Mám to</button>
    </section>`);
    bindQuit(); bindSpeak(); speak(w.en);
    on("#ok", "click", () => {
      if (!S.cards[it.id]) { S.cards[it.id] = { first: Date.now(), due: Date.now() + 5 * 60000 }; save(); }
      next(5);
    });
  }

  function showFlash(it, w) {
    h(`<section class="screen sess">${progressBar()}
      <div class="kicker">Vzpomeneš si?</div>
      <div class="card tap" id="card">
        <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div>
        <div class="hidden-part" id="hid"><div class="meaning">${esc(w.cs)}</div><div class="ex">${esc(w.ex)}</div><div class="ex-cs">${esc(w.exCs)}</div></div>
        <div class="hint" id="hint">Klepni pro odpověď</div>
      </div>
      <div class="two" id="btns" hidden>
        <button class="bad" id="no">Ještě ne</button>
        <button class="good" id="yes">Věděl jsem</button>
      </div>
    </section>`);
    bindQuit(); bindSpeak(); speak(w.en);
    on("#card", "click", () => { $app.querySelector("#hid").classList.add("show"); $app.querySelector("#hint").hidden = true; $app.querySelector("#btns").hidden = false; });
    on("#no", "click", () => { grade(it.id, 1); buzz("bad"); run.total++; requeue(it); next(1); });
    on("#yes", "click", () => { grade(it.id, 3); buzz("ok"); run.total++; run.ok++; next(3); });
  }
  function requeue(it) {
    if (!it.re) run.items.push(Object.assign({}, it, { t: "quiz", re: true }));
  }

  function distractors(w, field, n) {
    const pool = allWords().filter(x => x.id !== w.id && x[field] !== w[field]);
    const same = shuffle(pool.filter(x => x.layer === w.layer));
    return shuffle(same.concat(shuffle(pool))).filter((x, i, a) => a.findIndex(y => y[field] === x[field]) === i).slice(0, n);
  }

  function showQuiz(it, w) {
    // tři podoby: poslech -> význam, anglicky -> česky, česky -> anglicky
    const mode = it.mode || ["listen", "en2cs", "cs2en"][Math.floor(Math.random() * 3)];
    const askCs = mode === "cs2en";
    const field = askCs ? "en" : "cs";
    const opts = shuffle([w].concat(distractors(w, field, 2)));
    const prompt = mode === "listen" ? `<div class="word listen">🎧 ${speakBtn(w.en)}</div><div class="hint">Poslechni si a vyber význam</div>`
      : askCs ? `<div class="word">${esc(w.cs)}</div><div class="hint">Jak se to řekne anglicky?</div>`
        : `<div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="hint">Co to znamená?</div>`;
    h(`<section class="screen sess">${progressBar()}
      <div class="kicker">${it.practice ? "Trénink" : "Souboj se stínem"}</div>
      <div class="card shadow-card">${prompt}</div>
      <div class="opts">${opts.map(o => `<button class="opt" data-id="${esc(o.id)}">${esc(o[field])}</button>`).join("")}</div>
      <div id="after" hidden></div>
    </section>`);
    bindQuit(); bindSpeak();
    if (mode !== "cs2en") speak(w.en);
    on(".opt", "click", e => {
      const ok = e.currentTarget.dataset.id === w.id;
      $app.querySelectorAll(".opt").forEach(b => { b.disabled = true; if (b.dataset.id === w.id) b.classList.add("right"); });
      if (!ok) e.currentTarget.classList.add("wrong");
      afterAnswer(it, w, ok);
    });
  }

  function showFill(it, w) {
    // doplň slovo do věty
    const core = w.en.replace(/^to /, "").replace(/[.?!]$/, "");
    const re = new RegExp("\\b" + core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\w*", "i");
    if (!re.test(w.ex) || core.split(" ").length > 2) return showQuiz(Object.assign({}, it, { mode: "en2cs" }), w);
    const gap = w.ex.replace(re, "_____");
    const others = distractors(w, "en", 2).map(x => ({ id: x.id, label: x.en.replace(/^to /, "") }));
    const opts = shuffle([{ id: w.id, label: w.ex.match(re)[0] }].concat(others));
    h(`<section class="screen sess">${progressBar()}
      <div class="kicker">Doplň slovo</div>
      <div class="card shadow-card"><div class="sentence">${esc(gap)}</div><div class="ex-cs">${esc(w.exCs)}</div></div>
      <div class="opts">${opts.map(o => `<button class="opt" data-id="${esc(o.id)}">${esc(o.label)}</button>`).join("")}</div>
      <div id="after" hidden></div>
    </section>`);
    bindQuit();
    on(".opt", "click", e => {
      const ok = e.currentTarget.dataset.id === w.id;
      $app.querySelectorAll(".opt").forEach(b => { b.disabled = true; if (b.dataset.id === w.id) b.classList.add("right"); });
      if (!ok) e.currentTarget.classList.add("wrong");
      speak(w.ex);
      afterAnswer(it, w, ok);
    });
  }

  function afterAnswer(it, w, ok) {
    run.total++; if (ok) run.ok++;
    buzz(ok ? "ok" : "bad");
    if (!it.re || ok) grade(it.id, ok ? 3 : 1, it.practice);
    if (!ok && !it.practice) requeue(it);
    const box = $app.querySelector("#after");
    box.hidden = false;
    box.innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Stín poražen!" : "Stín se vrátí později. Nevadí."}
      <div class="fb-word"><b>${esc(w.en)}</b> = ${esc(w.cs)}</div></div>
      <button class="primary big" id="cont">Dál</button>`;
    on("#cont", "click", () => next(ok ? 4 : 1));
  }

  function finish(early) {
    const r = run; run = null;
    if (!r) return go("home");
    const fact = Math.random() < 0.35 ? D.facts[Math.floor(Math.random() * D.facts.length)] : null;
    if (!early || r.total) buzz("win");
    const L = layerById(currentLayer());
    h(`<section class="screen done">
      <div class="glyph">✦</div>
      <h1>${early ? "Výprava přerušena" : "Sestup dokončen"}</h1>
      <p class="lead">${early ? "Co jsi stihl, se počítá." : "Dnešní den se počítá."}</p>
      <div class="stats-row">
        <div><b>+${r.xp}</b><small>XP</small></div>
        <div><b>${r.ok}/${r.total}</b><small>stínů</small></div>
        <div><b>${L.id}</b><small>vrstva</small></div>
      </div>
      ${fact ? `<div class="fact"><div class="kicker">Nález z hlubin</div>${esc(fact)}</div>` : ""}
      <button class="primary big" id="again">Ještě jedno kolo?</button>
      <button class="ghost" id="home">Domů</button>
    </section>`);
    on("#again", "click", () => startSession(false));
    on("#home", "click", () => go("home"));
  }

  // ---------- Mapa duše ----------
  screens.map = () => {
    const cur = currentLayer();
    h(`<section class="screen map"><h1>Mapa duše</h1>
      <p class="soft">Každá vrstva je o kus hlouběji. Další se otevře, když poznáš všechna slova té současné.</p>
      <ol class="layers">${D.layers.map(L => {
        const ws = layerWords(L.id);
        const seen = ws.filter(w => S.cards[w.id]).length;
        const state = !L.ready ? "soon" : L.id < cur ? "past" : L.id === cur ? "here" : "locked";
        return `<li class="layer ${state}" style="--depth:${L.id}" ${(state === "here" || state === "past") && window.ROOMS[L.id] ? `data-room="${L.id}" role="button" tabindex="0"` : ""}>
          <div class="l-head"><b>${L.id}. ${esc(L.name)}</b><span>${state === "soon" ? "brzy" : state === "here" ? "jsi tady" : state === "past" ? "prošlo" : "zamčeno"}</span></div>
          <div class="l-sub">${esc(L.sub)}</div><div class="l-desc">${esc(L.desc)}</div>
          ${(state === "here" || state === "past") && window.ROOMS[L.id] ? `<div class="l-room">🚪 ${esc(window.ROOMS[L.id].title)} ›</div>` : ""}
          ${L.ready ? `<div class="bar thin"><i style="width:${ws.length ? Math.round(seen / ws.length * 100) : 0}%"></i></div><small>${seen} / ${ws.length} slov</small>` : ""}
        </li>`;
      }).join("")}</ol>
    </section>${nav("map")}`);
    bindNav();
    on("[data-room]", "click", e => go("room", +e.currentTarget.dataset.room));
  };

  // ---------- Místnost (pixel art) ----------
  function roomNewCount(id) {
    const R = window.ROOMS[id]; if (!R) return 0;
    return R.objects.reduce((n, o) => n + o.words.filter(w => !S.cards[w]).length, 0);
  }
  function learnWord(id) {
    if (S.cards[id]) return false;
    markActive();
    S.cards[id] = { first: Date.now(), due: Date.now() + 5 * 60000 };
    const k = todayKey(); S.days[k] = S.days[k] || { xp: 0, n: 0 }; S.days[k].n += 1;
    save(); addXp(5); buzz("ok");
    return true;
  }
  screens.room = (id) => {
    id = id || currentLayer();
    const R = window.ROOMS[id];
    if (!R || id > currentLayer()) return go("map");
    h(`<section class="screen room">
      <div class="room-head"><button class="back" data-go="map">← Mapa</button><span class="soft small">${roomNewCount(id)} neobjevených slov</span></div>
      <h1>${esc(R.title)}</h1>
      <div class="room-wrap"><canvas id="roomCanvas" aria-label="Místnost. Klepni někam a postava tam dojde."></canvas></div>
      <div id="objPanel" class="obj-panel"><p class="soft">Klepni na předmět. Postava k němu dojde a ukáže ti jeho slova. Jiskra ✦ znamená nové slovo.</p></div>
    </section>${nav("map")}`);
    bindNav();
    const panel = $app.querySelector("#objPanel");
    const showObj = (o) => {
      const ws = o.words.map(wordById).filter(Boolean);
      panel.innerHTML = `<div class="obj-title"><b>${esc(o.en)}</b> ${speakBtn(o.en)} <span class="soft">${esc(o.cs)}</span></div>
        <p class="soft small">${esc(o.line)}</p>
        ${ws.length ? `<div class="obj-words">${ws.map(w => `<button class="obj-word ${S.cards[w.id] ? "known" : "new"}" data-wid="${esc(w.id)}">
          <span class="en">${S.cards[w.id] ? "" : "✦ "}${esc(w.en)}</span><span class="cs">${S.cards[w.id] ? esc(w.cs) : "klepni a objev"}</span></button>`).join("")}</div>` : ""}
        <div id="wordDetail"></div>`;
      bindSpeak(); speak(o.en);
      on(".obj-word", "click", e => {
        const w = wordById(e.currentTarget.dataset.wid);
        const fresh = learnWord(w.id);
        $app.querySelector("#wordDetail").innerHTML = `<div class="card mini-card">
          <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="meaning">${esc(w.cs)}</div>
          <div class="ex">${esc(w.ex)} ${speakBtn(w.ex)}</div><div class="ex-cs">${esc(w.exCs)}</div>
          ${fresh ? `<div class="kicker">Objeveno! +5 XP · přidáno do opakování</div>` : ""}</div>`;
        bindSpeak(); speak(w.en);
        e.currentTarget.classList.remove("new"); e.currentTarget.classList.add("known");
        e.currentTarget.querySelector(".en").textContent = w.en;
        e.currentTarget.querySelector(".cs").textContent = w.cs;
        $app.querySelector(".room-head .small").textContent = roomNewCount(id) + " neobjevených slov";
      });
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    };
    window.createRoom($app.querySelector("#roomCanvas"), R, { isNew: (wid) => !S.cards[wid] && !!wordById(wid), onObject: showObj });
  };

  // ---------- Čtení s překladem ----------
  screens.read = () => {
    const cur = currentLayer();
    h(`<section class="screen"><h1>Svitky</h1>
      <p class="soft">Krátké texty s českým překladem. Klepni na slovo a uvidíš význam.</p>
      <div class="list">${D.texts.map(t => {
        const open = t.layer <= cur;
        const done = S.textsRead.includes(t.id);
        return `<button class="list-item" data-text="${t.id}" ${open ? "" : "disabled"}>
          <b>${esc(t.titleEn)}</b><small>${esc(t.title)} · vrstva ${t.layer}${done ? " · přečteno ✓" : ""}${open ? "" : " · zamčeno"}</small></button>`;
      }).join("")}</div>
    </section>${nav("read")}`);
    on("[data-text]", "click", e => go("text", e.currentTarget.dataset.text));
    bindNav();
  };

  function wordSpans(sentence) {
    return sentence.split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok)) return tok;
      const clean = tok.replace(/[^A-Za-z'’-]/g, "");
      return clean ? `<span class="w" data-w="${esc(clean.toLowerCase())}">${esc(tok)}</span>` : esc(tok);
    }).join("");
  }
  function lookup(t, word) {
    const g = t.glossary || {};
    if (g[word]) return g[word];
    const hit = allWords().find(w => {
      const base = w.en.toLowerCase().replace(/^to /, "").replace(/[.?!]$/, "");
      return base === word || base + "s" === word || base + "ed" === word || base + "ing" === word;
    });
    return hit ? hit.cs : null;
  }

  screens.text = (id) => {
    const t = D.texts.find(x => x.id === id);
    if (!t) return go("read");
    const mode = S.settings.reading;
    const body = mode === "side"
      ? `<div class="side">${t.sentences.map(([en, cs]) => `<div class="en">${wordSpans(en)}</div><div class="cs">${esc(cs)}</div>`).join("")}</div>`
      : `<div class="under ${mode === "after" ? "hide-cs" : ""}">${t.sentences.map(([en, cs], i) => `<p class="pair" data-i="${i}"><span class="en">${wordSpans(en)}</span><span class="cs">${esc(cs)}</span></p>`).join("")}</div>`;
    h(`<section class="screen text">
      <button class="back" data-go="read">← Svitky</button>
      <h1>${esc(t.titleEn)}</h1><div class="soft">${esc(t.title)}</div>
      <div class="seg" role="group" aria-label="Zobrazení překladu">
        ${[["under", "Pod sebou"], ["side", "Vedle sebe"], ["after", "Až potom"]].map(([k, l]) => `<button data-mode="${k}" class="${k === mode ? "on" : ""}">${l}</button>`).join("")}
      </div>
      <div class="play-row">${speakBtn(t.sentences.map(s => s[0]).join(" "))}<span class="soft">celý text</span></div>
      ${mode === "after" ? `<p class="hint">Klepni na větu a odkryješ překlad.</p>` : ""}
      ${body}
      <div id="pop" class="pop" hidden></div>
      <button class="primary big" id="doneRead">${S.textsRead.includes(t.id) ? "Přečteno znovu" : "Přečteno (+15 XP)"}</button>
    </section>`);
    bindSpeak(); bindNav();
    on("[data-mode]", "click", e => { S.settings.reading = e.currentTarget.dataset.mode; save(); screens.text(id); });
    on(".hide-cs .pair", "click", e => e.currentTarget.classList.toggle("reveal"));
    on(".w", "click", e => {
      e.stopPropagation();
      const word = e.currentTarget.dataset.w;
      const cs = lookup(t, word);
      const pop = $app.querySelector("#pop");
      pop.hidden = false;
      pop.innerHTML = `<b>${esc(word)}</b> ${speakBtn(word)}<div>${cs ? esc(cs) : "Tohle slovo zatím ve slovníku nemám."}</div>
        ${cs && !allWords().some(w => w.en.toLowerCase().replace(/^to /, "") === word) ? `<button class="ghost small" id="addw">+ přidat do opakování</button>` : ""}
        <button class="icon-btn close" id="popx" aria-label="Zavřít">✕</button>`;
      bindSpeak(); speak(word);
      on("#popx", "click", () => { pop.hidden = true; });
      on("#addw", "click", () => {
        const sent = t.sentences.find(s => s[0].toLowerCase().includes(word)) || t.sentences[0];
        S.custom.push({ id: "c_" + word + "_" + Date.now(), layer: currentLayer(), en: word, cs, ex: sent[0], exCs: sent[1] });
        save(); toast("Přidáno do opakování"); pop.hidden = true;
      });
    });
    on("#doneRead", "click", () => {
      markActive();
      if (!S.textsRead.includes(t.id)) { S.textsRead.push(t.id); addXp(15); buzz("win"); toast("Svitek přečten! +15 XP"); }
      else { addXp(3); }
      const k = todayKey(); S.days[k].n += 1; save();
      go("read");
    });
  };

  // ---------- Pokrok ----------
  screens.stats = () => {
    const ids = allWords().map(w => w.id);
    let fresh = 0, learning = 0, known = 0;
    ids.forEach(id => { const c = S.cards[id]; if (!c || !c.s) fresh++; else if (c.s >= 7) known++; else learning++; });
    const days = [];
    for (let i = 29; i >= 0; i--) { const k = todayKey(Date.now() - i * DAY); days.push({ k, xp: (S.days[k] && S.days[k].xp) || 0 }); }
    const max = Math.max(20, ...days.map(d => d.xp));
    const activeTotal = Object.keys(S.days).filter(k => S.days[k].n > 0).length;
    const est = known >= 400 ? "A2" : known >= 150 ? "A1+" : "A1";
    h(`<section class="screen stats"><h1>Pokrok</h1>
      <div class="stats-row">
        <div><b>${known}</b><small>umím</small></div>
        <div><b>${learning}</b><small>učím se</small></div>
        <div><b>${fresh}</b><small>nová</small></div>
      </div>
      <div class="panel"><div class="kicker">XP za posledních 30 dní</div>
        <div class="chart">${days.map(d => `<i title="${d.k}: ${d.xp} XP" style="height:${Math.round(d.xp / max * 100)}%"></i>`).join("")}</div>
        <div class="chart-axis"><span>před 30 dny</span><span>dnes</span></div>
      </div>
      <div class="panel">
        <p><b>${activeTotal}</b> dní celkem s angličtinou (nemusí jít po sobě).</p>
        <p>Přečtené svitky: <b>${S.textsRead.length} / ${D.texts.length}</b></p>
        <p>Odhad úrovně slovní zásoby: <b>${est}</b>. „Umím“ znamená, že si slovo pamatuješ aspoň týden.</p>
      </div>
    </section>${nav("stats")}`);
    bindNav();
  };

  // ---------- Nastavení ----------
  screens.settings = () => {
    const st = S.settings;
    const paused = S.pausedUntil > Date.now();
    h(`<section class="screen settings"><h1>Nastavení</h1>
      <div class="panel">
        <label>Vibrace: <b id="vibName">${VIB_NAMES[st.vib]}</b></label>
        <input type="range" min="0" max="5" step="1" value="${st.vib}" id="vib" aria-label="Síla vibrací">
        <label class="row"><span>Zvuky</span><input type="checkbox" id="snd" ${st.sound ? "checked" : ""}></label>
      </div>
      <div class="panel">
        <label>Nových slov denně</label>
        <div class="seg">${[3, 4, 5].map(n => `<button data-new="${n}" class="${n === st.newPerDay ? "on" : ""}">${n}</button>`).join("")}</div>
        <label class="row"><span>Připomínka</span><input type="time" id="rem" value="${st.reminder}"></label>
        <p class="soft small">Denní připomínky zapneme v další verzi.</p>
      </div>
      <div class="panel">
        <label>Pauza</label>
        <p class="soft small">${paused ? "Pauza běží do " + new Date(S.pausedUntil).toLocaleDateString("cs-CZ") + "." : "Ztlumí připomínky. Progres zůstane."}</p>
        ${paused ? `<button class="ghost" id="unpause">Zrušit pauzu</button>` : `<div class="seg">${[3, 7].map(n => `<button data-pause="${n}">${n} dny</button>`).join("").replace("7 dny", "7 dní")}</div>`}
      </div>
      <div class="panel">
        <label>Záloha</label>
        <p class="soft small">Progres je uložený jen v tomhle telefonu. Občas si stáhni zálohu.</p>
        <div class="two"><button class="ghost" id="exp">Stáhnout zálohu</button><button class="ghost" id="imp">Nahrát zálohu</button></div>
        <input type="file" id="impFile" accept="application/json" hidden>
      </div>
      <button class="link-danger" id="reset">Smazat všechen progres</button>
      <p class="soft small center">Do hloubi duše · verze 1</p>
    </section>${nav("settings")}`);
    bindNav();
    on("#vib", "input", e => { st.vib = +e.target.value; $app.querySelector("#vibName").textContent = VIB_NAMES[st.vib]; save(); buzz("ok"); });
    on("#snd", "change", e => { st.sound = e.target.checked; save(); });
    on("[data-new]", "click", e => { st.newPerDay = +e.currentTarget.dataset.new; save(); screens.settings(); });
    on("#rem", "change", e => { st.reminder = e.target.value; save(); });
    on("[data-pause]", "click", e => { S.pausedUntil = Date.now() + (+e.currentTarget.dataset.pause) * DAY; save(); screens.settings(); });
    on("#unpause", "click", () => { S.pausedUntil = 0; save(); screens.settings(); });
    on("#exp", "click", () => {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "duse-zaloha-" + todayKey() + ".json"; a.click();
    });
    on("#imp", "click", () => $app.querySelector("#impFile").click());
    on("#impFile", "change", e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(txt => { const d = JSON.parse(txt); if (!d || typeof d.xp !== "number") throw new Error(); localStorage.setItem(KEY, txt); S = load(); toast("Záloha nahrána"); go("home"); })
        .catch(() => toast("Tohle není platná záloha"));
    });
    on("#reset", "click", () => {
      if (confirm("Opravdu smazat všechen progres? Nejde to vrátit.")) { localStorage.removeItem(KEY); S = load(); go("home"); }
    });
  };

  // ---------- Instalace a offline ----------
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault(); deferredPrompt = e;
    const box = document.getElementById("install");
    if (box) { box.hidden = false; on("#installBtn", "click", doInstall); }
  });
  function doInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.finally(() => { deferredPrompt = null; const b = document.getElementById("install"); if (b) b.hidden = true; });
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }

  // test hook
  window.__duse = { get state() { return S; }, go, buildSession, currentLayer };

  const start = new URLSearchParams(location.search).get("go");
  go(start === "session" ? "home" : "home");
  if (start === "session" && S.introSeen) startSession(false);
})();
