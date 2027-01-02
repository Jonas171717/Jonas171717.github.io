/* Rund um die Karriere: Saisonziele, Fans, Matchaufgaben, Trainingswoche, Postfach, Rivalen.
   Ohne Oberfläche, damit testbar. Alles hängt am Eintrag des eigenen Spielers (c.p[id].x). */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Karriere = node ? require('./karriere.js') : root.Karriere;

  const INBOX_MAX = 30;
  const FAN_STEPS = [250, 500, 1000, 2500, 5000, 10000, 25000, 50000];

  function ensure(c, id) {
    const rec = c.p[id];
    rec.x ||= {fans: 100, season: null, goals: [], inbox: [], next: 1, task: null, training: null, h2h: {}, milestone: 0, hadCard: false, posters: []};
    return rec.x;
  }

  function today(c) {
    const item = c.pos < Karriere.CALENDAR.length ? Karriere.current(c) : null;
    return {year: c.year, date: item ? item.date : '12-31'};
  }

  function post(c, id, from, title, text, more = {}) {
    const x = ensure(c, id);
    x.inbox.unshift({id: x.next++, ...today(c), from, title, text, unread: true, ...more});
    x.inbox.length = Math.min(x.inbox.length, INBOX_MAX);
  }

  function addFans(c, id, n) {
    const x = ensure(c, id);
    x.fans = Math.max(0, x.fans + n);
    const reached = FAN_STEPS.filter(step => x.fans >= step).pop() || 0;
    if (reached > x.milestone) {
      x.milestone = reached;
      post(c, id, 'Fanclub', `${reached.toLocaleString('de-DE')} Fans!`, `Dein Fanclub wächst: Mehr als ${reached.toLocaleString('de-DE')} Leute drücken dir inzwischen die Daumen.`);
    }
  }

  /* ---------- Saisonziele ---------- */
  function newGoals(c, id) {
    const rec = c.p[id];
    const goal = (kind, n, text, reward) => ({kind, n, text, reward, have: 0, done: false});
    if (!Karriere.hasCard(c, id)) return [
      goal('card', 1, 'Hol dir die Tour Card', 300),
      goal('wins', 10, 'Gewinne 10 Matches', 150),
      goal('deep', 1, 'Erreiche einmal ein Viertelfinale', 120)
    ];
    const rank = Karriere.place(c, 'oom', id);
    if (rank && rank <= 32) return [
      goal('title', 1, 'Gewinne einen Titel', 600),
      goal('rank', 16, 'Komm unter die Top 16 der Order of Merit', 800),
      goal('wins', 30, 'Gewinne 30 Matches', 300)
    ];
    return [
      goal('tv', 1, 'Spiel auf der TV-Bühne', 400),
      goal('rank', 64, `Komm unter die Top 64 der Order of Merit${rec.card > c.year ? '' : ' und behalte die Karte'}`, 500),
      goal('wins', 20, 'Gewinne 20 Matches', 200)
    ];
  }

  function checkGoals(c, id) {
    for (const g of ensure(c, id).goals) {
      if (g.done) continue;
      if (g.kind === 'card') g.have = Karriere.hasCard(c, id) ? 1 : 0;
      if (g.kind === 'rank') { const rank = Karriere.place(c, 'oom', id); g.have = rank && rank <= g.n ? g.n : 0; }
      if (g.have < g.n) continue;
      g.done = true;
      post(c, id, 'Management', 'Saisonziel geschafft', `„${g.text}“ ist erledigt. Das bringt dir ${g.reward} neue Fans.`);
      addFans(c, id, g.reward);
    }
  }

  const progress = (c, id, kind, n = 1) => {
    for (const g of ensure(c, id).goals) if (g.kind === kind && !g.done) g.have = Math.min(g.n, g.have + n);
  };

  /* ---------- Matchaufgabe und Trainingswoche ---------- */
  const level = avg => avg < 50 ? 0 : avg < 70 ? 1 : 2;

  function newTask(avg, rng) {
    const l = level(avg);
    const list = [
      {kind: 'visit', n: [100, 140, 140][l], text: `Wirf in einem Match eine Aufnahme ab ${[100, 140, 140][l]} Punkten`},
      {kind: 'finish', n: [40, 60, 80][l], text: `Checke in einem Match ${[40, 60, 80][l]} oder mehr`},
      {kind: 'avg', n: Math.round(avg) + 3, text: `Spiel ein Match mit mindestens ${Math.round(avg) + 3} Average`},
      {kind: 'clean', n: 0, text: 'Gewinne ein Match ohne Legverlust'}
    ];
    return {...list[Math.floor(rng() * list.length)], done: false};
  }

  function newTraining(avg, rng) {
    const l = level(avg);
    const list = [
      {kind: 'score', title: 'Scoring', text: 'Wirf 9 Darts auf die 20. Wie viele Punkte hast du zusammen?', target: Math.round(avg * .3) * 10, max: 540},
      {kind: 'double', title: 'Doppel', text: 'Wirf 9 Darts auf die Doppel 16. Wie viele Treffer hast du?', target: l + 1, max: 9},
      {kind: 'bull', title: 'Bull', text: 'Wirf 9 Darts aufs Bull (25 zählt auch). Wie viele Treffer hast du?', target: l + 2, max: 9}
    ];
    return {...list[Math.floor(rng() * list.length)], result: null, ok: false};
  }

  /** Trainingsergebnis eintragen; einmal pro Termin. */
  function train(c, id, value) {
    const t = ensure(c, id).training;
    if (!t || t.result !== null) return null;
    t.result = Math.max(0, Math.min(t.max, Math.round(value) || 0));
    t.ok = t.result >= t.target;
    addFans(c, id, t.ok ? 25 : 5);
    return t.ok;
  }

  /* ---------- Rivalen und Bilanz ---------- */
  const keyOf = opp => opp.pid || opp.name;
  const isRival = h => !!h && (h.w + h.l >= 3 || (h.w + h.l >= 2 && h.close >= 1));

  const h2h = (c, id, opp) => c.p[id]?.x?.h2h[typeof opp === 'string' ? opp : keyOf(opp)] || null;

  function rivals(c, id) {
    return Object.entries(ensure(c, id).h2h)
      .map(([key, h]) => ({key, ...h, rival: isRival(h)}))
      .sort((a, b) => b.rival - a.rival || (b.w + b.l) - (a.w + a.l) || b.close - a.close);
  }

  function record(c, id, opp, won, score, event) {
    const x = ensure(c, id), key = keyOf(opp);
    const h = x.h2h[key] ||= {name: opp.name, w: 0, l: 0, close: 0, last: null};
    const before = isRival(h);
    h.name = opp.name;
    h[won ? 'w' : 'l']++;
    if (Math.abs(score[0] - score[1]) === 1) h.close++;
    h.last = {...today(c), event, won, score: score.join(':')};
    if (!before && isRival(h)) post(c, id, 'Darts-Kurier', 'Eine neue Rivalität', `Du und ${h.name}: Schon wieder ein Duell, und es wird jedes Mal enger. Die Presse spricht von einer Rivalität.`);
    return h;
  }

  /* Wiederholte Partie: die eine Niederlage zählt in der Bilanz nicht mehr */
  function unrecord(c, id, opp, score) {
    const x = ensure(c, id), key = keyOf(opp), h = x.h2h[key];
    if (!h || !h.l) return;
    h.l--;
    if (score && Math.abs(score[0] - score[1]) === 1 && h.close) h.close--;
    if (h.last && !h.last.won) h.last = null;
    if (!h.w && !h.l) delete x.h2h[key];
  }

  /* ---------- Ein gespieltes Match ---------- */
  /** m: {id, opp: {name, pid} | null (Team), won, score: [ich, er], avg, highVisit, highFinish, s180, s140, event} */
  function match(c, m) {
    const {id, won, score} = m, x = ensure(c, id);
    if (won) progress(c, id, 'wins');
    addFans(c, id, (won ? 12 : 2) + (m.s180 || 0) * 10 + (m.s140 || 0) * 3 + (m.highFinish >= 100 ? 25 : 0));
    if (m.opp) record(c, id, m.opp, won, score, m.event);

    const task = x.task;
    if (task && !task.done) {
      const ok = task.kind === 'visit' ? m.highVisit >= task.n
        : task.kind === 'finish' ? m.highFinish >= task.n
        : task.kind === 'avg' ? m.avg >= task.n
        : won && score[1] === 0;
      if (ok) {
        task.done = true;
        post(c, id, 'Management', 'Matchaufgabe erfüllt', `„${task.text}“: geschafft. 40 neue Fans.`);
        addFans(c, id, 40);
      }
    }
    checkGoals(c, id);
  }

  /* ---------- Herausforderung durch einen Rivalen ---------- */
  function challenge(c, id, rng) {
    const x = ensure(c, id);
    if (x.inbox.some(m => m.challenge && !m.challenge.done)) return;
    const list = rivals(c, id).filter(r => r.rival && !r.key.startsWith('@'));
    if (!list.length || rng() > .3) return;
    const foe = list[Math.floor(rng() * list.length)];
    post(c, id, foe.name, 'Herausforderung', `Unsere Bilanz steht ${foe.l}:${foe.w} aus meiner Sicht. Ein Testspiel unter uns, First to 2? Trau dich.`, {challenge: {key: foe.key, name: foe.name, done: false}});
  }

  function answerChallenge(c, id, mailId, opp, won, score) {
    const mail = ensure(c, id).inbox.find(m => m.id === mailId);
    if (!mail?.challenge || mail.challenge.done) return;
    mail.challenge.done = true;
    mail.challenge.won = won;
    record(c, id, opp, won, score, 'Herausforderung');
    addFans(c, id, won ? 60 : 10);
  }

  /* ---------- Turnierergebnisse und Stand nachziehen ---------- */
  /* Von jedem TV-Turnier hängt ein Plakat im Dartzimmer */
  function poster(c, id, e) {
    const x = ensure(c, id);
    x.posters ||= [];
    x.posters = x.posters.filter(p => p.name !== e.name || p.year !== c.year);
    x.posters.unshift({name: e.name, year: c.year, stage: e.stage, won: e.type === 'champion'});
    x.posters.length = Math.min(x.posters.length, 12);
  }

  function consume(c) {
    for (const e of c.events || []) {
      const id = e.id;
      if (e.tv) progress(c, id, 'tv');
      if (e.deep) progress(c, id, 'deep');
      if (e.type === 'champion' && e.title) {
        progress(c, id, 'title');
        addFans(c, id, e.tv ? 500 : 150);
        post(c, id, 'Darts-Kurier', `Titel: ${e.name}`, `${c.p[id].own.name} gewinnt ${e.name}! Die Halle stand Kopf, die Zeitungen sind voll davon.`);
      } else if (e.final) addFans(c, id, 60);
      if (e.tv) poster(c, id, e);
    }
    c.events = [];
  }

  /** Vor jedem Anzeigen der Karriere: neue Saison, neuer Termin, fällige Post. */
  function sync(c, rng = Math.random) {
    for (const id of c.humans) {
      const fresh = !c.p[id].x, x = ensure(c, id);
      if (fresh) post(c, id, 'Management', 'Willkommen', `Hallo ${c.p[id].own.name}, ab jetzt kümmere ich mich um dein Postfach. Hier landen Saisonziele, Einladungen und alles, was über dich geschrieben wird.`);
    }
    consume(c);
    const termin = c.step ? `${c.year}:${c.step.key}:${c.step.i}` : null;
    for (const id of c.humans) {
      const x = ensure(c, id), rec = c.p[id];
      const card = Karriere.hasCard(c, id);
      if (card && x.hadCard === false) {
        addFans(c, id, 200);
        post(c, id, 'Tour-Büro', 'Deine Tour Card', 'Glückwunsch, du hast die Tour Card. Ab jetzt stehen dir die Pro-Tour-Turniere offen.');
      }
      x.hadCard = card;
      if (x.season !== c.year) {
        if (x.season !== null) checkGoals(c, id);           // auch das letzte Turnier zählt
        if (x.season !== null) post(c, id, 'Management', `Bilanz ${x.season}`, `${x.goals.filter(g => g.done).length} von ${x.goals.length} Saisonzielen geschafft. Neue Saison, neue Ziele.`);
        x.season = c.year;
        x.goals = newGoals(c, id);
        post(c, id, 'Management', `Deine Ziele für ${c.year}`, x.goals.map(g => g.text).join(' · '));
      }
      if (termin && x.termin !== `${c.year}:${c.step.key}`) {
        // Aufgabe und Training gelten für den ganzen Termin, auch wenn er aus Quali und Hauptfeld besteht
        x.termin = `${c.year}:${c.step.key}`;
        x.task = newTask(rec.avg, rng);
        x.training = newTraining(rec.avg, rng);
        const now = Karriere.now(c);
        if (now.who.includes(id) && Karriere.TV.includes(now.item.type))
          post(c, id, 'Veranstalter', `Einladung: ${now.item.name}`, `Du bist bei ${now.item.name} dabei${now.stage === 'quali' ? ' (über die Qualifikation)' : ''}. ${now.why[id] || ''}`.trim());
        challenge(c, id, rng);
      }
      checkGoals(c, id);
    }
    return c;
  }

  const unread = (c, id) => c.p[id]?.x?.inbox.filter(m => m.unread).length || 0;

  const api = {ensure, sync, match, train, record, unrecord, h2h, rivals, isRival, challenge, answerChallenge, unread, checkGoals, addFans};
  if (node) module.exports = api; else root.KarriereExtras = api;
})(this);
