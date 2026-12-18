/* Repertoár jazykových hádanek. Každá mise používá jen 1–2 z nich (viz maps.js, objekt s vlastností puzzle).
   Hádanka dostane ctx z app.js: root, ep, pool(k, filtr), all, esc, shuffle, speak, buzz, norm, coreEn, makeError, score, win(). */
(function () {
  "use strict";
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const alpha = (w, ctx, min = 3, max = 10) => { const c = ctx.coreEn(w); return /^[a-z]+$/i.test(c) && c.length >= min && c.length <= max; };
  const hasGap = (w, ctx) => new RegExp("\\b" + ctx.coreEn(w) + "\\b", "i").test(w.ex || "");
  const gapped = (w, ctx) => (w.ex || "").replace(new RegExp("\\b" + ctx.coreEn(w) + "\\b", "i"), "____");
  const fitsEp = (bank, ep) => { const b = bank.filter(x => (x.ep || 1) <= ep); const cur = b.filter(x => (x.ep || 1) === ep); return cur.length >= 3 ? cur : b; };
  const again = (ctx, label, fn) => { const o = ctx.out; o.innerHTML = `<div class="feedback">${label}</div><button class="primary big" id="pzAgain">Zkusit znovu</button>`; o.querySelector("#pzAgain").onclick = () => { o.innerHTML = ""; fn(); }; };

  // ---------- Obsah, který se nedá vyrobit ze slovníčku ----------
  const CATS = [
    { ep: 1, cs: "Pocity", en: "feelings", ok: ["happy", "sad", "angry", "afraid", "tired", "worried", "calm", "lonely", "ashamed", "guilty", "hurt", "confused", "stressed", "safe", "glad", "scared", "upset", "nervous", "bored", "excited", "jealous", "proud"] },
    { ep: 1, cs: "Jak často", en: "how often", ok: ["always", "never", "sometimes", "often", "usually", "rarely", "seldom"] },
    { ep: 1, cs: "Tělo", en: "the body", ok: ["body", "head", "heart", "hand", "hands", "eyes", "eye", "face", "back", "chest", "stomach", "legs", "leg", "arm", "arms", "shoulders", "throat"] },
    { ep: 1, cs: "Co člověk dělá", en: "verbs", ok: ["feel", "breathe", "need", "want", "cry", "sleep", "eat", "talk", "listen", "walk", "think", "laugh", "help", "work"] },
    { ep: 2, cs: "Na sezení", en: "in a session", ok: ["client", "therapist", "session", "goal", "question", "problem", "relationship", "trust", "change", "silence", "story", "memory", "answer", "feeling", "support", "progress", "appointment", "boundary", "empathy"] },
    { ep: 2, cs: "Co dělá terapeut", en: "what a therapist does", ok: ["listen", "talk", "understand", "remember", "notice", "share", "ask", "help", "support", "write", "wait"] }
  ];
  const PAIRS = [
    { ep: 1, a: ["happy", "šťastný"], b: ["sad", "smutný"] },
    { ep: 1, a: ["calm", "klidný"], b: ["stressed", "ve stresu"] },
    { ep: 1, a: ["always", "vždy"], b: ["never", "nikdy"] },
    { ep: 1, a: ["safe", "v bezpečí"], b: ["in danger", "v nebezpečí"] },
    { ep: 1, a: ["tired", "unavený"], b: ["rested", "odpočatý"] },
    { ep: 1, a: ["why?", "proč?"], b: ["because", "protože"] },
    { ep: 1, a: ["lonely", "osamělý"], b: ["together", "spolu"] },
    { ep: 2, a: ["question", "otázka"], b: ["answer", "odpověď"] },
    { ep: 2, a: ["talk", "mluvit"], b: ["listen", "poslouchat"] },
    { ep: 2, a: ["remember", "pamatovat si"], b: ["forget", "zapomenout"] },
    { ep: 2, a: ["problem", "problém"], b: ["solution", "řešení"] },
    { ep: 2, a: ["silence", "ticho"], b: ["noise", "hluk"] },
    { ep: 2, a: ["trust", "důvěra"], b: ["fear", "strach"] }
  ];
  const DIALOGS = [
    { ep: 1, line: ["I feel sad today.", "Dnes je mi smutno."], opts: [["I'm sorry. Do you want to talk?", 1], ["Great! Me too.", 0, "Tohle zní, jako bys měl radost z jeho smutku."], ["Stop it. Be happy.", 0, "Rozkaz pocit nezmění."]] },
    { ep: 1, line: ["Hello! How are you?", "Ahoj! Jak se máš?"], opts: [["I'm fine, thanks. And you?", 1], ["I am twenty.", 0, "To je odpověď na „How old are you?“"], ["Yes, I am.", 0, "Na otázku „how“ se neodpovídá ano/ne."]] },
    { ep: 1, line: ["I am tired all the time.", "Jsem pořád unavený."], opts: [["That sounds hard. Do you sleep well?", 1], ["You are lazy.", 0, "Hodnocení člověka zraní."], ["I am a table.", 0, "Nesmysl."]] },
    { ep: 1, line: ["Can I ask you a question?", "Můžu se tě na něco zeptat?"], opts: [["Yes, of course.", 1], ["It is a question.", 0, "Nereaguje na prosbu."], ["No, I am sad.", 0, "Zbytečně odmítavé."]] },
    { ep: 1, line: ["I am afraid of the dark.", "Bojím se tmy."], opts: [["Many people are. You are safe here.", 1], ["The dark is nice.", 0, "Zlehčuje strach."], ["Me afraid too dark.", 0, "Gramaticky špatně."]] },
    { ep: 1, line: ["Thank you for listening.", "Děkuju, že jsi poslouchal."], opts: [["You're welcome.", 1], ["Listen to me!", 0, "Rozkaz místo odpovědi."], ["I am listen.", 0, "Správně je „I am listening“."]] },
    { ep: 1, line: ["Why are you here?", "Proč jsi tady?"], opts: [["Because I need help.", 1], ["Yes, I am here.", 0, "Na „why“ se odpovídá „because“."], ["Here is a chair.", 0, "Mimo otázku."]] },
    { ep: 2, line: ["I don't know what to say.", "Nevím, co říct."], opts: [["That's okay. Silence is okay here.", 1], ["Say something now!", 0, "Tlak klienta zavře."], ["I don't know too.", 0, "Správně je „I don't know either“ a nepomůže."]] },
    { ep: 2, line: ["Our session is next Monday, right?", "Naše sezení je příští pondělí, že?"], opts: [["Yes, at ten o'clock.", 1], ["Monday is a day.", 0, "Neodpovídá."], ["I am Monday.", 0, "Nesmysl."]] },
    { ep: 2, line: ["I don't trust people.", "Nedůvěřuju lidem."], opts: [["Trust takes time. We can go slowly.", 1], ["You must trust me.", 0, "Důvěru nelze přikázat."], ["Me neither, haha.", 0, "Zlehčuje a stáčí rozhovor k tobě."]] },
    { ep: 2, line: ["Do you remember what I said last time?", "Pamatuješ si, co jsem minule říkal?"], opts: [["Yes. You talked about your sister.", 1], ["I remember is good.", 0, "Gramaticky špatně."], ["No. Next question.", 0, "Odbyde klienta."]] }
  ];
  const CLIENTS = [
    { ep: 1, line: ["Nobody talks to me at school.", "Ve škole se mnou nikdo nemluví."], word: "lonely", cs: "osamělý", bad: [["Just talk to them!", "rada"], ["That is not a problem.", "zlehčení"]] },
    { ep: 1, line: ["My heart is fast and I can't sleep before exams.", "Před zkouškami mi buší srdce a nemůžu spát."], word: "stressed", cs: "ve stresu", bad: [["Sleep more.", "rada"], ["Exams are easy.", "zlehčení"]] },
    { ep: 1, line: ["I said no to my mum. Now I feel bad.", "Řekl jsem mámě ne. Teď se cítím špatně."], word: "guilty", cs: "provinile", bad: [["You are a bad son.", "soud"], ["Call her now.", "rada"]] },
    { ep: 1, line: ["I don't understand what is happening.", "Nerozumím, co se děje."], word: "confused", cs: "zmatený", bad: [["It is simple.", "zlehčení"], ["Read a book about it.", "rada"]] },
    { ep: 1, line: ["He shouted at me. It still hurts.", "Křičel na mě. Pořád to bolí."], word: "hurt", cs: "zraněný", bad: [["Forget it.", "rada"], ["He was right.", "soud"]] },
    { ep: 1, line: ["I don't want anyone to see my body.", "Nechci, aby někdo viděl moje tělo."], word: "ashamed", cs: "zahanbený", bad: [["Your body is fine, stop it.", "zlehčení"], ["Go to the gym.", "rada"]] },
    { ep: 1, line: ["There is a big dog in the street. I can't go out.", "Na ulici je velký pes. Nemůžu ven."], word: "afraid", cs: "vystrašený", bad: [["Dogs are nice.", "zlehčení"], ["Buy a dog.", "rada"]] },
    { ep: 2, line: ["I tell you everything, and you listen.", "Říkám ti všechno a ty posloucháš."], word: "safe", cs: "v bezpečí", bad: [["Tell me more, fast.", "tlak"], ["Everybody listens.", "zlehčení"]] },
    { ep: 2, line: ["My father never asks how I am.", "Táta se nikdy nezeptá, jak se mám."], word: "sad", cs: "smutný", bad: [["Ask him first.", "rada"], ["Fathers are like that.", "zlehčení"]] }
  ];
  const CASES = [
    { ep: 1, fact: ["The cat is black. It is in the cellar.", "Kočka je černá. Je ve sklepě."], who: [["Tom", "I see the cat. It is white.", "Vidím kočku. Je bílá.", 1], ["Mara", "The cat is in the cellar.", "Kočka je ve sklepě.", 0], ["Elin", "The cat is black and small.", "Kočka je černá a malá.", 0]] },
    { ep: 1, fact: ["Elin is a healer. She is never angry.", "Elin je léčitelka. Nikdy se nezlobí."], who: [["Tom", "Elin is calm.", "Elin je klidná.", 0], ["Mara", "Elin is a healer.", "Elin je léčitelka.", 0], ["Bard", "Elin is always angry.", "Elin se pořád zlobí.", 1]] },
    { ep: 1, fact: ["The inn has two windows and one door.", "Hostinec má dvě okna a jedny dveře."], who: [["Tom", "The inn has one door.", "Hostinec má jedny dveře.", 0], ["Mara", "There are three windows.", "Jsou tam tři okna.", 1], ["Elin", "There are two windows.", "Jsou tam dvě okna.", 0]] },
    { ep: 2, fact: ["The session is on Monday. It takes fifty minutes.", "Sezení je v pondělí. Trvá padesát minut."], who: [["Tom", "My session is on Monday.", "Moje sezení je v pondělí.", 0], ["Ana", "The session takes two hours.", "Sezení trvá dvě hodiny.", 1], ["Elin", "We talk for fifty minutes.", "Mluvíme padesát minut.", 0]] },
    { ep: 2, fact: ["Elin works in the guild. She doesn't work at night.", "Elin pracuje v cechu. V noci nepracuje."], who: [["Mara", "Elin works at night.", "Elin pracuje v noci.", 1], ["Tom", "Elin works in the guild.", "Elin pracuje v cechu.", 0], ["Ana", "Elin sleeps at night.", "Elin v noci spí.", 0]] }
  ];

  // ---------- Hádanky ----------
  const P = {};

  P.tetris = {
    icon: "🧱", name: "Slovní tetris", trains: "vybavení a pravopis",
    how: "Shora padají kameny s písmeny. Klepej na písmena ve správném pořadí a slož anglické slovo, než kámen dopadne. Hotové slovo smaže i jednu spadlou řadu.",
    run(ctx) {
      const words = ctx.pool(10, w => alpha(w, ctx, 3, 9));
      if (words.length < 3) return ctx.none();
      const GOAL = Math.min(6, words.length), ROW = 46;
      let queue = ctx.shuffle(words), pile = [], cleared = 0, slow = false, raf = 0, cur = null;
      ctx.root.innerHTML = `<div class="tt-top"><div class="tt-clue" id="ttClue"></div><div class="tt-slots" id="ttSlots"></div></div>
        <div class="tt-well" id="ttWell"><div class="tt-pile" id="ttPile"></div></div>
        <div class="tt-bar"><span id="ttScore"></span><button class="ghost small" id="ttHint">💡 Písmeno</button><button class="ghost small" id="ttSlow">🐢 Pomaleji</button></div>`;
      const well = ctx.root.querySelector("#ttWell"), pileEl = ctx.root.querySelector("#ttPile");
      const H = () => well.clientHeight, maxRows = () => Math.max(2, Math.floor(H() / ROW) - 2);
      const drawPile = () => { pileEl.innerHTML = pile.map(w => `<div class="tt-row">${ctx.esc(ctx.coreEn(w).toUpperCase())}<small>${ctx.esc(w.cs.split(",")[0])}</small></div>`).join(""); ctx.root.querySelector("#ttScore").textContent = `Slova: ${cleared}/${GOAL}`; };
      function next() {
        if (cleared >= GOAL) return finish();
        if (pile.length >= maxRows()) { cancelAnimationFrame(raf); return again(ctx, "Studna je plná. Nic se neděje, kameny smetu.", () => { pile = []; drawPile(); next(); }); }
        const w = queue.shift(); queue.push(w);
        const word = ctx.coreEn(w).toUpperCase(), AB = "ABCDEFGHIKLMNOPRSTUWY";
        const extra = Array.from({ length: word.length > 6 ? 1 : 2 }, () => AB[Math.floor(Math.random() * AB.length)]);
        const tiles = ctx.shuffle(word.split("").concat(extra));
        cur = { w, word, got: 0, y: 0, t0: performance.now(), dur: (8000 + word.length * 1300) * (slow ? 1.7 : 1) };
        const el = document.createElement("div"); el.className = "tt-block"; el.style.setProperty("--n", tiles.length);
        el.innerHTML = tiles.map((c, i) => `<button class="tt-t" data-c="${c}" data-i="${i}">${c}</button>`).join("");
        well.appendChild(el); cur.el = el;
        ctx.root.querySelector("#ttClue").innerHTML = `Slož anglicky: <b>${ctx.esc(w.cs)}</b>`;
        ctx.root.querySelector("#ttSlots").innerHTML = word.split("").map(() => `<i></i>`).join("");
        el.querySelectorAll(".tt-t").forEach(b => b.addEventListener("click", () => tap(b)));
        raf = requestAnimationFrame(step);
      }
      function step(now) {
        if (!document.body.contains(well)) return;
        const floor = H() - (pile.length + 1) * ROW, p = Math.min(1, (now - cur.t0) / cur.dur);
        cur.y = p * floor; cur.el.style.transform = `translateY(${cur.y}px)`;
        if (p >= 1) { land(); return; }
        raf = requestAnimationFrame(step);
      }
      function tap(b) {
        if (!cur || b.disabled) return;
        if (b.dataset.c === cur.word[cur.got]) {
          b.disabled = true; b.classList.add("used");
          ctx.root.querySelectorAll("#ttSlots i")[cur.got].textContent = cur.word[cur.got];
          cur.got++;
          if (cur.got === cur.word.length) {
            cancelAnimationFrame(raf); cleared++; ctx.buzz("ok"); ctx.speak(cur.word.toLowerCase());
            cur.el.classList.add("clear"); if (pile.length) pile.shift();
            queue = queue.filter(x => x !== cur.w);
            const el = cur.el; setTimeout(() => { el.remove(); drawPile(); next(); }, 450);
          }
        } else { ctx.buzz("bad"); b.classList.add("shake"); setTimeout(() => b.classList.remove("shake"), 300); }
      }
      function land() {
        ctx.buzz("bad"); cur.el.remove(); pile.push(cur.w); drawPile(); ctx.speak(cur.word.toLowerCase()); next();
      }
      function finish() { cancelAnimationFrame(raf); ctx.win(`Složil jsi ${cleared} slov.`); }
      ctx.root.querySelector("#ttHint").onclick = () => { if (!cur) return; const b = Array.from(cur.el.querySelectorAll(".tt-t:not(.used)")).find(x => x.dataset.c === cur.word[cur.got]); if (b) b.classList.add("hint"); };
      ctx.root.querySelector("#ttSlow").onclick = (e) => { slow = !slow; e.currentTarget.classList.toggle("on", slow); if (cur) { const p = (performance.now() - cur.t0) / cur.dur; cur.dur = (8000 + cur.word.length * 1300) * (slow ? 1.7 : 1); cur.t0 = performance.now() - p * cur.dur; } };
      drawPile(); next();
    }
  };

  P.crossword = {
    icon: "✏️", name: "Křížovka", trains: "vybavení a pravopis",
    how: "Klepni na nápovědu a napiš anglické slovo. Písmena se propíšou do mřížky.",
    run(ctx) {
      const words = ctx.pool(9, w => alpha(w, ctx, 3, 9));
      if (words.length < 3) return ctx.none();
      let best = null;
      for (let t = 0; t < 30; t++) { const r = layout(ctx.shuffle(words).slice(0, 7).sort((a, b) => ctx.coreEn(b).length - ctx.coreEn(a).length)); if (!best || r.length > best.length) best = r; if (best.length >= 6) break; }
      const placed = best.slice(0, 6);
      let x0 = 99, y0 = 99, x1 = 0, y1 = 0;
      placed.forEach(p => p.cells.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
      const W = x1 - x0 + 1, Hh = y1 - y0 + 1, num = {};
      placed.sort((a, b) => a.cells[0][1] - b.cells[0][1] || a.cells[0][0] - b.cells[0][0]).forEach((p, i) => { p.n = i + 1; const k = p.cells[0].join(","); num[k] = num[k] || p.n; });
      const cellMap = {}; placed.forEach(p => p.cells.forEach(c => cellMap[c.join(",")] = true));
      let sel = 0; const done = new Set(), miss = {};
      ctx.root.innerHTML = `<div class="cw-grid" style="--w:${W}">${Array.from({ length: Hh }, (_, yy) => Array.from({ length: W }, (_, xx) => { const k = (xx + x0) + "," + (yy + y0); return cellMap[k] ? `<div class="cw-c" data-k="${k}">${num[k] ? `<sup>${num[k]}</sup>` : ""}<b></b></div>` : `<div class="cw-x"></div>`; }).join("")).join("")}</div>
        <div class="cw-clues">${placed.map((p, i) => `<button class="cw-clue" data-i="${i}"><b>${p.n}${p.dir === "h" ? "→" : "↓"}</b> ${ctx.esc(p.w.cs)} <small>(${p.word.length})</small></button>`).join("")}</div>
        <form class="ans" id="cwF"><input id="cwIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Napiš anglicky…"><button class="primary">✓</button></form>`;
      const cell = k => ctx.root.querySelector(`.cw-c[data-k="${k}"]`);
      const mark = () => { ctx.root.querySelectorAll(".cw-c").forEach(c => c.classList.remove("sel")); placed[sel].cells.forEach(c => cell(c.join(",")).classList.add("sel")); ctx.root.querySelectorAll(".cw-clue").forEach((b, i) => b.classList.toggle("on", i === sel)); };
      ctx.root.querySelectorAll(".cw-clue").forEach(b => b.onclick = () => { sel = +b.dataset.i; mark(); ctx.root.querySelector("#cwIn").focus(); });
      ctx.root.querySelectorAll(".cw-c").forEach(c => c.onclick = () => { const i = placed.findIndex((p, j) => !done.has(j) && p.cells.some(x => x.join(",") === c.dataset.k)); if (i >= 0) { sel = i; mark(); } });
      ctx.root.querySelector("#cwF").onsubmit = (e) => {
        e.preventDefault(); const inp = ctx.root.querySelector("#cwIn"), v = ctx.norm(inp.value).replace(/\s/g, ""), p = placed[sel];
        if (done.has(sel)) return;
        if (v === p.word.toLowerCase()) {
          done.add(sel); p.cells.forEach((c, i) => { const el = cell(c.join(",")); el.querySelector("b").textContent = p.word[i]; el.classList.add("ok"); });
          ctx.root.querySelectorAll(".cw-clue")[sel].classList.add("ok"); ctx.buzz("ok"); ctx.speak(p.word.toLowerCase()); inp.value = "";
          if (done.size === placed.length) return ctx.win("Křížovka je hotová.");
          sel = placed.findIndex((_, j) => !done.has(j)); mark();
        } else {
          ctx.buzz("bad"); miss[sel] = (miss[sel] || 0) + 1;
          const show = Math.min(p.word.length - 1, miss[sel]);
          for (let i = 0; i < show; i++) cell(p.cells[i].join(",")).querySelector("b").textContent = p.word[i];
          ctx.toast(miss[sel] === 1 ? "Ještě ne. Ukázal jsem první písmeno." : "Přidal jsem další písmeno.");
        }
      };
      mark();
      function layout(ws) {
        const g = {}, out = [];
        const put = (w, x, y, dir) => { const word = ctx.coreEn(w).toUpperCase(), cells = []; for (let i = 0; i < word.length; i++) { const cx = x + (dir === "h" ? i : 0), cy = y + (dir === "v" ? i : 0); g[cx + "," + cy] = word[i]; cells.push([cx, cy]); } out.push({ w, word, dir, cells }); };
        const ok = (word, x, y, dir) => {
          const dx = dir === "h" ? 1 : 0, dy = 1 - dx; let cross = 0;
          if (g[(x - dx) + "," + (y - dy)] || g[(x + dx * word.length) + "," + (y + dy * word.length)]) return false;
          for (let i = 0; i < word.length; i++) {
            const cx = x + dx * i, cy = y + dy * i, c = g[cx + "," + cy];
            if (c) { if (c !== word[i]) return false; cross++; continue; }
            if (g[(cx + dy) + "," + (cy + dx)] || g[(cx - dy) + "," + (cy - dx)]) return false;
          }
          return cross > 0;
        };
        put(ws[0], 20, 20, "h");
        for (const w of ws.slice(1)) {
          const word = ctx.coreEn(w).toUpperCase(); let done = false;
          for (const p of ctx.shuffle(out)) {
            if (done) break;
            for (let j = 0; j < p.word.length && !done; j++) for (let i = 0; i < word.length && !done; i++) {
              if (word[i] !== p.word[j]) continue;
              const dir = p.dir === "h" ? "v" : "h", [px, py] = p.cells[j], x = px - (dir === "h" ? i : 0), y = py - (dir === "v" ? i : 0);
              if (ok(word, x, y, dir)) { put(w, x, y, dir); done = true; }
            }
          }
        }
        return out;
      }
    }
  };

  P.lock = {
    icon: "🔒", name: "Zámek", trains: "vybavení a pravopis",
    how: "Hádej anglické slovo po písmenech podle české nápovědy. Každé špatné písmeno zamkne jeden zámek. Otevři 4 truhly.",
    run(ctx) {
      const words = ctx.shuffle(ctx.pool(8, w => alpha(w, ctx, 3, 10)));
      if (words.length < 3) return ctx.none();
      const GOAL = Math.min(4, words.length), LOCKS = 6; let solved = 0;
      function round() {
        const w = words.shift(); words.push(w);
        const word = ctx.coreEn(w).toUpperCase(), got = new Set(); let bad = 0;
        ctx.root.innerHTML = `<p class="center">Truhly: ${"🎁".repeat(solved)}${"▫️".repeat(GOAL - solved)}</p>
          <div class="lk-clue">Česky: <b>${ctx.esc(w.cs)}</b></div><div class="lk-ex small soft" id="lkEx"></div>
          <div class="lk-word" id="lkW"></div><div class="lk-locks" id="lkL"></div>
          <div class="lk-keys">${"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map(c => `<button class="lk-k" data-c="${c}">${c}</button>`).join("")}</div>`;
        const draw = () => {
          ctx.root.querySelector("#lkW").innerHTML = word.split("").map(c => `<i>${got.has(c) ? c : ""}</i>`).join("");
          ctx.root.querySelector("#lkL").textContent = "🔒".repeat(bad) + "🔓".repeat(LOCKS - bad);
          if (bad >= 2 && hasGap(w, ctx)) ctx.root.querySelector("#lkEx").textContent = "Ve větě: " + gapped(w, ctx);
        };
        ctx.root.querySelectorAll(".lk-k").forEach(b => b.onclick = () => {
          const c = b.dataset.c; b.disabled = true;
          if (word.includes(c)) { got.add(c); b.classList.add("ok"); ctx.buzz("ok"); } else { bad++; b.classList.add("bad"); ctx.buzz("bad"); }
          draw();
          if (word.split("").every(x => got.has(x))) {
            solved++; ctx.speak(word.toLowerCase()); words.splice(words.indexOf(w), 1);
            if (solved >= GOAL) return setTimeout(() => ctx.win("Všechny truhly jsou otevřené."), 600);
            return setTimeout(round, 900);
          }
          if (bad >= LOCKS) { word.split("").forEach(x => got.add(x)); draw(); ctx.speak(word.toLowerCase()); ctx.toast("Zámek zapadl. Slovo přijde ještě jednou."); setTimeout(round, 1800); }
        });
        draw();
      }
      round();
    }
  };

  P.chain = {
    icon: "⛓️", name: "Řetěz slov", trains: "vybavování z hlavy",
    how: "Napiš anglické slovo, které začíná posledním písmenem předchozího (sad → door). Spoj 5 článků.",
    run(ctx) {
      const dict = ctx.all.filter(w => alpha(w, ctx, 2, 14));
      const known = new Set(ctx.pool(99, () => true).map(w => w.id));
      const byCore = {}; dict.forEach(w => byCore[ctx.coreEn(w).toLowerCase()] = w);
      const GOAL = 5; let chain = [], used = new Set();
      const start = () => { const s = ctx.shuffle(dict.filter(w => known.has(w.id) && cands(last(w)).length)); return s[0] || dict[0]; };
      const last = w => ctx.coreEn(w).toLowerCase().slice(-1);
      const cands = l => dict.filter(w => ctx.coreEn(w).toLowerCase()[0] === l && !used.has(w.id));
      function add(w) { chain.push(w); used.add(w.id); }
      add(start());
      ctx.root.innerHTML = `<div class="ch-list" id="chL"></div><p id="chNeed"></p>
        <form class="ans" id="chF"><input id="chIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Anglické slovo…"><button class="primary">⛓️</button></form>
        <button class="ghost small" id="chHint">💡 Nápověda</button><div class="small soft" id="chH"></div>`;
      function draw() {
        ctx.root.querySelector("#chL").innerHTML = chain.map(w => `<span class="ch-w"><b>${ctx.esc(ctx.coreEn(w))}</b><small>${ctx.esc(w.cs.split(",")[0])}</small></span>`).join('<span class="ch-link">→</span>');
        const l = last(chain[chain.length - 1]);
        if (!cands(l).length) { const s = start(); ctx.toast(`Na písmeno ${l.toUpperCase()} zatím žádné slovo neznáš. Začínám nový článek.`); add(s); return draw(); }
        ctx.root.querySelector("#chNeed").innerHTML = `Článků: ${chain.length - 1}/${GOAL}. Další slovo začíná na <b class="big-l">${l.toUpperCase()}</b>`;
        ctx.root.querySelector("#chH").textContent = "";
      }
      ctx.root.querySelector("#chHint").onclick = () => { const l = last(chain[chain.length - 1]); const c = cands(l).sort((a, b) => known.has(b.id) - known.has(a.id)).slice(0, 3); ctx.root.querySelector("#chH").textContent = "Třeba: " + c.map(w => w.cs.split(",")[0]).join(" · "); };
      ctx.root.querySelector("#chF").onsubmit = e => {
        e.preventDefault(); const inp = ctx.root.querySelector("#chIn"), v = ctx.norm(inp.value), l = last(chain[chain.length - 1]), w = byCore[v];
        if (!v) return;
        if (v[0] !== l) { ctx.buzz("bad"); return ctx.toast(`Slovo musí začínat na ${l.toUpperCase()}.`); }
        if (!w) { ctx.buzz("bad"); return ctx.toast("To slovo ve hře zatím není. Zkus jiné."); }
        if (used.has(w.id)) { ctx.buzz("bad"); return ctx.toast("Tohle už v řetězu je."); }
        add(w); inp.value = ""; ctx.buzz("ok"); ctx.speak(ctx.coreEn(w));
        if (chain.length - 1 >= GOAL) { draw(); return ctx.win(`Řetěz má ${chain.length} slov.`); }
        draw();
      };
      draw();
    }
  };

  P.categories = {
    icon: "⏱️", name: "Kategorie", trains: "rychlé vybavení v rozhovoru",
    how: "Za 60 sekund napiš co nejvíc anglických slov k tématu. Stačí 4.",
    run(ctx) {
      const cat = pick(fitsEp(CATS, ctx.ep));
      function play() {
        const found = []; let left = 60, timer;
        ctx.root.innerHTML = `<div class="kt-head"><b>${ctx.esc(cat.cs)}</b> <span class="soft">(${ctx.esc(cat.en)})</span><span class="kt-time" id="ktT">60</span></div>
          <form class="ans" id="ktF"><input id="ktIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Anglické slovo…"><button class="primary">+</button></form>
          <div class="ws-list" id="ktL"></div>`;
        const inp = ctx.root.querySelector("#ktIn"); setTimeout(() => inp.focus(), 100);
        timer = setInterval(() => { if (!document.body.contains(inp)) return clearInterval(timer); left--; ctx.root.querySelector("#ktT").textContent = left; if (left <= 0) end(); }, 1000);
        ctx.root.querySelector("#ktF").onsubmit = e => {
          e.preventDefault(); const v = ctx.norm(inp.value); inp.value = "";
          if (!v) return;
          if (found.includes(v)) return ctx.toast("To už máš.");
          if (cat.ok.includes(v)) { found.push(v); ctx.buzz("ok"); ctx.root.querySelector("#ktL").innerHTML = found.map(f => `<span class="ws-w ok"><b>${ctx.esc(f)}</b></span>`).join(""); }
          else { ctx.buzz("bad"); ctx.toast("To do téhle kategorie nepočítám."); }
        };
        function end() {
          clearInterval(timer);
          const missed = cat.ok.filter(x => !found.includes(x)).slice(0, 8);
          const tip = `<p class="small soft">Další slova: ${missed.map(x => { const w = ctx.all.find(y => ctx.coreEn(y).toLowerCase() === x); return ctx.esc(x) + (w ? ` (${ctx.esc(w.cs.split(",")[0])})` : ""); }).join(", ")}</p>`;
          ctx.root.querySelector("#ktF").remove();
          ctx.root.insertAdjacentHTML("beforeend", tip);
          if (found.length >= 4) ctx.win(`${found.length} slov za minutu.`); else again(ctx, `Máš ${found.length} z potřebných 4. Podívej se na seznam a zkus to znovu.`, play);
        }
      }
      play();
    }
  };

  P.broken = {
    icon: "📜", name: "Rozbitý svitek", trains: "gramatika (am/is/are, a/an, do/does)",
    how: "V každé větě je jedna chyba. Klepni na špatné slovo a napiš ho správně.",
    run(ctx) {
      const items = ctx.shuffle(ctx.pool(12, w => !!ctx.makeError(w.ex || ""))).slice(0, 4).map(w => ({ w, e: ctx.makeError(w.ex) }));
      if (items.length < 2) return ctx.none();
      let k = 0;
      function show() {
        const { w, e } = items[k]; let miss = 0;
        ctx.root.innerHTML = `<p class="soft small">Věta ${k + 1}/${items.length}</p>
          <div class="br-s">${e.tokens.map((t, i) => `<button class="br-t" data-i="${i}">${ctx.esc(t)}</button>`).join(" ")}</div>
          <div id="brFix"></div>`;
        ctx.root.querySelectorAll(".br-t").forEach(b => b.onclick = () => {
          if (+b.dataset.i !== e.i) { ctx.buzz("bad"); miss++; b.classList.add("shake"); setTimeout(() => b.classList.remove("shake"), 300); if (miss >= 2) ctx.root.querySelector(`.br-t[data-i="${e.i}"]`).classList.add("hint"); return; }
          b.classList.add("sel");
          ctx.root.querySelector("#brFix").innerHTML = `<form class="ans" id="brF"><input id="brIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Správně je…"><button class="primary">✓</button></form>`;
          const inp = ctx.root.querySelector("#brIn"); inp.focus();
          ctx.root.querySelector("#brF").onsubmit = ev => {
            ev.preventDefault();
            if (ctx.norm(inp.value) === ctx.norm(e.good)) {
              ctx.buzz("ok"); b.textContent = e.good + e.rest; b.classList.add("ok");
              ctx.root.querySelector("#brFix").innerHTML = `<p class="small">${ctx.esc(w.exCs || "")}</p>`; ctx.speak(w.ex);
              k++; setTimeout(() => k >= items.length ? ctx.win("Svitek je opravený.") : show(), 1400);
            } else { ctx.buzz("bad"); ctx.toast("Ještě ne. Začíná na „" + e.good[0] + "“."); }
          };
        });
      }
      show();
    }
  };

  P.train = {
    icon: "🚂", name: "Slovní vlak", trains: "slovosled",
    how: "Seřaď vagony se slovy do správné věty podle českého překladu.",
    run(ctx) {
      const items = ctx.shuffle(ctx.pool(12, w => w.ex && w.ex.split(" ").length >= 3 && w.ex.split(" ").length <= 8)).slice(0, 4);
      if (items.length < 2) return ctx.none();
      let k = 0;
      function show() {
        const w = items[k], toks = w.ex.split(" "), order = ctx.shuffle(toks.map((t, i) => i)); let pos = 0;
        ctx.root.innerHTML = `<p class="soft small">Vlak ${k + 1}/${items.length}</p><p><b>${ctx.esc(w.exCs || "")}</b></p>
          <div class="tr-track" id="trT">🚂</div><div class="tiles">${order.map(i => `<button class="tile" data-i="${i}">${ctx.esc(toks[i])}</button>`).join("")}</div>`;
        ctx.root.querySelectorAll(".tile").forEach(b => b.onclick = () => {
          const i = +b.dataset.i;
          if (ctx.norm(toks[i]) !== ctx.norm(toks[pos])) { ctx.buzz("bad"); b.classList.add("shake"); setTimeout(() => b.classList.remove("shake"), 300); return; }
          b.remove(); pos++; ctx.root.querySelector("#trT").insertAdjacentHTML("beforeend", `<span class="tr-w">${ctx.esc(toks[i])}</span>`);
          if (pos === toks.length) { ctx.buzz("ok"); ctx.speak(w.ex); k++; setTimeout(() => k >= items.length ? ctx.win("Všechny vlaky odjely.") : show(), 1300); }
        });
      }
      show();
    }
  };

  P.dialog = {
    icon: "💬", name: "Dialog", trains: "použití v rozhovoru",
    how: "Postava něco řekne. Vyber odpověď, která se hodí.",
    run(ctx) {
      const items = ctx.shuffle(fitsEp(DIALOGS, ctx.ep)).slice(0, 4); let k = 0, good = 0;
      function show() {
        const d = items[k], opts = ctx.shuffle(d.opts);
        ctx.root.innerHTML = `<p class="soft small">Rozhovor ${k + 1}/${items.length}</p>
          <div class="dg-line"><b>${ctx.esc(d.line[0])}</b><button class="ghost small" id="dgCs">CZ</button><div class="small soft" id="dgT" hidden>${ctx.esc(d.line[1])}</div></div>
          <div class="dg-opts">${opts.map((o, i) => `<button class="choice" data-i="${i}">${ctx.esc(o[0])}</button>`).join("")}</div><div id="dgOut"></div>`;
        ctx.speak(d.line[0]);
        ctx.root.querySelector("#dgCs").onclick = () => ctx.root.querySelector("#dgT").hidden = false;
        ctx.root.querySelectorAll(".choice").forEach(b => b.onclick = () => {
          const o = opts[+b.dataset.i];
          if (o[1]) { b.classList.add("ok"); ctx.buzz("ok"); ctx.speak(o[0]); good++; k++; ctx.root.querySelectorAll(".choice").forEach(x => x.disabled = true); setTimeout(() => k >= items.length ? ctx.win("Rozhovor se povedl.") : show(), 1300); }
          else { b.classList.add("bad"); b.disabled = true; ctx.buzz("bad"); ctx.root.querySelector("#dgOut").innerHTML = `<p class="small">💡 ${ctx.esc(o[2] || "Tohle se nehodí.")}</p>`; }
        });
      }
      show();
    }
  };

  P.backtr = {
    icon: "🔁", name: "Překlad zpátky", trains: "mluvení a psaní celých vět",
    how: "Uvidíš českou větu, kterou znáš ze slovníčku. Napiš ji anglicky.",
    run(ctx) {
      const items = ctx.shuffle(ctx.pool(10, w => w.ex && w.exCs && w.ex.split(" ").length <= 7)).slice(0, 3);
      if (items.length < 2) return ctx.none();
      let k = 0, tries = 0;
      function show() {
        const w = items[k];
        ctx.root.innerHTML = `<p class="soft small">Věta ${k + 1}/${items.length}</p><p class="bt-cs"><b>${ctx.esc(w.exCs)}</b></p>
          <form class="ans" id="btF"><input id="btIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send" placeholder="Anglicky…"><button class="primary">✓</button></form>
          <button class="ghost small" id="btH">🧩 Kousky věty</button><div class="small soft" id="btHint"></div><div id="btOut"></div>`;
        ctx.root.querySelector("#btH").onclick = () => ctx.root.querySelector("#btHint").textContent = ctx.shuffle(w.ex.replace(/[.?!]/g, "").split(" ")).join(" · ");
        ctx.root.querySelector("#btF").onsubmit = e => {
          e.preventDefault(); const v = ctx.root.querySelector("#btIn").value, s = ctx.score(v, w.ex);
          if (s >= 0.8 || tries >= 1) {
            ctx.buzz(s >= 0.8 ? "ok" : "bad"); ctx.speak(w.ex);
            ctx.root.querySelector("#btOut").innerHTML = `<div class="feedback ${s >= 0.8 ? "ok" : ""}">${s >= 0.8 ? "Výborně!" : "Takhle to zní:"} <b>${ctx.esc(w.ex)}</b></div>`;
            if (s < 0.8) items.push(w);
            tries = 0; k++; setTimeout(() => k >= items.length ? ctx.win("Přeložil jsi to zpátky.") : show(), 1800);
          } else { tries++; ctx.buzz("bad"); ctx.root.querySelector("#btOut").innerHTML = `<p class="small">Skoro (${Math.round(s * 100)} %). Zkus to ještě jednou, nebo si vezmi kousky.</p>`; }
        };
      }
      show();
    }
  };

  P.hunter = {
    icon: "🏹", name: "Lovec slov", trains: "rychlé rozpoznání",
    how: "Slova letí místností. Chytej jen ta, která patří k zadání. Chyť 6.",
    run(ctx) {
      const cat = pick(fitsEp(CATS, ctx.ep)), others = CATS.filter(c => c !== cat).flatMap(c => c.ok).filter(x => !cat.ok.includes(x));
      const GOAL = 6; let got = 0, timer;
      ctx.root.innerHTML = `<p>Chytej jen: <b>${ctx.esc(cat.cs)}</b> <span class="soft">(${ctx.esc(cat.en)})</span> · <span id="hnC">0/${GOAL}</span></p><div class="hn-field" id="hnF"></div>`;
      const field = ctx.root.querySelector("#hnF");
      function spawn() {
        if (!document.body.contains(field)) return clearInterval(timer);
        const good = Math.random() < 0.5, word = good ? pick(cat.ok) : pick(others);
        const b = document.createElement("button"); b.className = "hn-w"; b.textContent = word;
        b.style.top = (5 + Math.random() * 78) + "%"; b.style.animationDuration = (6 + Math.random() * 3) + "s";
        if (Math.random() < 0.5) b.classList.add("rtl");
        b.onclick = () => {
          if (good) { got++; ctx.buzz("ok"); ctx.speak(word); b.classList.add("pop"); ctx.root.querySelector("#hnC").textContent = `${got}/${GOAL}`; setTimeout(() => b.remove(), 250); if (got >= GOAL) { clearInterval(timer); field.querySelectorAll(".hn-w").forEach(x => x.remove()); ctx.win("Lov se vydařil."); } }
          else { ctx.buzz("bad"); b.classList.add("bad"); const w = ctx.all.find(y => ctx.coreEn(y).toLowerCase() === word); ctx.toast(`„${word}“${w ? " = " + w.cs.split(",")[0] : ""} k tomu nepatří.`); setTimeout(() => b.remove(), 300); }
        };
        b.addEventListener("animationend", () => b.remove());
        field.appendChild(b);
      }
      spawn(); timer = setInterval(spawn, 1300);
    }
  };

  P.truefalse = {
    icon: "⚖️", name: "Pravda, nebo ne?", trains: "rychlé rozpoznání významu",
    how: "Patří anglické slovo nebo věta k českému překladu? Odpověz Pravda/Nepravda. Stačí 6 z 8.",
    run(ctx) {
      const pool = ctx.pool(14, w => !!w.cs);
      if (pool.length < 4) return ctx.none();
      function play() {
        const items = ctx.shuffle(pool).slice(0, 8).map((w, i) => { const truth = Math.random() < 0.5, other = pick(pool.filter(x => x !== w)), sent = i % 3 === 2 && w.ex && w.exCs && other.exCs; return { en: sent ? w.ex : ctx.coreEn(w), cs: truth ? (sent ? w.exCs : w.cs) : (sent ? other.exCs : other.cs), truth, right: sent ? w.exCs : w.cs }; });
        let k = 0, good = 0;
        function show() {
          const it = items[k];
          ctx.root.innerHTML = `<p class="soft small">${k + 1}/8 · správně ${good}</p><div class="tf-card"><b>${ctx.esc(it.en)}</b><span>=</span><i>${ctx.esc(it.cs)}</i></div>
            <div class="two"><button class="good" id="tfY">✓ Pravda</button><button class="bad" id="tfN">✗ Nepravda</button></div><div id="tfOut"></div>`;
          const ans = (yes) => {
            const ok = yes === it.truth; if (ok) good++; ctx.buzz(ok ? "ok" : "bad");
            ctx.root.querySelector("#tfOut").innerHTML = `<p class="small">${ok ? "✓" : "✗"} ${ctx.esc(it.en)} = ${ctx.esc(it.right)}</p>`;
            ctx.root.querySelectorAll(".two button").forEach(b => b.disabled = true);
            k++; setTimeout(() => { if (k < items.length) return show(); if (good >= 6) ctx.win(`${good} z 8 správně.`); else again(ctx, `${good} z 8. Potřebuješ 6.`, play); }, ok ? 700 : 1500);
          };
          ctx.root.querySelector("#tfY").onclick = () => ans(true); ctx.root.querySelector("#tfN").onclick = () => ans(false);
        }
        show();
      }
      play();
    }
  };

  P.opposites = {
    icon: "☯️", name: "Opaky", trains: "síť slov, ne jen překlady",
    how: "Spoj slovo vlevo s jeho opakem vpravo.",
    run(ctx) {
      const items = ctx.shuffle(fitsEp(PAIRS, ctx.ep)).slice(0, 5), right = ctx.shuffle(items.map((p, i) => i)); let selL = null; const done = new Set();
      ctx.root.innerHTML = `<div class="op-cols"><div>${items.map((p, i) => `<button class="choice op-l" data-i="${i}"><b>${ctx.esc(p.a[0])}</b><small>${ctx.esc(p.a[1])}</small></button>`).join("")}</div>
        <div>${right.map(i => `<button class="choice op-r" data-i="${i}"><b>${ctx.esc(items[i].b[0])}</b><small>${ctx.esc(items[i].b[1])}</small></button>`).join("")}</div></div>`;
      ctx.root.querySelectorAll(".op-l").forEach(b => b.onclick = () => { if (done.has(+b.dataset.i)) return; ctx.root.querySelectorAll(".op-l").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); selL = +b.dataset.i; ctx.speak(items[selL].a[0]); });
      ctx.root.querySelectorAll(".op-r").forEach(b => b.onclick = () => {
        if (selL == null || done.has(+b.dataset.i)) return;
        if (+b.dataset.i === selL) { done.add(selL); ctx.buzz("ok"); ctx.speak(items[selL].b[0]); b.classList.add("ok"); ctx.root.querySelector(`.op-l[data-i="${selL}"]`).classList.add("ok"); selL = null; if (done.size === items.length) ctx.win("Všechny opaky spojené."); }
        else { ctx.buzz("bad"); b.classList.add("shake"); setTimeout(() => b.classList.remove("shake"), 300); }
      });
    }
  };

  P.client = {
    icon: "🛋️", name: "Sezení s klientem", trains: "reflexe pocitů v terapii",
    how: "Klient něco řekne. Vyber reflexi (pojmenování pocitu), ne radu ani soud. Pak doplň slovo pocitu.",
    run(ctx) {
      const items = ctx.shuffle(fitsEp(CLIENTS, ctx.ep)).slice(0, 4); let k = 0;
      function show() {
        const c = items[k], refl = `You feel ${c.word}.`, opts = ctx.shuffle([[refl, 1], ...c.bad.map(b => [b[0], 0, b[1]])]);
        ctx.root.innerHTML = `<p class="soft small">Klient ${k + 1}/${items.length}</p>
          <div class="dg-line"><b>„${ctx.esc(c.line[0])}“</b><button class="ghost small" id="clCs">CZ</button><div class="small soft" id="clT" hidden>${ctx.esc(c.line[1])}</div></div>
          <div class="dg-opts">${opts.map((o, i) => `<button class="choice" data-i="${i}">${ctx.esc(o[1] ? "You feel …" : o[0])}</button>`).join("")}</div><div id="clOut"></div>`;
        ctx.speak(c.line[0]);
        ctx.root.querySelector("#clCs").onclick = () => ctx.root.querySelector("#clT").hidden = false;
        ctx.root.querySelectorAll(".choice").forEach(b => b.onclick = () => {
          const o = opts[+b.dataset.i];
          if (!o[1]) { b.classList.add("bad"); b.disabled = true; ctx.buzz("bad"); ctx.root.querySelector("#clOut").innerHTML = `<p class="small">💡 To je ${ctx.esc(o[2])}. Reflexe nejdřív pojmenuje, co klient cítí.</p>`; return; }
          ctx.buzz("ok"); ctx.root.querySelectorAll(".choice").forEach(x => x.disabled = true); b.classList.add("ok");
          ctx.root.querySelector("#clOut").innerHTML = `<p>Doplň pocit (${ctx.esc(c.cs)}):</p><form class="ans" id="clF"><span class="cl-pre">You feel</span><input id="clIn" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send"><button class="primary">✓</button></form>`;
          const inp = ctx.root.querySelector("#clIn"); inp.focus(); let miss = 0;
          ctx.root.querySelector("#clF").onsubmit = e => {
            e.preventDefault();
            if (ctx.norm(inp.value) === c.word) { ctx.buzz("ok"); ctx.speak(refl); k++; ctx.root.querySelector("#clOut").innerHTML = `<div class="feedback ok">${ctx.esc(refl)}</div>`; setTimeout(() => k >= items.length ? ctx.win("Klienti se cítili slyšeni.") : show(), 1500); }
            else { miss++; ctx.buzz("bad"); ctx.toast(miss === 1 ? `Začíná na „${c.word[0]}“.` : `Správně: ${c.word}`); if (miss > 1) inp.value = c.word; }
          };
        });
      }
      show();
    }
  };

  P.diary = {
    icon: "📔", name: "Deník", trains: "slova v kontextu věty",
    how: "Ve stránce z deníku chybí slova. Doplň je podle českého překladu.",
    run(ctx) {
      const items = ctx.shuffle(ctx.pool(10, w => hasGap(w, ctx) && w.exCs)).slice(0, 4);
      if (items.length < 2) return ctx.none();
      const miss = {};
      ctx.root.innerHTML = `<div class="di-page"><p class="di-date">Dear diary,</p>${items.map((w, i) => { const parts = gapped(w, ctx).split("____"); return `<p class="di-l">${ctx.esc(parts[0])}<input class="di-in" data-i="${i}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" size="${ctx.coreEn(w).length + 1}">${ctx.esc(parts[1] || "")}<small>${ctx.esc(w.exCs)}</small></p>`; }).join("")}</div>
        <button class="primary big" id="diChk">Zkontrolovat</button>`;
      ctx.root.querySelector("#diChk").onclick = () => {
        let all = true;
        ctx.root.querySelectorAll(".di-in").forEach(inp => {
          const w = items[+inp.dataset.i], ok = ctx.norm(inp.value) === ctx.coreEn(w).toLowerCase();
          inp.classList.toggle("ok", ok); inp.classList.toggle("bad", !ok); if (ok) inp.disabled = true;
          if (!ok) { all = false; miss[inp.dataset.i] = (miss[inp.dataset.i] || 0) + 1; inp.placeholder = ctx.coreEn(w).slice(0, miss[inp.dataset.i]) + "…"; }
        });
        ctx.buzz(all ? "ok" : "bad");
        if (all) { ctx.speak(items.map(w => w.ex).join(" ")); ctx.win("Stránka deníku je celá."); } else ctx.toast("Některá slova ještě nesedí. Nápověda je v políčku.");
      };
    }
  };

  P.detective = {
    icon: "🔎", name: "Detektiv", trains: "porozumění čtenému",
    how: "Přečti si fakt a výpovědi. Kdo lže? Vyřeš 2 případy.",
    run(ctx) {
      const items = ctx.shuffle(fitsEp(CASES, ctx.ep)).slice(0, 2); let k = 0;
      function show() {
        const c = items[k];
        ctx.root.innerHTML = `<p class="soft small">Případ ${k + 1}/${items.length}</p>
          <div class="dt-fact">📌 <b>${ctx.esc(c.fact[0])}</b><button class="ghost small dt-cs">CZ</button><small hidden>${ctx.esc(c.fact[1])}</small></div>
          ${c.who.map((w, i) => `<button class="choice dt-w" data-i="${i}"><b>${ctx.esc(w[0])}:</b> „${ctx.esc(w[1])}“<small hidden>${ctx.esc(w[2])}</small></button>`).join("")}
          <p class="small soft">Klepni na toho, kdo lže. Tlačítko CZ ukáže překlad.</p><div id="dtOut"></div>`;
        ctx.root.querySelector(".dt-cs").onclick = () => ctx.root.querySelectorAll(".dt-fact small, .dt-w small").forEach(s => s.hidden = false);
        ctx.root.querySelectorAll(".dt-w").forEach(b => b.onclick = () => {
          const w = c.who[+b.dataset.i];
          if (w[3]) { b.classList.add("ok"); ctx.buzz("ok"); ctx.speak(w[1]); k++; ctx.root.querySelector("#dtOut").innerHTML = `<div class="feedback ok">Ano! ${ctx.esc(w[0])} lže: ${ctx.esc(w[2])}</div>`; setTimeout(() => k >= items.length ? ctx.win("Detektiv vyřešil všechny případy.") : show(), 1800); }
          else { b.classList.add("bad"); b.disabled = true; ctx.buzz("bad"); ctx.root.querySelector("#dtOut").innerHTML = `<p class="small">${ctx.esc(w[0])} mluví pravdu (${ctx.esc(w[2])}). Porovnej s faktem.</p>`; }
        });
      }
      show();
    }
  };

  // Pexeso a osmisměrka jsou v app.js; tady jen popisky pro zadání a sbírku.
  P.words = { icon: "🧩", name: "Osmisměrka", trains: "rozpoznání a pravopis", how: "Najdi schovaná anglická slova. Hledej všemi směry. Klepni na první a poslední písmeno." };
  P.pairs = { icon: "🃏", name: "Pexeso", trains: "rozpoznání", how: "Najdi dvojice: anglické slovo a jeho český význam." };

  window.PUZZLES = P;
  window.PUZZLE_BANKS = { CATS, PAIRS, DIALOGS, CLIENTS, CASES };
  window.PUZZLE_ORDER = ["tetris", "crossword", "words", "pairs", "lock", "chain", "categories", "broken", "train", "dialog", "backtr", "client", "diary", "hunter", "truefalse", "opposites", "detective"];
})();
