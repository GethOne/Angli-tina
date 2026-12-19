/* v4 „Tuš a papír“: celý vzhled hry kreslený kódem. Krémový papír, černá tuš, červená a zlatá,
   postavy a příšery jako černé siluety s bílýma očima. Vše vlastní, nic převzatého.
   Přepisuje ART.charSprite, ART.paintMap, drawSprite a spriteCanvas a dodává tušové verze kreslených předmětů. */
(function () {
  "use strict";
  const K = 4, T = 16, S = T * K; // rozlišení: 1 herní pixel = 4 skutečné
  const INK = "#1d1b20", PAPER = "#f3ead6", PAPER2 = "#eadcbf", PAPER3 = "#dccaa6", RED = "#d9503f", GOLD = "#f2c03c", TEAL = "#7fb8c9", NIGHT = "#2f3a5c";
  // barvy jako na kartě hrdiny: ploché výplně, tuš kolem
  // Přísně podle černobílých návrhů: papír, tuš, jen červená, zlatá, tyrkysová voda a noční modř
  const GREEN = PAPER, DKGREEN = INK, GRASS = PAPER, GRASS2 = PAPER2, BLUE = NIGHT, WATER = TEAL, ORANGE = GOLD, PURPLE = NIGHT,
    WOOD = PAPER2, WOOD2 = PAPER3, WOOD3 = INK, STONE = PAPER2, STONE2 = PAPER3, SAND = PAPER2, SKIN = PAPER, ROCK = "#cbbb98";
  let seed = 7;
  const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + R() * (b - a);
  const setSeed = (s) => { seed = (Math.abs(Math.floor(s)) % 2147483646) + 1; for (let i = 0; i < 3; i++) R(); };
  const f = v => (Math.round(v * 10) / 10).toString();
  let uidN = 0; const uid = () => "k" + (uidN++);

  function wl(x1, y1, x2, y2, j = 0.6, bow = 0.015) {
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, b = bow * len * (R() * 2 - 1);
    const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    const ax = x1 + rr(-j, j), ay = y1 + rr(-j, j), bx = x2 + rr(-j, j), by = y2 + rr(-j, j);
    return `M${f(ax)} ${f(ay)}Q${f((ax + bx) / 2 + nx * b)} ${f((ay + by) / 2 + ny * b)} ${f(bx)} ${f(by)}`;
  }
  const L = (x1, y1, x2, y2, w = 2, c = INK, j = 0.6) => `<path d="${wl(x1, y1, x2, y2, j)}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  // víc čar jednou cestou (rychlejší)
  function LL(segs, w = 2, c = INK, j = 0.6) { if (!segs.length) return ""; return `<path d="${segs.map(s => wl(s[0], s[1], s[2], s[3], j)).join("")}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`; }
  const polyD = (pts, j = 0.5) => "M" + pts.map(p => f(p[0] + rr(-j, j)) + " " + f(p[1] + rr(-j, j))).join("L") + "Z";
  function poly(pts, o = {}) {
    const { fill = PAPER, stroke = INK, w = 2, over = 1.5 } = o;
    let s = fill !== "none" ? `<path d="${polyD(pts)}" fill="${fill}"/>` : "";
    if (stroke) {
      const segs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
        const o1 = rr(0, over), o2 = rr(0, over);
        segs.push([a[0] - ux * o1, a[1] - uy * o1, b[0] + ux * o2, b[1] + uy * o2]);
      }
      s += LL(segs, w, stroke);
    }
    return s;
  }
  const rect = (x, y, w, h, o) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o);
  function blobD(cx, cy, rx, ry, jit = 0.06, n = 16) {
    const pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = 1 + rr(-jit, jit); pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    let d = `M${f((pts[0][0] + pts[n - 1][0]) / 2)} ${f((pts[0][1] + pts[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; d += `Q${f(p[0])} ${f(p[1])} ${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2)}`; }
    return d + "Z";
  }
  const blob = (cx, cy, rx, ry, o = {}) => { const { fill = PAPER, stroke = INK, w = 2, jit = 0.06 } = o; return `<path d="${blobD(cx, cy, rx, ry, jit)}" fill="${fill}" stroke="${stroke || "none"}" stroke-width="${w}"/>`; };
  const dot = (x, y, r = 1, c = INK) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${c}"/>`;
  // úsečka oříznutá obdélníkem (Liang–Barsky)
  function clipSeg(x1, y1, x2, y2, rx, ry, rw, rh) {
    let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1;
    const P = [-dx, dx, -dy, dy], Q = [x1 - rx, rx + rw - x1, y1 - ry, ry + rh - y1];
    for (let i = 0; i < 4; i++) {
      if (P[i] === 0) { if (Q[i] < 0) return null; continue; }
      const t = Q[i] / P[i];
      if (P[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return [x1 + dx * t0, y1 + dy * t0, x1 + dx * t1, y1 + dy * t1];
  }
  function hatchRect(x, y, w, h, ang = 45, gap = 6, lw = 1.4, c = INK, from = -1, to = 1) {
    const a = ang * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), r = Math.hypot(w, h) / 2 + 2, cx = x + w / 2, cy = y + h / 2, segs = [];
    for (let t = -r + rr(0, gap); t <= r; t += gap) {
      if (t < from * r || t > to * r) continue;
      const ox = cx - dy * t, oy = cy + dx * t, s = clipSeg(ox - dx * r, oy - dy * r, ox + dx * r, oy + dy * r, x, y, w, h);
      if (s && Math.hypot(s[2] - s[0], s[3] - s[1]) > 1.5) segs.push(s);
    }
    return LL(segs, lw, c, 0.5);
  }
  // šrafy v kruhu: jen část od t0 (0 = střed) – stín vpravo dole
  function hatchCircle(cx, cy, r, gap = 5, lw = 1.3, t0 = 0.15, ang = -45, c = INK) {
    const a = ang * Math.PI / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx, segs = [];
    for (let t = t0 * r; t < r - 1; t += gap) { const hc = Math.sqrt(r * r - t * t) * 0.92; const ox = cx + nx * t, oy = cy + ny * t; segs.push([ox - dx * hc, oy - dy * hc, ox + dx * hc, oy + dy * hc]); }
    return LL(segs, lw, c, 0.4);
  }
  function stipRect(x, y, w, h, n, r = 1.2, c = INK) { let d = ""; for (let i = 0; i < n; i++) { const a = rr(x, x + w), b = rr(y, y + h), q = r * rr(0.6, 1.2); d += `M${f(a - q)} ${f(b)}a${f(q)} ${f(q)} 0 1 0 ${f(2 * q)} 0a${f(q)} ${f(q)} 0 1 0 ${f(-2 * q)} 0`; } return n ? `<path d="${d}" fill="${c}"/>` : ""; }
  const tuft = (x, y, s = 1, c = INK) => LL([[x, y, x - 3 * s, y - 7 * s], [x, y, x, y - 9 * s], [x, y, x + 3.5 * s, y - 6.5 * s]], 1.6, c, 0.2);
  function hatchPoly(pts, ang = 45, gap = 5, lw = 1.3, c = INK) {
    const id = uid(), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return `<clipPath id="${id}"><path d="${polyD(pts, 0)}"/></clipPath><g clip-path="url(#${id})">${hatchRect(x, y, Math.max(...xs) - x, Math.max(...ys) - y, ang, gap, lw, c)}</g>`;
  }
  // ---------- Siluety (sada tvarů) ----------
  const Kc = '#141216', Wc = '#f6efe0', Rc = '#e5483a';
  const B = d => `<path d="${d}" fill="${Kc}"/>`;
  const Wt = d => `<path d="${d}" fill="${Wc}"/>`;
  const st = (d, w = 6, c = Kc) => `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  const El = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
  const ey = (x, y, r = 4, px = 0, py = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${Wc}"/><circle cx="${x + px}" cy="${y + py}" r="${r * .45}" fill="#000001"/>`;
  const wd = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${Wc}"/>`;
  const teeth = (x, y, w, n, h = 6, up = 1) => { let d = `M${x} ${y}`; for (let i = 0; i < n; i++) d += `l${w / n / 2} ${h * up}l${w / n / 2} ${-h * up}`; return Wt(d + 'Z'); };
  const dots = (pts, r = 1.8) => pts.map(([x, y]) => wd(x, y, r)).join('');
  const legs = (x1, x2, top = -40, w = 7) => st(`M${x1} ${top}L${x1 - 1} -2M${x2} ${top}L${x2 + 1} -2`, w) + B(`M${x1 - 6} 0q0 -6 6 -6q4 0 4 6zM${x2 - 4} 0q0 -6 6 -6q6 0 6 6z`);
  
  const PEOPLE = [
    ['a brave hero', 'odvážný hrdina', () =>
      B('M-26 -100L-34 -30L30 -30L22 -100Z') + B(El(-24, -80, 14, 20)) + B(El(-24, -104, 12, 7)) + legs(-8, 8, -36) +
      B('M-18 -100Q-22 -60 -18 -34L18 -34Q22 -60 18 -100Q0 -106 -18 -100Z') + Wt('M-18 -54h36v4h-36z') + st('M-18 -94L-30 -64L-24 -48', 7) +
      st('M18 -94L30 -110L34 -122', 7) + B('M32 -126L36 -168L40 -126Z') + st('M26 -126h18', 4) +
      B(El(0, -122, 17, 18)) + B('M-24 -128Q0 -150 24 -128Q0 -134 -24 -128Z') + B('M-14 -136Q0 -156 16 -136Z') + st('M10 -146q14 -18 28 -16', 3) +
      ey(-6, -120, 3.4, 1, 0) + ey(7, -120, 3.4, 1, 0) + st('M-11 -126l7 2M12 -126l-7 2', 2, Wc)],
    ['a curious heroine', 'zvědavá hrdinka', () =>
      legs(-7, 8, -30) + B('M-12 -112Q-34 -60 -28 -26L28 -26Q32 -60 14 -112Z') + B('M-20 -112Q-22 -150 2 -150Q24 -148 20 -112Q22 -96 10 -94L-12 -94Q-24 -98 -20 -112Z') +
      B(El(22, -54, 12, 10)) + st('M-14 -106L26 -60', 3, Wc) + st('M-18 -100L-38 -80L-40 -64', 7) + B('M-48 -62h16v20h-16z') + `<circle cx="-40" cy="-52" r="5" fill="#f2c03c"/>` + st('M-50 -48l-6 2M-30 -48l6 2M-40 -38v6', 1.6, Wc) +
      ey(-6, -120, 5.5, 1, -1) + ey(8, -120, 5.5, 1, -1) + wd(1, -106, 2)],
    ['a calm healer', 'klidná léčitelka Elin', () =>
      B('M-16 -112Q-30 -50 -26 -2L26 -2Q30 -50 16 -112Q0 -118 -16 -112Z') + B(El(0, -126, 15, 16)) + B('M-16 -126Q-20 -146 0 -146Q20 -146 16 -126L18 -100L-18 -100Z') +
      st('M16 -104L30 -84L22 -70', 7) + st('M22 -70l14 -40M22 -70l24 -30M22 -70l6 -46M22 -70l28 -14', 3) +
      dots([[36, -112], [47, -101], [28, -118], [51, -85]], 2.6) + st('M38 -100l6 2M30 -96l-4 -4M44 -82l2 -6', 2) + st('M-8 -126q3 2 6 0M3 -126q3 2 6 0', 1.8, Wc) + st('M-3 -116q3 2 6 0', 1.6, Wc) +
      dots([[-14, -30], [-6, -22], [6, -28], [14, -20], [-10, -12], [10, -10]], 1.5)],
    ['a cheerful innkeeper', 'veselá hostinská Mara', () =>
      legs(-10, 10, -14, 8) + B('M-18 -84Q-42 -40 -34 -10L34 -10Q42 -40 18 -84Q0 -92 -18 -84Z') +
      Wt('M-14 -66Q-22 -34 -18 -14L18 -14Q22 -34 14 -66Z') + B('M-10 -56Q-14 -34 -12 -20L12 -20Q14 -34 10 -56Z') + dots([[-4, -48], [4, -40], [-4, -32], [4, -24]], 1.6) +
      st('M-20 -78L-34 -56L-22 -44', 8) + st('M20 -78L36 -86L40 -98', 8) + B('M32 -118h18v22h-18z') + st('M50 -114q8 2 6 9q-2 6 -6 6', 3) + Wt('M34 -118q8 -6 14 0z') +
      B(El(0, -102, 20, 19)) + B(El(0, -128, 10, 9)) + st('M-11 -104q4 -4 8 0M3 -104q4 -4 8 0', 2, Wc) + Wt('M-7 -94q7 9 14 0z')],
    ['a nervous guard', 'nervózní strážný', () =>
      legs(-9, 9, -40) + st('M-12 -14l-6 4M-12 -6l-6 -2M14 -14l6 4M14 -6l6 -2', 1.6) + B('M-18 -94Q-24 -64 -22 -40L22 -40Q24 -64 18 -94Q0 -100 -18 -94Z') +
      st('M-38 -168L-36 -2', 4) + B('M-38 -186l-6 18h12z') + st('M-18 -88L-30 -74L-38 -84', 7) +
      B('M14 -86l26 0l-2 28q-10 16 -22 0z') + `<path d="M26 -80v26M16 -72h20" stroke="${Wc}" stroke-width="2"/>` + st('M18 -88L22 -70', 7) +
      B(El(0, -114, 16, 17)) + B('M-26 -118Q-26 -150 0 -150Q26 -150 26 -118Z') + B('M-30 -118h60l-4 6h-52z') +
      ey(-6, -108, 5.5, 0, -2) + ey(7, -108, 5.5, 0, -2) + teeth(-7, -98, 14, 4, 3) + `<path d="M22 -136q-3 5 0 7q3 -2 0 -7zM-24 -110q-3 5 0 7q3 -2 0 -7z" fill="${Wc}"/>`],
    ['a playful boy', 'hravý kluk Tom', () =>
      st('M-6 -34L-20 -20L-26 -6M6 -34L18 -16L30 -16', 7) + B('M-14 -70Q-18 -50 -14 -32L14 -32Q18 -50 14 -70Q0 -74 -14 -70Z') +
      st('M-12 -66L-30 -74L-38 -88M12 -66L28 -82L32 -100', 6) + st('M30 -100l-6 -12M30 -100l8 -10', 3) + st('M24 -112q6 6 14 2', 1.4) +
      B(El(0, -88, 17, 17)) + B('M-18 -94l-4 -14l8 6l2 -12l6 10l4 -12l4 12l6 -10l2 12l8 -4l-4 14z') +
      `<path d="M-6 -90q2 -4 4 0M4 -90q2 -4 4 0" stroke="${Wc}" stroke-width="2" fill="none"/>` + Wt('M-8 -82q8 12 16 0z') + st('M-34 -40l-8 -2M-32 -30l-8 2', 1.6)],
    ['a wise elder', 'moudrý stařec Bren', () =>
      st('M30 -90L34 -2', 4) + st('M24 -94q6 -10 12 0', 4) + legs(-8, 10, -12) + B('M-16 -98Q-36 -60 -26 -8L26 -8Q30 -52 18 -90Q0 -104 -16 -98Z') +
      st('M16 -86L26 -76L30 -86', 7) + B(El(-6, -106, 16, 16)) + B('M-24 -112Q-24 -138 2 -140Q20 -126 12 -110Z') +
      Wt('M-20 -102Q-12 -98 -6 -100Q2 -98 8 -102Q10 -78 -6 -60Q-22 -78 -20 -102Z') + st('M-12 -96v18M-6 -98v26M0 -96v18', 1, Kc) +
      st('M-15 -110q3 2 6 0M-2 -110q3 2 6 0', 1.8, Wc) + st('M-17 -116l7 1M-1 -116l7 -1', 2.4, Wc)],
    ['a strong blacksmith', 'silná kovářka Hilda', () =>
      legs(-11, 11, -40, 9) + B('M-24 -98Q-30 -66 -26 -40L26 -40Q30 -66 24 -98Q0 -104 -24 -98Z') +
      Wt('M-16 -84Q-20 -54 -18 -42L18 -42Q20 -54 16 -84Z') + B('M-12 -78Q-14 -56 -12 -46L12 -46Q14 -56 12 -78Z') + st('M-16 -84l-4 -12M16 -84l4 -12', 2, Wc) +
      st('M-24 -92L-40 -70L-26 -56', 12) + st('M24 -92L42 -80L44 -104', 12) + st('M44 -100L46 -140', 5) + B('M30 -154h32v16h-32z') +
      B(El(0, -120, 18, 18)) + B('M-20 -124Q-20 -144 0 -144Q20 -144 20 -124Z') + B('M18 -138l14 -6l-4 10l6 6l-14 -2z') +
      ey(-7, -118, 3.6, 0, 0) + ey(7, -118, 3.6, 0, 0) + st('M-12 -125l8 2M12 -125l-8 2', 2, Wc) + st('M-5 -108q5 3 10 0', 2, Wc) + dots([[-6, -66], [4, -60], [-2, -52]], 1.5)]
  ];
  
  const MONS = [
    ['a hungry rat', 'hladová krysa', () =>
      st('M-14 -6q-34 4 -32 -22q2 -18 -16 -20', 4) + legs(-8, 9, -16, 6) + B('M-20 -14Q-28 -64 0 -74Q28 -64 20 -14Q0 -6 -20 -14Z') +
      st('M-16 -58L-6 -44M16 -58L6 -44', 6) + B(El(-15, -102, 9, 10)) + B(El(15, -102, 9, 10)) + B('M-20 -78Q-22 -104 0 -104Q22 -104 20 -78Q10 -66 0 -60Q-10 -66 -20 -78Z') +
      ey(-7, -88, 4.4, 1, 1) + ey(7, -88, 4.4, 1, 1) + Wt('M-5 -68h10v8h-10z') + `<path d="M3 -60q0 10 -2 14" stroke="${Wc}" stroke-width="2" fill="none"/>` + st('M-10 -74l-14 -2M-10 -72l-14 4M10 -74l14 -2M10 -72l14 4', 1.2) +
      dots([[-8, -44], [0, -36], [8, -44], [-6, -26], [6, -26], [0, -50]], 1.6) + st('M26 -52q6 -4 0 -8q6 -4 0 -8', 1.6)],
    ['a shy wisp', 'plachá bludička', () =>
      `<path d="${El(0, 2, 16, 3)}" fill="${Kc}" opacity=".5"/>` + B('M0 -134Q32 -100 26 -62Q22 -34 0 -32Q-22 -34 -26 -62Q-30 -94 -10 -116Q-8 -100 0 -98Q-6 -118 0 -134Z') +
      ey(-7, -70, 4.6, 2, 1) + ey(8, -70, 4.6, 2, 1) + st('M-20 -58L-10 -64M20 -58L10 -66', 6) + st('M-3 -54q3 -2 6 0', 1.8, Wc) +
      dots([[-12, -96], [10, -106], [-4, -116], [14, -84]], 1.6) + st('M32 -110l3 -8l3 8M-36 -84q-6 -6 0 -12', 1.6)],
    ['a grumpy imp', 'mrzutý čertík', () =>
      B('M-10 -72Q-46 -96 -50 -60Q-40 -68 -34 -56Q-26 -66 -14 -56Z') + B('M10 -72Q46 -96 50 -60Q40 -68 34 -56Q26 -66 14 -56Z') +
      st('M10 -20q30 6 26 -20', 3) + B('M32 -44l10 -4l-4 10z') + legs(-7, 8, -30, 6) + B('M-14 -74Q-20 -46 -14 -28L14 -28Q20 -46 14 -74Q0 -78 -14 -74Z') +
      st('M-14 -62L8 -52M14 -62L-8 -50', 6) + B(El(0, -90, 17, 17)) + B('M-12 -102q-8 -10 -4 -22q4 10 10 14zM12 -102q8 -10 4 -22q-4 10 -10 14z') +
      B('M-18 -94l-12 -6l10 -2zM18 -94l12 -6l-10 -2z') + ey(-7, -90, 4, 0, 1) + ey(7, -90, 4, 0, 1) + st('M-13 -98l9 4M13 -98l-9 4', 2.4, Wc) + st('M-5 -79q5 -4 10 0', 2, Wc)],
    ['a greedy goblin', 'hrabivý goblin', () =>
      legs(-8, 10, -32, 7) + B('M-18 -70Q-30 -44 -20 -30L20 -30Q28 -44 18 -70Q0 -76 -18 -70Z') + B('M-20 -32l4 8l4 -8l4 8l4 -8l4 8l4 -8l4 8l4 -8l4 8z') +
      B('M10 -54Q42 -58 38 -28Q34 -14 14 -20Q6 -36 10 -54Z') + st('M14 -52q8 -10 16 0', 2, Wc) + `<text x="18" y="-26" font-family="Patrick Hand" font-size="16" fill="${Wc}">$</text>` +
      st('M-18 -64L-24 -46L-4 -44M18 -62L22 -48', 6) + B('M-18 -98l-30 -10l14 22zM18 -98l30 -10l-14 22z') + B(El(0, -94, 20, 20)) + B('M4 -92l28 10l-24 0z') +
      ey(-7, -98, 4.4, 2, 0) + ey(8, -98, 4.4, 2, 0) + st('M-13 -106l9 4M14 -106l-9 4', 2.2, Wc) + teeth(-10, -82, 16, 4, 4, 1)],
    ['a tired skeleton', 'unavený kostlivec', () =>
      legs(-7, 7, -40, 6) + B('M-16 -88Q-20 -66 -14 -42L14 -42Q20 -66 16 -88Q0 -94 -16 -88Z') +
      [0, 1, 2, 3].map(i => st(`M-12 ${-82 + i * 9}q12 5 24 0`, 2.2, Wc)).join('') + st('M0 -88V-44', 2.2, Wc) + st('M-6 -30h0M6 -30h0M-7 -16h0M7 -16h0', 3, Wc) +
      st('M-16 -84L-28 -64L-24 -48M16 -84L28 -104L18 -124', 6) + st('M-28 -64L-24 -48M28 -104L18 -124', 1.6, Wc) +
      B('M-17 -114Q-18 -134 0 -134Q18 -134 17 -114Q16 -100 8 -96L-8 -96Q-16 -100 -17 -114Z') +
      Wt(El(-7, -116, 5, 5)) + Wt(El(7, -116, 5, 5)) + `<path d="M-12 -116h10M2 -116h10" stroke="${Kc}" stroke-width="2.4"/>` + Wt(El(0, -102, 4, 5)) +
      `<text x="22" y="-132" font-family="Caveat Brush" font-size="16" fill="${Kc}">z z</text>`],
    ['a jealous mimic', 'žárlivý mimik', () =>
      legs(-18, 18, -14, 5) + B('M-34 -50h68v38h-68z') + `<path d="M-34 -38h68M-34 -24h68" stroke="${Wc}" stroke-width="1.4"/>` + Wt('M-6 -46h12v12h-12z') +
      B('M-36 -58Q-34 -90 0 -92Q34 -90 36 -58Z') + teeth(-32, -58, 64, 8, 9, 1) + teeth(-32, -50, 64, 8, -8, 1) +
      `<path d="M2 -50q18 8 12 26q-4 10 -14 4q8 -4 4 -14q-2 -8 -2 -16z" fill="${Rc}" stroke="${Kc}" stroke-width="2"/>` +
      ey(-12, -76, 5.2, 0, 1) + ey(12, -76, 5.2, 0, 1) + st('M-20 -84l12 4M20 -84l-12 4', 2.6, Wc) + st('M40 -70l8 -2M40 -60l8 2', 1.6)],
    ['a lonely wolf', 'osamělý vlk', () =>
      st('M28 -40q24 -4 30 -26', 9) + st('M-24 -36L-26 -2M-12 -34L-12 -2M20 -36L22 -2M30 -38L34 -4', 6) +
      B('M-30 -64Q-34 -38 -22 -32L34 -32Q42 -50 34 -64Q0 -72 -30 -64Z') + B('M-44 -88l-4 -18l12 10zM-28 -92l2 -18l8 14z') +
      B('M-30 -60Q-44 -66 -48 -84Q-46 -96 -30 -96Q-18 -90 -16 -74Z') + B('M-46 -82q-14 4 -18 10q8 4 18 -2z') +
      ey(-36, -84, 3.8, -1, 2) + `<path d="M-38 -77q-3 5 0 7q3 -2 0 -7z" fill="${Wc}"/>` + dots([[-6, -52], [6, -56], [18, -50], [0, -42], [14, -40]], 1.4)],
    ['a sad banshee', 'smutná banshee', () =>
      `<path d="${El(0, 2, 20, 3.5)}" fill="${Kc}" opacity=".5"/>` +
      B('M-24 -100Q-36 -50 -30 -20Q-22 -30 -16 -16Q-8 -28 0 -14Q8 -28 16 -16Q22 -30 30 -20Q36 -50 24 -100Z') +
      B('M-22 -110Q-46 -126 -26 -150Q0 -168 26 -150Q48 -126 22 -110Q30 -70 46 -48Q14 -60 14 -96L-14 -96Q-14 -60 -46 -48Q-30 -70 -22 -110Z') +
      `<path d="M-30 -80q-10 10 -4 22M32 -84q12 10 6 24M-38 -110q-12 6 -10 18" stroke="${Kc}" stroke-width="3" fill="none"/>` +
      ey(-6, -128, 3.4, 0, 1) + ey(7, -128, 3.4, 0, 1) + st('M-11 -134l6 -3M12 -134l-6 -3', 2, Wc) + Wt(El(0, -114, 4, 6)) +
      `<path d="M-6 -122q-3 6 0 8q3 -2 0 -8z" fill="${Wc}"/>` + st('M-14 -100L-26 -112L-14 -124', 6)],
    ['an anxious doppelganger', 'úzkostný dvojník', () =>
      B('M-34 -6Q-40 -60 -30 -100Q-24 -124 -10 -116Q0 -110 10 -116Q24 -124 30 -100Q40 -60 34 -6Q14 2 0 -6Q-14 2 -34 -6Z') +
      ey(-24, -96, 4.4, 0, -1) + ey(-12, -96, 4.4, 0, -1) + ey(12, -96, 4.4, 0, -1) + ey(24, -96, 4.4, 0, -1) +
      teeth(-24, -82, 12, 3, 3) + teeth(12, -82, 12, 3, 3) + st('M-10 -60q10 10 20 0', 7) + st('M-12 -60l4 -6M12 -60l-4 -6', 2, Wc) +
      `<path d="M-40 -110q-3 5 0 7q3 -2 0 -7zM40 -112q-3 5 0 7q3 -2 0 -7zM-44 -94q-3 5 0 7q3 -2 0 -7z" fill="${Kc}"/>` + st('M-38 -40l-8 -2M38 -40l8 -2', 1.6)],
    ['a proud rat king', 'pyšný Krysí král', () =>
      st('M-30 -8q-40 0 -36 -26', 4) + B('M-38 -24Q-48 -100 0 -106Q48 -100 38 -24Q0 -14 -38 -24Z') + `<path d="M-36 -26Q-46 -96 -8 -104" stroke="${Rc}" stroke-width="6" fill="none"/>` +
      legs(-14, 14, -18, 8) + st('M-24 -66L-36 -46L-24 -40M24 -66L36 -46L24 -40', 8) + B(El(-18, -120, 10, 11)) + B(El(18, -120, 10, 11)) +
      B('M-22 -96Q-26 -126 0 -126Q26 -126 22 -96Q12 -80 0 -76Q-10 -80 -22 -96Z') + st('M-12 -106q4 -3 8 0M4 -106q4 -3 8 0', 2, Wc) +
      st('M-8 -86l-16 -2M-8 -84l-16 4M8 -86l16 -2M8 -84l16 4', 1.2) + `<path d="M-16 -126l-2 -18l8 8l10 -14l10 14l8 -8l-2 18z" fill="#f2c03c" stroke="${Kc}" stroke-width="2"/>` +
      dots([[0, -60], [0, -48], [0, -36]], 2.2)],
    ['an angry goblin chief', 'vzteklý goblinní náčelník', () =>
      legs(-14, 14, -40, 11) + B('M-30 -92Q-42 -56 -28 -36L28 -36Q42 -56 30 -92Q0 -102 -30 -92Z') + B('M-30 -40l5 10l5 -10l5 10l5 -10l5 10l5 -10l5 10l5 -10l5 10l5 -10l5 10z') +
      st('M-30 -86L-44 -100L-48 -116', 10) + B('M-54 -112l-4 -48q8 -8 16 0l-4 48z') + dots([[-56, -150], [-46, -142], [-52, -132]], 2) + st('M-60 -158l-6 -4M-42 -160l6 -6M-62 -138l-6 0', 3) +
      st('M30 -86L44 -60L36 -46', 10) + B('M-26 -118l-28 -10l14 22zM26 -118l28 -10l-14 22z') + B(El(0, -114, 25, 23)) +
      `<path d="M-20 -130l2 -16l7 10l3 -14l8 12l8 -12l3 14l7 -10l2 16z" fill="${Wc}" stroke="${Kc}" stroke-width="2.4"/>` +
      ey(-10, -118, 5, -1, 0) + ey(10, -118, 5, -1, 0) + st('M-18 -127l12 5M18 -127l-12 5', 2.8, Wc) + `<path d="M-14 -102q14 14 28 0z" fill="${Rc}"/>` + teeth(-14, -102, 28, 5, 5, 1) +
      st('M34 -136q6 -6 12 -2M38 -126q8 -4 12 2', 2)],
    ['a cold frost dragon', 'chladný drak Mráz', () =>
      st('M20 -24q40 4 42 -24q0 -16 -16 -16q-10 0 -8 10', 8) + B('M44 -44l12 -4l-4 10z') +
      B('M-12 -96Q-60 -132 -66 -84Q-52 -92 -46 -76Q-36 -88 -24 -72Z') + B('M12 -96Q60 -132 66 -84Q52 -92 46 -76Q36 -88 24 -72Z') +
      `<path d="M-60 -92l18 4M-52 -104l14 12M60 -92l-18 4M52 -104l-14 12" stroke="${Wc}" stroke-width="1.4"/>` +
      legs(-14, 14, -30, 10) + B('M-28 -80Q-40 -40 -22 -22Q0 -14 22 -22Q40 -40 28 -80Q0 -94 -28 -80Z') +
      [0, 1, 2, 3].map(i => st(`M-12 ${-66 + i * 10}q12 4 24 0`, 1.6, Wc)).join('') + st('M-26 -66L-34 -46M26 -66L34 -46', 7) +
      B('M-14 -116l-8 -18l14 12zM14 -116l8 -18l-14 12z') + B('M-24 -100Q-26 -126 0 -126Q26 -126 24 -100Q28 -86 16 -80Q0 -76 -16 -80Q-28 -86 -24 -100Z') +
      ey(-9, -106, 4.4, -1, 2) + ey(9, -106, 4.4, -1, 2) + st('M-14 -114l8 3M14 -114l-8 3', 2.2, Wc) + teeth(-8, -86, 16, 4, 3, 1) +
      `<path d="M-26 -90c-10 -4 -18 4 -28 0c4 8 -6 14 -14 12" stroke="${Wc}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M-26 -90c-10 -4 -18 4 -28 0c4 8 -6 14 -14 12" stroke="${Kc}" stroke-width="1.4" fill="none" stroke-dasharray="3 4"/>` +
      [[-50, -140], [48, -148], [58, -116]].map(([x, y]) => st(`M${x - 5} ${y}h10M${x} ${y - 5}v10M${x - 3.5} ${y - 3.5}l7 7M${x + 3.5} ${y - 3.5}l-7 7`, 1.6)).join('')]
  ];

  // ---------- SVG → plátno ----------
  const pending = [];
  function svgCanvas(w, h, vb, body, after) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const src = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}">${body}</svg>`;
    const img = new Image();
    c.inkReady = new Promise(res => {
      img.onload = () => { const g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(img.src); if (after) Promise.resolve(after(g)).then(() => res(c)); else res(c); };
      img.onerror = () => res(c);
    });
    img.src = URL.createObjectURL(new Blob([src], { type: "image/svg+xml" }));
    pending.push(c.inkReady);
    return c;
  }
  const fontsReady = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('40px "Caveat Brush"'), document.fonts.load('20px "Patrick Hand"')]).catch(() => {}) : Promise.resolve();

  // ---------- Postavy (siluety) ----------
  const LOOK_IDX = { hero: 0, villager: 1, elin: 2, mara: 3, guard: 4, tom: 5, oldman: 6, smith: 7 };
  // barevné siluety s tušovým obrysem (jako portrét na kartě hrdiny)
  // postavy a příšery: černé siluety s bílýma očima (jako v návrhu siluet)
  const PCOL = PEOPLE.map(() => Kc), MCOL = MONS.map(() => Kc);
  const OUTLINE = `<filter id="ol" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="3.2" result="d"/><feFlood flood-color="${INK}"/><feComposite in2="d" operator="in" result="o"/><feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
  const tint = (svg, col) => svg.split(`"${Kc}"`).join(`"${col}"`).split('"#000001"').join(`"${INK}"`);
  const peopleSvg = PEOPLE.map((p, i) => tint(p[2](), PCOL[i]));
  const backSvg = peopleSvg.map((s, i) => [`fill="${Wc}"`, `stroke="${Wc}"`, `fill="${INK}"`].reduce((a, k) => a.split(k).join(k.replace(/"#\w+"/, `"${PCOL[i]}"`)), s));
  const charCache = {};
  function charSprite(look, dir, frame) {
    const key = look + dir + (frame || 0);
    if (charCache[key]) return charCache[key];
    const i = LOOK_IDX[look] != null ? LOOK_IDX[look] : 1;
    const body = dir === "up" ? backSvg[i] : peopleSvg[i];
    const tilt = frame === 1 ? -5 : frame === 3 ? 5 : 0, flip = dir === "right" ? -1 : 1;
    const g = `<g transform="scale(${flip},1) rotate(${tilt})">${body}</g>`;
    return (charCache[key] = svgCanvas(16 * K * 2, 24 * K * 2, "-64 -186 128 192", g));
  }

  // ---------- Příšery ----------
  const MON_IDX = { rat: 0, wisp: 1, imp: 2, goblin: 3, skeleton: 4, mimic: 5, wolf: 6, banshee: 7, doppel: 8, ratking: 9, chief: 10, goblinboss: 10, dragon: 11, mentor: 7, player: 8, wraith: 7 };
  const monSvg = MONS.map((m, i) => tint(m[2](), MCOL[i]));
  let measurer = null;
  function bboxOf(body) {
    try {
      if (!measurer) { measurer = document.createElementNS("http://www.w3.org/2000/svg", "svg"); measurer.setAttribute("style", "position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden"); document.body.appendChild(measurer); }
      measurer.innerHTML = `<g>${body}</g>`;
      const b = measurer.firstChild.getBBox(); return b.width ? b : null;
    } catch (e) { return null; }
  }
  function monsterCanvas(i) {
    const b = bboxOf(monSvg[i]) || { x: -80, y: -160, width: 160, height: 160 };
    const side = Math.max(b.width, b.height) + 10, cx = b.x + b.width / 2;
    const vb = `${f(cx - side / 2)} ${f(4 - side)} ${f(side)} ${f(side)}`;
    return svgCanvas(16 * K * 2, 16 * K * 2, vb, monSvg[i]);
  }

  // ---------- Předměty (64×64, podlaha dole) ----------
  const OBJ = {
    crate: () => { setSeed(11); return poly([[12, 24], [44, 24], [52, 16], [20, 16]], { fill: WOOD2 }) + poly([[44, 24], [52, 16], [52, 50], [44, 58]], { fill: WOOD3 }) + rect(12, 24, 32, 34, { fill: WOOD }) + LL([[12, 35, 44, 35], [12, 47, 44, 47], [13, 25, 43, 57], [44, 26, 51, 18]], 1.6) + hatchPoly([[44, 24], [52, 16], [52, 50], [44, 58]], 60, 4, 1.1); },
    barrel: () => { setSeed(12); return `<path d="M16 22Q11 40 16 58L48 58Q53 40 48 22Z" fill="${WOOD}" stroke="${INK}" stroke-width="2.2"/>` + blob(32, 22, 16, 5, { fill: WOOD2 }) + LL([[14, 32, 50, 32], [14, 48, 50, 48]], 3.2) + LL([[24, 25, 23, 57], [40, 25, 41, 57]], 1.2) + hatchRect(40, 26, 9, 30, 70, 3.5, 1); },
    table: () => { setSeed(13); return LL([[16, 34, 14, 58], [48, 34, 50, 58], [24, 34, 24, 52], [40, 34, 40, 52]], 3.4, WOOD3) + LL([[16, 34, 14, 58], [48, 34, 50, 58]], 1) + poly([[8, 34], [56, 34], [52, 24], [12, 24]], { fill: WOOD }) + LL([[20, 25, 18, 33], [32, 25, 32, 33], [44, 25, 46, 33]], 0.9, WOOD3) + rect(8, 34, 48, 5, { fill: WOOD3 }) + `<path d="M18 26v-11h9v11z" fill="${STONE}" stroke="${INK}" stroke-width="1.6"/><path d="M27 17q5 1 0 7" stroke="${INK}" stroke-width="1.6" fill="none"/>` + `<path d="M19 15q4 -3 7 0" stroke="${PAPER}" stroke-width="2" fill="none"/>` + blob(38, 25, 8, 3.5, { fill: SAND, w: 1.4 }) + LL([[34, 24, 36, 26], [39, 23, 41, 25]], 0.9, WOOD3) + blob(48, 27, 3, 2, { fill: RED, w: 1 }); },
    chest: () => { setSeed(14); return  `<path d="M10 30Q10 14 32 14Q54 14 54 30Z" fill="${RED}" stroke="${INK}" stroke-width="2.2"/>` + rect(10, 30, 44, 28, { fill: RED }) + LL([[18, 15, 18, 58], [46, 15, 46, 58]], 4) + L(10, 31, 54, 31, 2.5) + rect(27, 27, 10, 11, { fill: GOLD, w: 1.6 }) + dot(32, 33, 1.4) + hatchRect(11, 44, 42, 13, -30, 4, 1) + [14, 50].map(x => dot(x, 36, 1.4) + dot(x, 50, 1.4)).join(""); },
    chestOpen: () => { setSeed(15); return `<path d="M10 22Q12 6 32 6Q52 6 54 22Z" fill="${PAPER3}" stroke="${INK}" stroke-width="2"/>` + rect(10, 30, 44, 28, { fill: RED }) + poly([[10, 30], [54, 30], [50, 22], [14, 22]], { fill: INK }) + LL([[18, 30, 18, 58], [46, 30, 46, 58]], 4) + dot(26, 26, 3, GOLD) + dot(36, 25, 3, GOLD); },
    scroll: () => { setSeed(16); return `<path d="M14 40Q32 34 50 40L50 52Q32 46 14 52Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/>` + blob(14, 46, 4, 7, { fill: PAPER2, w: 1.6 }) + blob(50, 46, 4, 7, { fill: PAPER2, w: 1.6 }) + LL([[21, 43, 42, 42], [21, 47, 38, 46]], 1) + dot(36, 50, 3, RED); },
    window: () => { setSeed(17); return rect(10, 6, 44, 44, { fill: INK }) + rect(14, 10, 36, 36, { fill: NIGHT, w: 1.4 }) + stipRect(16, 12, 32, 32, 12, 1.3, PAPER) + `<path d="M15 44Q20 30 32 28Q44 30 49 44Z" fill="${PAPER}" opacity=".85"/>` + LL([[32, 10, 32, 46], [14, 28, 50, 28]], 3.4, INK) + `<path d="M6 4Q14 24 10 52L18 52Q16 26 22 4Z" fill="${RED}" stroke="${INK}" stroke-width="1.6"/><path d="M58 4Q50 24 54 52L46 52Q48 26 42 4Z" fill="${RED}" stroke="${INK}" stroke-width="1.6"/>` + rect(4, 2, 56, 4, { fill: WOOD3, w: 1.4 }) + rect(8, 50, 48, 5, { fill: WOOD }) + blob(20, 48, 4, 3, { fill: ORANGE, w: 1.2 }) + L(20, 45, 22, 40, 1, GREEN); },
    fireplace: () => { setSeed(18); let s = `<circle cx="32" cy="46" r="34" fill="${GOLD}" opacity=".2"/>` + rect(4, 4, 56, 56, { fill: STONE }); for (let y = 8; y < 58; y += 9) { s += L(5, y, 59, y, 1.1); for (let x = (y % 2 ? 10 : 18); x < 58; x += 16) s += L(x, y, x, y + 9, 1); } s += `<path d="M14 60V32Q14 18 32 18Q50 18 50 32V60Z" fill="${INK}"/>` + `<path d="M22 58Q20 46 28 40Q28 48 32 46Q30 36 38 32Q36 44 44 46Q46 54 42 58Z" fill="${RED}" stroke="${INK}" stroke-width="1.4"/>` + `<path d="M28 58Q27 50 32 48Q34 53 37 52Q38 56 36 58Z" fill="${GOLD}"/>` + blob(26, 58, 8, 3, { fill: WOOD3, w: 1.2 }) + blob(38, 58, 8, 3, { fill: WOOD2, w: 1.2 }) + L(32, 20, 32, 30, 1.2) + `<path d="M24 30h16l-2 9q-6 4 -12 0z" fill="${ROCK}" stroke="${INK}" stroke-width="1.4"/>` + rect(0, 0, 64, 7, { fill: STONE2 }) + blob(14, 0, 4, 3.5, { fill: GREEN, w: 1.2 }) + rect(46, -4, 7, 5, { fill: RED, w: 1.2 }); return s; },
    mirror: () => { setSeed(19); return blob(32, 28, 17, 23, { fill: INK, jit: 0.02 }) + blob(32, 28, 12, 18, { fill: TEAL, w: 1.4, jit: 0.02 }) + LL([[25, 18, 30, 13], [24, 26, 34, 15]], 1.6, PAPER) + dot(32, 4, 2.5, GOLD); },
    plant: () => { setSeed(20); return [[-30, 18], [-12, 24], [6, 24], [24, 20], [-2, 28]].map(([a, l]) => { const r = a * Math.PI / 180, x = 32 + Math.sin(r) * l, y = 40 - Math.cos(r) * l; return L(32, 42, x, y + 4, 1.6) + blob(x, y, 5, 8, { fill: GREEN, w: 1.6 }); }).join("") + poly([[20, 40], [44, 40], [40, 58], [24, 58]], { fill: ORANGE }) + rect(18, 38, 28, 5, { fill: PAPER2, w: 1.6 }); },
    bench: () => { setSeed(21); return LL([[10, 38, 8, 58], [54, 38, 56, 58], [14, 38, 14, 54], [50, 38, 50, 54]], 3.4, WOOD3) + poly([[4, 38], [60, 38], [56, 30], [8, 30]], { fill: WOOD }) + rect(4, 38, 56, 5, { fill: WOOD3 }) + L(12, 34, 52, 34, 0.9, WOOD3) + blob(42, 30, 10, 4, { fill: BLUE, w: 1.4 }) + LL([[36, 30, 48, 30]], 0.8); },
    candle: () => { setSeed(22); return `<circle cx="32" cy="22" r="20" fill="${GOLD}" opacity=".22"/>` + blob(32, 56, 13, 4.5, { fill: STONE2, w: 1.6 }) + `<path d="M44 56q8 -2 6 -8" stroke="${INK}" stroke-width="1.6" fill="none"/>` + rect(27, 30, 10, 26, { fill: PAPER, w: 1.8 }) + `<path d="M27 32q2 6 4 1q2 4 4 -1" stroke="${INK}" stroke-width="1" fill="${PAPER}"/>` + L(32, 30, 32, 25, 1.4) + `<path d="M32 10Q38 18 35 24Q32 27 29 24Q26 18 32 10Z" fill="${GOLD}" stroke="${INK}" stroke-width="1.4"/><path d="M32 17q2 4 0 7q-2 -3 0 -7z" fill="${ORANGE}"/>`; },
    trapdoor: () => { setSeed(23); return rect(8, 10, 48, 46, { fill: WOOD2, w: 2.4 }) + LL([[20, 11, 20, 55], [32, 11, 32, 55], [44, 11, 44, 55]], 1.2) + rect(8, 18, 48, 4, { fill: INK, w: 1 }) + rect(8, 44, 48, 4, { fill: INK, w: 1 }) + blob(32, 33, 5, 5, { fill: "none", w: 2.2 }) + hatchRect(9, 11, 46, 44, 45, 7, 0.8); },
    armchair: () => { setSeed(24); return `<path d="M14 40V16Q14 8 32 8Q50 8 50 16V40Z" fill="${RED}" stroke="${INK}" stroke-width="2.2"/>` + hatchRect(15, 12, 34, 22, 60, 6, 0.8) + [[24, 18], [40, 18], [32, 26]].map(([a, b]) => dot(a, b, 1.6, INK)).join("") + rect(8, 34, 48, 16, { fill: RED }) + blob(32, 35, 18, 4, { fill: GOLD, w: 1.4 }) + blob(10, 36, 5, 8, { fill: RED }) + blob(54, 36, 5, 8, { fill: RED }) + LL([[12, 50, 12, 58], [52, 50, 52, 58]], 3.2, WOOD3); },
    tissues: () => { setSeed(25); return rect(16, 38, 32, 18, { fill: TEAL }) + `<path d="M24 38Q22 22 32 20Q40 24 38 30Q44 30 40 38Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/>` + L(20, 47, 44, 47, 1); },
    rug: () => { setSeed(26); return rect(4, 14, 56, 42, { fill: RED }) + rect(10, 20, 44, 30, { fill: "none", w: 1.4 }) + blob(32, 35, 9, 7, { fill: GOLD, w: 1.4 }) + LL([[6, 10, 6, 14], [14, 10, 14, 14], [22, 10, 22, 14], [30, 10, 30, 14], [38, 10, 38, 14], [46, 10, 46, 14], [54, 10, 54, 14], [6, 56, 6, 60], [14, 56, 14, 60], [22, 56, 22, 60], [30, 56, 30, 60], [38, 56, 38, 60], [46, 56, 46, 60], [54, 56, 54, 60]], 1.2); },
    desk: () => { setSeed(27); return rect(40, 14, 9, 10, { fill: INK, w: 1 }) +  rect(8, 34, 10, 24, { fill: WOOD2 }) + rect(46, 34, 10, 24, { fill: WOOD2 }) + poly([[4, 34], [60, 34], [56, 24], [8, 24]], { fill: WOOD }) + rect(4, 34, 56, 4, { fill: INK }) + poly([[18, 30], [36, 30], [38, 24], [20, 24]], { fill: PAPER, w: 1.4 }) + LL([[42, 30, 52, 12]], 1.6) + `<path d="M52 12Q58 10 56 18Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>`; },
    clock: () => { setSeed(28); return blob(32, 26, 18, 18, { fill: PAPER, w: 2.6, jit: 0.02 }) + LL([[32, 26, 32, 14], [32, 26, 40, 30]], 2.2) + [0, 1, 2, 3].map(i => dot(32 + Math.cos(i * Math.PI / 2) * 14, 26 + Math.sin(i * Math.PI / 2) * 14, 1.6)).join("") + L(32, 44, 32, 54, 1.6) + dot(32, 56, 3, GOLD); },
    bookshelf: () => { setSeed(29); let s = rect(6, 2, 52, 56, { fill: INK }); const cols = [PAPER, RED, PAPER2, TEAL, GOLD, PAPER, RED]; [8, 26, 44].forEach((y, k) => { let x = 10; while (x < 52) { const w = 4 + Math.floor(R() * 4), h = 12 + Math.floor(R() * 4); s += rect(x, y + 16 - h, w, h, { fill: cols[(x + k) % cols.length], w: 1, over: 0.3 }); x += w + 1; } }); return s; },
    lamp: () => { setSeed(30); return L(32, 24, 32, 56, 2.4) + blob(32, 58, 10, 3, { fill: INK }) + poly([[22, 26], [42, 26], [38, 10], [26, 10]], { fill: GOLD }) + hatchRect(34, 12, 7, 13, 70, 3, 0.8); },
    door: () => { setSeed(31); return `<path d="M14 60V20Q14 6 32 6Q50 6 50 20V60Z" fill="${WOOD}" stroke="${INK}" stroke-width="2.4"/>` + LL([[23, 10, 23, 60], [32, 7, 32, 60], [41, 10, 41, 60]], 1.1) + LL([[15, 24, 49, 24], [15, 46, 49, 46]], 3) + dot(43, 36, 2.2, GOLD); },
    board: () => { setSeed(32); return LL([[14, 30, 12, 60], [50, 30, 52, 60]], 3.4) + rect(6, 6, 52, 34, { fill: WOOD }) + rect(12, 10, 14, 16, { fill: PAPER, w: 1.2 }) + rect(30, 12, 22, 12, { fill: PAPER, w: 1.2 }) + rect(20, 26, 18, 11, { fill: PAPER, w: 1.2 }) + dot(19, 11, 2, RED) + dot(41, 13, 2, RED) + dot(29, 27, 2, RED) + LL([[14, 16, 24, 16], [14, 20, 22, 20], [32, 17, 50, 17], [22, 31, 36, 31]], 1); },
    tower: () => { setSeed(33); return rect(20, 18, 24, 40, { fill: STONE }) + poly([[16, 20], [48, 20], [32, 0]], { fill: RED }) + rect(28, 30, 8, 10, { fill: GOLD, w: 1.4 }) + hatchRect(36, 20, 7, 37, 60, 4, 1) + `<path d="M28 58v-8q4 -4 8 0v8z" fill="${INK}"/>`; },
    tent: () => { setSeed(34); return poly([[6, 56], [58, 56], [32, 12]], { fill: ORANGE }) + poly([[26, 56], [38, 56], [32, 28]], { fill: INK }) + L(32, 12, 32, 4, 1.6) + `<path d="M32 4l10 3l-10 3z" fill="${RED}"/>` + hatchPoly([[32, 12], [58, 56], [38, 56]], 70, 5, 1); },
    peak: () => { setSeed(35); return poly([[2, 58], [62, 58], [34, 6]], { fill: STONE }) + `<path d="M24 26L34 6L44 24L38 22L34 28L29 22Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/>` + hatchPoly([[34, 6], [62, 58], [40, 58]], 70, 4, 1.1) + blob(30, 44, 5, 3, { fill: INK }); },
    oldhouse: () => { setSeed(36); return rect(12, 30, 40, 28, { fill: WOOD }) + poly([[8, 32], [56, 32], [46, 14], [18, 14]], { fill: INK }) + rect(18, 38, 8, 8, { fill: NIGHT, w: 1.4 }) + rect(34, 42, 10, 16, { fill: WOOD3, w: 1.4 }) + LL([[52, 22, 62, 6], [52, 22, 60, 30], [52, 22, 44, 8]], 2.4) + blob(52, 22, 3, 3, { fill: INK }); },
    counter: () => { setSeed(37); return rect(2, 22, 60, 36, { fill: WOOD2 }) + rect(0, 16, 64, 7, { fill: WOOD }); }
  };
  const objCache = {};
  function objCanvas(name) {
    if (objCache[name]) return objCache[name];
    if (OBJ[name]) return (objCache[name] = svgCanvas(S * 2, S * 2, "0 0 64 64", OBJ[name]()));
    if (MON_IDX[name] != null) return (objCache[name] = monsterCanvas(MON_IDX[name]));
    // neznámý sprite: původní pixelová verze
    return (objCache[name] = origSprite ? origSprite(name) : document.createElement("canvas"));
  }
  const origSprite = window.spriteCanvas;
  window.spriteCanvas = objCanvas;
  window.drawSprite = function (canvas, name, scale) {
    const src = objCanvas(name);
    canvas.width = src.width; canvas.height = src.height;
    const x = canvas.getContext("2d");
    const put = () => { x.clearRect(0, 0, canvas.width, canvas.height); x.drawImage(src, 0, 0); };
    put(); if (src.inkReady) { canvas.inkReady = src.inkReady.then(() => { put(); return canvas; }); }
  };

  // ---------- Kreslené předměty z map (náhrady podle jména funkce) ----------
  function made(w, h, vb, body) { return svgCanvas(w * K * 2, h * K * 2, vb, body); }
  function flame(g, x, y, now, s = 1) {
    const k = Math.sin(now / 90) * 0.6 + Math.sin(now / 37) * 0.4;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.beginPath(); g.moveTo(0, -5.5 - k * 0.6); g.quadraticCurveTo(3, -2, 2, 0.5); g.quadraticCurveTo(0, 2, -2, 0.5); g.quadraticCurveTo(-2.6, -2.5, 0, -5.5 - k * 0.6);
    g.fillStyle = RED; g.fill(); g.lineWidth = 0.45; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(0, -3 - k * 0.4); g.quadraticCurveTo(1.4, -1, 0.9, 0.4); g.quadraticCurveTo(0, 1, -0.9, 0.4); g.quadraticCurveTo(-1.2, -1.2, 0, -3 - k * 0.4); g.fillStyle = GOLD; g.fill();
    g.restore();
  }
  const MADE = {};
  function lazy(name, fn) { Object.defineProperty(MADE, name, { configurable: true, enumerable: true, get() { const v = fn(); Object.defineProperty(MADE, name, { value: v }); return v; } }); }
  lazy("fountain", () => { setSeed(41); return made(32, 32, "0 0 128 128", blob(64, 84, 58, 30, { fill: STONE, w: 2.6 }) + blob(64, 82, 46, 21, { fill: WATER, w: 2 }) + `<path d="M40 82q8 -4 16 0M70 90q8 -4 16 0M58 74q6 -3 12 0" stroke="${INK}" stroke-width="1.4" fill="none"/>` + rect(56, 30, 16, 50, { fill: STONE }) + hatchRect(64, 32, 7, 46, 70, 4, 1) + rect(46, 24, 36, 9, { fill: STONE }) + hatchRect(8, 90, 112, 22, -20, 6, 1, INK, 0.2, 1)); });
  lazy("torch", () => { setSeed(42); return made(16, 16, "0 0 64 64", rect(26, 26, 12, 6, { fill: INK, w: 1.4 }) + L(32, 30, 32, 54, 5, WOOD3) + rect(24, 52, 16, 4, { fill: INK, w: 1 })); });
  lazy("sign", () => { setSeed(43); return made(16, 16, "0 0 64 64", L(32, 30, 32, 60, 4) + poly([[4, 6], [52, 6], [60, 17], [52, 28], [4, 28]], { fill: WOOD }) + LL([[12, 14, 44, 14], [12, 21, 36, 21]], 1.4)); });
  lazy("ladder", () => { setSeed(44); return made(16, 24, "0 -32 64 96", LL([[14, -24, 12, 64], [50, -24, 52, 64]], 6) + LL([[14, -24, 12, 64], [50, -24, 52, 64]], 3, WOOD) + LL([-16, 0, 16, 32, 48].map(y => [13, y, 51, y]), 5) + LL([-16, 0, 16, 32, 48].map(y => [14, y, 50, y]), 2.4, WOOD)); });
  lazy("hole", () => { setSeed(45); return made(16, 16, "0 0 64 64", blob(32, 40, 28, 18, { fill: INK, w: 2 }) + `<path d="M6 38Q32 18 58 38" stroke="${INK}" stroke-width="5" fill="none"/>` + hatchRect(4, 18, 56, 14, 30, 4, 1.2, INK, -1, 0.2)); });
  lazy("cmirror", () => { setSeed(46); return made(16, 16, "0 0 64 64", rect(12, 4, 40, 56, { fill: INK }) + rect(17, 9, 30, 46, { fill: TEAL, w: 1.4 }) + LL([[34, 14, 28, 30], [28, 30, 36, 38], [36, 38, 26, 52], [28, 30, 20, 34], [36, 38, 44, 44]], 1.6, INK)); });
  lazy("cobweb", () => { setSeed(47); let segs = []; for (let a = 0; a < 5; a++) { const ang = Math.PI / 2 + a / 4 * Math.PI / 2; segs.push([62, 2, 62 + Math.cos(ang) * 58, 2 + Math.sin(ang) * 58]); } for (let r = 16; r < 60; r += 14) for (let a = 0; a < 4; a++) { const a1 = Math.PI / 2 + a / 4 * Math.PI / 2, a2 = Math.PI / 2 + (a + 1) / 4 * Math.PI / 2; segs.push([62 + Math.cos(a1) * r, 2 + Math.sin(a1) * r, 62 + Math.cos(a2) * r, 2 + Math.sin(a2) * r]); } return made(16, 16, "0 0 64 64", LL(segs, 1.2, INK, 0.3) + blob(36, 28, 5, 5, { fill: INK }) + LL([[31, 25, 25, 21], [31, 30, 25, 34], [41, 25, 47, 21], [41, 30, 47, 34]], 1.2) + dot(34.5, 27, 1, RED) + dot(37.5, 27, 1, RED)); });
  lazy("scratch", () => { setSeed(48); return made(16, 16, "0 0 64 64", LL([[6, 14, 10, 30], [10, 30, 14, 14], [14, 14, 18, 30], [18, 30, 22, 14], [26, 14, 26, 30], [26, 22, 34, 22], [34, 14, 34, 30], [38, 14, 42, 22], [46, 14, 42, 22], [42, 22, 42, 30], [50, 16, 56, 14], [56, 14, 56, 21], [56, 21, 52, 24], [52, 28, 52, 29], [16, 40, 16, 54], [16, 40, 22, 44], [22, 44, 16, 47], [16, 47, 23, 51], [23, 51, 16, 54], [38, 40, 30, 40], [30, 40, 30, 54], [30, 54, 38, 54], [8, 60, 56, 60]], 1.8, INK, 0.4)); });
  lazy("chains", () => { setSeed(49); let s = ""; [18, 44].forEach(x => { for (let y = 4; y < 54; y += 9) s += blob(x, y + 4, 4, 5.5, { fill: "none", w: 2.2, jit: 0.02 }); }); return made(16, 16, "0 0 64 64", s + rect(8, 54, 48, 5, { fill: INK })); });
  lazy("cards", () => { setSeed(50); return made(16, 16, "0 0 64 64", rect(8, 22, 48, 36, { fill: WOOD2 }) + L(8, 36, 56, 36, 1.2) + L(8, 47, 56, 47, 1.2) + rect(12, 4, 16, 24, { fill: PAPER, w: 1.6 }) + rect(32, 8, 16, 24, { fill: RED, w: 1.6 }) + rect(23, 0, 16, 24, { fill: PAPER2, w: 1.6 }) + dot(31, 12, 2.5, INK)); });
  lazy("grid", () => { setSeed(51); let s = rect(4, 4, 56, 56, { fill: STONE }); const segs = []; for (let i = 1; i < 4; i++) { segs.push([4 + i * 14, 5, 4 + i * 14, 59]); segs.push([5, 4 + i * 14, 59, 4 + i * 14]); } s += LL(segs, 1); const letters = "SADWFEARHOPECALM"; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += `<text x="${11 + i * 14}" y="${16 + j * 14}" font-family="Georgia,serif" font-size="11" text-anchor="middle" fill="${INK}">${letters[j * 4 + i]}</text>`; return made(16, 16, "0 0 64 64", s); });
  lazy("stones", () => { setSeed(52); return made(16, 16, "0 0 64 64", blob(16, 46, 12, 9, { fill: STONE2 }) + blob(42, 46, 12, 9, { fill: STONE2 }) + blob(28, 26, 12, 9, { fill: STONE }) + `<text x="16" y="50" font-family="Georgia,serif" font-size="11" text-anchor="middle">A</text><text x="42" y="50" font-family="Georgia,serif" font-size="11" text-anchor="middle">B</text><text x="28" y="30" font-family="Georgia,serif" font-size="11" text-anchor="middle" fill="${RED}">C</text>` + hatchRect(4, 54, 56, 6, 0, 3, 1)); });
  lazy("notes", () => { setSeed(53); return made(16, 16, "0 0 64 64", rect(8, 16, 48, 36, { fill: WOOD2 }) + rect(12, 10, 40, 32, { fill: PAPER, w: 1.6 }) + LL([[16, 18, 46, 18], [16, 24, 44, 24], [16, 30, 40, 30]], 1) + L(44, 4, 46, 30, 2, RED)); });
  lazy("counter", () => { setSeed(54); let s = rect(0, 22, 192, 40, { fill: WOOD2, w: 2.4 }) + rect(-2, 14, 196, 9, { fill: WOOD, w: 2.2 }); for (let x = 14; x < 186; x += 36) s += rect(x, 30, 26, 26, { fill: "none", w: 1.4 }) + hatchRect(x + 2, 32, 22, 22, 60, 6, 0.8); s += `<path d="M120 14v-12h14v12z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/><path d="M134 4q6 2 0 8" stroke="${INK}" stroke-width="1.8" fill="none"/>` + `<path d="M150 14v-12h14v12z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/><path d="M164 4q6 2 0 8" stroke="${INK}" stroke-width="1.8" fill="none"/>` + `<path d="M34 14v-14l4 -6l4 6v14z" fill="${TEAL}" stroke="${INK}" stroke-width="1.8"/>`; return made(48, 24, "0 -32 192 96", s); });
  lazy("stairs", () => { setSeed(55); let s = rect(0, 0, 128, 128, { fill: INK }); for (let i = 0; i < 6; i++) { const y = 4 + i * 20; s += rect(8, y, 112, 14, { fill: i % 2 ? WOOD : WOOD2, w: 1.8 }); } s += hatchRect(8, 4, 112, 34, 0, 4, 1.2, INK); return made(32, 32, "0 0 128 128", s); });
  lazy("rug", () => { setSeed(56); return made(48, 32, "0 0 192 128", rect(8, 12, 176, 104, { fill: RED, w: 2.4 }) + rect(20, 24, 152, 80, { fill: "none", w: 1.6 }) + `<path d="M76 74Q74 54 86 48L82 38L92 46Q96 44 100 46L110 38L106 48Q118 54 116 74Q96 84 76 74Z" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>` + dot(89, 58, 2.2) + dot(103, 58, 2.2) + `<path d="M116 70Q140 64 136 84Q126 78 112 78Z" fill="${GOLD}" stroke="${INK}" stroke-width="2"/>` + LL(Array.from({ length: 22 }, (_, i) => [14 + i * 8, 4, 14 + i * 8, 12]).concat(Array.from({ length: 22 }, (_, i) => [14 + i * 8, 116, 14 + i * 8, 124])), 1.4)); });
  lazy("town", () => { setSeed(57); const h = (x, y, roof) => poly([[x, y + 10], [x + 26, y + 10], [x + 26, y + 30], [x, y + 30]], { fill: PAPER2 }) + poly([[x - 3, y + 11], [x + 29, y + 11], [x + 13, y - 4]], { fill: roof }) + rect(x + 10, y + 20, 6, 10, { fill: INK, w: 1 }); return made(16, 16, "0 0 64 64", h(4, 6, RED) + h(32, 12, BLUE) + h(14, 30, WOOD2)); });
  lazy("cave", () => { setSeed(58); return made(16, 16, "0 0 64 64", poly([[0, 62], [24, 10], [34, 18], [42, 6], [64, 62]], { fill: STONE }) + hatchPoly([[42, 6], [64, 62], [44, 62]], 70, 4, 1) + `<path d="M18 62V50Q18 38 32 38Q46 38 46 50V62Z" fill="${INK}"/>`); });

  function draw(name, ox, oy, w, h, anim) { return (g, X, Y, now) => { g.drawImage(MADE[name], X + ox, Y + oy, w, h); if (anim) anim(g, X, Y, now); }; }
  const DRAWS = {
    drawFountain: draw("fountain", 0, 0, 32, 32, (g, X, Y, now) => {
      g.strokeStyle = INK; g.lineWidth = 0.4; g.lineCap = "round";
      for (let i = 0; i < 3; i++) { const k = ((now / 600 + i / 3) % 1); g.globalAlpha = 1 - k; g.beginPath(); g.ellipse(X + 16, Y + 20.5, 3 + k * 8, 1 + k * 3, 0, 0, 7); g.stroke(); }
      g.globalAlpha = 1; const j = (now / 140) % 4;
      g.beginPath(); g.moveTo(X + 16, Y + 6); g.quadraticCurveTo(X + 11, Y + 3, X + 9, Y + 12 + j * 0.3); g.moveTo(X + 16, Y + 6); g.quadraticCurveTo(X + 21, Y + 3, X + 23, Y + 12 + j * 0.3); g.stroke();
    }),
    drawTorch: draw("torch", 0, 0, 16, 16, (g, X, Y, now) => flame(g, X + 8, Y + 6.5, now, 1)),
    drawSign: draw("sign", 0, 0, 16, 16),
    drawLadder: draw("ladder", 0, -8, 16, 24),
    drawHole: draw("hole", 0, 0, 16, 16, (g, X, Y, now) => { if (Math.floor(now / 900) % 3 === 0) { g.fillStyle = GOLD; g.beginPath(); g.arc(X + 6, Y + 10, 0.9, 0, 7); g.arc(X + 10, Y + 10, 0.9, 0, 7); g.fill(); } }),
    drawCrackedMirror: draw("cmirror", 0, 0, 16, 16),
    drawCobweb: draw("cobweb", 0, 0, 16, 16),
    drawScratches: draw("scratch", 0, 0, 16, 16),
    drawChains: draw("chains", 0, 0, 16, 16),
    drawCards: draw("cards", 0, 0, 16, 16),
    drawLetterGrid: draw("grid", 0, 0, 16, 16, (g, X, Y, now) => { if (Math.floor(now / 600) % 2) { g.strokeStyle = RED; g.lineWidth = 0.6; g.beginPath(); g.ellipse(X + 6.5, Y + 3.5, 5.5, 1.8, 0, 0, 7); g.stroke(); } }),
    drawStones: draw("stones", 0, 0, 16, 16, (g, X, Y, now) => { const fl = (now / 120) % 10; g.fillStyle = PAPER2; g.strokeStyle = INK; g.lineWidth = 0.4; g.beginPath(); g.arc(X + 13, Y - 1 + fl, 1, 0, 7); g.fill(); g.stroke(); }),
    drawNotes: draw("notes", 0, 0, 16, 16),
    drawCounter: draw("counter", 0, -8, 48, 24),
    drawStairs: draw("stairs", 0, 0, 32, 32),
    drawRug: draw("rug", 0, 0, 48, 32),
    drawTown: draw("town", 0, 0, 16, 16),
    drawCaveMouth: draw("cave", 0, 0, 16, 16)
  };

  // ---------- Mapy: ploché barvy, tuš, šrafy ----------
  const BLOCK = "wTPorfW=xFMN#";
  const ROOF = { red: RED, blue: INK, green: INK, brown: INK };
  const BASE = { ".": GRASS, ",": GRASS, '"': GRASS, c: STONE2, p: SAND, w: WATER, b: WATER, T: GRASS, P: GRASS, o: GRASS, r: GRASS, f: GRASS, W: STONE, _: WOOD, s: STONE, d: PAPER, x: ROCK, F: GRASS, M: GRASS, N: PAPER, n: PAPER };
  // Kulisy: nehratelné drobnosti, které dělají místnost útulnou (kreslí se do podlahy/zdi)
  const DECOR = {
    shelf: (X, Y) => rect(X + 4, Y + 30, 56, 5, { fill: WOOD, w: 1.6 }) + LL([[X + 10, Y + 35, X + 14, Y + 42], [X + 54, Y + 35, X + 50, Y + 42]], 1.6) +
      `<path d="M${X + 10} ${Y + 30}v-10q0 -4 4 -4h2q4 0 4 4v10z" fill="${TEAL}" stroke="${INK}" stroke-width="1.4"/>` + rect(X + 24, Y + 18, 9, 12, { fill: RED, w: 1.4 }) + `<path d="M${X + 38} ${Y + 30}v-14h3v-4h4v4h3v14z" fill="${GREEN}" stroke="${INK}" stroke-width="1.4"/>` + blob(X + 54, Y + 25, 4, 5, { fill: GOLD, w: 1.3 }),
    herbs: (X, Y) => L(X + 6, Y + 10, X + 58, Y + 10, 1.6, WOOD3) + [14, 30, 46].map((x, i) => L(X + x, Y + 10, X + x, Y + 18, 1) + `<path d="M${X + x - 6} ${Y + 18}L${X + x} ${Y + 44}L${X + x + 6} ${Y + 18}Z" fill="${[GREEN, DKGREEN, PURPLE][i]}" stroke="${INK}" stroke-width="1.3"/>` + LL([[X + x, Y + 20, X + x, Y + 40]], 0.8)).join(""),
    frame: (X, Y) => rect(X + 14, Y + 10, 36, 28, { fill: WOOD, w: 1.8 }) + rect(X + 19, Y + 15, 26, 18, { fill: TEAL, w: 1.2 }) + poly([[X + 20, Y + 32], [X + 30, Y + 20], [X + 36, Y + 27], [X + 40, Y + 23], [X + 44, Y + 32]], { fill: GREEN, w: 1 }) + dot(X + 39, Y + 19, 2, GOLD),
    pots: (X, Y) => L(X + 4, Y + 8, X + 60, Y + 8, 1.6, WOOD3) + blob(X + 20, Y + 28, 9, 9, { fill: STONE2, w: 1.6 }) + L(X + 20, Y + 8, X + 20, Y + 19, 1.2) + L(X + 20, Y + 37, X + 20, Y + 46, 2.4) + blob(X + 44, Y + 24, 7, 6, { fill: ORANGE, w: 1.6 }) + L(X + 44, Y + 8, X + 44, Y + 18, 1.2),
    banner: (X, Y) => L(X + 12, Y + 6, X + 52, Y + 6, 2.2, WOOD3) + `<path d="M${X + 16} ${Y + 6}V${Y + 44}L${X + 32} ${Y + 36}L${X + 48} ${Y + 44}V${Y + 6}Z" fill="${BLUE}" stroke="${INK}" stroke-width="1.6"/>` + blob(X + 32, Y + 20, 6, 6, { fill: GOLD, w: 1.3 }),
    cat: (X, Y) => blob(X + 32, Y + 42, 16, 10, { fill: ORANGE, w: 1.8 }) + blob(X + 18, Y + 36, 8, 7, { fill: ORANGE, w: 1.8 }) + `<path d="M${X + 12} ${Y + 32}l1 -8l5 5zM${X + 20} ${Y + 30}l4 -7l2 7z" fill="${ORANGE}" stroke="${INK}" stroke-width="1.4"/>` + LL([[X + 14, Y + 36, X + 17, Y + 37], [X + 20, Y + 36, X + 23, Y + 37]], 1.2) + `<path d="M${X + 46} ${Y + 46}q12 4 6 -8" stroke="${INK}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M${X + 46} ${Y + 46}q12 4 6 -8" stroke="${ORANGE}" stroke-width="1.8" fill="none" stroke-linecap="round"/>` + LL([[X + 28, Y + 36, X + 30, Y + 46], [X + 36, Y + 34, X + 38, Y + 46]], 1, WOOD3) + `<text x="${X + 40}" y="${Y + 26}" font-family="Georgia,serif" font-size="9" fill="${INK}" opacity=".7">z</text>`,
    stool: (X, Y) => LL([[X + 22, Y + 40, X + 18, Y + 56], [X + 42, Y + 40, X + 46, Y + 56], [X + 32, Y + 42, X + 32, Y + 54]], 2.6, WOOD3) + blob(X + 32, Y + 38, 13, 5, { fill: WOOD, w: 1.8 }),
    logs: (X, Y) => [[16, 48], [36, 48], [26, 38]].map(([a, b]) => blob(X + a, Y + b, 9, 7, { fill: WOOD, w: 1.6 }) + blob(X + a, Y + b, 4, 3, { fill: "none", stroke: WOOD3, w: 1 })).join(""),
    sacks: (X, Y) => `<path d="M${X + 10} ${Y + 56}Q${X + 6} ${Y + 34} ${X + 16} ${Y + 28}L${X + 14} ${Y + 22}L${X + 26} ${Y + 22}L${X + 24} ${Y + 28}Q${X + 34} ${Y + 34} ${X + 30} ${Y + 56}Z" fill="${SAND}" stroke="${INK}" stroke-width="1.6"/>` + `<path d="M${X + 30} ${Y + 58}Q${X + 28} ${Y + 40} ${X + 38} ${Y + 36}L${X + 37} ${Y + 31}L${X + 48} ${Y + 31}L${X + 47} ${Y + 36}Q${X + 58} ${Y + 40} ${X + 54} ${Y + 58}Z" fill="${SAND}" stroke="${INK}" stroke-width="1.6"/>` + LL([[X + 14, Y + 24, X + 26, Y + 25], [X + 38, Y + 33, X + 47, Y + 34]], 1.6, WOOD3),
    books: (X, Y) => rect(X + 16, Y + 46, 32, 8, { fill: RED, w: 1.4 }) + rect(X + 19, Y + 38, 28, 8, { fill: BLUE, w: 1.4 }) + rect(X + 17, Y + 30, 30, 8, { fill: GREEN, w: 1.4 }) + blob(X + 44, Y + 26, 4, 5, { fill: GOLD, w: 1.2 }),
    basket: (X, Y) => `<path d="M${X + 14} ${Y + 40}h36l-4 16h-28z" fill="${WOOD}" stroke="${INK}" stroke-width="1.6"/>` + LL([[X + 18, Y + 46, X + 46, Y + 46], [X + 20, Y + 51, X + 44, Y + 51]], 1, WOOD3) + `<path d="M${X + 18} ${Y + 40}q14 -22 28 0" stroke="${INK}" stroke-width="1.8" fill="none"/>` + blob(X + 26, Y + 38, 5, 4, { fill: RED, w: 1.2 }) + blob(X + 36, Y + 37, 5, 4, { fill: GREEN, w: 1.2 }),
    bones: (X, Y) => LL([[X + 16, Y + 40, X + 44, Y + 50], [X + 22, Y + 54, X + 40, Y + 36]], 3.2) + LL([[X + 16, Y + 40, X + 44, Y + 50], [X + 22, Y + 54, X + 40, Y + 36]], 1.6, PAPER) + [[16, 40], [44, 50], [22, 54], [40, 36]].map(([a, b]) => blob(X + a, Y + b, 2.6, 2.6, { fill: PAPER, w: 1.2 })).join(""),
    skull: (X, Y) => `<path d="M${X + 22} ${Y + 48}Q${X + 18} ${Y + 30} ${X + 32} ${Y + 28}Q${X + 46} ${Y + 30} ${X + 42} ${Y + 48}L${X + 38} ${Y + 54}H${X + 26}Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.8"/>` + blob(X + 27, Y + 40, 3.5, 4, { fill: INK, stroke: null }) + blob(X + 37, Y + 40, 3.5, 4, { fill: INK, stroke: null }) + LL([[X + 29, Y + 50, X + 29, Y + 54], [X + 32, Y + 50, X + 32, Y + 54], [X + 35, Y + 50, X + 35, Y + 54]], 1),
    puddle: (X, Y) => blob(X + 32, Y + 40, 22, 9, { fill: TEAL, w: 1.6, jit: 0.15 }) + LL([[X + 20, Y + 38, X + 28, Y + 37], [X + 34, Y + 43, X + 42, Y + 42]], 1, PAPER),
    rubble: (X, Y) => [[18, 46, 7], [30, 50, 9], [42, 44, 6], [26, 38, 5], [46, 54, 4]].map(([a, b, r]) => blob(X + a, Y + b, r, r * 0.8, { fill: STONE2, w: 1.4, jit: 0.25, n: 7 })).join(""),
    candles: (X, Y) => [[22, 12], [32, 18], [42, 10]].map(([a, hh]) => rect(X + a - 3, Y + 54 - hh, 6, hh, { fill: PAPER, w: 1.3 }) + `<path d="M${X + a} ${Y + 44 - hh}q4 5 0 8q-4 -3 0 -8z" fill="${GOLD}" stroke="${INK}" stroke-width="1"/>`).join("") + `<circle cx="${X + 32}" cy="${Y + 36}" r="22" fill="${GOLD}" opacity=".18"/>`,
    lantern: (X, Y) => L(X + 32, Y + 2, X + 32, Y + 12, 1.4) + rect(X + 24, Y + 12, 16, 20, { fill: GOLD, w: 1.8 }) + LL([[X + 32, Y + 12, X + 32, Y + 32], [X + 24, Y + 22, X + 40, Y + 22]], 1.2) + `<circle cx="${X + 32}" cy="${Y + 22}" r="24" fill="${GOLD}" opacity=".2"/>`
  };
  function paintMap(map) {
    const w = map.tiles[0].length, h = map.tiles.length;
    const at = (x, y) => (y < 0 || y >= h || x < 0 || x >= w) ? (map.edge || "x") : map.tiles[y][x];
    const blocked = new Uint8Array(w * h);
    const pal = map.wallPal || ["#4a3040", "#7a5468", "#6a4428"];
    const fills = {}; const add = (col, x, y) => { (fills[col] = fills[col] || []).push(`M${x * S} ${y * S}h${S}v${S}h-${S}z`); };
    let g = "", fg = "";
    setSeed((map.seed || 1) * 7919);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = at(x, y);
      if (BLOCK.includes(t)) blocked[y * w + x] = 1;
      let col = BASE[t];
      if (t === "=") col = map.cave ? PAPER : (at(x, y + 1) !== "=" && y + 1 < h ? (map.id === "inn" ? GOLD : PAPER2) : INK);
      add(col || ROCK, x, y);
    }
    Object.keys(fills).forEach(c => { g += `<path d="${fills[c].join("")}" fill="${c}"/>`; });
    const near = (x, y, set) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => set.includes(at(x + dx, y + dy)));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = at(x, y), X = x * S, Y = y * S;
      switch (t) {
        case ".": case '"': if (R() < 0.55) g += tuft(X + rr(10, 54), Y + rr(18, 58), 1, DKGREEN); if (R() < 0.3) g += tuft(X + rr(10, 54), Y + rr(18, 58), 0.8, DKGREEN); break;
        case ",": g += tuft(X + rr(8, 28), Y + rr(30, 58), 1, DKGREEN); for (let i = 0; i < 3; i++) g += blob(X + rr(10, 54), Y + rr(10, 54), 3.4, 3.4, { fill: [RED, GOLD, PAPER, PURPLE][Math.floor(R() * 4)], w: 1.3 }); break;
        case "c": for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const cx = X + 11 + i * 21 + (j % 2 ? -6 : 3), cy = Y + 11 + j * 21; g += blob(cx, cy, 8.5, 7.5, { fill: STONE, w: 1.5, jit: 0.12, n: 9 }); } break;
        case "p": g += stipRect(X, Y, S, S, 9, 1.3, WOOD2); break;
        case "w": case "b": {
          g += LL([[X + rr(4, 20), Y + rr(10, 28), X + rr(26, 40), Y + rr(10, 28)], [X + rr(24, 40), Y + rr(38, 56), X + rr(46, 60), Y + rr(38, 56)]], 1.8, PAPER, 1.5);
          const water = "wb"; const segs = [];
          if (!water.includes(at(x, y - 1))) segs.push([X, Y + 1, X + S, Y + 1]); if (!water.includes(at(x, y + 1))) segs.push([X, Y + S - 1, X + S, Y + S - 1]);
          if (!water.includes(at(x - 1, y))) segs.push([X + 1, Y, X + 1, Y + S]); if (!water.includes(at(x + 1, y))) segs.push([X + S - 1, Y, X + S - 1, Y + S]);
          g += LL(segs, 3, INK, 0.8);
          if (t === "b") { const horiz = water.includes(at(x, y - 1)) && water.includes(at(x, y + 1)); g += rect(X, Y, S, S, { fill: WOOD, w: 1.2, over: 0 }); const ps = []; for (let k = 8; k < S; k += 9) ps.push(horiz ? [X + k, Y + 2, X + k, Y + S - 2] : [X + 2, Y + k, X + S - 2, Y + k]); g += LL(ps, 1.4); g += horiz ? LL([[X, Y + 3, X + S, Y + 3], [X, Y + S - 3, X + S, Y + S - 3]], 4) : LL([[X + 3, Y, X + 3, Y + S], [X + S - 3, Y, X + S - 3, Y + S]], 4); }
          break;
        }
        case "T": g += blob(X + 32, Y + 58, 20, 5, { fill: GRASS2, stroke: null }) + rect(X + 27, Y + 34, 10, 24, { fill: WOOD3, w: 1.8 });
          fg += blob(X + 32, Y + 22, 30, 27, { fill: GREEN, w: 2.4, jit: 0.1 }) + hatchCircle(X + 32, Y + 22, 27, 5, 1.2, 0.2, -45, DKGREEN) + blob(X + 22, Y + 12, 7, 5, { fill: GRASS, stroke: null }); break;
        case "P": g += blob(X + 32, Y + 58, 18, 5, { fill: GRASS2, stroke: null }) + rect(X + 28, Y + 46, 8, 13, { fill: WOOD3, w: 1.6 });
          fg += poly([[X + 6, Y + 50], [X + 58, Y + 50], [X + 32, Y + 18]], { fill: DKGREEN, w: 2.2 }) + poly([[X + 11, Y + 30], [X + 53, Y + 30], [X + 32, Y - 2]], { fill: DKGREEN, w: 2.2 }) + poly([[X + 17, Y + 10], [X + 47, Y + 10], [X + 32, Y - 18]], { fill: DKGREEN, w: 2.2 }) + (map.snow ? LL([[X + 26, Y - 10, X + 32, Y - 16], [X + 18, Y + 26, X + 30, Y + 22], [X + 36, Y + 44, X + 50, Y + 46]], 3, PAPER, 0.4) : ""); break;
        case "o": g += blob(X + 32, Y + 38, 24, 19, { fill: GREEN, w: 2.2, jit: 0.12 }) + hatchCircle(X + 32, Y + 38, 18, 5, 1.1, 0.2, -45, DKGREEN); break;
        case "r": g += blob(X + 32, Y + 40, 24, 17, { fill: STONE, w: 2.2, jit: 0.15, n: 10 }) + hatchRect(X + 34, Y + 30, 20, 22, 60, 4, 1.1, INK) + blob(X + 32, Y + 40, 24, 17, { fill: "none", w: 0.1, stroke: null }); break;
        case "f": g += LL([[X, Y + 30, X + S, Y + 30], [X, Y + 44, X + S, Y + 44]], 5) + LL([[X, Y + 30, X + S, Y + 30], [X, Y + 44, X + S, Y + 44]], 2.4, WOOD) + rect(X + 26, Y + 20, 10, 34, { fill: WOOD, w: 1.8 }); break;
        case "W": for (let j = 0; j < 4; j++) g += LL([[X, Y + j * 16, X + S, Y + j * 16]], 1.4) + LL([0, 1].map(i => { const xx = X + (j % 2 ? 16 : 0) + i * 32; return [xx, Y + j * 16, xx, Y + j * 16 + 16]; }), 1.4); break;
        case "_": { const segs = []; for (let j = 0; j < 4; j++) { segs.push([X, Y + j * 16, X + S, Y + j * 16]); const jx = X + ((x * 3 + j * 5) % 4) * 16 + 8; segs.push([jx, Y + j * 16, jx, Y + j * 16 + 16]); } g += LL(segs, 1.3, WOOD3, 0.4); { const gr = []; for (let j = 0; j < 4; j++) if (R() < 0.6) { const yy = Y + j * 16 + rr(5, 11), xa = X + rr(2, 30); gr.push([xa, yy, xa + rr(10, 26), yy + rr(-1, 1)]); } g += LL(gr, 0.9, WOOD2, 0.3); }
          if (R() < 0.18) { const kx = X + rr(10, 54), ky = Y + Math.floor(rr(0, 4)) * 16 + 8; g += blob(kx, ky, 3, 2, { fill: WOOD2, stroke: WOOD3, w: 0.9 }); }
          { const nails = []; for (let j = 0; j < 4; j++) { const jx = X + ((x * 3 + j * 5) % 4) * 16 + 8; nails.push(dot(jx - 3, Y + j * 16 + 4, 0.9, WOOD3), dot(jx + 3, Y + j * 16 + 12, 0.9, WOOD3)); } g += nails.join(""); }
          break; }
        case "s": g += LL([[X, Y, X + S, Y], [X, Y, X, Y + S], [X, Y + 32, X + S, Y + 32], [X + 32, Y, X + 32, Y + S]], 1.2, STONE2, 0.5);
          if (R() < 0.25) { const cx = X + rr(6, 40), cy = Y + rr(6, 40); g += LL([[cx, cy, cx + 6, cy + 4], [cx + 6, cy + 4, cx + 9, cy + 11]], 0.9, STONE2, 0.3); }
          if (R() < 0.3) g += stipRect(X + 4, Y + 4, 56, 56, 4, 0.9, STONE2); break;
        case "d": g += LL([[X, Y, X + S, Y], [X, Y, X, Y + S], [X, Y + 32, X + S, Y + 32], [X + 32, Y, X + 32, Y + S]], 0.6, "rgba(29,27,32,.18)", 0.2) + stipRect(X, Y, S, S, 6, 1, INK); for (let i = 0; i < 2; i++) if (R() < 0.3) g += blob(X + rr(10, 54), Y + rr(10, 54), rr(3, 6), rr(2.5, 4), { fill: STONE2, w: 1.1, jit: 0.2, n: 8 }); if (R() < 0.2) g += LL([[X + rr(5, 30), Y + rr(5, 59), X + rr(34, 59), Y + rr(5, 59)]], 0.9, WOOD3, 1); break;
        case "=": {
          const floorBelow = at(x, y + 1) !== "=" && y + 1 < h;
          if (map.cave) {
            const nearFloor = near(x, y, "_sd.") || "_sd".includes(at(x + 1, y + 1)) || "_sd".includes(at(x - 1, y + 1));
            const flo = (dx, dy) => "_sd.".includes(at(x + dx, y + dy));
            if (nearFloor) g += hatchRect(X, Y, S, S, 45, 4, 1.3, INK) + hatchRect(X, Y, S, S, -45, 6, 1, INK);
            else g += stipRect(X, Y, S, S, R() < 0.5 ? 14 : 5, 1.3, INK);
            if (floorBelow) { g += rect(X, Y + S - 18, S, 18, { fill: PAPER, w: 2, over: 0 }); const b = [[X, Y + S - 9, X + S, Y + S - 9]]; for (let i = 0; i < 4; i++) { const xx = X + i * 16 + 8; b.push([xx, Y + S - 18, xx, Y + S - 9]); b.push([xx - 8, Y + S - 9, xx - 8, Y + S]); } g += LL(b, 1.2, INK, 0.3); }
            const edge = []; if (flo(0, 1)) edge.push([X, Y + S, X + S, Y + S]); if (flo(0, -1)) edge.push([X, Y, X + S, Y]); if (flo(-1, 0)) edge.push([X, Y, X, Y + S]); if (flo(1, 0)) edge.push([X + S, Y, X + S, Y + S]);
            g += LL(edge, 4, INK, 0.4);
          } else if (floorBelow) {
            const segs = [[X, Y + S - 2, X + S, Y + S - 2]];
            if (map.id === "inn") { for (let i = 0; i < 4; i++) segs.push([X + i * 16 + 4, Y + 4, X + i * 16 + 4, Y + S - 8]); }
            else for (let j = 0; j < 4; j++) { segs.push([X, Y + j * 14 + 4, X + S, Y + j * 14 + 4]); for (let i = 0; i < 2; i++) { const xx = X + (j % 2 ? 16 : 0) + i * 32 + 8; segs.push([xx, Y + j * 14 + 4, xx, Y + j * 14 + 18]); } }
            g += LL(segs, 1.4, INK, 0.4) + rect(X, Y + S - 8, S, 7, { fill: INK, w: 1.6, over: 0 });
            if (at(x, y - 1) === "=") g += rect(X, Y, S, 6, { fill: INK, w: 1.6, over: 0 });
          }
          break;
        }
        case "F": for (let i = 0; i < 3; i++) { const cx = X + [16, 46, 30][i], cy = Y + [22, 26, 46][i]; g += rect(cx - 3, cy + 6, 6, 10, { fill: WOOD3, w: 1.2 }) + blob(cx, cy, 15, 13, { fill: i === 2 ? PAPER2 : PAPER, w: 1.8, jit: 0.1 }) + hatchCircle(cx, cy, 13, 4, 1, 0.3); } break;
        case "M": case "N": {
          g += poly([[X - 4, Y + 60], [X + 68, Y + 60], [X + 34, Y + 4]], { fill: STONE, w: 2.2 }) + hatchPoly([[X + 34, Y + 4], [X + 68, Y + 60], [X + 40, Y + 60]], 65, 5, 1.1);
          if (t === "N" || map.snow) g += `<path d="M${X + 22} ${Y + 24}L${X + 34} ${Y + 4}L${X + 47} ${Y + 26}L${X + 41} ${Y + 22}L${X + 35} ${Y + 30}L${X + 29} ${Y + 22}Z" fill="${PAPER}" stroke="${INK}" stroke-width="1.6"/>`;
          break;
        }
        case "n": g += stipRect(X, Y, S, S, 4, 1.2, STONE2); break;
      }
      // stín pod stěnou interiéru
      if (!BLOCK.includes(t) && at(x, y - 1) === "=") g += hatchRect(X, Y, S, 12, -50, 5, 1.1, INK) + `<rect x="${X}" y="${Y}" width="${S}" height="10" fill="${INK}" opacity=".18"/>`;
    }
    (map.decor || []).forEach(d => { if (DECOR[d.k]) { setSeed(d.x * 13 + d.y * 7 + 3); g += DECOR[d.k](d.x * S, d.y * S); } });
    const signs = [];
    (map.buildings || []).forEach(b => {
      g += building(b, signs);
      for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) blocked[yy * w + xx] = 1;
    });
    const ground = svgCanvas(w * S, h * S, `0 0 ${w * S} ${h * S}`, g, (cx) => fontsReady.then(() => signs.forEach(s => {
      cx.font = `${s.size}px "Caveat Brush", "Patrick Hand", cursive`; cx.fillStyle = INK; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(s.text, s.x, s.y);
    })));
    const fgc = svgCanvas(w * S, h * S, `0 0 ${w * S} ${h * S}`, fg);
    return { ground, fg: fgc, blocked, w, h, k: K };
  }
  function building(b, signs) {
    setSeed(b.x * 31 + b.y * 17 + 5);
    const X = b.x * S, Y = b.y * S, W = b.w * S, H = b.h * S, roofH = (b.h - 2) * S + 24, wallY = Y + roofH, wallH = H - roofH;
    const stone = b.wall === "stone", rc = ROOF[b.roof || "red"];
    let s = `<rect x="${X + 6}" y="${Y + H - 4}" width="${W}" height="10" fill="${INK}" opacity=".25"/>`;
    // zeď
    s += rect(X, wallY, W, wallH, { fill: stone ? STONE : PAPER2, w: 2.4 });
    if (stone) { const segs = []; for (let yy = 0; yy < wallH; yy += 16) { segs.push([X, wallY + yy, X + W, wallY + yy]); for (let xx = (yy / 16) % 2 ? 16 : 0; xx < W; xx += 32) segs.push([X + xx, wallY + yy, X + xx, wallY + yy + 16]); } s += LL(segs, 1.2, STONE2, 0.4); }
    else { const segs = [[X, wallY + 6, X + W, wallY + 6], [X, wallY + wallH / 2, X + W, wallY + wallH / 2]]; for (let xx = 4; xx <= W - 4; xx += 128) segs.push([X + xx, wallY, X + xx, wallY + wallH]); segs.push([X + W - 5, wallY, X + W - 5, wallY + wallH]); s += LL(segs, 5, WOOD3, 0.4); }
    // okna a dveře
    const doorX = X + (b.door != null ? b.door : Math.floor(b.w / 2)) * S;
    for (let xx = X + 18; xx < X + W - 40; xx += 64) {
      if (Math.abs(xx - doorX) < 56) continue;
      const wy = wallY + 22;
      s += rect(xx, wy, 40, 36, { fill: b.lit ? GOLD : NIGHT, w: 2.4 }) + LL([[xx + 20, wy, xx + 20, wy + 36], [xx, wy + 18, xx + 40, wy + 18]], 2.6) + rect(xx - 4, wy + 36, 48, 6, { fill: WOOD, w: 1.6 });
      if (b.lit) s += `<rect x="${xx - 12}" y="${wy - 10}" width="64" height="56" fill="${GOLD}" opacity=".18" rx="20"/>`;
    }
    s += `<path d="M${doorX + 8} ${wallY + wallH}V${wallY + wallH - 50}Q${doorX + 32} ${wallY + wallH - 66} ${doorX + 56} ${wallY + wallH - 50}V${wallY + wallH}Z" fill="${WOOD}" stroke="${INK}" stroke-width="2.4"/>` +
      LL([[doorX + 24, wallY + wallH - 56, doorX + 24, wallY + wallH], [doorX + 40, wallY + wallH - 56, doorX + 40, wallY + wallH]], 1.2) + dot(doorX + 47, wallY + wallH - 26, 2.4, GOLD) + rect(doorX + 2, wallY + wallH - 4, 60, 6, { fill: STONE2, w: 1.4 });
    // střecha: řady tašek
    s += rect(X - 8, Y, W + 16, roofH, { fill: rc, w: 2.6 });
    { const segs = []; for (let yy = 14; yy < roofH - 4; yy += 14) { segs.push([X - 6, Y + yy, X + W + 6, Y + yy]); for (let xx = ((yy / 14) % 2 ? 10 : 0); xx < W + 8; xx += 20) segs.push([X - 6 + xx, Y + yy - 14, X - 6 + xx + 2, Y + yy]); } s += LL(segs, 1.2, INK, 0.5); }
    s += hatchRect(X - 8, Y + roofH - 16, W + 16, 16, 45, 5, 1.1) + rect(X - 10, Y - 4, W + 20, 8, { fill: rc, w: 2.4 });
    if (b.chimney !== false) { const cx = X + W - 72; s += rect(cx, Y - 28, 26, 34, { fill: STONE2, w: 2.2 }) + rect(cx - 3, Y - 32, 32, 7, { fill: STONE, w: 2 }) + `<path d="M${cx + 13} ${Y - 36}q-10 -10 0 -18q10 -8 0 -18" stroke="${INK}" stroke-width="1.6" fill="none" opacity=".5"/>`; }
    if (b.sign) {
      const sw = b.sign.length * 15 + 26, sx = doorX + 64, sy = wallY + 8;
      s += LL([[sx + 8, sy - 10, sx + 8, sy], [sx + sw - 8, sy - 10, sx + sw - 8, sy]], 1.6) + rect(sx, sy, sw, 30, { fill: WOOD, w: 2.2 });
      signs.push({ text: b.sign, x: sx + sw / 2, y: sy + 16, size: 24 });
    }
    return s;
  }

  // ---------- Napojení na hru ----------
  if (window.ART) { window.ART.charSprite = charSprite; window.ART.paintMap = paintMap; }
  if (window.MAPS) Object.values(window.MAPS).forEach(m => { m.bg = PAPER; m.dark = false; });
  window.INK = { K, DRAWS, flame, colors: { INK, PAPER, PAPER2, PAPER3, RED, GOLD, TEAL, NIGHT, GREEN, DKGREEN, BLUE, WATER, ORANGE, PURPLE, WOOD, STONE, ROCK },
    ready: () => Promise.all(pending.slice()) };
  // přednačíst postavy a příšery, ať jsou hned po startu
  ["hero", "mara", "elin", "guard", "tom", "oldman", "smith"].forEach(l => ["down", "up", "left", "right"].forEach(d => charSprite(l, d, 0)));
})();
