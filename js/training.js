/* Trainingsspiele: Checkout-Trainer, 121, Rennen auf 60, Around the Clock, Bob's 27. Ohne Oberfläche, damit testbar.
   Der Stand ergibt sich wie beim Match aus der Liste der Eingaben, so kann man jede zurücknehmen. */
(function (root) {
  'use strict';
  const Engine = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;

  const RANGES = {'2-40': [2, 40], '41-80': [41, 80], '81-130': [81, 130], '131-170': [131, 170]};
  const TASKS = 10;                                 // Aufgaben je Runde im Checkout-Trainer
  const DEFAULTS = {range: '2-40', darts: 6, fail: 'bleibt', ring: 'single', start: 121, foe: 'solo', rival: '', bot: 40};
  const FROM = 40, GOAL = 60;                       // Rennen auf 60
  const BULL = 25;

  const GAMES = {
    checkout: {name: 'Checkout-Trainer', input: 'score', about: 'Zehn zufällige Finishes. Wie viele davon bekommst du zu?'},
    g121: {name: '121', input: 'score', about: '121 oder 81 mit neun Darts auschecken. Geschafft? Dann ist die nächste Zahl dran.'},
    race: {name: 'Rennen auf 60', input: 'check', about: 'Ab 40 deine Zahl mit 3 Darts checken. Geschafft +5, sonst +1. Wer zuerst 60 erreicht, gewinnt.'},
    clock: {name: 'Around the Clock', input: 'hits', about: 'Von der 1 bis zur 20 der Reihe nach treffen, mit möglichst wenigen Darts.'},
    bobs: {name: 'Bob\u2019s 27', input: 'hits', about: 'Start mit 27 Punkten, je drei Darts auf D1 bis D20 und Bull. Kein Treffer kostet den Doppelwert.'}
  };

  function tasks(range, rng) {
    const [from, to] = RANGES[range], pool = [];
    for (let n = from; n <= to; n++) if (Engine.checkout(n)) pool.push(n);
    return Array.from({length: TASKS}, () => pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  }

  function create(game, who, opts = {}, rng = Math.random) {
    const s = {id: game + '-' + Date.now().toString(36) + Math.floor(rng() * 1e6).toString(36), game, who, opts: {...DEFAULTS, ...opts}, inputs: []};
    for (const k of ['darts', 'start', 'bot']) s.opts[k] = Number(s.opts[k]);
    if (game === 'checkout') s.tasks = tasks(s.opts.range, rng);
    return s;
  }

  /* Eine Aufnahme auf einen Rest, mit Double Out */
  function visit(rest, score, bust) {
    if (bust) return {rest, bust: true};                 // einzeln eingegeben: kein Doppel am Ende
    const left = rest - score;
    if (left === 0) return {rest: 0, finish: true};
    return left < 2 ? {rest, bust: true} : {rest: left};
  }

  const clockTargets = ring => [...Array.from({length: 20}, (_, i) => i + 1), ...(ring === 'triple' ? [] : [BULL])];

  const REPLAY = {
    checkout(s) {
      const st = {i: 0, rest: s.tasks[0], dartsLeft: s.opts.darts, results: [], done: false};
      for (const x of s.inputs) {
        if (st.done) break;
        const v = visit(st.rest, x.score, x.bust);
        st.rest = v.rest;
        st.dartsLeft -= 3;
        st.last = v;
        if (!v.finish && st.dartsLeft > 0) continue;
        st.results.push({num: s.tasks[st.i], ok: !!v.finish});
        if (++st.i >= s.tasks.length) st.done = true;
        else { st.rest = s.tasks[st.i]; st.dartsLeft = s.opts.darts; }
      }
      return st;
    },
    g121(s) {
      const from = Number(s.opts.start) || 121;
      const st = {target: from, rest: from, dartsLeft: 9, results: [], best: null, done: false};
      for (const x of s.inputs) {
        const v = visit(st.rest, x.score, x.bust);
        st.rest = v.rest;
        st.dartsLeft -= 3;
        st.last = v;
        if (!v.finish && st.dartsLeft > 0) continue;
        st.results.push({num: st.target, ok: !!v.finish});
        if (v.finish) { st.best = Math.max(st.best || 0, st.target); st.target++; }
        else if (s.opts.fail === 'zurueck' && st.target > from) st.target--;
        st.rest = st.target;
        st.dartsLeft = 9;
      }
      return st;
    },
    race(s) {
      const sides = s.opts.foe === 'solo' ? 1 : 2, zero = () => Array(sides).fill(0);
      const st = {nums: Array(sides).fill(FROM), turn: 0, visits: zero(), hits: zero(), winner: null, done: false};
      for (const x of s.inputs) {
        if (st.done) break;
        const side = st.turn;
        st.visits[side]++;
        if (x.ok) st.hits[side]++;
        st.nums[side] += x.ok ? 5 : 1;
        if (st.nums[side] >= GOAL) { st.done = true; st.winner = side; }
        else st.turn = (side + 1) % sides;
      }
      st.rest = st.nums[st.turn];                   // die Zahl, die gerade gecheckt werden muss
      return st;
    },
    clock(s) {
      const targets = clockTargets(s.opts.ring);
      const st = {i: 0, targets, darts: 0, done: false};
      for (const x of s.inputs) {
        if (st.done) break;
        st.i += Math.min(x.hits, targets.length - st.i);
        st.done = st.i >= targets.length;
        st.darts += st.done ? x.darts || 3 : 3;
      }
      st.target = targets[st.i];
      return st;
    },
    bobs(s) {
      const value = i => i < 20 ? 2 * (i + 1) : 50;
      const st = {i: 0, score: 27, hits: 0, thrown: 0, done: false, failed: false};
      for (const x of s.inputs) {
        if (st.done) break;
        st.score += x.hits ? x.hits * value(st.i) : -value(st.i);
        st.hits += x.hits;
        st.thrown += 3;
        st.failed = st.score <= 0;
        if (st.failed) st.done = true;              // i bleibt stehen: dort war Schluss
        else st.done = ++st.i > 20;
      }
      const i = Math.min(st.i, 20);
      st.value = value(i);
      st.target = i < 20 ? i + 1 : BULL;
      return st;
    }
  };
  const replay = s => REPLAY[s.game](s);

  /** Fehlertext für eine Eingabe, sonst null. */
  function check(s, input) {
    const st = replay(s);
    if (st.done) return 'Das Spiel ist zu Ende.';
    if (GAMES[s.game].input === 'score') return input.d ? null : Engine.validate(st.rest, input.score, false);
    if (GAMES[s.game].input === 'check') return typeof input.ok === 'boolean' ? null : 'Gecheckt oder nicht?';
    const max = s.game === 'clock' ? Math.min(3, st.targets.length - st.i) : 3;
    return Number.isInteger(input.hits) && input.hits >= 0 && input.hits <= max ? null : 'So viele Treffer gehen nicht.';
  }

  /* ---------- Ergebnisse und Bestwerte ---------- */
  const keyOf = (game, opts) => game === 'checkout' ? `checkout:${opts.range}:${Number(opts.darts)}`
    : game === 'g121' ? `g121:${opts.fail}${Number(opts.start) === 81 ? ':81' : ''}` : game === 'clock' ? `clock:${opts.ring}` : game;
  const lowerIsBetter = key => key.startsWith('clock') || key === 'race';

  /** Zählbares Ergebnis des Spiels, sonst null. value = null heißt: kein Bestwert */
  function result(s) {
    const st = replay(s);
    if (s.game === 'g121') return st.best ? {value: st.best, text: `${st.best} gecheckt`} : null;
    if (!st.done) return null;
    if (s.game === 'checkout') {
      const ok = st.results.filter(r => r.ok).length;
      return {value: ok, text: `${ok} von ${TASKS}`};
    }
    if (s.game === 'race') {
      const n = st.visits[0];                       // Bestwert zählt nur, wenn man selbst bei 60 war
      return st.winner === 0 ? {value: n, text: `${s.opts.foe === 'solo' ? 'fertig' : 'gewonnen'} in ${n} Aufnahmen`}
        : {value: null, text: `verloren bei ${st.nums[0]}`};
    }
    if (s.game === 'clock') return {value: st.darts, text: `${st.darts} Darts`};
    return st.failed ? {value: null, text: `raus bei ${st.target === BULL ? 'Bull' : 'D' + st.target}`} : {value: st.score, text: `${st.score} Punkte`};
  }

  /** Verlauf mit dem aktuellen Ergebnis dieses Spiels (auch nach Rückgängig richtig) */
  function record(history, s, date = Date.now()) {
    const old = history.find(h => h.sid === s.id), r = result(s);
    const rest = history.filter(h => h.sid !== s.id);
    if (r) rest.unshift({sid: s.id, who: s.who, key: keyOf(s.game, s.opts), game: s.game, ...r, date: old?.date || date, upd: date});
    return rest.slice(0, 500);
  }

  function best(history, who, key) {
    const values = history.filter(h => h.who === who && h.key === key && h.value !== null).map(h => h.value);
    return values.length ? (lowerIsBetter(key) ? Math.min : Math.max)(...values) : null;
  }

  const api = {GAMES, RANGES, TASKS, FROM, GOAL, BULL, DEFAULTS, create, replay, check, result, record, best, keyOf};
  if (typeof module !== 'undefined') module.exports = api; else root.Training = api;
})(this);
