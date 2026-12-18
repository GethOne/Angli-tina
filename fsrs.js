/* Zjednodušené FSRS-4.5 (rozložené opakování).
   Hodnocení: 1 = "Ještě ne" (Again), 3 = "Věděl jsem" (Good). */
(function () {
  const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
    1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const FACTOR = 19 / 81, DECAY = -0.5, RETENTION = 0.9;
  const DAY = 86400000;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

  function retrievability(elapsedDays, s) {
    return Math.pow(1 + FACTOR * elapsedDays / s, DECAY);
  }
  function intervalDays(s) {
    const i = (s / FACTOR) * (Math.pow(RETENTION, 1 / DECAY) - 1);
    return clamp(Math.round(i), 1, 365);
  }
  const d0 = g => clamp(W[4] - (g - 3) * W[5], 1, 10);

  /* card: {s, d, last, due, reps, lapses}; vrací nový objekt */
  function review(card, grade, now) {
    now = now || Date.now();
    const c = Object.assign({ reps: 0, lapses: 0 }, card);
    if (!c.s) {
      c.s = W[grade - 1];
      c.d = d0(grade);
    } else {
      const elapsed = Math.max(0, (now - (c.last || now)) / DAY);
      const r = retrievability(elapsed, c.s);
      const sameDay = elapsed < 0.5;
      // obtížnost
      const dNew = c.d - W[6] * (grade - 3);
      c.d = clamp(W[7] * d0(3) + (1 - W[7]) * dNew, 1, 10);
      if (sameDay) {
        c.s = c.s * Math.exp(W[15] * (grade - 3 + W[16]) * 0.1);
        if (grade === 1) c.s = Math.min(c.s, W[0]);
      } else if (grade === 1) {
        c.s = W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
      } else {
        c.s = c.s * (Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) + 1);
      }
    }
    c.s = clamp(c.s, 0.1, 36500);
    c.reps += 1;
    if (grade === 1) c.lapses += 1;
    c.last = now;
    // "Ještě ne" = vrátí se ještě dnes / zítra, jinak podle stability
    c.due = grade === 1 ? now + 10 * 60000 : now + intervalDays(c.s) * DAY;
    return c;
  }

  window.FSRS = { review, retrievability, intervalDays };
})();
