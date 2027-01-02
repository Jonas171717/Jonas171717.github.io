/* Die Karriere: Saison für Saison von der Q-School an. Ohne Oberfläche, damit testbar.
   Regeln nach der englischen Wikipedia (Q-School, Tour Card, Ranglisten, Qualifikationen 2026/2027).
   Was dort fehlt oder zu fein wäre, ist vereinfacht; die Liste steht in BAUPLAN.md. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Tour = node ? require('./turniere.js') : root.Tour;
  const Players = node ? require('./players.js') : root.Players;

  const FIRST_SEASON = 2027, CARDS = 128;
  const BRITISH = ['ENG', 'SCO', 'WAL', 'NIR', 'IRL'];
  const ET_HOME = ['GER', 'POL', 'GER', 'FRA', 'GER', 'GER', 'GER', 'AUT', 'CZE', 'GER', 'SVK', 'BEL', 'SUI', 'HUN', 'NED'];
  const TV = ['wm', 'masters', 'pl', 'ukopen', 'wcup', 'eopen', 'matchplay', 'wsf', 'gp', 'euro', 'slam', 'pcf'];
  const WS_POINTS = [1, 3, 5, 8], WS_WINNER = 12;

  /* Erfundene Namen für Amateure und neue Talente */
  const NAMES = {
    ENG: ['Jack Mason Lee Connor Ryan Kyle Dean Liam Harvey Tyler', 'Ashworth Barlow Crossley Denholm Fenby Holroyd Kendrick Marsden Pickering Stott Varley Wigmore'],
    SCO: ['Callum Ross Fraser Blair Euan', 'Aird Baxter Dunlop Kerr Munro Rennie Strachan'],
    WAL: ['Rhys Owen Dylan Gethin Iwan', 'Beynon Harries Parry Prosser Rowlands Vaughan'],
    NIR: ['Conor Aaron Shane Niall', 'Devlin Kearney Magee Quinn Toner'],
    IRL: ['Cian Darragh Eoin Padraig', 'Brennan Cullinane Heffernan Mulcahy Scanlon'],
    GER: ['Jonas Lukas Finn Niklas Tobias Marvin Kevin Dennis Pascal Fabian', 'Aumann Brehm Dietz Ehlers Falkner Grote Hensel Kolb Reinke Stahl Wendt Ziegler'],
    NED: ['Sven Daan Jesper Ruben Bram Thijs Stan', 'Boerman Dekkers Hoekstra Kuipers Mulder Postma Verhoef Wolters'],
    BEL: ['Wout Jelle Arne Seppe', 'Claes Goossens Lenaerts Vervoort Willems'],
    AUT: ['Florian Stefan Manuel', 'Gruber Leitner Pichler Steiner'],
    POL: ['Kacper Bartek Mikołaj Szymon', 'Baran Kubiak Mazur Sobczak Wrona'],
    CZE: ['Tomáš Matěj Ondřej', 'Beneš Fiala Kučera Šimek'],
    DEN: ['Mads Rasmus Emil', 'Bruun Lauritsen Mikkelsen'],
    SWE: ['Oskar Viktor Elias', 'Lindqvist Sandberg Ekholm'],
    HUN: ['Bence Máté Dávid', 'Fekete Halmai Sipos'],
    FRA: ['Hugo Théo Maxime', 'Lefèvre Marchand Roussel'],
    AUS: ['Jarrod Mitch Corey', 'Fairlie Nettleton Rowntree'],
    USA: ['Cody Tanner Brett', 'Hollis Marbury Stroud'],
    JPN: ['Haruto Ren Sota', 'Aoki Matsuda Ueno']
  };
  const UK_MIX = ['ENG', 'ENG', 'ENG', 'ENG', 'SCO', 'WAL', 'NIR', 'IRL'];
  const EU_MIX = ['GER', 'GER', 'NED', 'NED', 'BEL', 'AUT', 'POL', 'CZE', 'DEN', 'SWE', 'HUN', 'FRA'];
  const WORLD_MIX = ['ENG', 'ENG', 'ENG', 'NED', 'NED', 'GER', 'GER', 'SCO', 'WAL', 'BEL', 'POL', 'AUS', 'USA', 'JPN', 'IRL', 'AUT'];

  const {shuffle} = Tour;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const gauss = rng => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const isHuman = Tour.isHuman;
  const nextPow2 = n => 2 ** Math.ceil(Math.log2(Math.max(2, n)));

  /* ---------- Kalender ---------- */
  const CT_DATES = ['01-15', '01-16', '01-17', '03-26', '03-27', '03-28', '04-30', '05-01', '05-02', '05-28', '05-29', '05-30',
    '08-13', '08-14', '08-15', '09-24', '09-25', '09-26'];
  const CALENDAR = [
    ...[1, 2, 3].map(n => ({key: 'qs1-' + n, type: 'qs1', day: n, date: '01-0' + (3 + n), name: `Q-School, Stufe 1, Tag ${n}`})),
    ...[1, 2, 3, 4].map(n => ({key: 'qsf-' + n, type: 'qsf', day: n, date: n === 4 ? '01-10' : '01-0' + (6 + n), name: `Q-School, Finalstufe, Tag ${n}`})),
    {key: 'qsend', type: 'qsend', date: '01-10', name: 'Q-School: Tour Cards'},
    ...CT_DATES.map((date, k) => ({key: 'ct-' + (k + 1), type: 'ct', date, name: `Challenge Tour ${k + 1}`})),
    ...Tour.EVENTS.map(e => ({key: e.id, type: e.id.replace(/-.*/, ''), date: e.date.slice(5), name: e.name, ev: e.id}))
  ].sort((a, b) => a.date.localeCompare(b.date));

  const progress = item => { const [m, d] = item.date.split('-').map(Number); return Math.min(1, ((m - 1) * 30.4 + d) / 365); };
  const current = c => CALENDAR[c.pos];
  const season = c => c.year;

  /* ---------- Ranglisten ---------- */
  const money = (rec, field, year) => rec[field]?.[year] || 0;
  /* laufende Zwölf- oder Vierundzwanzig-Monats-Wertung: das älteste Jahr läuft nach und nach heraus */
  const rolling = (rec, field, year, prog, years) => {
    let sum = 0;
    for (let k = 0; k < years; k++) sum += money(rec, field, year - k);
    return sum + money(rec, field, year - years) * (1 - prog);
  };
  const VALUES = {
    oom: (rec, y, p) => rolling(rec, 'm', y, p, 2),
    pt: (rec, y, p) => rolling(rec, 'pt', y, p, 1),
    pcs: (rec, y, p) => rolling(rec, 'pc', y, p, 1),       // Setzliste der Players Championships
    pc: (rec, y) => money(rec, 'pc', y),
    et: (rec, y) => money(rec, 'et', y),
    ct: (rec, y) => money(rec, 'ct', y),
    cts: (rec, y, p) => rolling(rec, 'ct', y, p, 1),
    ws: (rec, y) => money(rec, 'ws', y)
  };
  const strength = rec => isHuman(rec.id) ? -9 : rec.off;

  /** Alle Spieler nach einer Wertung, bei Gleichstand nach Stärke */
  function ranking(c, kind, filter = () => true) {
    const prog = c.pos < CALENDAR.length ? progress(current(c)) : 1;
    return Object.values(c.p).filter(filter).map(rec => ({id: rec.id, v: VALUES[kind](rec, c.year, prog), s: strength(rec)}))
      .sort((a, b) => b.v - a.v || b.s - a.s || a.id.localeCompare(b.id));
  }
  const top = (c, kind, n, filter) => ranking(c, kind, filter).slice(0, n).map(x => x.id);
  /** Platz in einer Wertung, null ohne Geld */
  function place(c, kind, id) {
    const list = ranking(c, kind), i = list.findIndex(x => x.id === id);
    return i >= 0 && list[i].v > 0 ? i + 1 : null;
  }

  const hasCard = (c, id) => c.p[id].card >= c.year;
  const holders = c => Object.values(c.p).filter(r => r.card >= c.year).map(r => r.id);
  const ai = rec => !isHuman(rec.id);
  const amateur = c => rec => ai(rec) && rec.card < c.year;
  /* Zufällige Auswahl, bei der die Stärkeren öfter dabei sind */
  const byForm = (c, filter, rng) => Object.values(c.p).filter(filter).map(r => ({id: r.id, s: r.off + gauss(rng) * 1.3}))
    .sort((a, b) => b.s - a.s).map(x => x.id);

  /* ---------- Neue Karriere ---------- */
  function addPlayer(c, {id, name, code, nick}, off, extra = {}) {
    Players.register({id, name, code, nick});
    c.p[id] = {id, off, nat: code, card: 0, m: {}, pt: {}, pc: {}, et: {}, ct: {}, ws: {}, tv: [], ...extra};
    return c.p[id];
  }

  function invent(c, mix, off, rng, extra) {
    for (let tries = 0; ; tries++) {
      const code = mix[Math.floor(rng() * mix.length)];
      const [first, last] = NAMES[code].map(list => list.split(' '));
      const name = `${first[Math.floor(rng() * first.length)]} ${last[Math.floor(rng() * last.length)]}`;
      const id = 'n-' + Players.slug(name);
      if (c.p[id] || Players.find(name)) { if (tries < 200) continue; }
      const unique = c.p[id] ? `${id}-${c.gen.length}` : id;
      c.gen.push({id: unique, name, code});
      return addPlayer(c, {id: unique, name, code}, Math.round(off * 10) / 10, {made: true, ...extra});
    }
  }

  const humanRecord = (c, key, own, avg) => {
    c.p[key] = {id: key, off: 0, nat: own.nat, card: 0, m: {}, pt: {}, pc: {}, et: {}, ct: {}, ws: {}, tv: [],
      own: {id: own.id, name: own.name, nick: own.nick || '', nat: own.nat}, avg, total: 0, titles: [], results: []};
  };

  /** humans: [{id, name, nick, nat, avg}], der erste bestimmt, in welcher Q-School gespielt wird. */
  function create({humans, length = 'verkuerzt', dbl = false, rng = Math.random}) {
    const c = {v: 1, id: 'c' + Date.now().toString(36), year: FIRST_SEASON, pos: 0, length, dbl, humans: [], p: {}, gen: [], exempt: [], ct8: [], qs: null,
      finalists: [], winners: [], news: [], history: [], step: null, review: null};
    Players.all.forEach((p, index) => {
      const rec = addPlayer(c, p, p.offset);
      const rank = p.rank || 999;
      if (index < 99 && rank < 200) {
        rec.card = rank <= 64 || rank % 2 ? FIRST_SEASON : FIRST_SEASON + 1;
        rec.m = {[FIRST_SEASON - 2]: Math.round(p.money / 2), [FIRST_SEASON - 1]: Math.round(p.money / 2)};
        rec.pt = {[FIRST_SEASON - 1]: Math.round(p.money * .25)};
        rec.pc = {[FIRST_SEASON - 1]: Math.round(p.money * .06)};
      }
    });
    // genug Amateure für Q-School und Challenge Tour
    for (let i = 0; i < 45; i++) invent(c, UK_MIX, -3 + rng() * 2, rng);
    for (let i = 0; i < 45; i++) invent(c, EU_MIX, -3 + rng() * 2, rng);
    humans.slice(0, 2).forEach((h, i) => { c.humans.push(Tour.HUMANS[i]); humanRecord(c, Tour.HUMANS[i], h, h.avg); });
    prepare(c, rng);
    return c;
  }

  /** Nach dem Laden: erfundene Spieler wieder bekannt machen */
  const load = c => {
    c.id ||= 'c1';                    // Karrieren von vor den Trophäen
    c.gen.forEach(Players.register);
    return c;
  };

  /** Zweiten Spieler in die laufende Karriere holen. Er beginnt als Amateur ohne Tour Card. */
  function join(c, own, avg, rng = Math.random) {
    if (c.humans.length > 1) return false;
    const key = Tour.HUMANS[1];
    c.humans.push(key);
    humanRecord(c, key, own, avg);
    // ist gerade nichts angefangen, wird der Termin für beide neu geprüft
    if (c.step && !c.step.t && c.step.i === 0) { c.step = null; prepare(c, rng); }
    return true;
  }

  /* ---------- Eigene Turniere (Q-School, Challenge Tour, Qualifikationen) ---------- */
  function qualiDef(id, name, stage, entrants, spots, about, distance = 6) {
    const size = nextPow2(entrants), count = Math.round(Math.log2(size / spots));
    return {id, name, stage, size, spots, winner: 0, when: '', venue: '', about,
      rounds: Array.from({length: count}, (_, r) => ({name: r === count - 1 ? 'Entscheidungsrunde' : `${r + 1}. Runde`, sets: 1, legs: distance, prize: 0}))};
  }
  function koDef(id, name, stage, entrants, distance, prizes, winner, about) {
    const size = nextPow2(entrants), count = Math.round(Math.log2(size));
    const full = [0, 0, 0, 0, 0, 0, 0, 0, ...prizes].slice(-count);
    return {id, name, stage, size, winner, when: '', venue: '', about, rounds: Tour.koRounds(Array(count).fill(distance), full)};
  }

  /* ---------- Wer darf mitspielen? ----------
     Jede Funktion liefert {main, quali, why} oder null, wenn kein eigener Spieler beteiligt ist. */
  const humansWhere = (c, test) => c.humans.filter(test);
  const reasons = (list, text) => Object.fromEntries(list.map(id => [id, text]));
  /* Qualifikationsturnier: eigene Spieler plus Konkurrenz */
  function quali(c, who, pool, spots, label, rng) {
    if (!who.length) return null;
    return {who, ai: pool.filter(id => !isHuman(id) && !who.includes(id)).slice(0, 128 - who.length), spots, label};
  }
  const fillers = (c, taken, rng) => [...shuffle(holders(c).filter(id => !isHuman(id)), rng), ...byForm(c, amateur(c), rng)].filter(id => !taken.includes(id));
  const eventPlan = (c, item, seeds, others, size, rng, more = {}) => ({
    main: {seeds, others: others.filter(id => !seeds.includes(id)), size, fill: fillers(c, [...seeds, ...others], rng)}, ...more});

  function cardField(c, size, rng) {
    const ids = holders(c);
    for (const id of top(c, 'cts', 40, r => r.card < c.year)) if (ids.length < size && !ids.includes(id)) ids.push(id);
    for (const id of byForm(c, amateur(c), rng)) if (ids.length < size && !ids.includes(id)) ids.push(id);
    return ids.slice(0, size);
  }

  const PLANS = {
    masters(c, item, rng) {
      const main = top(c, 'oom', 24);
      const direct = humansWhere(c, id => main.includes(id));
      const prelimWho = humansWhere(c, id => !main.includes(id) && (hasCard(c, id) || c.ct8.includes(id)));
      if (!direct.length && !prelimWho.length) return {auto: true, ...eventPlan(c, item, main.slice(0, 16), main.slice(16), 32, rng)};
      const pool = shuffle([...new Set([...holders(c), ...c.ct8])].filter(id => !main.includes(id)), rng);
      return eventPlan(c, item, main.slice(0, 16), main.slice(16), 32, rng, {
        quali: [quali(c, prelimWho, pool, 8, 'Vorrunde', rng)].filter(Boolean),
        why: {...reasons(direct, 'Top 24 der Order of Merit'), ...reasons(prelimWho, 'Du musst durch die Vorrunde: 8 Plätze')}});
    },

    pl(c, item, rng) {
      const order = ranking(c, 'oom'), first = order.slice(0, 4).map(x => x.id);
      const tvTitles = id => c.p[id].tv.filter(y => y >= c.year - 1).length;
      const wild = order.slice(4).map(x => ({id: x.id, s: x.v + 150000 * tvTitles(x.id)})).sort((a, b) => b.s - a.s).slice(0, 6).map(x => x.id);
      const players = [...first, ...wild];
      const direct = humansWhere(c, id => players.includes(id));
      const spare = order.map(x => x.id).filter(id => !players.includes(id) && !isHuman(id)).slice(0, 2);
      return {main: {players, spare}, auto: !direct.length,
        why: Object.fromEntries(direct.map(id => [id, first.includes(id) ? 'Top 4 der Order of Merit: du bist gesetzt' : 'Du hast eine Wildcard bekommen']))};
    },

    ukopen(c, item, rng) {
      const cards = ranking(c, 'oom', r => r.card >= c.year).map(x => x.id);
      const invited = c.ct8.filter(id => !hasCard(c, id));
      const lower = cards.slice(96), joins = {1: cards.slice(64, 96), 2: cards.slice(32, 64), 3: cards.slice(0, 32)};
      const direct = humansWhere(c, id => cards.includes(id) || invited.includes(id));
      const need = humansWhere(c, id => !direct.includes(id));
      const first = [...lower, ...invited].slice(0, 64);
      const pool = byForm(c, r => amateur(c)(r) && !first.includes(r.id), rng);
      return {main: {first, joins, size: 64, fill: pool},
        quali: [quali(c, need, pool, Math.max(8, nextPow2(64 - first.length) / 2), 'Qualifikation', rng)].filter(Boolean),
        auto: !direct.length && !need.length,
        why: {...reasons(direct, 'Mit Tour Card oder Einladung dabei'), ...reasons(need, 'Als Amateur musst du durch die Qualifikation')}};
    },

    wcup(c, item, rng) {
      const codes = [...new Set([...Players.cup.map(x => x[0]), ...c.humans.map(id => c.p[id].nat)])];
      const order = ranking(c, 'oom'), position = new Map(order.map((x, i) => [x.id, i]));
      let teams = codes.map(code => {
        const squad = order.filter(x => c.p[x.id].nat === code && (ai(c.p[x.id]) || x.v > 0)).slice(0, 2).map(x => x.id);
        const names = Players.cup.find(x => x[0] === code);
        while (squad.length < 2 && names) {                    // zu wenige bekannte Spieler: Besetzung von 2026
          const name = names[1 + squad.length], id = Players.find(name)?.id || Players.slug(name);
          Players.register({id, name, code});
          squad.push(id);
        }
        return {code, squad, weight: squad.reduce((sum, id) => sum + (position.get(id) ?? 400), 0)};
      }).filter(t => t.squad.length);
      const own = humansWhere(c, id => teams.some(t => t.squad.includes(id)));
      teams.sort((a, b) => a.weight - b.weight);
      teams = [...teams.filter(t => t.squad.some(isHuman)), ...teams.filter(t => !t.squad.some(isHuman))].slice(0, 40).sort((a, b) => a.weight - b.weight);
      const partners = {}, used = [];
      const nameOf = id => Players.get(id).name;
      const offOf = id => c.p[id]?.off ?? Players.get(id).offset;
      const computerTeam = (code, ids, seed) => ({id: 'T:' + code, code, seed, names: ids.map(nameOf), off: ids.map(offOf)});
      const list = teams.map((t, k) => {
        const mine = t.squad.filter(isHuman);
        const seed = k < 16 ? k + 1 : 0;
        if (!mine.length) return computerTeam(t.code, t.squad, seed);
        const [lead] = mine, mate = t.squad.find(id => id !== lead) || top(c, 'oom', 1, ai)[0];
        partners[lead] = isHuman(mate) ? {type: 'human', id: c.p[mate].own.id, name: c.p[mate].own.name} : {type: 'computer', pid: mate};
        used.push(...mine.slice(1));
        const spare = order.map(x => x.id).filter(id => c.p[id].nat === t.code && !isHuman(id));
        for (const p of Players.all) if (spare.length < 2 && !spare.includes(p.id)) spare.push(p.id);
        return {id: lead, code: t.code, seed, names: [], sub: computerTeam(t.code, spare.slice(0, 2), seed)};
      });
      const direct = own.filter(id => !used.includes(id));
      return {main: {teams: list, partners}, auto: !direct.length,
        why: {...reasons(own, 'Du gehörst zu den zwei Besten deines Landes')}};
    },

    eopen(c, item, rng) {
      const field = cardField(c, 128, rng), seeds = top(c, 'oom', 32, r => field.includes(r.id));
      const direct = humansWhere(c, id => hasCard(c, id));
      return {...eventPlan(c, item, seeds, field, 128, rng), auto: !direct.length, why: reasons(direct, 'Alle mit Tour Card sind dabei')};
    },

    matchplay: (c, item, rng) => orderPlan(c, item, rng),
    gp: (c, item, rng) => orderPlan(c, item, rng),

    wsf(c, item, rng) {
      const points = ranking(c, 'ws').filter(x => x.v > 0).map(x => x.id).slice(0, 24);
      const more = top(c, 'oom', 80).filter(id => !points.includes(id)).slice(0, 4 + 24 - points.length);
      const inside = [...points, ...more], seeds = inside.slice(0, 8);
      const direct = humansWhere(c, id => inside.includes(id));
      const need = humansWhere(c, id => !inside.includes(id) && hasCard(c, id));
      const pool = shuffle(holders(c).filter(id => !inside.includes(id)), rng);
      return {...eventPlan(c, item, seeds, inside.slice(8), 32, rng), quali: [quali(c, need, pool, 4, 'Tour-Card-Qualifikation', rng)].filter(Boolean),
        auto: !direct.length && !need.length,
        why: {...reasons(direct, 'Über die World-Series- oder Weltrangliste qualifiziert'), ...reasons(need, 'Qualifikation: 4 Plätze')}};
    },

    euro(c, item, rng) {
      const order = [...ranking(c, 'et').filter(x => x.v > 0).map(x => x.id), ...top(c, 'pt', 90)];
      const field = [...new Set(order)].slice(0, 48);
      const direct = humansWhere(c, id => field.includes(id));
      return {...eventPlan(c, item, field.slice(0, 16), field.slice(16), 48, rng), auto: !direct.length,
        why: reasons(direct, 'Unter den besten 48 der European-Tour-Rangliste')};
    },

    slam(c, item, rng) {
      const leader = ranking(c, 'ct').find(x => x.v > 0 && !hasCard(c, x.id));
      const invited = [...new Set([...c.finalists, ...(leader ? [leader.id] : []), ...c.winners])].filter(id => c.p[id]).slice(0, 40);
      const direct = humansWhere(c, id => invited.includes(id));
      const need = humansWhere(c, id => !invited.includes(id) && hasCard(c, id));
      const spots = 8, rest = top(c, 'oom', 90).filter(id => !invited.includes(id) && !isHuman(id));
      const fixed = [...invited, ...rest.slice(0, 48 - invited.length - spots)];
      const seeds = top(c, 'oom', 16, r => fixed.includes(r.id));
      return {main: {seeds, others: fixed.filter(id => !seeds.includes(id)), size: 48, fill: rest.slice(48 - invited.length - spots)},
        quali: [quali(c, need, shuffle(holders(c).filter(id => !fixed.includes(id)), rng), spots, 'Tour-Card-Qualifikation', rng)].filter(Boolean),
        auto: !direct.length && !need.length,
        why: {...reasons(direct, 'Als Finalist oder Turniersieger eingeladen'), ...reasons(need, 'Qualifikation: 8 Plätze')}};
    },

    pcf(c, item, rng) {
      const field = cardField(c, 128, rng);
      const seeds = top(c, 'pc', 32, r => field.includes(r.id));
      const direct = humansWhere(c, id => hasCard(c, id));
      return {...eventPlan(c, item, seeds, field, 128, rng), auto: !direct.length, why: reasons(direct, 'Unter den besten 128 der Players-Championship-Rangliste')};
    },

    wm(c, item, rng) {
      const oom = top(c, 'oom', 40);
      const pro = top(c, 'pt', 40, r => !oom.includes(r.id));
      const ct = ranking(c, 'ct', r => !oom.includes(r.id) && !pro.includes(r.id)).filter(x => x.v > 0).slice(0, 3).map(x => x.id);
      const inside = [...oom, ...pro, ...ct];
      const direct = humansWhere(c, id => inside.includes(id));
      const need = humansWhere(c, id => !inside.includes(id));
      const pool = byForm(c, r => ai(r) && !inside.includes(r.id), rng);
      const others = [...inside.slice(32), ...pool.slice(0, 128 - inside.length - 4)];
      return {main: {seeds: oom.slice(0, 32), others, size: 128, fill: pool.slice(128 - inside.length - 4)},
        quali: [quali(c, need, pool.slice(128 - inside.length - 4), 4, 'Internationale Qualifikation', rng)].filter(Boolean),
        why: {...Object.fromEntries(direct.map(id => [id, oom.includes(id) ? 'Top 40 der Order of Merit' : pro.includes(id) ? 'Über die Pro-Tour-Rangliste' : 'Über die Challenge Tour'])),
          ...reasons(need, 'Noch 4 Plätze in der Internationalen Qualifikation')}};
    },

    ws(c, item, rng) {
      const codes = Tour.WS_EVENTS.find(e => 'ws-' + e[0] === item.ev)[5];
      const stars = top(c, 'oom', 8);
      const local = byForm(c, r => ai(r) && codes.includes(r.nat) && !stars.includes(r.id), rng);
      const direct = humansWhere(c, id => stars.includes(id));
      const need = humansWhere(c, id => !stars.includes(id) && codes.includes(c.p[id].nat));
      const fill = [...local.slice(4), ...shuffle(holders(c).filter(id => !isHuman(id) && !stars.includes(id) && !local.includes(id)), rng)];
      return {main: {seeds: stars, others: local.slice(0, need.length ? 4 : 8), size: 16, fill},
        quali: [quali(c, need, local.slice(4), 4, 'Regionale Qualifikation', rng)].filter(Boolean),
        auto: !direct.length && !need.length,
        why: {...reasons(direct, 'Eingeladen als einer der 8 Stars'), ...reasons(need, 'Qualifikation für die Spieler der Region: 4 Plätze')}};
    },

    et(c, item, rng) {
      const home = ET_HOME[Number(item.ev.slice(3)) - 1];
      const seeds = top(c, 'oom', 16);
      const pro = top(c, 'pt', 16, r => !seeds.includes(r.id));
      const inside = [...seeds, ...pro];
      const direct = humansWhere(c, id => inside.includes(id));
      const cardWho = humansWhere(c, id => !inside.includes(id) && hasCard(c, id));
      const homeWho = humansWhere(c, id => !inside.includes(id) && !hasCard(c, id) && c.p[id].nat === home);
      const cardPool = shuffle(holders(c).filter(id => !inside.includes(id)), rng);
      const homePool = byForm(c, r => amateur(c)(r) && r.nat === home, rng);
      const homeAi = [...homePool, ...byForm(c, amateur(c), rng).filter(id => !homePool.includes(id))];
      const stages = [quali(c, cardWho, cardPool, 8, 'Tour-Card-Qualifikation', rng), quali(c, homeWho, homeAi.slice(0, 31), 4, 'Heimqualifikation', rng)].filter(Boolean);
      // Plätze der nicht gespielten Qualifikationen und die übrigen werden aufgefüllt
      return {main: {seeds, others: pro, size: 48, fill: [...cardPool.slice(0, cardWho.length ? 0 : 10), ...homeAi.slice(31, 37), ...cardPool.slice(10), ...homeAi]},
        quali: stages, auto: !direct.length && !stages.length,
        why: {...Object.fromEntries(direct.map(id => [id, seeds.includes(id) ? 'Top 16 der Order of Merit: du bist gesetzt' : 'Über die Pro-Tour-Rangliste qualifiziert'])),
          ...reasons(cardWho, 'Tour-Card-Qualifikation: 8 Plätze'), ...reasons(homeWho, 'Heimqualifikation: 4 Plätze')}};
    },

    pc(c, item, rng) {
      const field = cardField(c, 128, rng), seeds = top(c, 'pcs', 32, r => field.includes(r.id));
      const called = top(c, 'cts', 4, r => r.card < c.year && VALUES.cts(r, c.year, progress(item)) > 0);
      const direct = humansWhere(c, id => hasCard(c, id) || called.includes(id));
      for (const id of direct) if (!field.includes(id)) field.splice(field.findLastIndex(x => !seeds.includes(x) && !isHuman(x)), 1, id);
      return {...eventPlan(c, item, seeds, field, 128, rng), auto: !direct.length,
        why: Object.fromEntries(direct.map(id => [id, hasCard(c, id) ? 'Mit Tour Card dabei' : 'Du rückst über die Challenge Tour nach']))};
    },

    ct(c, item, rng) {
      const who = humansWhere(c, id => !hasCard(c, id));
      const others = byForm(c, amateur(c), rng).slice(0, 128 - who.length);
      const about = 'Die zweite Liga für Spieler ohne Tour Card. Die besten zwei der Saison bekommen eine Tour Card.';
      return {main: {seeds: [], others: [...who, ...others], size: 128, fill: []}, auto: !who.length,
        def: koDef(item.key, item.name, 'ct', who.length + others.length, 5, [0, 100, 250, 350, 750, 1000, 2000], 3000, about),
        why: reasons(who, 'Offen für alle ohne Tour Card')};
    },

    qs1(c, item, rng) {
      const qs = qschool(c, rng);
      const who = humansWhere(c, id => !hasCard(c, id) && !qs.passed.includes(id) && !c.exempt.includes(id));
      if (!who.length) return null;
      const others = qs.pool.filter(id => !qs.passed.includes(id)).slice(0, 128 - who.length);
      const about = 'Die besten 16 des Tages kommen in die Finalstufe. Jeder Sieg zählt außerdem einen Punkt.';
      return {main: {seeds: [], others: [...who, ...others], size: 128, fill: []},
        def: qualiDef(item.key, item.name, 'qs', who.length + others.length, 16, about), why: reasons(who, 'Offen für alle ohne Tour Card')};
    },

    qsf(c, item, rng) {
      const qs = qschool(c, rng);
      if (!qs.final) buildFinal(c, qs, rng);
      const who = humansWhere(c, id => qs.final.includes(id) && !hasCard(c, id));
      if (!who.length) return null;
      const others = qs.final.filter(id => !isHuman(id) && !hasCard(c, id));
      const about = 'Wer das Finale eines Tages erreicht, hat die Tour Card. Die übrigen Karten gehen nach Punkten (ein Punkt je Sieg).';
      return {main: {seeds: [], others: [...who, ...others], size: 128, fill: []},
        def: koDef(item.key, item.name, 'qs', who.length + others.length, 6, [], 0, about), why: reasons(who, 'Du stehst in der Finalstufe')};
    }
  };

  /* World Matchplay und Grand Prix: 16 über die Order of Merit, 16 über die Pro Tour */
  function orderPlan(c, item, rng) {
    const seeds = top(c, 'oom', 16), pro = top(c, 'pt', 16, r => !seeds.includes(r.id));
    const direct = humansWhere(c, id => seeds.includes(id) || pro.includes(id));
    return {...eventPlan(c, item, seeds, pro, 32, rng), auto: !direct.length,
      why: Object.fromEntries(direct.map(id => [id, seeds.includes(id) ? 'Top 16 der Order of Merit: du bist gesetzt' : 'Über die Pro-Tour-Rangliste qualifiziert']))};
  }

  /* ---------- Q-School ---------- */
  function qschool(c, rng) {
    if (c.qs?.year === c.year) return c.qs;
    const british = BRITISH.includes(c.p[c.humans[0]].nat);
    const here = byForm(c, r => amateur(c)(r) && BRITISH.includes(r.nat) === british && !c.exempt.includes(r.id), rng);
    const rest = byForm(c, r => amateur(c)(r) && !here.includes(r.id) && !c.exempt.includes(r.id), rng);
    // Anwärter in zufälliger Folge, damit nicht jeden Tag dieselben fehlen
    c.qs = {year: c.year, british, pool: shuffle([...here, ...rest].slice(0, 135), rng), passed: [], points: {}, final: null, cards: [],
      open: CARDS - holders(c).length};
    return c.qs;
  }

  function buildFinal(c, qs, rng) {
    const set = [...c.exempt.filter(id => c.p[id] && !hasCard(c, id)), ...qs.passed];
    const rest = [...new Set([...qs.pool, ...c.humans.filter(id => !hasCard(c, id))])].filter(id => !set.includes(id))
      .map(id => ({id, s: (qs.points[id] || 0) + rng() * .5})).sort((a, b) => b.s - a.s);
    for (const x of rest) if (set.length < 128 && (!isHuman(x.id) || (qs.points[x.id] || 0) >= 2)) set.push(x.id);
    qs.final = [...new Set(set)].slice(0, 128);
  }

  function giveCard(c, id) {
    const rec = c.p[id];
    if (hasCard(c, id)) return false;
    rec.card = c.year + 1;
    rec.m = {};                                  // neue Tour Card: die Order of Merit beginnt bei null
    if (c.qs?.year === c.year) c.qs.cards.push(id);
    return true;
  }

  /* Restliche Karten: Tagesfinalisten der anderen Q-School und die Punktbesten */
  function closeQSchool(c, rng) {
    const qs = qschool(c, rng);
    let open = Math.max(0, CARDS - holders(c).length);
    const played = Object.keys(qs.points).length > 0;
    const free = id => !hasCard(c, id);
    const give = list => { for (const id of list) if (open > 0 && giveCard(c, id)) open--; };
    const abstract = n => give(byForm(c, amateur(c), rng).slice(0, Math.min(n, open)));
    if (played) {
      abstract(8);                                                       // die andere Q-School, Tagesfinalisten
      const half = Math.ceil(open / 2);
      const byPoints = Object.entries(qs.points).filter(([id]) => free(id))
        .map(([id, pts]) => ({id, s: pts + (isHuman(id) ? 0 : c.p[id].off * .1)})).sort((a, b) => b.s - a.s);
      give(byPoints.slice(0, Math.min(half, open)).map(x => x.id));
    }
    abstract(open);
  }

  /* ---------- Ablauf ---------- */
  const humansIn = plan => plan.main.teams ? plan.main.teams.map(t => t.id).filter(isHuman)
    : [...(plan.main.seeds || []), ...(plan.main.others || []), ...(plan.main.first || []), ...Object.values(plan.main.joins || {}).flat(), ...(plan.main.players || [])].filter(isHuman);

  function planFor(c, item, rng) {
    if (item.type === 'qsend') return null;
    return PLANS[item.type](c, item, rng);
  }

  /** Bis zum nächsten Termin mit eigener Beteiligung vorrücken. */
  function prepare(c, rng = Math.random) {
    while (!c.step && !c.review) {
      if (c.pos >= CALENDAR.length) { endSeason(c, rng); return c; }
      const item = current(c);
      if (item.type === 'qsend') { closeQSchool(c, rng); news(c, item, null, null); c.pos++; continue; }
      const plan = planFor(c, item, rng);
      const involved = plan && !plan.auto && (humansIn(plan).length || plan.quali?.length);
      if (!involved) {
        if (plan) play(c, item, plan, [], rng);
        c.pos++;
        continue;
      }
      c.step = {key: item.key, plan, i: 0, winners: [], t: null};
    }
    return c;
  }

  /** Was steht an? {item, stage: 'quali' | 'main', who, why, def, label} */
  function now(c) {
    if (!c.step) return null;
    const item = current(c), {plan, i} = c.step;
    const q = plan.quali?.[i];
    const def = q ? stageDef(c, item, q) : plan.def || Tour.event(item.ev);
    const who = q ? q.who : [...new Set([...humansIn(plan), ...c.step.winners.filter(isHuman)])];
    return {item, stage: q ? 'quali' : 'main', who, why: plan.why || {}, def, label: q ? q.label : null};
  }

  function stageDef(c, item, q) {
    const n = q.who.length + q.ai.length;
    const main = item.ev ? Tour.event(item.ev) : null;
    return qualiDef(`${item.key}-q`, `${main.name}: ${q.label}`, main.stage, n, Math.min(q.spots, nextPow2(n) / 2),
      `${q.spots} Plätze im Hauptturnier sind zu vergeben.`);
  }

  /* Ein Turnier für die Teilnehmer bauen */
  function build(c, def, field, participants, options, rng) {
    const lead = participants[0] || c.humans[0];
    const humans = Object.fromEntries(c.humans.map(id => [id, {own: c.p[id].own, myAvg: options.avgs?.[id] ?? c.p[id].avg}]));
    const off = {};
    for (const rec of Object.values(c.p)) if (ai(rec)) off[rec.id] = rec.off;
    const ids = new Set([...(field.seeds || []), ...(field.others || []), ...(field.first || []), ...Object.values(field.joins || {}).flat(), ...(field.players || [])]);
    const partners = field.partners || {};
    for (const p of Object.values(partners)) if (p.pid) ids.add(p.pid);
    const used = field.teams ? off : Object.fromEntries([...ids].filter(id => off[id] !== undefined).map(id => [id, off[id]]));
    return Tour.create(def.id, {id: `k-${c.year}-${def.id}`, def, length: options.length || c.length, dbl: options.dbl ?? c.dbl,
      myAvg: humans[lead].myAvg, own: humans[lead].own, humans, off: used, partners, field, fast: true, rng});
  }

  /* Feld des Hauptturniers: Qualifikanten dazu, bis zur Größe auffüllen */
  function fieldFor(plan, qualified, leaveOut) {
    const m = plan.main;
    if (m.players) {
      const players = m.players.filter(id => !leaveOut.includes(id));
      for (const id of m.spare || []) if (players.length < 10) players.push(id);
      return {players};
    }
    if (m.teams) {
      const teams = m.teams.map(t => leaveOut.includes(t.id) ? t.sub : t);
      return {teams, partners: m.partners};
    }
    const keep = list => list.filter(id => !leaveOut.includes(id));
    if (m.first) {                            // UK Open: jede Einstiegsrunde behält ihre Größe
      const taken = new Set([...m.first, ...qualified, ...Object.values(m.joins).flat()]);
      const spare = m.fill.filter(id => !taken.has(id) && !isHuman(id));
      const joins = Object.fromEntries(Object.entries(m.joins).map(([r, list]) => [r, list.map(id => leaveOut.includes(id) ? spare.shift() : id)]));
      const first = [...keep(m.first), ...keep(qualified)];
      while (first.length < 64 && spare.length) first.push(spare.shift());
      return {first: first.slice(0, 64), joins};
    }
    let seeds = keep(m.seeds);
    let others = [...new Set(keep([...m.others, ...qualified]))].filter(id => !seeds.includes(id));
    const spare = m.fill.filter(id => !isHuman(id) && !seeds.includes(id) && !others.includes(id));
    while (seeds.length < m.seeds.length) seeds.push(others.find(id => !isHuman(id)) ? others.splice(others.findIndex(id => !isHuman(id)), 1)[0] : spare.shift());
    while (seeds.length + others.length < m.size && spare.length) others.push(spare.shift());
    while (seeds.length + others.length > m.size) others.splice(others.findLastIndex(id => !isHuman(id)), 1);
    return {seeds, others};
  }

  /** Die Partien des anstehenden Turniers beginnen. options: {avgs: {'@': 44}, length, dbl, without: ['@2']} */
  function start(c, options = {}, rng = Math.random) {
    const step = c.step, info = now(c);
    if (step.t) return step.t;
    for (const id of info.who) if (options.avgs?.[id]) c.p[id].avg = options.avgs[id];
    c.length = options.length || c.length;
    c.dbl = options.dbl ?? c.dbl;
    const q = step.plan.quali?.[step.i];
    const without = options.without || [];
    const players = info.who.filter(id => !without.includes(id));
    const field = q ? {seeds: [], others: [...q.who.filter(id => !without.includes(id)), ...q.ai]} : fieldFor(step.plan, step.winners, without);
    step.t = build(c, info.def, field, players, options, rng);
    return step.t;
  }

  /** Format wechseln, auch mitten im Turnier: gilt für alle Partien, die noch nicht begonnen haben. */
  function setLength(c, length) {
    c.length = length;
    if (c.step?.t) c.step.t.length = length;
  }

  /* ---------- Einmalig: einen schon gewerteten Q-School-Tag zurückholen ---------- */
  /** Die letzte Niederlage vor `before`, wenn es eine Q-School-Partie eines vergangenen Tages war,
      samt deinen Siegen davor am selben Tag. history = gespeicherte Matches (darts.stats). Sonst null. */
  function lostDay(c, history, before) {
    if (c.rewound || c.review) return null;
    const born = parseInt(c.id.slice(1), 36) || 0;
    const mine = history.filter(m => m.kind === 'career' && m.done && m.date > born && m.date < before).sort((a, b) => a.date - b.date);
    const lost = [...mine].reverse().find(m => m.winner !== 0);
    if (!lost) return null;
    const [name, roundName = ''] = lost.title.split(' · ');
    const index = CALENDAR.findIndex(x => x.name === name && (x.type === 'qs1' || x.type === 'qsf'));
    if (index < 0 || index >= c.pos || CALENDAR.slice(index, c.pos).some(x => x.type === 'qsend')) return null;
    const sameDay = mine.filter(m => m.date <= lost.date && m.title.split(' · ')[0] === name), round = parseInt(roundName, 10) || sameDay.length;
    return {index, day: name, round, foe: lost.names[1], past: sameDay.slice(-round)};
  }

  /** Den Tag wiederherstellen: deine Siege stehen wieder, die verlorene Partie ist offen und du führst 1:0.
      Gibt die Kennung des Gegners zurück, oder null, wenn es nicht geht (dann bleibt alles, wie es ist). */
  function rewind(c, lost, options = {}, rng = Math.random) {
    const item = CALENDAR[lost.index], d = JSON.parse(JSON.stringify(c));
    const me = d.humans[0], seen = d.p[me].x?.h2h || {};
    // erfundene Namen können doppelt vorkommen: erst deine Bilanz, dann das Q-School-Feld fragen
    const idOf = name => {
      const all = Object.keys(d.p).filter(id => !isHuman(id) && Players.get(id)?.name === name);
      return all.find(id => seen[id]) || all.find(id => d.qs?.pool.includes(id)) || all[0];
    };
    const foes = lost.past.map(m => idOf(m.names[1])), foe = foes[foes.length - 1];
    if (!foe) return null;
    if (d.qs) {
      if (item.type === 'qs1') d.qs.passed.length = Math.min(d.qs.passed.length, (item.day - 1) * 16);
      d.qs.final = null;
      d.qs.points[me] = Math.max(0, (d.qs.points[me] || 0) - (lost.past.length - 1));
    }
    d.p[me].results = d.p[me].results.filter(r => r.year !== d.year || r.name !== item.name);
    d.pos = lost.index;
    d.step = null;
    prepare(d, rng);
    if (d.step?.key !== item.key) return null;
    const t = start(d, options, rng);
    /* Gegner im Baum tauschen, damit wieder dieselben vor dir stehen */
    const meet = id => {
      const now = Tour.myMatch(t)?.p.find(x => x !== me);
      if (!id || !now || now === id) return;
      for (const round of t.rounds) for (const m of round) m.p = m.p.map(x => x === now ? id : x === id ? now : x);
      if (t.off && d.p[id]?.off !== undefined) t.off[id] = d.p[id].off;
    };
    for (let k = 0; k < lost.past.length - 1; k++) {
      meet(foes[k]);
      Tour.report(t, {me, won: true, score: lost.past[k].score, avg: lost.past[k].avgs}, rng);
    }
    meet(foe);
    const match = Tour.myMatch(t);
    if (!match) return null;
    match.lead = true;
    d.rewound = true;
    Object.assign(c, d);
    return foe;
  }

  /** Das anstehende Turnier auslassen. */
  function skip(c, rng = Math.random) {
    const step = c.step;
    if (!step) return c;
    if (step.t) Tour.finish(step.t, rng);
    else if (step.plan.quali?.[step.i]) {
      step.i++;                                   // ohne dich: die Plätze werden aufgefüllt
      if (step.i < step.plan.quali.length) return c;
      if (step.plan.why && !humansIn(step.plan).length && !step.winners.some(isHuman)) return done(c, rng);
      return c;
    } else return done(c, rng);
    return finishStage(c, rng);
  }

  /* Hauptturnier ohne eigene Beteiligung durchspielen und weiter */
  function done(c, rng) {
    const item = current(c);
    play(c, item, c.step.plan, c.humans, rng, c.step.winners.filter(id => !isHuman(id)));
    c.step = null;
    c.pos++;
    return prepare(c, rng);
  }

  function play(c, item, plan, leaveOut, rng, qualified = []) {
    if (item.type === 'qs1' || item.type === 'qsf') return;
    const field = fieldFor(plan, qualified, leaveOut);
    const def = plan.def || Tour.event(item.ev);
    const t = Tour.finish(build(c, def, field, [], {}, rng), rng);
    apply(c, item, t, rng);
  }

  /** Nach deinem letzten Spiel: Turnier zu Ende rechnen, werten, weiter im Kalender. */
  function finishStage(c, rng = Math.random) {
    const step = c.step;
    if (!step?.t) return c;
    const item = current(c);
    const t = Tour.finish(step.t, rng);
    const q = step.plan.quali?.[step.i];
    if (q) {
      step.winners.push(...t.qualified);
      for (const id of q.who) note(c, id, item, t.def.name, t.qualified.includes(id) ? 'qualifiziert' : 'nicht qualifiziert', 0);
      step.i++;
      step.t = null;
      if (step.i < step.plan.quali.length) return c;
      // kommt niemand von euch weiter, läuft das Hauptturnier ohne euch
      if (!humansIn(step.plan).length && !step.winners.some(isHuman)) return done(c, rng);
      return c;
    }
    apply(c, item, t, rng);
    c.step = null;
    c.pos++;
    return prepare(c, rng);
  }

  /* ---------- Wertung ---------- */
  function note(c, id, item, name, text, prize) {
    const rec = c.p[id];
    rec.results.unshift({year: c.year, date: item.date, name, text, prize});
    rec.results.length = Math.min(rec.results.length, 60);
  }

  function news(c, item, t, winner) {
    if (!winner) return;
    c.news.unshift({year: c.year, date: item.date, name: item.name, winner});
    c.news.length = Math.min(c.news.length, 30);
  }

  const RESULT = {champion: 'Sieger', out: 'Aus'};

  function apply(c, item, t, rng) {
    const d = Tour.event(t), paid = Tour.payouts(t), year = c.year, kind = item.type;
    const add = (rec, field, v) => { rec[field][year] = (rec[field][year] || 0) + v; };

    if (kind === 'qs1' || kind === 'qsf') {
      const qs = c.qs;
      for (const round of Tour.beaten(t)) for (const x of round) qs.points[x.winner] = (qs.points[x.winner] || 0) + 1;
      for (const id of t.rounds[0].flatMap(m => m.p).filter(Boolean)) qs.points[id] = qs.points[id] || 0;
      if (kind === 'qs1') qs.passed.push(...t.qualified);
      else {
        const final = t.rounds[t.rounds.length - 1][0];
        for (const id of final.p) if (id) giveCard(c, id);
      }
    } else if (!d.team) {
      for (const [id, v] of Object.entries(paid)) {
        const rec = c.p[id];
        if (!rec) continue;
        if (isHuman(id)) rec.total += v;
        if (kind === 'ct') add(rec, 'ct', v);
        else if (kind !== 'ws' && kind !== 'pl') {
          add(rec, 'm', v);
          if (kind === 'et' || kind === 'pc') { add(rec, 'pt', v); add(rec, kind, v); }
        }
      }
      if (kind === 'ws') {
        Tour.beaten(t).forEach((round, r) => round.forEach(x => c.p[x.loser] && add(c.p[x.loser], 'ws', WS_POINTS[r])));
        if (c.p[t.champion]) add(c.p[t.champion], 'ws', WS_WINNER);
      }
    } else {
      for (const id of c.humans) if (paid[id]) {
        c.p[id].total += Math.round(paid[id] / 2);
        const mate = c.humans.find(h => h !== id && t.partners[id]?.id === c.p[h].own.id);
        if (mate) c.p[mate].total += Math.round(paid[id] / 2);
      }
    }

    const champion = t.champion;
    if (champion && !d.spots && d.winner > 0) {
      if (kind === 'et' || kind === 'pc') c.winners.push(champion);
      if (TV.includes(kind) && !d.team) {
        c.finalists.push(...t.rounds[t.rounds.length - 1][0].p.filter(Boolean));
        c.p[champion]?.tv.push(year);
      }
    }
    if (!d.spots) news(c, item, t, Tour.entrant(t, champion).name);

    // was du erreicht hast
    for (const id of c.humans) {
      const mate = d.team && c.humans.find(h => h !== id && t.partners[h]?.id === c.p[id].own.id);
      const key = mate && Tour.takesPart(t, mate) ? mate : id;
      if (!Tour.takesPart(t, key)) continue;
      const st = Tour.status(t, key);
      let text = st.type === 'champion' ? 'Sieger' : st.type === 'qualified' ? 'qualifiziert' : RESULT[st.type] || 'Aus';
      if (st.type === 'out') text = st.place && st.group === undefined ? `Platz ${st.place}` : `Aus: ${d.rounds[st.round]?.name || 'Gruppe'}`;
      if (kind === 'qsf' && hasCard(c, id) && c.qs.cards.includes(id)) text = 'Tour Card gewonnen!';
      if (kind === 'qs1') text = st.type === 'qualified' ? 'Finalstufe erreicht' : 'nicht unter den besten 16';
      let prize = st.prize || 0;
      if (d.team) prize = Math.round(prize / 2);
      note(c, id, item, item.name, text, prize);
      // für Ziele, Fans und Post (karriere-extras.js)
      const main = !d.spots && !kind.startsWith('qs'), ko = main && st.group === undefined && kind !== 'pl';
      (c.events ||= []).push({id, name: item.name, stage: d.stage, type: st.type, title: main, tv: main && TV.includes(kind),
        final: ko && st.type === 'out' && st.round === d.rounds.length - 1,
        deep: main && (st.type === 'champion' || (ko && st.round >= d.rounds.length - 3))});
      if (main && TV.includes(kind)) c.p[id].onTv = true;
      if (st.type === 'champion' && !d.spots && !kind.startsWith('qs')) c.p[id].titles.push({year, name: item.name, stage: d.stage});   // ein Q-School-Tag ist kein Titel
    }
  }

  /* ---------- Saisonende ---------- */
  function endSeason(c, rng) {
    const year = c.year;
    const ctOrder = ranking(c, 'ct', r => r.card <= year).filter(x => x.v > 0).map(x => x.id);
    const order = Object.values(c.p).map(r => ({id: r.id, v: money(r, 'm', year) + money(r, 'm', year - 1)})).sort((a, b) => b.v - a.v);
    const top64 = new Set(order.slice(0, 64).filter(x => x.v > 0).map(x => x.id));
    const summary = {year, no1: order[0].id, players: {}};
    const had = Object.fromEntries(c.humans.map(id => [id, c.p[id].card >= year]));
    for (const id of c.humans) {
      const i = order.findIndex(x => x.id === id);
      summary.players[id] = {rank: order[i].v > 0 ? i + 1 : null, earned: order[i].v};
    }

    const lost = [];
    for (const rec of Object.values(c.p)) {
      if (top64.has(rec.id)) rec.card = Math.max(rec.card, year + 1);
      else if (rec.card && rec.card <= year) { rec.card = 0; rec.m = {}; lost.push(rec.id); }
    }
    for (const id of ctOrder.slice(0, 2)) { c.p[id].card = year + 2; c.p[id].m = {}; }
    c.exempt = [...lost, ...ctOrder.slice(2, 16)].filter(id => c.p[id].card <= year);
    c.ct8 = ctOrder.slice(0, 10).filter(id => c.p[id].card <= year).slice(0, 8);
    for (const id of c.humans) Object.assign(summary.players[id], {card: c.p[id].card > year, had: had[id], ct: ctOrder.indexOf(id) + 1 || null});

    develop(c, rng);
    for (const rec of Object.values(c.p)) for (const field of ['m', 'pt', 'pc', 'et', 'ct', 'ws'])
      for (const y of Object.keys(rec[field])) if (+y < year - 1) delete rec[field][y];

    c.history.unshift(summary);
    c.review = summary;
    c.year++;
    c.pos = 0;
    c.qs = null;
    c.finalists = [];
    c.winners = [];
  }

  /* Spielstärken ändern sich, ein paar hören auf, neue Talente kommen */
  function develop(c, rng) {
    for (const rec of Object.values(c.p)) {
      if (!ai(rec)) continue;
      let change = gauss(rng) * .35 - rec.off * .04 + (rec.up || 0);
      if (rec.up) rec.up = rec.up > .15 ? Math.round(rec.up * 60) / 100 : 0;
      rec.off = Math.round(clamp(rec.off + change, -3, 5) * 10) / 10;
    }
    const retiring = shuffle(Object.values(c.p).filter(r => amateur(c)(r) && r.card <= c.year && r.off < -1 && !c.exempt.includes(r.id) && !c.ct8.includes(r.id)), rng).slice(0, 10);
    for (const rec of retiring) {
      delete c.p[rec.id];
      c.gen = c.gen.filter(g => g.id !== rec.id);
    }
    for (let i = 0; i < 12; i++) invent(c, WORLD_MIX, -2.5 + rng() * 2.5, rng, {up: Math.round(rng() * 90) / 100});
  }

  /** Nach der Saisonübersicht: die neue Saison beginnt */
  function nextSeason(c, rng = Math.random) {
    c.review = null;
    return prepare(c, rng);
  }

  /** Alles auslassen bis zum nächsten großen TV-Turnier, an dem jemand von euch teilnehmen kann. */
  function fastForward(c, rng = Math.random) {
    let guard = 0;
    do { skip(c, rng); } while (c.step && !TV.includes(current(c).type) && ++guard < 300);
    return c;
  }

  const api = {CALENDAR, TV, fastForward, create, load, join, now, start, setLength, lostDay, rewind, skip, finishStage, nextSeason, prepare, ranking, place, hasCard, holders, current, progress};
  if (node) module.exports = api; else root.Karriere = api;
})(this);
