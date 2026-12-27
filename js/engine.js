/* Spielregeln für 501 / 301 / 101 mit Double Out. Ohne Oberfläche, damit testbar. */
(function (root) {
  'use strict';

  const ORDER = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
  const IMPOSSIBLE = new Set([163,166,169,172,173,175,176,178,179]);

  /* ---------- Checkout-Wege ---------- */
  const DOUBLE_PREF = [20,16,18,12,10,8,14,6,4,2,19,17,15,13,11,9,7,5,3,1];
  const FINISHERS = [...DOUBLE_PREF.map(n => ({v: 2*n, t: 'D'+n})), {v: 50, t: 'Bull'}];
  const SETUPS = [];
  for (const n of [20,19,18,17,16,15,14]) SETUPS.push({v: 3*n, t: 'T'+n});
  for (let n = 20; n >= 1; n--) SETUPS.push({v: n, t: ''+n});
  for (const n of [13,12,11,10,9,8,7,6,5,4,3,2,1]) SETUPS.push({v: 3*n, t: 'T'+n});
  SETUPS.push({v: 25, t: '25'}, {v: 50, t: 'Bull'});
  for (let n = 20; n >= 1; n--) SETUPS.push({v: 2*n, t: 'D'+n});

  /* Punktzahlen, mit denen man bei Double In starten kann: erst ein Doppel, danach beliebige Darts */
  const ANY_DART = [0, 25, 50];
  for (let n = 1; n <= 20; n++) ANY_DART.push(n, 2 * n, 3 * n);
  const DOUBLE_IN = new Set();
  for (let n = 1; n <= 21; n++)
    for (const a of ANY_DART) for (const b of ANY_DART) DOUBLE_IN.add((n > 20 ? 50 : 2 * n) + a + b);

  /** Wer ist am Wurf? Bei Teams wechseln sich die Spieler nach jeder Aufnahme ab. */
  function thrower(cfg, s) {
    const side = cfg.players[s.turn];
    return side.members ? side.members[s.p[s.turn].legVisits % side.members.length] : side;
  }

  const cache = new Map();
  /** Bester Weg auf null mit höchstens `darts` Darts, letzter Dart Doppel. Sonst null. */
  function checkout(rest, darts = 3) {
    const key = rest + '/' + darts;
    if (!cache.has(key)) cache.set(key, findRoute(rest, darts));
    return cache.get(key);
  }
  function findRoute(rest, darts) {
    if (rest < 2 || rest > 170) return null;
    const direct = FINISHERS.find(f => f.v === rest);
    if (direct) return [direct.t];
    if (darts >= 2) {
      for (const f of FINISHERS)
        for (const a of SETUPS) if (a.v + f.v === rest) return [a.t, f.t];
    }
    if (darts >= 3) {
      for (const a of SETUPS)
        for (const f of FINISHERS)
          for (const b of SETUPS) if (a.v + b.v + f.v === rest) return [a.t, b.t, f.t];
    }
    return null;
  }
  const minDarts = rest => { const r = checkout(rest); return r ? r.length : null; };

  /* ---------- Match aus den Aufnahmen berechnen ---------- */
  const emptyStats = () => ({
    points: 0, darts: 0, first9Points: 0, first9Darts: 0, doubles: 0, coHit: 0, coTracked: 0,
    highFinish: 0, highVisit: 0, s180: 0, s140: 0, s100: 0, bestLeg: null, legsTotal: 0
  });

  function newState(cfg) {
    // cfg.lead = [1, 0]: eine Seite beginnt mit Vorsprung in Legs (wiederholte Partie)
    const lead = cfg.lead || [0, 0], played = lead[0] + lead[1], first = played % 2 ? 1 - cfg.starter : cfg.starter;
    return {
      p: [0, 1].map(i => ({rest: cfg.start, legs: lead[i], sets: 0, legDarts: 0, legVisits: 0, last: null, recent: [], stats: emptyStats()})),
      turn: first, legStarter: first, setStarter: cfg.starter,
      legNo: 1 + played, setNo: 1, done: false, winner: null, last: null
    };
  }

  /** Eine Aufnahme anwenden. visit = {score, darts, dbl, bust?} */
  function apply(cfg, s, visit) {
    const i = s.turn, me = s.p[i], st = me.stats;
    const before = me.rest;
    const left = before - visit.score;
    const finish = !visit.bust && left === 0;
    const bust = !!visit.bust || left < 0 || left === 1;
    const scored = bust ? 0 : visit.score;
    const darts = finish ? (visit.darts || minDarts(before)) : 3;

    me.rest = before - scored;
    me.legDarts += darts;
    me.legVisits += 1;
    me.last = bust ? 'Bust' : scored;
    me.recent = [...me.recent, me.last].slice(-3);
    st.points += scored;
    st.darts += darts;
    if (me.legVisits <= 3) { st.first9Points += scored; st.first9Darts += darts; }
    if (visit.dbl != null) { st.doubles += visit.dbl; st.coTracked += 1; if (finish) st.coHit += 1; }
    st.highVisit = Math.max(st.highVisit, scored);
    if (scored === 180) st.s180++; else if (scored >= 140) st.s140++; else if (scored >= 100) st.s100++;

    const result = {player: i, score: scored, bust, finish, before, legWon: false, setWon: false, matchWon: false};
    if (!finish) { s.turn = 1 - i; s.last = result; return result; }

    result.legWon = true;
    st.highFinish = Math.max(st.highFinish, before);
    st.bestLeg = st.bestLeg === null ? me.legDarts : Math.min(st.bestLeg, me.legDarts);
    st.legsTotal++;
    me.legs++;

    let newSet = false;
    let setWon = cfg.sets > 1 && me.legs >= cfg.legs;
    // Tie-Break im Entscheidungssatz: zwei Legs Vorsprung, spätestens das Sudden-Death-Leg entscheidet
    if (setWon && cfg.tiebreak && s.p.every(p => p.sets === cfg.sets - 1))
      setWon = me.legs - s.p[1 - i].legs >= 2 || me.legs >= 2 * cfg.legs;
    if (setWon) {
      result.setWon = true;
      me.sets++;
      newSet = true;
    }
    let won = cfg.sets > 1 ? me.sets >= cfg.sets : me.legs >= cfg.legs;
    // World Matchplay: zwei Legs Vorsprung, nach drei Extra-Legs-Paaren entscheidet ein Leg
    if (won && cfg.sets <= 1 && cfg.margin2) won = me.legs - s.p[1 - i].legs >= 2 || me.legs >= cfg.legs + 3;
    s.last = result;
    if (won) { result.matchWon = true; s.done = true; s.winner = i; return result; }

    // nächstes Leg: Anwurf wechselt; bei Sätzen wechselt auch der Satzanwurf
    if (newSet) {
      s.setNo++; s.legNo = 1;
      s.setStarter = 1 - s.setStarter;
      s.legStarter = s.setStarter;
      for (const p of s.p) p.legs = 0;
    } else {
      s.legNo++;
      s.legStarter = 1 - s.legStarter;
    }
    for (const p of s.p) { p.rest = cfg.start; p.legDarts = 0; p.legVisits = 0; p.recent = []; p.last = null; }
    s.turn = s.legStarter;
    return result;
  }

  function replay(cfg, visits) {
    const s = newState(cfg);
    for (const v of visits) { if (s.done) break; apply(cfg, s, v); }
    return s;
  }

  /** Alle Aufnahmen ab der letzten von einem Menschen entfernen. */
  function undo(cfg, visits) {
    const s = newState(cfg);
    let cut = -1;
    visits.forEach((v, idx) => {
      if (thrower(cfg, s).type === 'human') cut = idx;
      apply(cfg, s, v);
    });
    return cut < 0 ? visits : visits.slice(0, cut);
  }

  /** Fehlertext für eine eingetippte Punktzahl, sonst null. */
  function validate(rest, score, needsDouble) {
    if (!Number.isInteger(score) || score < 0 || score > 180 || IMPOSSIBLE.has(score))
      return 'Diese Punktzahl gibt es mit drei Darts nicht.';
    if (needsDouble && score > 0 && !DOUBLE_IN.has(score))
      return 'Mit Double In zählt erst ab dem ersten Doppel. Diese Punktzahl geht nicht.';
    if (score === rest && !checkout(rest)) return `${rest} kann man nicht mit Double Out beenden.`;
    return null;
  }

  /** Was muss nach der Aufnahme noch gefragt werden? null = nichts. */
  function questions(cfg, rest, score) {
    const route = checkout(rest);
    const left = rest - score;
    const finish = left === 0;
    const bust = left < 0 || left === 1;
    const range = (a, b) => Array.from({length: b - a + 1}, (_, k) => a + k);
    const q = {darts: null, dbl: null};
    if (finish && route.length < 3) q.darts = range(route.length, 3);
    if (cfg.trackDoubles && route) {
      if (finish) q.dbl = [1, 2, 3].slice(0, route.length === 1 ? 3 : 4 - route.length);
      else if (rest <= 110 && ((!bust && left <= 50) || (bust && rest <= 50))) q.dbl = [0, 1, 2, 3];
    }
    return q.darts || q.dbl ? q : null;
  }

  /* ---------- Einzelne Darts: '20', 'D16', 'T20', '25', 'Bull', '0' (daneben) ---------- */
  function dart(label) {
    if (label === 'Bull') return {v: 50, dbl: true};
    const m = /^([DT]?)(\d+)$/.exec(label), n = Number(m[2]);
    return {v: n * (m[1] === 'T' ? 3 : m[1] === 'D' ? 2 : 1), dbl: m[1] === 'D'};
  }

  /** Getipptes wie „t20“, „d16“, „5“, „bull“, „x“ in eine Dart-Bezeichnung; sonst null. */
  function parseDart(text) {
    const t = String(text).trim().toLowerCase();
    if (['bull', 'b', 'db', '50', 'd25'].includes(t)) return 'Bull';
    if (['25', 'sb'].includes(t)) return '25';
    if (['0', 'x', 'm'].includes(t)) return '0';
    const m = /^([sdt]?)([1-9]|1\d|20)$/.exec(t);
    return m ? (m[1] === 's' ? '' : m[1].toUpperCase()) + m[2] : null;
  }

  /** Eine Aufnahme aus einzelnen Darts. complete = nichts mehr zu werfen; left = Rest nach diesen Darts. */
  function visitFromDarts(rest, labels, needsDouble = false) {
    let left = rest, waiting = needsDouble, dbl = 0;
    const d = [];
    const out = more => ({score: rest - left, darts: d.length, dbl, d, left, bust: false, complete: d.length === 3, ...more});
    for (const label of labels.slice(0, 3)) {
      const hit = dart(label);
      if (!waiting && checkout(left, 1)) dbl++;
      d.push(label);
      if (waiting) { if (!hit.dbl) continue; waiting = false; }
      const next = left - hit.v;
      if (next < 0 || next === 1 || (next === 0 && !hit.dbl)) return out({score: 0, left: rest, bust: true, complete: true});
      left = next;
      if (left === 0) return out({complete: true});
    }
    return out();
  }

  function summary(stats) {
    return {
      avg: stats.darts ? stats.points / stats.darts * 3 : null,
      first9: stats.first9Darts ? stats.first9Points / stats.first9Darts * 3 : null,
      checkout: stats.doubles ? stats.coHit / stats.doubles : null
    };
  }

  const api = {ORDER, checkout, dart, parseDart, visitFromDarts, minDarts, thrower, newState, apply, replay, undo, validate, questions, summary};
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
