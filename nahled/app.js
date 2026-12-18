/* Do hloubi duše: celá hra se odehrává v místnostech duše (Cesta hrdiny). */
(function () {
  "use strict";
  const D = window.DATA, R = window.ROOMS;
  const KEY = "duse-v1";
  const DAY = 86400000;
  const $app = document.getElementById("app");

  // ---------- Stav ----------
  const defaults = () => ({
    cards: {}, custom: [], xp: 0, days: {}, textsRead: [],
    settings: { vib: 3, sound: true, newPerDay: 4, reminder: "07:00", reading: "under" },
    pausedUntil: 0, lastActive: null,
    story: { layer: 1, view: 1, stage: 0, seen: {}, solved: {}, order: {}, passed: {} }
  });
  let S = load();
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw) {
        const d = defaults();
        const s = Object.assign(d, raw, { settings: Object.assign(d.settings, raw.settings || {}) });
        s.story = Object.assign(defaults().story, raw.story || {});
        return s;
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

  // ---------- Úrovně ----------
  const TITLES = [[0, "Student"], [300, "Praktikant"], [1000, "Terapeut"], [2500, "Supervizor"]];
  function level() {
    const lvl = Math.floor(S.xp / 100) + 1;
    let title = TITLES[0][1];
    TITLES.forEach(([x, t]) => { if (S.xp >= x) title = t; });
    return { lvl, title, inLvl: S.xp % 100 };
  }
  const layerById = (id) => D.layers.find(l => l.id === id);

  // ---------- Týden (pružná série) ----------
  const WEEK_GOAL = 4;
  function weekDays() {
    const now = new Date(), dow = (now.getDay() + 6) % 7, out = [];
    for (let i = 0; i < 7; i++) {
      const k = todayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow + i).getTime());
      out.push({ k, label: "PÚSČPSN"[i], done: !!(S.days[k] && S.days[k].n), today: i === dow });
    }
    return out;
  }

  // ---------- Vibrace a zvuk ----------
  const VIB = [null, [8], [18], [35], [60], [100]];
  const VIB_NAMES = ["Vypnuto", "Velmi jemné", "Jemné", "Střední", "Silné", "Velmi silné"];
  function buzz(kind) {
    const base = VIB[S.settings.vib];
    if (base && navigator.vibrate) navigator.vibrate(kind === "bad" ? [base[0], 70, base[0]] : kind === "win" ? [base[0], 60, base[0], 60, base[0] * 2] : base);
    if (S.settings.sound) tone(kind);
  }
  let actx;
  function tone(kind) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const notes = kind === "bad" ? [220] : kind === "win" ? [523, 659, 784] : [660];
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = "square"; o.frequency.value = f;
        const t = actx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.2);
      });
    } catch (e) { /* bez zvuku */ }
  }

  // ---------- Britská výslovnost ----------
  let voice = null;
  function pickVoice() {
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

  // ---------- XP a aktivita ----------
  function dayRec() { const k = todayKey(); return (S.days[k] = S.days[k] || { xp: 0, n: 0 }); }
  function addXp(n, label) {
    const before = level().lvl;
    S.xp += n; dayRec().xp += n; save();
    if (label) toast(label + " +" + n + " XP");
    if (level().lvl > before) { setTimeout(() => toast("Nová úroveň " + level().lvl + "! " + level().title), 900); buzz("win"); }
    refreshHud();
  }
  function act() {
    const k = todayKey();
    const comeback = S.lastActive && S.lastActive !== k && (new Date(k) - new Date(S.lastActive)) / DAY >= 3;
    S.lastActive = k; dayRec().n += 1; save();
    if (comeback) addXp(20, "Vítej zpátky!");
  }
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }

  // ---------- Opakování: stíny ----------
  const MAX_SHADOWS = 6;
  function dueIds() {
    const now = Date.now();
    return Object.keys(S.cards).filter(id => S.cards[id].due <= now && wordById(id)).sort((a, b) => S.cards[a].due - S.cards[b].due);
  }
  const shadowIds = () => dueIds().slice(0, MAX_SHADOWS);
  function grade(id, g) {
    const prev = S.cards[id] || { first: Date.now() };
    S.cards[id] = Object.assign(window.FSRS.review(prev, g), { first: prev.first || Date.now() });
    save();
  }
  function learnWord(id) {
    if (S.cards[id]) return false;
    S.cards[id] = { first: Date.now(), due: Date.now() + 2 * 60000 }; // stín se objeví za 2 minuty
    act(); save(); addXp(5, "Objeveno!"); buzz("ok");
    return true;
  }
  const newToday = () => Object.values(S.cards).filter(c => c.first && todayKey(c.first) === todayKey()).length;

  // ---------- Příběh ----------
  const roomWords = (r) => r.objects.reduce((a, o) => a.concat(o.words), []).filter(wordById);
  const roomNew = (r) => roomWords(r).filter(w => !S.cards[w]).length;
  const RIDDLES_NEEDED = 3;
  function riddleState(id) {
    const r = R[id];
    if (!S.story.order[id]) { S.story.order[id] = shuffle(r.riddles.map((_, i) => i)); save(); }
    const solved = S.story.solved[id] || 0;
    const found = roomWords(r).length - roomNew(r);
    const unlockedCount = Math.min(RIDDLES_NEEDED, Math.floor(found / 6));
    const active = solved < unlockedCount ? r.riddles[S.story.order[id][solved]] : null;
    return { solved, active, nextAt: (solved + 1) * 6, found };
  }
  const doorReady = (id) => roomNew(R[id]) === 0 && (S.story.solved[id] || 0) >= RIDDLES_NEEDED;
  const setStage = (n) => { if (n > S.story.stage) { S.story.stage = n; save(); const s = document.querySelector(".stage"); if (s) s.textContent = window.JOURNEY[n]; } };

  /* Jeden jasný další krok */
  function nextStep() {
    const id = S.story.view, r = R[id];
    const sh = shadowIds();
    const rs = riddleState(id);
    if (sh.length) return { icon: "👻", text: `Rozpusť stíny: ${sh.length}`, hl: { shadow: sh[0] } };
    if (rs.active) return { icon: "🗝️", text: "Hádanka: " + rs.active.en, riddle: true, hl: null };
    if (roomNew(r)) {
      const o = r.objects.find(x => x.words.some(w => wordById(w) && !S.cards[w]));
      const extra = newToday() >= S.settings.newPerDay ? " (dnešní dávku už máš, dál jen když chceš)" : "";
      return { icon: "✦", text: `Objev slova v předmětech: zbývá ${roomNew(r)}${extra}`, hl: { obj: o.id } };
    }
    const door = r.objects.find(o => o.door);
    if (doorReady(id) && !S.story.passed[id]) return { icon: "🚪", text: "Dveře se otevřely. Projdi jimi.", hl: { obj: door.id } };
    if (S.story.passed[id] && r.next) return { icon: "🚪", text: "Cesta vede dveřmi dál.", hl: { obj: door.id } };
    return { icon: "✓", text: "Tady je hotovo. Stíny se vrátí, až budou slova potřebovat zopakovat.", hl: null };
  }

  // ---------- Pomocné UI ----------
  function h(html) { $app.innerHTML = html; window.scrollTo(0, 0); }
  function on(sel, ev, fn, root) { (root || $app).querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn)); }
  const speakBtn = (text, slow = true) => `<button class="icon-btn speak" data-say="${esc(text)}" aria-label="Přehrát výslovnost">🔊</button>${slow ? `<button class="icon-btn speak slow" data-say="${esc(text)}" data-slow="1" aria-label="Přehrát pomalu">🐢</button>` : ""}`;
  function bindSpeak(root) { on("[data-say]", "click", e => { e.stopPropagation(); speak(e.currentTarget.dataset.say, !!e.currentTarget.dataset.slow); }, root); }
  const back = (to, label) => `<button class="back" data-back="${to}">← ${label}</button>`;
  function bindBack() { on("[data-back]", "click", e => go(e.currentTarget.dataset.back)); }

  const screens = {};
  function go(name, arg) { if (game) { game.destroy(); game = null; } (screens[name] || screens.game)(arg); }

  // ---------- Herní obrazovka ----------
  let game = null, panelMode = "idle";
  function refreshHud() {
    const hud = document.getElementById("hud"); if (!hud) return;
    const lv = level(), wk = weekDays().filter(d => d.done).length;
    hud.querySelector(".hud-lvl").textContent = `Úr. ${lv.lvl} · ${lv.title}`;
    hud.querySelector(".hud-xp").textContent = S.xp + " XP";
    hud.querySelector(".bar i").style.width = lv.inLvl + "%";
    hud.querySelector(".hud-week").textContent = `${wk}/${WEEK_GOAL} dní v týdnu`;
  }
  function refreshQuest() {
    const q = document.getElementById("quest"); if (!q) return;
    const st = nextStep();
    q.innerHTML = `<span class="q-icon">${st.icon}</span><span class="q-text">${esc(st.text)}</span>`;
    const easy = document.getElementById("easy");
    if (easy) easy.hidden = !!dayRec().n;
    if (panelMode === "idle") idlePanel();
  }

  screens.game = () => {
    const id = S.story.view = Math.min(S.story.view || 1, S.story.layer);
    const r = R[id], L = layerById(id);
    panelMode = "idle";
    h(`<section class="screen game">
      <header id="hud" class="hud">
        <canvas class="hud-avatar" id="avatar" aria-hidden="true"></canvas>
        <div class="hud-mid">
          <div class="hud-row"><b>${esc(r.title)}</b><span class="hud-xp"></span></div>
          <div class="bar"><i></i></div>
          <div class="hud-row small"><span class="hud-lvl"></span><span class="hud-week"></span></div>
        </div>
        <button class="icon-btn menu-btn" id="menuBtn" aria-label="Menu">☰</button>
      </header>
      <div class="layer-line">Vrstva ${L.id} · ${esc(L.sub)} · <span class="stage">${esc(window.JOURNEY[S.story.stage])}</span></div>
      <button id="quest" class="quest"></button>
      <div class="room-wrap"><canvas id="roomCanvas" aria-label="Místnost. Klepni a postava tam dojde."></canvas></div>
      <p id="easy" class="easy soft small">Těžký den? Stačí jeden stín nebo jedno slovo.</p>
      <div id="panel" class="obj-panel"></div>
    </section>
    <div id="dialog" class="dialog" hidden></div>`);
    window.drawSprite($app.querySelector("#avatar"), "player", 3);
    on("#menuBtn", "click", () => go("menu"));
    on("#quest", "click", () => { panelMode = "idle"; idlePanel(); });
    refreshHud();
    game = window.createRoom($app.querySelector("#roomCanvas"), r, {
      isNew: (w) => !!wordById(w) && !S.cards[w],
      shadows: shadowIds,
      highlight: () => nextStep().hl,
      doorOpen: () => doorReady(id),
      onObject: (o) => onObject(id, o),
      onShadow: (sid) => fightShadow(sid)
    });
    refreshQuest();
    if (!S.story.seen["intro" + id]) {
      S.story.seen["intro" + id] = 1; save();
      dialog(r.story.intro, () => { setStage(id === 1 ? 1 : r.stages[0]); refreshQuest(); });
    }
  };
  // stíny se objevují i během hraní
  setInterval(() => { if (game && panelMode !== "fight") { game.sync(); refreshQuest(); } }, 15000);

  function idlePanel() {
    const p = document.getElementById("panel"); if (!p) return;
    const rs = riddleState(S.story.view);
    const r = R[S.story.view];
    if (rs.active) {
      const giver = r.objects.find(o => o.id === r.riddleGiver);
      p.innerHTML = `<div class="kicker">🗝️ Hádanka ${rs.solved + 1} / ${RIDDLES_NEEDED} · ${esc(giver ? giver.cs : "")}</div>
        <div class="riddle">${esc(rs.active.en)} ${speakBtn(rs.active.en)}</div>
        <button class="ghost small" id="hint">Nápověda: překlad</button><div id="hintText" class="ex-cs" hidden>${esc(rs.active.cs)}</div>
        <p class="soft small">Dojdi k předmětu, který je odpovědí.</p>`;
      bindSpeak(p);
      on("#hint", "click", () => { p.querySelector("#hintText").hidden = false; p.querySelector("#hint").hidden = true; }, p);
      if (!S.story.seen["riddles" + S.story.view] && document.getElementById("dialog").hidden) {
        S.story.seen["riddles" + S.story.view] = 1; save(); dialog(r.story.riddleStart);
      }
    } else {
      const left = rs.solved < RIDDLES_NEEDED ? `Další hádanka se objeví, až objevíš ${rs.nextAt} slov (máš ${rs.found}).` : "Všechny hádanky této místnosti jsou rozluštěné.";
      p.innerHTML = `<p class="soft">Klepni na předmět, stín nebo kamkoli na podlahu. Jiskra ✦ znamená nové slovo.</p><p class="soft small">${left}</p>`;
    }
  }

  // ---------- Předměty ----------
  function onObject(roomId, o) {
    const r = R[roomId];
    act();
    if (o.text) return go("text", o.text);
    if (o.door) {
      if (S.story.passed[roomId] && r.next) return enterRoom(r.next);
      if (doorReady(roomId) && !S.story.passed[roomId]) {
        return dialog(r.story.doorOpen, () => {
          S.story.passed[roomId] = 1; save();
          addXp(25, "Práh překročen!"); buzz("win");
          setStage(Math.min(4, r.stages[r.stages.length - 1] + 1));
          if (r.next) { S.story.layer = Math.max(S.story.layer, r.next); save(); enterRoom(r.next); }
          else refreshQuest();
        });
      }
      if (!S.story.passed[roomId] && !S.story.seen["locked" + roomId]) {
        S.story.seen["locked" + roomId] = 1; save();
        setStage(r.stages[r.stages.length - 1]);
        dialog(r.story.doorLocked);
      }
    }
    if (o.npc && !riddleState(roomId).active) {
      dialog([{ who: "mentor", en: shuffle(["I am here. I am listening.", "Take your time.", "Tell me more.", "How do you feel today?"])[0], cs: "Průvodkyně tě povzbuzuje." }]);
    }
    showObject(roomId, o);
  }
  function enterRoom(id) { S.story.view = id; save(); go("game"); }

  function showObject(roomId, o) {
    panelMode = "object";
    const p = document.getElementById("panel");
    const ws = o.words.map(wordById).filter(Boolean);
    const rs = riddleState(roomId);
    p.innerHTML = `${rs.active ? `<button class="primary riddle-btn" id="answer">🗝️ Tohle je odpověď na hádanku</button>` : ""}
      <div class="obj-title"><b>${esc(o.en)}</b> ${speakBtn(o.en, false)} <span class="soft">${esc(o.cs)}</span></div>
      <p class="soft small">${esc(o.line)}</p>
      ${o.door && !doorReady(roomId) && !S.story.passed[roomId] ? `<p class="small lock">🔒 Zbývá objevit ${roomNew(R[roomId])} slov a rozluštit ${Math.max(0, RIDDLES_NEEDED - rs.solved)} hádanky.</p>` : ""}
      ${ws.length ? `<div class="obj-words">${ws.map(w => `<button class="obj-word ${S.cards[w.id] ? "known" : "new"}" data-wid="${esc(w.id)}">
        <span class="en">${S.cards[w.id] ? "" : "✦ "}${esc(w.en)}</span><span class="cs">${S.cards[w.id] ? esc(w.cs) : "klepni a objev"}</span></button>`).join("")}</div>` : ""}
      <div id="wordDetail"></div>
      <button class="ghost small" id="closeObj">Zavřít</button>`;
    bindSpeak(p); speak(o.en);
    on("#closeObj", "click", () => { panelMode = "idle"; idlePanel(); }, p);
    on("#answer", "click", () => {
      if (rs.active.answer === o.id) {
        S.story.solved[roomId] = rs.solved + 1; save();
        buzz("win"); addXp(10, "Hádanka rozluštěna!");
        panelMode = "idle"; refreshQuest();
        if (doorReady(roomId)) setTimeout(() => toast("Dveře se otevřely!"), 1200);
      } else {
        buzz("bad");
        p.querySelector("#answer").outerHTML = `<div class="feedback no">To není ono. Zkus jiný předmět.</div>`;
      }
    }, p);
    on(".obj-word", "click", e => {
      const btn = e.currentTarget, w = wordById(btn.dataset.wid);
      const fresh = learnWord(w.id);
      p.querySelector("#wordDetail").innerHTML = `<div class="card mini-card">
        <div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="meaning">${esc(w.cs)}</div>
        <div class="ex">${esc(w.ex)} ${speakBtn(w.ex)}</div><div class="ex-cs">${esc(w.exCs)}</div>
        ${fresh ? `<div class="kicker">Objeveno · brzy se vrátí jako stín</div>` : ""}</div>`;
      bindSpeak(p.querySelector("#wordDetail")); speak(w.en);
      btn.classList.remove("new"); btn.classList.add("known");
      btn.querySelector(".en").textContent = w.en; btn.querySelector(".cs").textContent = w.cs;
      refreshQuest();
    }, p);
    p.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // ---------- Souboj se stínem (opakování) ----------
  function distractors(w, field, n) {
    const pool = allWords().filter(x => x.id !== w.id && x[field] !== w[field]);
    return shuffle(shuffle(pool.filter(x => x.layer === w.layer)).concat(shuffle(pool)))
      .filter((x, i, a) => a.findIndex(y => y[field] === x[field]) === i).slice(0, n);
  }
  function fightShadow(id) {
    const w = wordById(id); if (!w) return;
    panelMode = "fight";
    const p = document.getElementById("panel");
    act();
    let mode = ["listen", "en2cs", "cs2en", "fill"][Math.floor(Math.random() * 4)];
    const core = w.en.replace(/^to /, "").replace(/[.?!]$/, "");
    const re = new RegExp("\\b" + core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\w*", "i");
    if (mode === "fill" && (!re.test(w.ex) || core.split(" ").length > 2)) mode = "en2cs";
    let prompt, opts;
    if (mode === "fill") {
      prompt = `<div class="sentence">${esc(w.ex.replace(re, "_____"))}</div><div class="ex-cs">${esc(w.exCs)}</div>`;
      opts = shuffle([{ id: w.id, label: w.ex.match(re)[0] }].concat(distractors(w, "en", 2).map(x => ({ id: x.id, label: x.en.replace(/^to /, "") }))));
    } else {
      const field = mode === "cs2en" ? "en" : "cs";
      prompt = mode === "listen" ? `<div class="word listen">🎧 ${speakBtn(w.en)}</div><div class="hint">Stín šeptá slovo. Co znamená?</div>`
        : mode === "cs2en" ? `<div class="word">${esc(w.cs)}</div><div class="hint">Jak se to řekne anglicky?</div>`
          : `<div class="word">${esc(w.en)} ${speakBtn(w.en)}</div><div class="hint">Co to znamená?</div>`;
      opts = shuffle([w].concat(distractors(w, field, 2))).map(x => ({ id: x.id, label: x[field] }));
    }
    p.innerHTML = `<div class="kicker">👻 Souboj se stínem</div><div class="card shadow-card">${prompt}</div>
      <div class="opts">${opts.map(o => `<button class="opt" data-id="${esc(o.id)}">${esc(o.label)}</button>`).join("")}</div><div id="after"></div>`;
    bindSpeak(p);
    if (mode === "listen" || mode === "en2cs") speak(w.en);
    p.scrollIntoView({ behavior: "smooth", block: "nearest" });
    on(".opt", "click", e => {
      const ok = e.currentTarget.dataset.id === w.id;
      p.querySelectorAll(".opt").forEach(b => { b.disabled = true; if (b.dataset.id === w.id) b.classList.add("right"); });
      if (!ok) e.currentTarget.classList.add("wrong");
      grade(id, ok ? 3 : 1);
      buzz(ok ? "ok" : "bad");
      if (game) game.dissolve(id, ok);
      addXp(ok ? 4 : 1);
      if (mode === "fill") speak(w.ex);
      p.querySelector("#after").innerHTML = `<div class="feedback ${ok ? "ok" : "no"}">${ok ? "Stín se rozplynul ve světle." : "Stín uklouzl. Vrátí se později, nevadí."}
        <div class="fb-word"><b>${esc(w.en)}</b> = ${esc(w.cs)}</div></div><button class="primary" id="cont">Dál</button>`;
      on("#cont", "click", () => { panelMode = "idle"; refreshQuest(); }, p);
    }, p);
  }

  // ---------- Dialogy příběhu ----------
  function dialog(lines, done) {
    const box = document.getElementById("dialog"); if (!box) return done && done();
    let i = 0;
    const portrait = { mirror: "mirror", mentor: "mentor", narrator: null };
    const name = { mirror: "Zrcadlo", mentor: "Průvodkyně", narrator: "" };
    function show() {
      const l = lines[i];
      box.hidden = false;
      box.innerHTML = `<div class="dlg">
        ${portrait[l.who] ? `<canvas class="dlg-face" id="face"></canvas>` : ""}
        <div class="dlg-body">
          ${name[l.who] ? `<div class="kicker">${name[l.who]}</div>` : ""}
          ${l.en ? `<div class="dlg-en">${esc(l.en)} ${speakBtn(l.en, false)}</div><div class="dlg-cs">${esc(l.cs)}</div>` : `<div class="dlg-narr">${esc(l.cs)}</div>`}
          <button class="primary" id="dlgNext">${i < lines.length - 1 ? "Dál" : "Pokračovat"}</button>
        </div></div>`;
      if (portrait[l.who]) window.drawSprite(box.querySelector("#face"), portrait[l.who], 4);
      bindSpeak(box);
      if (l.en) speak(l.en);
      box.querySelector("#dlgNext").onclick = () => { i++; if (i < lines.length) show(); else { box.hidden = true; done && done(); } };
    }
    show();
  }

  // ---------- Menu ----------
  screens.menu = () => {
    const lv = level();
    h(`<section class="screen menu">
      ${back("game", "Zpět do hry")}
      <h1>Menu</h1>
      <div class="panel"><b>Úroveň ${lv.lvl} · ${lv.title}</b><span class="soft">${S.xp} XP</span></div>
      <div class="list">
        <button class="list-item" data-go="journey"><b>🧭 Cesta hrdiny</b><small>${esc(window.JOURNEY[S.story.stage])}</small></button>
        <button class="list-item" data-go="map"><b>🗺️ Mapa duše</b><small>Vrstvy a místnosti</small></button>
        <button class="list-item" data-go="read"><b>📜 Svitky</b><small>Texty s překladem (${S.textsRead.length}/${D.texts.length})</small></button>
        <button class="list-item" data-go="stats"><b>📈 Pokrok</b><small>Slova, dny, graf</small></button>
        <button class="list-item" data-go="settings"><b>⚙️ Nastavení</b><small>Vibrace, zvuk, záloha</small></button>
      </div>
    </section>`);
    bindBack();
    on("[data-go]", "click", e => go(e.currentTarget.dataset.go));
  };

  screens.journey = () => {
    h(`<section class="screen">
      ${back("menu", "Menu")}<h1>Cesta hrdiny</h1>
      <p class="soft">Příběh sleduje cestu hrdiny podle Josepha Campbella. Každá vrstva duše je jedna nebo více etap.</p>
      <ol class="journey">${window.JOURNEY.map((s, i) => `<li class="${i < S.story.stage ? "past" : i === S.story.stage ? "here" : ""}"><span>${i + 1}</span>${esc(s)}${i === S.story.stage ? " <em>jsi tady</em>" : ""}</li>`).join("")}</ol>
    </section>`);
    bindBack();
  };

  screens.map = () => {
    h(`<section class="screen map">${back("menu", "Menu")}<h1>Mapa duše</h1>
      <p class="soft">Každá vrstva je o kus hlouběji. Další se otevře, když projdeš dveřmi té současné.</p>
      <ol class="layers">${D.layers.map(L => {
        const has = !!R[L.id], open = has && L.id <= S.story.layer;
        const state = !has ? "soon" : L.id === S.story.view ? "here" : open ? "past" : "locked";
        const total = has ? roomWords(R[L.id]).length : 0, found = has ? total - roomNew(R[L.id]) : 0;
        return `<li class="layer ${state}" style="--depth:${L.id}" ${open ? `data-room="${L.id}" role="button" tabindex="0"` : ""}>
          <div class="l-head"><b>${L.id}. ${esc(L.name)}</b><span>${state === "soon" ? "brzy" : state === "here" ? "jsi tady" : open ? "jít sem ›" : "zamčeno"}</span></div>
          <div class="l-sub">${esc(has ? R[L.id].title + " · " + L.sub : L.sub)}</div>
          ${has ? `<div class="bar thin"><i style="width:${Math.round(found / total * 100)}%"></i></div><small>${found} / ${total} slov · ${S.story.solved[L.id] || 0}/${RIDDLES_NEEDED} hádanek</small>` : ""}
        </li>`;
      }).join("")}</ol>
    </section>`);
    bindBack();
    on("[data-room]", "click", e => enterRoom(+e.currentTarget.dataset.room));
  };

  // ---------- Svitky (čtení s překladem) ----------
  screens.read = () => {
    h(`<section class="screen">${back("menu", "Menu")}<h1>Svitky</h1>
      <p class="soft">Svitky najdeš v místnostech. Tady si je můžeš přečíst znovu.</p>
      <div class="list">${D.texts.map(t => {
        const open = t.layer <= S.story.layer, done = S.textsRead.includes(t.id);
        return `<button class="list-item" data-text="${t.id}" ${open ? "" : "disabled"}><b>${esc(t.titleEn)}</b><small>${esc(t.title)}${done ? " · přečteno ✓" : ""}${open ? "" : " · zatím neobjeveno"}</small></button>`;
      }).join("")}</div>
    </section>`);
    bindBack();
    on("[data-text]", "click", e => go("text", e.currentTarget.dataset.text));
  };

  function wordSpans(sentence) {
    return sentence.split(/(\s+)/).map(tok => {
      if (/^\s+$/.test(tok)) return tok;
      const clean = tok.replace(/[^A-Za-z'’-]/g, "");
      return clean ? `<span class="w" data-w="${esc(clean.toLowerCase())}">${esc(tok)}</span>` : esc(tok);
    }).join("");
  }
  function lookup(t, word) {
    if ((t.glossary || {})[word]) return t.glossary[word];
    const hit = allWords().find(w => { const b = w.en.toLowerCase().replace(/^to /, "").replace(/[.?!]$/, ""); return [b, b + "s", b + "ed", b + "ing"].includes(word); });
    return hit ? hit.cs : null;
  }
  screens.text = (id) => {
    const t = D.texts.find(x => x.id === id);
    if (!t) return go("game");
    const mode = S.settings.reading;
    const body = mode === "side"
      ? `<div class="side">${t.sentences.map(([en, cs]) => `<div class="en">${wordSpans(en)}</div><div class="cs">${esc(cs)}</div>`).join("")}</div>`
      : `<div class="under ${mode === "after" ? "hide-cs" : ""}">${t.sentences.map(([en, cs], i) => `<p class="pair" data-i="${i}"><span class="en">${wordSpans(en)}</span><span class="cs">${esc(cs)}</span></p>`).join("")}</div>`;
    h(`<section class="screen text">
      ${back("game", "Zpět do místnosti")}
      <div class="kicker">📜 Svitek</div>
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
    bindSpeak(); bindBack();
    on("[data-mode]", "click", e => { S.settings.reading = e.currentTarget.dataset.mode; save(); screens.text(id); });
    on(".hide-cs .pair", "click", e => e.currentTarget.classList.toggle("reveal"));
    on(".w", "click", e => {
      e.stopPropagation();
      const word = e.currentTarget.dataset.w, cs = lookup(t, word), pop = $app.querySelector("#pop");
      pop.hidden = false;
      pop.innerHTML = `<b>${esc(word)}</b> ${speakBtn(word)}<div>${cs ? esc(cs) : "Tohle slovo zatím ve slovníku nemám."}</div>
        ${cs && !allWords().some(w => w.en.toLowerCase().replace(/^to /, "") === word) ? `<button class="ghost small" id="addw">+ přidat do opakování</button>` : ""}
        <button class="icon-btn close" id="popx" aria-label="Zavřít">✕</button>`;
      bindSpeak(pop); speak(word);
      on("#popx", "click", () => { pop.hidden = true; });
      on("#addw", "click", () => {
        const sent = t.sentences.find(s => s[0].toLowerCase().includes(word)) || t.sentences[0];
        const nid = "c_" + word + "_" + Date.now();
        S.custom.push({ id: nid, layer: t.layer, en: word, cs, ex: sent[0], exCs: sent[1] });
        S.cards[nid] = { first: Date.now(), due: Date.now() + 2 * 60000 };
        save(); toast("Přidáno. Vrátí se jako stín."); pop.hidden = true;
      });
    });
    on("#doneRead", "click", () => {
      act();
      if (!S.textsRead.includes(t.id)) { S.textsRead.push(t.id); save(); buzz("win"); addXp(15, "Svitek přečten!"); }
      else addXp(3);
      go("game");
    });
  };

  // ---------- Pokrok ----------
  screens.stats = () => {
    let fresh = 0, learning = 0, known = 0;
    allWords().forEach(w => { const c = S.cards[w.id]; if (!c || !c.s) fresh++; else if (c.s >= 7) known++; else learning++; });
    const days = [];
    for (let i = 29; i >= 0; i--) { const k = todayKey(Date.now() - i * DAY); days.push({ k, xp: (S.days[k] && S.days[k].xp) || 0 }); }
    const max = Math.max(20, ...days.map(d => d.xp));
    const activeTotal = Object.keys(S.days).filter(k => S.days[k].n > 0).length;
    const wk = weekDays();
    h(`<section class="screen stats">${back("menu", "Menu")}<h1>Pokrok</h1>
      <div class="stats-row"><div><b>${known}</b><small>umím</small></div><div><b>${learning}</b><small>učím se</small></div><div><b>${fresh}</b><small>neobjeveno</small></div></div>
      <div class="week"><div class="week-head"><span>Tento týden</span><span>${wk.filter(d => d.done).length} / ${WEEK_GOAL} dní</span></div>
        <div class="dots">${wk.map(d => `<div class="dot ${d.done ? "done" : ""} ${d.today ? "today" : ""}"><b>${d.done ? "●" : "○"}</b><small>${d.label}</small></div>`).join("")}</div></div>
      <div class="panel"><div class="kicker">XP za posledních 30 dní</div>
        <div class="chart">${days.map(d => `<i title="${d.k}: ${d.xp} XP" style="height:${Math.round(d.xp / max * 100)}%"></i>`).join("")}</div>
        <div class="chart-axis"><span>před 30 dny</span><span>dnes</span></div></div>
      <div class="panel">
        <p><b>${activeTotal}</b> dní celkem s angličtinou (nemusí jít po sobě).</p>
        <p>Přečtené svitky: <b>${S.textsRead.length} / ${D.texts.length}</b></p>
        <p>„Umím“ znamená, že si slovo pamatuješ aspoň týden.</p>
      </div>
    </section>`);
    bindBack();
  };

  // ---------- Nastavení ----------
  screens.settings = () => {
    const st = S.settings, paused = S.pausedUntil > Date.now();
    h(`<section class="screen settings">${back("menu", "Menu")}<h1>Nastavení</h1>
      <div class="panel">
        <label>Vibrace: <b id="vibName">${VIB_NAMES[st.vib]}</b></label>
        <input type="range" min="0" max="5" step="1" value="${st.vib}" id="vib" aria-label="Síla vibrací">
        <label class="row"><span>Zvuky</span><input type="checkbox" id="snd" ${st.sound ? "checked" : ""}></label>
      </div>
      <div class="panel">
        <label>Nových slov denně (doporučení)</label>
        <div class="seg">${[3, 4, 5].map(n => `<button data-new="${n}" class="${n === st.newPerDay ? "on" : ""}">${n}</button>`).join("")}</div>
        <label class="row"><span>Připomínka</span><input type="time" id="rem" value="${st.reminder}"></label>
        <p class="soft small">Denní připomínky zapneme v další verzi.</p>
      </div>
      <div class="panel">
        <label>Pauza</label>
        <p class="soft small">${paused ? "Pauza běží do " + new Date(S.pausedUntil).toLocaleDateString("cs-CZ") + "." : "Ztlumí připomínky. Progres zůstane."}</p>
        ${paused ? `<button class="ghost" id="unpause">Zrušit pauzu</button>` : `<div class="seg"><button data-pause="3">3 dny</button><button data-pause="7">7 dní</button></div>`}
      </div>
      <div class="panel">
        <label>Záloha</label>
        <p class="soft small">Progres je uložený jen v tomhle telefonu. Občas si stáhni zálohu.</p>
        <div class="two"><button class="ghost" id="exp">Stáhnout zálohu</button><button class="ghost" id="imp">Nahrát zálohu</button></div>
        <input type="file" id="impFile" accept="application/json" hidden>
      </div>
      <button class="link-danger" id="reset">Smazat všechen progres</button>
      <p class="soft small center">Do hloubi duše · verze 2 (místnosti)</p>
    </section>`);
    bindBack();
    on("#vib", "input", e => { st.vib = +e.target.value; $app.querySelector("#vibName").textContent = VIB_NAMES[st.vib]; save(); buzz("ok"); });
    on("#snd", "change", e => { st.sound = e.target.checked; save(); });
    on("[data-new]", "click", e => { st.newPerDay = +e.currentTarget.dataset.new; save(); screens.settings(); });
    on("#rem", "change", e => { st.reminder = e.target.value; save(); });
    on("[data-pause]", "click", e => { S.pausedUntil = Date.now() + (+e.currentTarget.dataset.pause) * DAY; save(); screens.settings(); });
    on("#unpause", "click", () => { S.pausedUntil = 0; save(); screens.settings(); });
    on("#exp", "click", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
      a.download = "duse-zaloha-" + todayKey() + ".json"; a.click();
    });
    on("#imp", "click", () => $app.querySelector("#impFile").click());
    on("#impFile", "change", e => {
      const f = e.target.files[0]; if (!f) return;
      f.text().then(txt => { const d = JSON.parse(txt); if (!d || typeof d.xp !== "number") throw new Error(); localStorage.setItem(KEY, txt); S = load(); toast("Záloha nahrána"); go("game"); })
        .catch(() => toast("Tohle není platná záloha"));
    });
    on("#reset", "click", () => { if (confirm("Opravdu smazat všechen progres? Nejde to vrátit.")) { localStorage.removeItem(KEY); S = load(); go("game"); } });
  };

  // ---------- Offline ----------
  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

  window.__duse = { get state() { return S; }, go, get game() { return game; }, nextStep, riddleState };
  go("game");
})();
