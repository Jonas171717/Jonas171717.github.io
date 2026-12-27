/* Computergegner: wirft Dart für Dart mit Streuung auf die Scheibe (Maße in mm). */
(function (root) {
  'use strict';
  const Engine = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
  const ORDER = Engine.ORDER;

  function scoreAt(x, y) {
    const r = Math.hypot(x, y);
    if (r <= 6.35) return {v: 50, t: 'Bull', dbl: true};
    if (r <= 15.9) return {v: 25, t: '25'};
    if (r > 170) return {v: 0, t: '0'};
    const n = ORDER[Math.floor(((Math.atan2(x, -y) * 180 / Math.PI + 369) % 360) / 18)];
    if (r >= 162) return {v: 2 * n, t: 'D' + n, dbl: true};
    if (r >= 99 && r <= 107) return {v: 3 * n, t: 'T' + n};
    return {v: n, t: '' + n};
  }

  function point(label) {
    if (label === 'Bull') return [0, 0];
    if (label === '25') return [0, -11];
    const ring = label[0] === 'T' ? 103 : label[0] === 'D' ? 166 : 135;
    const n = Number(label.replace(/^[TD]/, ''));
    const a = ORDER.indexOf(n) * 18 * Math.PI / 180;
    return [ring * Math.sin(a), -ring * Math.cos(a)];
  }

  const LEAVES = [32, 40, 16, 36, 24, 8, 20, 12, 4, 2, 28, 38, 34, 30, 26, 22, 18, 14, 10, 6];

  /** Worauf zielt der Computer bei diesem Rest? */
  function target(rest, dartsLeft) {
    const route = Engine.checkout(rest, dartsLeft);
    if (route) return route[0];
    if (rest <= 61) {
      const leave = LEAVES.find(d => rest - d >= 1 && rest - d <= 20);
      return leave ? String(rest - leave) : '20';
    }
    return 'T20';
  }

  function gauss(rng) {
    return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  }

  /* Gemessen mit tools/eichen.js: [Streuung in mm, 3-Dart-Average über ganze 501-Legs] */
  const TABLE = [[3, 139.2], [5, 115.7], [7, 97.7], [9, 84.1], [11, 73.1], [13, 63.6], [15, 55.9], [17, 50.5],
    [19, 45.1], [22, 39.2], [25, 34.9], [29, 30.5], [34, 26], [40, 22], [48, 17.7], [60, 13.4], [80, 8.8]];

  function sigmaFor(avg) {
    if (avg >= TABLE[0][1]) return TABLE[0][0];
    for (let k = 1; k < TABLE.length; k++) {
      const [s2, a2] = TABLE[k], [s1, a1] = TABLE[k - 1];
      if (avg >= a2) return s1 + (a1 - avg) / (a1 - a2) * (s2 - s1);
    }
    return TABLE[TABLE.length - 1][0];
  }

  /** Eine komplette Aufnahme. needsDouble = Double In, noch nicht im Leg. */
  function throwVisit(rest, sigma, rng = Math.random, needsDouble = false) {
    let left = rest, dbl = 0, bust = false, waiting = needsDouble;
    const hits = [];
    for (let d = 0; d < 3 && left > 0 && !bust; d++) {
      const onDouble = !!Engine.checkout(left, 1);
      const label = waiting ? 'D20' : target(left, 3 - d);
      const s = label[0] === 'D' || label === 'Bull' ? sigma * 0.8 : sigma;
      const [tx, ty] = point(label);
      const x = tx + gauss(rng) * s, y = ty + gauss(rng) * s;
      const hit = scoreAt(x, y);
      if (onDouble) dbl++;
      hits.push({x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, t: hit.t});
      if (waiting) { if (!hit.dbl) continue; waiting = false; }
      const next = left - hit.v;
      if (next < 0 || next === 1 || (next === 0 && !hit.dbl)) bust = true;
      else left = next;
    }
    return {score: bust ? 0 : rest - left, darts: hits.length, dbl, bust, hits};
  }

  /* ---------- Ein Leg nah am angezeigten Average ---------- */
  /* Reiner Zufall streut bei Amateuren riesig: mit „39“ wäre jedes zehnte Leg eine 55.
     Darum wird das Leg ab dem jetzigen Stand probeweise zu Ende gespielt, und nur wenn es im Rahmen bleibt,
     zählt die erste Aufnahme daraus. */
  const band = avg => Math.max(4, avg * 0.07);        // so weit darf ein Leg abweichen
  const ceiling = avg => avg * 1.15 + 3;              // so hoch darf die laufende Anzeige klettern

  function playOut(leg, sigma, center, rng) {
    let rest = leg.rest, darts = leg.darts, visits = leg.visits, first = null, over = 0;
    while (rest > 0 && darts < 600) {
      const v = throwVisit(rest, sigma, rng, leg.doubleIn && rest === leg.start);
      first = first || v;
      rest -= v.score;
      darts += rest ? 3 : v.darts;
      visits++;
      if (rest > 0 && visits >= 3) over = Math.max(over, (leg.start - rest) / darts * 3 - ceiling(center));
    }
    const off = rest ? Infinity : Math.max(0, Math.abs(leg.start / darts * 3 - center) - band(center)) + over;
    return {first, off};
  }

  /* 301, 101 und Double In ergeben von Haus aus andere Werte als 501 */
  const centers = new Map();
  function legCenter(form, start, doubleIn) {
    if (start === 501 && !doubleIn) return form;
    const key = [Math.round(form * 2), start, !!doubleIn].join('/');
    if (!centers.has(key)) {
      let seed = 1, darts = 0;
      const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647, sigma = sigmaFor(form), n = 300;
      for (let i = 0; i < n; i++) {
        let rest = start;
        for (let k = 0; rest > 0 && k < 200; k++) {
          const v = throwVisit(rest, sigma, rng, doubleIn && rest === start);
          rest -= v.score;
          darts += rest ? 3 : v.darts;
        }
      }
      centers.set(key, start * n / darts * 3);
    }
    return centers.get(key);
  }

  /** Nächste Aufnahme. leg = {rest, start, darts, visits, doubleIn}: Stand dieser Seite im laufenden Leg. */
  function legVisit(leg, form, rng = Math.random) {
    const sigma = sigmaFor(form), center = legCenter(form, leg.start, leg.doubleIn);
    let best = null;
    for (let i = 0; i < 400 && !(best && best.off === 0); i++) {
      const run = playOut(leg, sigma, center, rng);
      if (!best || run.off < best.off) best = run;
    }
    return best.first;
  }

  const api = {scoreAt, point, target, sigmaFor, throwVisit, legVisit, legCenter, gauss, TABLE};
  if (typeof module !== 'undefined') module.exports = api; else root.Bot = api;
})(this);
