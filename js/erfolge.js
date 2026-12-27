/* Statistiken, Abzeichen, Trophäen und die Sicherungsdatei. Ohne Oberfläche, damit testbar. */
(function (root) {
  'use strict';
  const Engine = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
  const Training = typeof module !== 'undefined' ? require('./training.js') : root.Training;

  /* ---------- Was ein Mensch geworfen hat: je Spiel ein Eintrag ---------- */
  const COUNTS = ['points', 'darts', 'thrown', 'first9Points', 'first9Darts', 'doubles', 'coHit', 's180', 's140', 's100', 's60', 'legs', 'dd', 'sc'];
  const person = (pid, name, side) => ({pid, name, side, ...Object.fromEntries(COUNTS.map(k => [k, 0])), highFinish: 0, highVisit: 0, bestLeg: null,
    f: {}, sf: {}, db: {}, v: [], co: []});               // v = jede Aufnahme, co = Finishes [Zahl, Darts]; Treffer je Feld, davon beim Punkten, Doppel [Würfe, Treffer]

  function countVisit(p, score, darts, thrown) {
    p.points += score;
    p.v.push(score);
    p.darts += darts;
    p.thrown += thrown;
    p.highVisit = Math.max(p.highVisit, score);
    if (score === 180) p.s180++; else if (score >= 140) p.s140++; else if (score >= 100) p.s100++; else if (score >= 60) p.s60++;
  }

  function atDouble(p, target, tries, hits) {
    const x = p.db[target] ||= [0, 0];
    x[0] += tries;
    x[1] += hits;
  }

  /* Einzeln eingegebene Darts: worauf ging der Dart und wo steckt er? */
  function countDarts(p, labels, rest, waiting) {
    let left = rest;
    for (const label of labels) {
      const hit = Engine.dart(label), target = !waiting && Engine.checkout(left, 1);
      p.dd++;
      p.f[label] = (p.f[label] || 0) + 1;
      if (target) atDouble(p, target[0], 1, label === target[0] ? 1 : 0);
      else if (!waiting && left > 170) { p.sc++; p.sf[label] = (p.sf[label] || 0) + 1; }
      if (waiting) { if (!hit.dbl) continue; waiting = false; }
      const next = left - hit.v;
      if (next < 0 || next === 1 || (next === 0 && !hit.dbl)) break;
      left = next;
    }
  }

  /** partial = auch ein noch laufendes Match zählen */
  function matchRecord(cfg, visits, date = Date.now(), partial = false) {
    const s = Engine.newState(cfg), people = new Map(), all = [0, 1].map(() => ({points: 0, darts: 0}));
    for (const v of visits) {
      if (s.done) break;
      const side = s.turn, who = Engine.thrower(cfg, s), legVisits = s.p[side].legVisits, legDarts = s.p[side].legDarts;
      const r = Engine.apply(cfg, s, v);
      const darts = r.finish ? v.darts || Engine.minDarts(r.before) : 3;
      all[side].points += r.score;
      all[side].darts += darts;
      if (who.type !== 'human' || !who.pid) continue;
      let p = people.get(who.pid);
      if (!p) people.set(who.pid, p = person(who.pid, who.name, side));
      countVisit(p, r.score, darts, v.d ? v.d.length : darts);
      if (legVisits < 3) { p.first9Points += r.score; p.first9Darts += darts; }
      if (v.dbl != null) { p.doubles += v.dbl; if (r.finish) p.coHit++; }
      if (v.d) countDarts(p, v.d, r.before, cfg.doubleIn && r.before === cfg.start);
      if (r.finish) {
        p.legs++;
        p.co.push([r.before, darts]);
        p.highFinish = Math.max(p.highFinish, r.before);
        // Im Team hat niemand ein Leg allein gespielt
        if (!cfg.players[side].members) p.bestLeg = Math.min(p.bestLeg ?? Infinity, legDarts + darts);
      }
    }
    if ((!s.done && !partial) || !people.size) return null;
    const useSets = cfg.sets > 1;
    return {
      date, kind: cfg.tour ? (cfg.tour.career ? 'career' : 'tour') : 'quick', title: cfg.title || '', start: cfg.start, useSets, done: s.done,
      names: cfg.players.map(p => p.name), score: s.p.map(p => useSets ? p.sets : p.legs),
      avgs: all.map(a => a.darts ? a.points / a.darts * 3 : 0), winner: s.winner, people: [...people.values()]
    };
  }

  /** Ein Trainingsspiel, auch ein angefangenes */
  function trainingRecord(session, date = Date.now()) {
    if (!session.inputs.length) return null;
    const p = person(session.who, '', 0), byScore = Training.GAMES[session.game].input === 'score';
    const race = Training.GAMES[session.game].input === 'check';
    // Gegen einen eigenen Spieler zählt das Rennen für beide, Gast und Computer werden nicht gesammelt
    const rival = race && session.opts.foe === 'human' && session.opts.rival ? person(session.opts.rival, '', 1) : null;
    session.inputs.forEach((x, i) => {
      const st = Training.replay({...session, inputs: session.inputs.slice(0, i)});
      if (st.done) return;
      if (race) {
        const q = st.turn ? rival : p;
        if (!q) return;
        q.thrown += 3;
        if (x.ok) { q.highFinish = Math.max(q.highFinish, st.rest); q.co.push([st.rest, 3]); }
        return;
      }
      if (byScore) {
        const left = st.rest - x.score, finish = !x.bust && left === 0, bust = !!x.bust || left < 0 || left === 1;
        const darts = finish ? x.darts || Engine.minDarts(st.rest) : 3;
        countVisit(p, bust ? 0 : x.score, darts, x.d ? x.d.length : darts);
        if (finish) { p.highFinish = Math.max(p.highFinish, st.rest); p.co.push([st.rest, darts]); }
        if (x.dbl != null) { p.doubles += x.dbl; if (finish) p.coHit++; }
        if (x.d) countDarts(p, x.d, st.rest, false);
      } else {
        p.thrown += x.darts || 3;                          // Treffer-Spiele zählen nicht in den Average
        if (session.game === 'bobs') atDouble(p, st.target === Training.BULL ? 'Bull' : 'D' + st.target, 3, x.hits);
      }
    });
    return {id: session.id, date, kind: 'training', game: session.game, title: Training.GAMES[session.game].name,
      done: Training.replay(session).done, people: rival ? [p, rival] : [p]};
  }

  /* ---------- Statistik eines eigenen Spielers ---------- */
  const gameOf = m => m.kind === 'training' ? m.game : String(m.start);

  function stats(history, pid, kind = 'alle', game = 'alle') {
    const list = history.filter(m => (kind === 'alle' || m.kind === kind) && (game === 'alle' || gameOf(m) === game) && m.people.some(p => p.pid === pid))
      .sort((a, b) => a.date - b.date);
    const sum = {matches: 0, trainings: 0, wins: 0, ...Object.fromEntries(COUNTS.map(k => [k, 0])), highFinish: 0, highVisit: 0,
      bestLeg: null, bestAvg: null, f: {}, sf: {}, db: {}};
    const games = list.map(m => {
      const p = m.people.find(x => x.pid === pid), training = m.kind === 'training';
      const finished = !training && m.done !== false, won = finished ? m.winner === p.side : null;
      const avg = p.darts ? p.points / p.darts * 3 : null;
      if (training) sum.trainings++; else if (finished) sum.matches++;
      if (won) sum.wins++;
      for (const k of COUNTS) sum[k] += p[k] ?? (k === 'thrown' ? p.darts : 0);        // ältere Einträge kennen nicht alles
      for (const k of ['highFinish', 'highVisit']) sum[k] = Math.max(sum[k], p[k]);
      for (const k of ['f', 'sf']) for (const [field, n] of Object.entries(p[k] || {})) sum[k][field] = (sum[k][field] || 0) + n;
      for (const [field, [tries, hits]] of Object.entries(p.db || {})) atDouble(sum, field, tries, hits);
      if (!training && m.start === 501) {                   // kurze Spiele würden die Bestwerte verzerren
        if (p.bestLeg) sum.bestLeg = Math.min(sum.bestLeg ?? Infinity, p.bestLeg);
        if (finished) sum.bestAvg = Math.max(sum.bestAvg ?? 0, avg || 0);
      }
      return {date: m.date, title: m.title, start: m.start, kind: m.kind, game: gameOf(m), avg, won, thrown: p.thrown ?? p.darts,
        opponent: training ? '' : m.names[1 - p.side],
        score: training ? '' : `${m.score[p.side]}:${m.score[1 - p.side]}${m.useSets ? ' Sätze' : ''}`};
    });
    return {...sum, avg: sum.darts ? sum.points / sum.darts * 3 : null, first9: sum.first9Darts ? sum.first9Points / sum.first9Darts * 3 : null,
      checkout: sum.doubles ? sum.coHit / sum.doubles : null, games};
  }

  const BADGES = [
    ['Erster Sieg', s => s.wins >= 1], ['10 Siege', s => s.wins >= 10], ['50 Siege', s => s.wins >= 50], ['200 Siege', s => s.wins >= 200],
    ['Erste 100+', s => s.s100 + s.s140 + s.s180 > 0], ['Erste 140+', s => s.s140 + s.s180 > 0], ['Erste 180', s => s.s180 >= 1], ['25 × 180', s => s.s180 >= 25],
    ['Finish ab 100', s => s.highFinish >= 100], ['Finish ab 150', s => s.highFinish >= 150], ['Big Fish (170)', s => s.highFinish === 170],
    ['Leg in 21 Darts', s => s.bestLeg !== null && s.bestLeg <= 21], ['Leg in 18 Darts', s => s.bestLeg !== null && s.bestLeg <= 18],
    ['Leg in 15 Darts', s => s.bestLeg !== null && s.bestLeg <= 15], ['Neun-Darter', s => s.bestLeg === 9],
    ['Match-Average 50', s => s.bestAvg >= 50], ['Match-Average 60', s => s.bestAvg >= 60], ['Match-Average 70', s => s.bestAvg >= 70],
    ['Match-Average 80', s => s.bestAvg >= 80]
  ];
  const badges = s => BADGES.map(([name, test]) => ({name, done: !!test(s)}));

  /* ---------- Trophäen ---------- */
  /** Turniersiege eigener Spieler aus einem Einzelturnier (Karriere: siehe fromCareer) */
  function fromTournament(t, Tour, date = Date.now()) {
    if (!t.champion || !Tour.isHuman(t.champion)) return [];
    const ev = Tour.event(t);
    if (ev.spots || ev.id.startsWith('qs')) return [];          // Qualifikation und Q-School sind keine Titel
    const e = Tour.entrant(t, t.champion);
    const pids = e.members ? e.members.filter(m => m.type === 'human').map(m => m.pid) : [e.pid];
    return pids.map(pid => ({key: `tour:${t.id}:${pid}`, who: pid, name: ev.name, stage: ev.stage, year: 2027, date, kind: 'tour'}));
  }

  function fromCareer(c, stageOf, date = Date.now()) {
    if (!c) return [];
    return c.humans.flatMap(h => c.p[h].titles.map(x => ({key: `career:${c.id}:${x.year}:${x.name}:${c.p[h].own.id}`,
      who: c.p[h].own.id, name: x.name, stage: x.stage || stageOf(x.name), year: x.year, date, kind: 'career'})));
  }

  /** Neue Einträge anhängen, jeder nur einmal. Gleiche Liste, wenn nichts dazukommt. */
  function addTrophies(log, found) {
    const have = new Set(log.map(x => x.key)), fresh = found.filter(x => !have.has(x.key));
    return fresh.length ? [...log, ...fresh] : log;
  }

  /* ---------- Pokale zum Ansehen ---------- */
  const BIG = ['wm'], SMALL = ['et', 'pc', 'ct', 'ws'];
  function cup(stage, won = true) {
    const gold = won ? '#f2c14e' : 'rgba(255,255,255,.16)', shade = won ? '#b8861f' : 'rgba(255,255,255,.1)';
    const body = BIG.includes(stage)
      ? `<path d="M22 14h56c0 34-10 52-28 56-18-4-28-22-28-56z" fill="${gold}"/><path d="M22 20H8c0 20 8 30 22 32M78 20h14c0 20-8 30-22 32" fill="none" stroke="${gold}" stroke-width="6"/><path d="M30 14c2-10 38-10 40 0z" fill="${shade}"/><circle cx="50" cy="4" r="4" fill="${gold}"/><rect x="44" y="68" width="12" height="20" fill="${shade}"/><rect x="28" y="88" width="44" height="9" rx="2" fill="${gold}"/><rect x="22" y="97" width="56" height="12" rx="3" fill="${shade}"/>`
      : SMALL.includes(stage)
        ? `<circle cx="50" cy="48" r="34" fill="${gold}"/><circle cx="50" cy="48" r="25" fill="none" stroke="${shade}" stroke-width="4"/><circle cx="50" cy="48" r="9" fill="${shade}"/><rect x="45" y="80" width="10" height="17" fill="${shade}"/><rect x="28" y="97" width="44" height="12" rx="3" fill="${gold}"/>`
        : `<path d="M26 22h48c0 28-9 43-24 47-15-4-24-19-24-47z" fill="${gold}"/><path d="M26 28H14c0 16 7 23 19 25M74 28h12c0 16-7 23-19 25" fill="none" stroke="${gold}" stroke-width="5"/><rect x="45" y="68" width="10" height="22" fill="${shade}"/><rect x="30" y="90" width="40" height="8" rx="2" fill="${gold}"/><rect x="24" y="98" width="52" height="11" rx="3" fill="${shade}"/>`;
    return `<svg class="cupsvg" viewBox="0 0 100 112" aria-hidden="true">${body}</svg>`;
  }

  /* ---------- Sicherungsdatei ---------- */
  const MARK = 'dartsapp';
  const pack = (local, audio = {}, date = Date.now()) => JSON.stringify({app: MARK, version: 1, date, local, audio});

  function unpack(text) {
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('Die Datei ist keine Sicherung von Jones Darts.'); }
    const bad = () => new Error('Die Datei ist keine Sicherung von Jones Darts oder sie ist beschädigt.');
    if (data?.app !== MARK || typeof data.local !== 'object' || !data.local) throw bad();
    for (const [key, value] of Object.entries(data.local)) {
      if (!key.startsWith('darts.') || typeof value !== 'string') throw bad();
      let parsed;
      try { parsed = JSON.parse(value); } catch { throw bad(); }
      if (key.startsWith('darts.foto.') && parsed !== null && !String(parsed).startsWith('data:image/')) throw bad();
    }
    const audio = data.audio || {};
    for (const a of Object.values(audio))
      if (typeof a?.data !== 'string' || !/^data:(audio|video|application\/octet-stream)/.test(a.data)) throw bad();
    return {local: data.local, audio, date: data.date};
  }

  const api = {matchRecord, trainingRecord, stats, badges, fromTournament, fromCareer, addTrophies, cup, pack, unpack};
  if (typeof module !== 'undefined') module.exports = api; else root.Erfolge = api;
})(this);
