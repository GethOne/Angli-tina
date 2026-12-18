/* Grafika v3: postavy 16×24 (skládané z částí a přebarvené), dlaždice malované kódem, budovy, mapa světa.
   Vše vlastní, inspirované stylem 16bitových RPG. */
(function () {
  "use strict";
  const T = 16;

  // ---------- Postavy ----------
  const HEAD = {
    down: [
      "......oooo......",
      "....oohhhhoo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..ohhHhhhhHhho..",
      "..ohHhhHHhhHho..",
      "..oHsHssssHsHo..",
      "..osssssssssso..",
      "..ossewsswesso..",
      "..osseesseesso..",
      "...osssSSssso...",
      "....oossssoo...."
    ],
    up: [
      "......oooo......",
      "....oohhhhoo....",
      "...ohhhhhhhho...",
      "..ohhhhhhhhhho..",
      "..ohhHhhhhHhho..",
      "..ohHhhHHhhHho..",
      "..ohHhhhhhhHho..",
      "..ohhhhhhhhhho..",
      "..oHhhhhhhhhHo..",
      "..oHHhhhhhhHHo..",
      "...oHHHHHHHHo...",
      "....oossssoo...."
    ],
    side: [
      ".....oooo.......",
      "...oohhhhoo.....",
      "..ohhhhhhhho....",
      ".ohhhhhhhhhho...",
      ".ohhhhhhhHhho...",
      ".ohhhhhhHssHo...",
      ".ohhhhhHsssso...",
      ".ohhhhhssssso...",
      ".oHhhhhssewso...",
      "..oHhhsssesso...",
      "...oHssssSso....",
      "....ossssoo....."
    ]
  };
  const BODY = {
    tunic: {
      down: [
        "....ocCssCco....",
        "...occcllccco...",
        "..oCoccllccoCo..",
        "..oCoccllccoCo..",
        "..osoBBggBBoso..",
        "...occcccccco...",
        "...oCCCooCCCo..."
      ],
      up: [
        "....occcccco....",
        "...occcccccco...",
        "..oCoccccccoCo..",
        "..oCoccccccoCo..",
        "..osoBBBBBBoso..",
        "...occcccccco...",
        "...oCCCooCCCo..."
      ],
      side: [
        ".....occsco.....",
        "....occcccco....",
        "....occCCcco....",
        "....occCCcco....",
        "....oBBsSBBo....",
        "....occcccco....",
        "....oCCCCCCo...."
      ]
    }
  };
  const LEGS = {
    down: [[
      "....oppooppo....",
      "....oppooppo....",
      "....oPpooPpo....",
      "...obbboobbbo...",
      "...oooo..oooo..."
    ], [
      "....oppooppo....",
      "....oppooPpo....",
      "...obbbooPpo....",
      "...ooooobbbo....",
      "........oooo...."
    ], [
      "....oppooppo....",
      "....oPpooppo....",
      "....oPpoobbbo...",
      "....obbbooooo...",
      "....oooo........"
    ]],
    side: [[
      ".....oppPo......",
      ".....oppPo......",
      ".....opPPo......",
      ".....obbbbo.....",
      ".....oooooo....."
    ], [
      "....oppopPo.....",
      "...oppo.oPpo....",
      "..oppo...oPpo...",
      ".obbbo...obbbo..",
      ".oooo....oooo..."
    ]]
  };
  LEGS.up = LEGS.down;
  const ROBE = [
    "....ocCssCco....",
    "...occcllccco...",
    "..oCoccllccoCo..",
    "..oCoccllccoCo..",
    "..osoccllccoso..",
    "...occcllccco...",
    "...occcllccco...",
    "..occcllllccco..",
    "..occccllcccco..",
    "..oCccccccccCo..",
    "..oCCCCCCCCCCo..",
    "...oooooooooo..."
  ];

  const LOOKS = {
    hero: { h: "#7a4a2e", H: "#4e2c1a", s: "#f4c9a0", S: "#d89a74", e: "#1a1530", w: "#ffffff", c: "#3a9a8e", C: "#246a62", l: "#7fd0c4", p: "#3b3a70", P: "#262650", b: "#6a4024", B: "#5a3418", g: "#f2c46d", o: "#140f22" },
    mara: { h: "#c8562a", H: "#8a3418", s: "#f4c9a0", S: "#d89a74", e: "#1a1530", w: "#ffffff", c: "#5a8a3a", C: "#3a6a24", l: "#efe4c8", p: "#6a4a30", P: "#4a3020", b: "#4a3020", B: "#efe4c8", g: "#efe4c8", o: "#140f22" },
    elin: { h: "#d8dcec", H: "#9aa0bc", s: "#f4d2b0", S: "#d8a888", e: "#2a3a6a", w: "#ffffff", c: "#eef0fa", C: "#9aa6d8", l: "#5a6ac8", p: "#9aa6d8", P: "#6a76b8", b: "#6a76b8", B: "#5a6ac8", g: "#f2c46d", o: "#140f22", robe: true },
    guard: { h: "#9aa0b0", H: "#5a6070", s: "#f0c49c", S: "#d0946c", e: "#1a1530", w: "#ffffff", c: "#5a6aa8", C: "#3a4680", l: "#b8c0d8", p: "#4a4a5a", P: "#2a2a3a", b: "#3a2a20", B: "#8a6a3a", g: "#f2c46d", o: "#140f22" },
    tom: { h: "#e8c050", H: "#b08a30", s: "#f6d0aa", S: "#d8a07a", e: "#1a1530", w: "#ffffff", c: "#d86a4a", C: "#a04a30", l: "#f8b090", p: "#5a4a8a", P: "#3a2a6a", b: "#5a3a20", B: "#3a2a20", g: "#f2c46d", o: "#140f22" },
    oldman: { h: "#e8e8f0", H: "#a8a8b8", s: "#e8b890", S: "#c08860", e: "#1a1530", w: "#ffffff", c: "#7a5a8a", C: "#5a3a6a", l: "#b89ac8", p: "#5a4a40", P: "#3a2a20", b: "#3a2a20", B: "#3a2a20", g: "#f2c46d", o: "#140f22", robe: true },
    smith: { h: "#2a2a2a", H: "#141414", s: "#d8a070", S: "#b07848", e: "#1a1530", w: "#ffffff", c: "#8a5a3a", C: "#5a3a20", l: "#c89a6a", p: "#3a3a4a", P: "#22222e", b: "#2a1a10", B: "#2a1a10", g: "#c0c0c8", o: "#140f22" },
    villager: { h: "#5a3a2a", H: "#3a2418", s: "#f0c49c", S: "#d0946c", e: "#1a1530", w: "#ffffff", c: "#c8a050", C: "#8a6a30", l: "#efd890", p: "#5a5a3a", P: "#3a3a24", b: "#3a2a20", B: "#5a3418", g: "#f2c46d", o: "#140f22" }
  };

  const charCache = {};
  function paintRows(x, rows, y0, look, flip) {
    rows.forEach((r, j) => {
      for (let i = 0; i < 16; i++) {
        const ch = r[i]; if (ch === "." || !look[ch]) continue;
        x.fillStyle = look[ch]; x.fillRect(flip ? 15 - i : i, y0 + j, 1, 1);
      }
    });
  }
  /* dir: down | up | left | right, frame 0..3 (0,2 = stoj, 1 a 3 = krok) */
  function charSprite(lookName, dir, frame) {
    const key = lookName + dir + (frame || 0);
    if (charCache[key]) return charCache[key];
    const look = LOOKS[lookName] || LOOKS.villager;
    const c = document.createElement("canvas"); c.width = 16; c.height = 24;
    const x = c.getContext("2d");
    const d = dir === "left" || dir === "right" ? "side" : dir, flip = dir === "left";
    paintRows(x, HEAD[d], 0, look, flip);
    if (look.robe && d === "down") paintRows(x, ROBE, 12, look, flip);
    else {
      paintRows(x, BODY.tunic[d], 12, look, flip);
      const f = frame || 0;
      const legs = d === "side" ? LEGS.side[f % 2] : LEGS[d][f === 1 ? 1 : f === 3 ? 2 : 0];
      paintRows(x, legs, 19, look, flip);
    }
    return (charCache[key] = c);
  }

  // ---------- Pomocné ----------
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
    return "#" + c.map(v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)))).map(v => v.toString(16).padStart(2, "0")).join("");
  }
  function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + (s || 0) * 1442695041) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function rngAt(x, y, s) { let a = Math.floor(hash(x, y, s) * 4294967296) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Malé pixelové písmo 3×5 na cedule
  const FONT = { I: "111010010010111", N: "101111111111101", A: "010101111101101", G: "111100101101111", U: "101101101101111", L: "100100100100111", D: "110101101101110", S: "111100111001111", H: "101101111101101", O: "111101101101111", P: "111101111100100", T: "111010010010010", E: "111100111100111", R: "110101110101101", M: "101111111101101", C: "111100100100111", K: "101110100110101", W: "101101111111101", B: "110101110101110", F: "111100111100100", Y: "101101010010010", V: "101101101101010", " ": "000000000000000" };
  function pixText(g, txt, x, y, col) {
    g.fillStyle = col;
    [...txt].forEach((ch, k) => { const f = FONT[ch] || FONT[" "]; for (let i = 0; i < 15; i++) if (f[i] === "1") g.fillRect(x + k * 4 + (i % 3), y + Math.floor(i / 3), 1, 1); });
  }

  // ---------- Dlaždice ----------
  const GRASS = ["#5aa83c", "#4f9a34", "#6cba4a", "#3e8030", "#86cc5c"];
  function grass(g, X, Y, r, flowers) {
    g.fillStyle = GRASS[0]; g.fillRect(X, Y, T, T);
    for (let i = 0; i < 22; i++) { g.fillStyle = r() < 0.55 ? GRASS[1] : GRASS[2]; g.fillRect(X + Math.floor(r() * 16), Y + Math.floor(r() * 16), 1, 1); }
    for (let i = 0; i < 3; i++) { const x = X + Math.floor(r() * 14), y = Y + 2 + Math.floor(r() * 12); g.fillStyle = GRASS[3]; g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillStyle = GRASS[4]; g.fillRect(x + 1, y - 1, 1, 2); }
    if (flowers) for (let i = 0; i < 3; i++) { const x = X + 2 + Math.floor(r() * 12), y = Y + 2 + Math.floor(r() * 12); g.fillStyle = ["#fff2a0", "#ff9ab8", "#ffffff", "#a8c8ff"][Math.floor(r() * 4)]; g.fillRect(x, y, 1, 1); g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x, y - 1, 1, 1); g.fillRect(x, y + 1, 1, 1); g.fillStyle = "#f2c46d"; g.fillRect(x, y, 1, 1); }
  }
  function cobble(g, X, Y, r, wx, wy) {
    g.fillStyle = "#5e5a66"; g.fillRect(X, Y, T, T);
    // kameny v řadách po 4 px, posunuté
    for (let row = 0; row < 4; row++) {
      let x = -((wy * 4 + row) % 3) * 2;
      while (x < 16) {
        const w = 3 + Math.floor(r() * 3), base = ["#9a96a2", "#8c8896", "#a8a4ae", "#84808e"][Math.floor(r() * 4)];
        g.fillStyle = base; g.fillRect(X + Math.max(0, x), Y + row * 4, Math.min(w, 16 - x) - (x < 0 ? -x : 0), 3);
        g.fillStyle = shade(base, 0.25); g.fillRect(X + Math.max(0, x), Y + row * 4, Math.max(0, Math.min(w - 1, 16 - x)), 1);
        g.fillStyle = shade(base, -0.25); if (x + w - 1 < 16 && x + w - 1 >= 0) g.fillRect(X + x + w - 1, Y + row * 4 + 1, 1, 2);
        x += w + 1;
      }
    }
  }
  function dirt(g, X, Y, r, n) {
    grass(g, X, Y, r);
    g.fillStyle = "#c8a068"; g.fillRect(X, Y, T, T);
    for (let i = 0; i < 18; i++) { g.fillStyle = r() < 0.5 ? "#b48a52" : "#dcb880"; g.fillRect(X + Math.floor(r() * 16), Y + Math.floor(r() * 16), 1, 1); }
    for (let i = 0; i < 3; i++) { g.fillStyle = "#9a7a4a"; g.fillRect(X + Math.floor(r() * 15), Y + Math.floor(r() * 15), 2, 1); }
    // okraje do trávy
    const edge = (side) => {
      for (let i = 0; i < 16; i++) {
        const d = 1 + Math.floor(r() * 2.6);
        g.fillStyle = GRASS[r() < 0.5 ? 0 : 1];
        if (side === "n") g.fillRect(X + i, Y, 1, d);
        if (side === "s") g.fillRect(X + i, Y + 16 - d, 1, d);
        if (side === "w") g.fillRect(X, Y + i, d, 1);
        if (side === "e") g.fillRect(X + 16 - d, Y + i, d, 1);
      }
    };
    if (n.grassy(0, -1)) edge("n"); if (n.grassy(0, 1)) edge("s"); if (n.grassy(-1, 0)) edge("w"); if (n.grassy(1, 0)) edge("e");
  }
  function water(g, X, Y, r, n) {
    g.fillStyle = "#3a78d8"; g.fillRect(X, Y, T, T);
    for (let i = 0; i < 10; i++) { g.fillStyle = r() < 0.5 ? "#3068c4" : "#4a88e4"; g.fillRect(X + Math.floor(r() * 14), Y + Math.floor(r() * 16), 2 + Math.floor(r() * 3), 1); }
    const land = (dx, dy) => !n.is(dx, dy, "wb~");
    if (land(0, -1)) { g.fillStyle = "#8a6a3a"; g.fillRect(X, Y, 16, 2); g.fillStyle = "#e8f4ff"; for (let i = 0; i < 16; i++) g.fillRect(X + i, Y + 2 + (r() < 0.4 ? 1 : 0), 1, 1); }
    if (land(0, 1)) { g.fillStyle = "#c8e0ff"; g.fillRect(X, Y + 14, 16, 1); g.fillStyle = "#2a58b0"; g.fillRect(X, Y + 15, 16, 1); }
    if (land(-1, 0)) { g.fillStyle = "#8a6a3a"; g.fillRect(X, Y, 2, 16); g.fillStyle = "#e8f4ff"; for (let i = 0; i < 16; i++) g.fillRect(X + 2 + (r() < 0.4 ? 1 : 0), Y + i, 1, 1); }
    if (land(1, 0)) { g.fillStyle = "#8a6a3a"; g.fillRect(X + 14, Y, 2, 16); g.fillStyle = "#e8f4ff"; for (let i = 0; i < 16; i++) g.fillRect(X + 13 - (r() < 0.4 ? 1 : 0), Y + i, 1, 1); }
  }
  function bridge(g, X, Y, r, n) {
    water(g, X, Y, r, n);
    const vertical = (n.is(-1, 0, "w") || n.is(1, 0, "w")) && !(n.is(0, -1, "w") && n.is(0, 1, "w") && !n.is(-1, 0, "w"));
    if (vertical) {
      const L = !n.is(-1, 0, "b"), R = !n.is(1, 0, "b"), x0 = L ? 1 : 0, x1 = R ? 15 : 16;
      g.fillStyle = "#3a2410"; g.fillRect(X + x0, Y, x1 - x0, 16);
      for (let i = 0; i < 16; i += 3) { g.fillStyle = i % 6 ? "#9a6a38" : "#8a5a2e"; g.fillRect(X + x0 + (L ? 1 : 0), Y + i, x1 - x0 - (L ? 1 : 0) - (R ? 1 : 0), 2); }
      g.fillStyle = "#c89a5a"; if (L) g.fillRect(X + 1, Y, 1, 16); if (R) g.fillRect(X + 14, Y, 1, 16);
      g.fillStyle = "#3a2410"; if (L) g.fillRect(X, Y, 1, 16); if (R) g.fillRect(X + 15, Y, 1, 16);
    } else {
      g.fillStyle = "#3a2410"; g.fillRect(X, Y + 1, 16, 14);
      for (let i = 0; i < 16; i += 3) { g.fillStyle = i % 6 ? "#9a6a38" : "#8a5a2e"; g.fillRect(X + i, Y + 2, 2, 12); }
      g.fillStyle = "#c89a5a"; g.fillRect(X, Y + 1, 16, 1); g.fillStyle = "#5a3a1a"; g.fillRect(X, Y + 14, 16, 1);
    }
  }
  function treeCanopy(fg, X, Y, r, dark) {
    const c1 = dark ? "#1e5a2c" : "#2a6e30", c2 = dark ? "#2e7a3a" : "#3e8e3a", c3 = dark ? "#4a9a4a" : "#62b24a", c0 = "#14381c";
    fg.fillStyle = c0; fg.beginPath(); fg.arc(X + 8, Y - 1, 9, 0, 7); fg.fill();
    fg.fillStyle = c1; fg.beginPath(); fg.arc(X + 8, Y - 1, 8, 0, 7); fg.fill();
    fg.fillStyle = c2; fg.beginPath(); fg.arc(X + 7, Y - 3, 6, 0, 7); fg.fill();
    for (let i = 0; i < 14; i++) { fg.fillStyle = r() < 0.5 ? c3 : c2; const a = r() * 6.28, d = r() * 6; fg.fillRect(X + 6 + Math.round(Math.cos(a) * d), Y - 4 + Math.round(Math.sin(a) * d), 2, 1); }
    for (let i = 0; i < 6; i++) { fg.fillStyle = c1; const a = r() * 6.28; fg.fillRect(X + 8 + Math.round(Math.cos(a) * 7), Y - 1 + Math.round(Math.sin(a) * 7), 1, 1); }
  }
  function tree(g, fg, X, Y, r) {
    grass(g, X, Y, r);
    g.fillStyle = "#00000040"; g.beginPath(); g.ellipse(X + 8, Y + 14, 7, 2.5, 0, 0, 7); g.fill();
    g.fillStyle = "#3a2410"; g.fillRect(X + 6, Y + 6, 5, 9);
    g.fillStyle = "#6a4424"; g.fillRect(X + 7, Y + 6, 3, 9);
    g.fillStyle = "#8a5a30"; g.fillRect(X + 7, Y + 7, 1, 7);
    treeCanopy(fg, X, Y + 2, r);
  }
  function pine(g, fg, X, Y, r) {
    grass(g, X, Y, r);
    g.fillStyle = "#00000040"; g.beginPath(); g.ellipse(X + 8, Y + 14, 6, 2, 0, 0, 7); g.fill();
    g.fillStyle = "#4a2a14"; g.fillRect(X + 7, Y + 10, 3, 5);
    const tri = (cy, hw, col) => { fg.fillStyle = col; fg.beginPath(); fg.moveTo(X + 8.5, cy - 7); fg.lineTo(X + 8.5 + hw, cy + 2); fg.lineTo(X + 8.5 - hw, cy + 2); fg.fill(); };
    tri(Y + 9, 7, "#123a24"); tri(Y + 9, 6, "#1e5a34"); tri(Y + 3, 6, "#123a24"); tri(Y + 3, 5, "#2a6e40"); tri(Y - 3, 4, "#123a24"); tri(Y - 3, 3, "#3a8a4e");
  }
  function bush(g, X, Y, r) {
    grass(g, X, Y, r);
    g.fillStyle = "#00000040"; g.beginPath(); g.ellipse(X + 8, Y + 13, 7, 2.5, 0, 0, 7); g.fill();
    g.fillStyle = "#14381c"; g.beginPath(); g.arc(X + 8, Y + 8, 6.5, 0, 7); g.fill();
    g.fillStyle = "#2e7a3a"; g.beginPath(); g.arc(X + 8, Y + 8, 5.5, 0, 7); g.fill();
    g.fillStyle = "#4a9a4a"; g.beginPath(); g.arc(X + 7, Y + 6, 3, 0, 7); g.fill();
    g.fillStyle = "#7ac25a"; g.fillRect(X + 5, Y + 4, 2, 1);
  }
  function rock(g, X, Y, r) {
    grass(g, X, Y, r);
    g.fillStyle = "#00000040"; g.beginPath(); g.ellipse(X + 8, Y + 13, 7, 2.5, 0, 0, 7); g.fill();
    g.fillStyle = "#3a3a44"; g.beginPath(); g.ellipse(X + 8, Y + 9, 7, 5.5, 0, 0, 7); g.fill();
    g.fillStyle = "#8a8a96"; g.beginPath(); g.ellipse(X + 8, Y + 9, 6, 4.5, 0, 0, 7); g.fill();
    g.fillStyle = "#b8b8c4"; g.beginPath(); g.ellipse(X + 6, Y + 7, 3, 2, 0, 0, 7); g.fill();
    g.fillStyle = "#e0e0ea"; g.fillRect(X + 5, Y + 6, 2, 1);
  }
  function fence(g, X, Y, r, n) {
    grass(g, X, Y, r);
    g.fillStyle = "#3a2410"; g.fillRect(X, Y + 6, 16, 4); g.fillRect(X + 2, Y + 3, 3, 11); g.fillRect(X + 11, Y + 3, 3, 11);
    g.fillStyle = "#b07a44"; g.fillRect(X, Y + 7, 16, 2); g.fillRect(X + 3, Y + 4, 1, 9); g.fillRect(X + 12, Y + 4, 1, 9);
  }
  function stoneWall(g, X, Y, r, wx, wy) {
    g.fillStyle = "#4a4652"; g.fillRect(X, Y, T, T);
    for (let row = 0; row < 4; row++) for (let x = -((row + wx) % 2) * 4; x < 16; x += 8) {
      const base = ["#a8a29a", "#9a948c", "#b4aea4"][Math.floor(r() * 3)];
      g.fillStyle = base; g.fillRect(X + Math.max(0, x) + 1, Y + row * 4 + 1, Math.min(7, 15 - x), 3);
      g.fillStyle = shade(base, 0.3); g.fillRect(X + Math.max(0, x) + 1, Y + row * 4 + 1, Math.min(6, 15 - x), 1);
    }
    g.fillStyle = "#2a2630"; g.fillRect(X, Y + 15, 16, 1);
  }
  function woodFloor(g, X, Y, r, wx, wy) {
    for (let row = 0; row < 4; row++) {
      let x = -(((wx * 16 + (wy * 4 + row) * 7) % 22));
      while (x < 16) {
        const len = 12 + Math.floor(hash(wx * 16 + x, wy * 4 + row, 5) * 12), base = ["#9a6a40", "#8e6038", "#a87648"][Math.floor(hash(x + wx, row + wy * 4, 9) * 3)];
        const x0 = Math.max(0, x), x1 = Math.min(16, x + len);
        if (x1 > x0) { g.fillStyle = base; g.fillRect(X + x0, Y + row * 4, x1 - x0, 3); g.fillStyle = shade(base, 0.15); g.fillRect(X + x0, Y + row * 4, x1 - x0, 1); }
        if (x + len - 1 >= 0 && x + len - 1 < 16) { g.fillStyle = "#4a2e18"; g.fillRect(X + x + len - 1, Y + row * 4, 1, 3); }
        x += len;
      }
      g.fillStyle = "#5a3a20"; g.fillRect(X, Y + row * 4 + 3, 16, 1);
    }
  }
  function stoneFloor(g, X, Y, r, wx, wy, dark) {
    g.fillStyle = dark ? "#2a2830" : "#4a4652"; g.fillRect(X, Y, T, T);
    for (let yy = 0; yy < 16; yy += 8) for (let xx = (yy / 8 + wy) % 2 ? -4 : 0; xx < 16; xx += 8) {
      const base = dark ? ["#5a5662", "#524e5a", "#625e6a"][Math.floor(r() * 3)] : ["#8a8696", "#7e7a8a", "#96929e"][Math.floor(r() * 3)];
      g.fillStyle = base; g.fillRect(X + Math.max(0, xx) + 1, Y + yy + 1, Math.min(7, 15 - xx) - (xx < 0 ? -xx : 0), 7);
      g.fillStyle = shade(base, 0.2); g.fillRect(X + Math.max(0, xx) + 1, Y + yy + 1, Math.min(6, 15 - xx) - (xx < 0 ? -xx : 0), 1);
      if (r() < 0.15) { g.fillStyle = shade(base, -0.3); g.fillRect(X + Math.max(0, xx) + 3, Y + yy + 4, 2, 1); }
    }
  }
  function innerWall(g, X, Y, r, n, wx, wy, pal) {
    // stěna interiéru: horní řada tmavší lišta, dole obložení
    const below = n.is(0, 1, "="), above = n.is(0, -1, "=");
    g.fillStyle = pal[0]; g.fillRect(X, Y, T, T);
    for (let row = 0; row < 16; row += 4) for (let x = -((row / 4 + wx) % 2) * 4; x < 16; x += 8) {
      g.fillStyle = shade(pal[1], (hash(wx * 2 + x, wy * 4 + row, 3) - 0.5) * 0.12); g.fillRect(X + Math.max(0, x) + 1, Y + row + 1, Math.min(7, 15 - x) - (x < 0 ? -x : 0), 3);
    }
    if (!above) { g.fillStyle = shade(pal[0], -0.5); g.fillRect(X, Y, 16, 3); g.fillStyle = shade(pal[1], 0.35); g.fillRect(X, Y + 3, 16, 1); }
    if (!below) {
      g.fillStyle = pal[2]; g.fillRect(X, Y + 9, 16, 7);
      g.fillStyle = shade(pal[2], 0.25); g.fillRect(X, Y + 9, 16, 1);
      g.fillStyle = shade(pal[2], -0.35); for (let i = 3; i < 16; i += 5) g.fillRect(X + i, Y + 10, 1, 6);
      g.fillStyle = "#140f1a"; g.fillRect(X, Y + 15, 16, 1);
    }
  }
  function caveWall(g, X, Y, r, n) {
    g.fillStyle = "#1a1620"; g.fillRect(X, Y, T, T);
    const floorBelow = !n.is(0, 1, "=x");
    for (let i = 0; i < 9; i++) { const base = ["#4a4250", "#3e3644", "#564e5c"][Math.floor(r() * 3)]; g.fillStyle = base; g.beginPath(); g.ellipse(X + r() * 16, Y + r() * 16, 3 + r() * 3, 2 + r() * 2, 0, 0, 7); g.fill(); }
    if (floorBelow) { g.fillStyle = "#2a2430"; g.fillRect(X, Y + 12, 16, 4); g.fillStyle = "#0e0a12"; g.fillRect(X, Y + 15, 16, 1); g.fillStyle = "#6a6270"; for (let i = 0; i < 16; i += 3) g.fillRect(X + i, Y + 11, 2, 1); }
  }
  function snow(g, X, Y, r) {
    g.fillStyle = "#e4ecf8"; g.fillRect(X, Y, T, T);
    for (let i = 0; i < 10; i++) { g.fillStyle = r() < 0.5 ? "#c4d2ea" : "#ffffff"; g.fillRect(X + Math.floor(r() * 16), Y + Math.floor(r() * 16), 1 + Math.floor(r() * 2), 1); }
  }
  function mountain(g, fg, X, Y, r, snowy) {
    (snowy ? snow : grass)(g, X, Y, r);
    const peak = (cx, h, w) => {
      g.fillStyle = "#3a2a1a"; g.beginPath(); g.moveTo(X + cx - w - 1, Y + 16); g.lineTo(X + cx, Y + 16 - h - 1); g.lineTo(X + cx + w + 1, Y + 16); g.fill();
      g.fillStyle = snowy ? "#8a8ea0" : "#a8783a"; g.beginPath(); g.moveTo(X + cx - w, Y + 16); g.lineTo(X + cx, Y + 16 - h); g.lineTo(X + cx + w, Y + 16); g.fill();
      g.fillStyle = snowy ? "#b8bccc" : "#dcb060"; g.beginPath(); g.moveTo(X + cx, Y + 16 - h); g.lineTo(X + cx - w, Y + 16); g.lineTo(X + cx - w / 3, Y + 16); g.fill();
      g.fillStyle = "#fff8e8"; g.beginPath(); g.moveTo(X + cx, Y + 16 - h); g.lineTo(X + cx - 3, Y + 16 - h + 4); g.lineTo(X + cx, Y + 16 - h + 3); g.lineTo(X + cx + 3, Y + 16 - h + 4); g.fill();
    };
    peak(5, 12, 6); peak(11, 15, 6);
  }
  function forest(g, fg, X, Y, r) {
    grass(g, X, Y, r);
    g.fillStyle = "#1e5a2c"; g.fillRect(X, Y, 16, 16);
    for (let k = 0; k < 4; k++) {
      const cx = X + (k % 2) * 8 + 4, cy = Y + Math.floor(k / 2) * 8 + 4;
      g.fillStyle = "#123a1c"; g.beginPath(); g.arc(cx, cy + 1, 5, 0, 7); g.fill();
      g.fillStyle = "#2e7a3a"; g.beginPath(); g.arc(cx, cy, 4.5, 0, 7); g.fill();
      g.fillStyle = "#4a9a4a"; g.beginPath(); g.arc(cx - 1, cy - 1, 2.5, 0, 7); g.fill();
      g.fillStyle = "#7ac25a"; g.fillRect(cx - 2, cy - 2, 1, 1);
    }
  }

  // ---------- Budovy (střecha, hrázděné zdi, okna, dveře, cedule) ----------
  const ROOFS = { red: ["#b8432f", "#8a2e20", "#e0684a", "#5a1a12"], blue: ["#3a5aa8", "#2a4080", "#5a80d0", "#1a2a5a"], green: ["#3a8a5a", "#2a6a40", "#5ab07a", "#1a4a2a"], brown: ["#8a5a3a", "#6a4024", "#b07a50", "#3a2410"] };
  function building(g, b) {
    const X = b.x * T, Y = b.y * T, W = b.w * T, H = b.h * T, roofH = (b.h - 2) * T + 6, rc = ROOFS[b.roof || "red"];
    const r = rngAt(b.x, b.y, 77);
    // stín pod budovou
    g.fillStyle = "#00000040"; g.fillRect(X + 3, Y + H - 1, W - 2, 3);
    // zdi
    const wallY = Y + roofH, wallH = H - roofH;
    const stone = b.wall === "stone";
    g.fillStyle = stone ? "#a8a090" : "#efe2c0"; g.fillRect(X, wallY, W, wallH);
    if (stone) { for (let yy = 0; yy < wallH; yy += 4) for (let xx = (yy / 4) % 2 ? -4 : 0; xx < W; xx += 8) { g.fillStyle = ["#b8b0a0", "#9a9282", "#c4bcac"][Math.floor(r() * 3)]; g.fillRect(X + Math.max(0, xx) + 1, wallY + yy + 1, Math.min(7, W - xx - 1), 3); } }
    else {
      for (let i = 0; i < 30; i++) { g.fillStyle = "#e0d0aa"; g.fillRect(X + Math.floor(r() * W), wallY + Math.floor(r() * wallH), 2, 1); }
      g.fillStyle = "#6b4a2e";
      for (let xx = 0; xx <= W - 3; xx += 32) g.fillRect(X + xx, wallY, 3, wallH);
      g.fillRect(X + W - 3, wallY, 3, wallH);
      g.fillRect(X, wallY, W, 3); g.fillRect(X, wallY + Math.floor(wallH / 2) - 1, W, 2);
      g.fillStyle = "#8a6a44"; for (let xx = 0; xx <= W - 3; xx += 32) g.fillRect(X + xx + 1, wallY + 1, 1, wallH - 2);
    }
    g.fillStyle = "#3a2a1a"; g.fillRect(X, wallY + wallH - 2, W, 2);
    // okna
    const doorX = X + (b.door != null ? b.door : Math.floor(b.w / 2)) * T;
    for (let xx = X + 6; xx < X + W - 12; xx += 16) {
      if (Math.abs(xx - doorX) < 16) continue;
      const wy = wallY + 6;
      g.fillStyle = "#3a2410"; g.fillRect(xx - 1, wy - 1, 12, 11);
      g.fillStyle = b.lit ? "#ffd27a" : "#5a88c8"; g.fillRect(xx, wy, 10, 9);
      g.fillStyle = b.lit ? "#fff0b0" : "#9ac0f0"; g.fillRect(xx, wy, 4, 3);
      g.fillStyle = "#3a2410"; g.fillRect(xx + 4, wy, 2, 9); g.fillRect(xx, wy + 4, 10, 1);
      g.fillStyle = "#c86a4a"; g.fillRect(xx - 1, wy + 9, 12, 2); g.fillStyle = "#5aa83c"; g.fillRect(xx, wy + 8, 2, 1); g.fillRect(xx + 7, wy + 8, 2, 1);
    }
    // dveře
    g.fillStyle = "#2a1a0e"; g.fillRect(doorX + 2, wallY + wallH - 16, 12, 16);
    g.fillStyle = "#8a5a30"; g.fillRect(doorX + 3, wallY + wallH - 15, 10, 15);
    g.fillStyle = "#6a4020"; g.fillRect(doorX + 7, wallY + wallH - 15, 1, 15); g.fillRect(doorX + 3, wallY + wallH - 9, 10, 1);
    g.fillStyle = "#f2c46d"; g.fillRect(doorX + 10, wallY + wallH - 8, 1, 2);
    g.fillStyle = "#9a948c"; g.fillRect(doorX + 1, wallY + wallH - 1, 14, 2);
    // střecha (tašky v řadách)
    g.fillStyle = rc[3]; g.fillRect(X - 2, Y, W + 4, roofH + 1);
    for (let yy = 1; yy < roofH - 1; yy += 3) {
      const off = (yy / 3) % 2 ? 2 : 0;
      for (let xx = -2 + off; xx < W + 2; xx += 4) { g.fillStyle = rc[0]; g.fillRect(X + xx, Y + yy, 3, 2); g.fillStyle = rc[1]; g.fillRect(X + xx, Y + yy + 2, 3, 1); }
    }
    g.fillStyle = rc[2]; g.fillRect(X - 2, Y + 1, W + 4, 1); // hřeben
    for (let yy = 4; yy < roofH; yy += 6) { g.fillStyle = rc[2]; g.fillRect(X + 2 + ((yy * 7) % (W - 8)), Y + yy, 2, 1); }
    g.fillStyle = rc[3]; g.fillRect(X - 2, Y + roofH - 1, W + 4, 2);
    g.fillStyle = "#00000050"; g.fillRect(X, wallY, W, 3);
    // komín
    if (b.chimney !== false) { const cx = X + W - 18; g.fillStyle = "#3a2a2a"; g.fillRect(cx - 1, Y - 7, 8, 10); g.fillStyle = "#8a5a4a"; g.fillRect(cx, Y - 6, 6, 9); g.fillStyle = "#a87060"; g.fillRect(cx, Y - 6, 6, 2); }
    // cedule
    if (b.sign) {
      const sx = doorX + 16, sy = wallY + 2, w = b.sign.length * 4 + 5;
      g.fillStyle = "#3a2410"; g.fillRect(sx, sy, w, 11); g.fillStyle = "#c89a5a"; g.fillRect(sx + 1, sy + 1, w - 2, 9);
      g.fillStyle = "#3a2410"; g.fillRect(sx + 2, sy - 3, 1, 3); g.fillRect(sx + w - 3, sy - 3, 1, 3);
      pixText(g, b.sign, sx + 3, sy + 3, "#3a1a08");
    }
  }

  // ---------- Malování mapy ----------
  /* Znaky: . tráva  , květiny  c dlažba  p cesta  w voda  b most  T strom  P smrk  o keř  r kámen  f plot  W kamenná zeď
     _ dřevěná podlaha  s kamenná podlaha  d tmavá podlaha jeskyně  = stěna interiéru  x tma  F les  M hory  N zasněžené hory  n sníh */
  const BLOCK = "wTPorfW=xFMN#";
  function paintMap(map) {
    const w = map.tiles[0].length, h = map.tiles.length;
    const ground = document.createElement("canvas"); ground.width = w * T; ground.height = h * T;
    const fgc = document.createElement("canvas"); fgc.width = w * T; fgc.height = h * T;
    const g = ground.getContext("2d"), fg = fgc.getContext("2d");
    const at = (x, y) => (y < 0 || y >= h || x < 0 || x >= w) ? (map.edge || "x") : map.tiles[y][x];
    const blocked = new Uint8Array(w * h);
    const pal = map.wallPal || ["#4a3040", "#7a5468", "#6a4428"];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = at(x, y), X = x * T, Y = y * T, r = rngAt(x, y, map.seed || 1);
      const n = { is: (dx, dy, set) => set.includes(at(x + dx, y + dy)), grassy: (dx, dy) => ".,\"TPorf".includes(at(x + dx, y + dy)) };
      if (BLOCK.includes(t)) blocked[y * w + x] = 1;
      switch (t) {
        case ".": grass(g, X, Y, r); break;
        case ",": grass(g, X, Y, r, true); break;
        case "c": cobble(g, X, Y, r, x, y); break;
        case "p": dirt(g, X, Y, r, n); break;
        case "w": water(g, X, Y, r, n); break;
        case "b": bridge(g, X, Y, r, n); break;
        case "T": tree(g, fg, X, Y, r); break;
        case "P": pine(g, fg, X, Y, r); break;
        case "o": bush(g, X, Y, r); break;
        case "r": rock(g, X, Y, r); break;
        case "f": fence(g, X, Y, r, n); break;
        case "W": stoneWall(g, X, Y, r, x, y); break;
        case "_": woodFloor(g, X, Y, r, x, y); break;
        case "s": stoneFloor(g, X, Y, r, x, y); break;
        case "d": stoneFloor(g, X, Y, r, x, y, true); break;
        case "=": map.cave ? caveWall(g, X, Y, r, n) : innerWall(g, X, Y, r, n, x, y, pal); break;
        case "F": forest(g, fg, X, Y, r); break;
        case "M": mountain(g, fg, X, Y, r, false); break;
        case "N": mountain(g, fg, X, Y, r, true); break;
        case "n": snow(g, X, Y, r); break;
        default: g.fillStyle = "#07060c"; g.fillRect(X, Y, T, T);
      }
      // stín pod stěnou interiéru
      if (!BLOCK.includes(t) && at(x, y - 1) === "=") { g.fillStyle = "#00000055"; g.fillRect(X, Y, T, 4); g.fillStyle = "#00000025"; g.fillRect(X, Y + 4, T, 3); }
    }
    (map.buildings || []).forEach(b => {
      building(g, b);
      for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) blocked[yy * w + xx] = 1;
    });
    return { ground, fg: fgc, blocked, w, h };
  }

  window.ART = { charSprite, paintMap, shade, LOOKS, pixText, T };
})();
