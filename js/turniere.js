/* Alle Turniere der Saison 2027: Formate, Teilnehmerfelder, Auslosung und Ablauf.
   Ohne Oberfläche, damit testbar. Quellen: englische Wikipedia (Kalender 2027, Formate und
   Preisgelder von 2026). Was für 2027 noch nicht veröffentlicht ist, steht bei `assumed`. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Engine = node ? require('./engine.js') : root.Engine;
  const Bot = node ? require('./bot.js') : root.Bot;
  const Players = node ? require('./players.js') : root.Players;

  const YOU = '@';
  const HUMANS = [YOU, '@2'];                    // in der gemeinsamen Karriere spielen zwei
  const isHuman = id => HUMANS.includes(id);
  const ALL = Players.all;                       // nach Weltrang sortiert
  const ranks = (from, to) => ALL.slice(from - 1, to).map(p => p.id);

  const shuffle = (list, rng) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const pick = (list, n, rng) => shuffle(list, rng).slice(0, n);
  /* Reihenfolge der Setzplätze im Turnierbaum: 1 und 2 treffen sich erst im Finale */
  const seedOrder = n => { let o = [1]; while (o.length < n) o = o.flatMap(s => [s, 2 * o.length + 1 - s]); return o; };

  /* ---------- Runden ---------- */
  const NAMES_FROM_END = ['Finale', 'Halbfinale', 'Viertelfinale', 'Achtelfinale'];
  const roundName = (r, count) => count - 1 - r < NAMES_FROM_END.length ? NAMES_FROM_END[count - 1 - r] : `${r + 1}. Runde`;
  /** legs: Zahl = Gewinnlegs, [sätze, legs] = Satzmodus */
  const koRounds = (distances, prizes) => distances.map((d, r) => ({
    name: roundName(r, distances.length), sets: Array.isArray(d) ? d[0] : 1, legs: Array.isArray(d) ? d[1] : d, prize: prizes[r]
  }));

  /* ---------- Turniere ---------- */
  const top16Field = last => (t, rng) => ({seeds: ranks(1, 16), others: pick(ranks(17, last), 15, rng)});

  const MAJORS = [
    {id: 'wm', name: 'Darts-WM', title: 'Weltmeister', stage: 'wm', date: '2026-12-11', when: '11. Dez. – 3. Jan.',
      venue: 'Alexandra Palace, London', size: 128, tiebreak: true, winner: 1000000,
      rounds: koRounds([[3, 3], [3, 3], [4, 3], [4, 3], [5, 3], [6, 3], [7, 3]], [15000, 25000, 35000, 60000, 100000, 200000, 400000]),
      about: '128 Spieler. Du übernimmst den Platz eines Qualifikanten.'},
    {id: 'masters', name: 'World Masters', stage: 'masters', date: '2027-01-27', when: '27. – 31. Jan.',
      venue: 'Arena MK, Milton Keynes', size: 32, winner: 100000,
      rounds: koRounds([[3, 2], [4, 2], [4, 2], [5, 2], [6, 2]], [5000, 10000, 17500, 30000, 50000]),
      field: top16Field(64), about: '32 Spieler im Hauptfeld, die Top 16 sind gesetzt. Im Original geht jeder Satz bis 2 Legs.'},
    {id: 'ukopen', name: 'UK Open', stage: 'ukopen', date: '2027-03-05', when: '5. – 7. März',
      venue: 'Butlin’s, Minehead', size: 160, winner: 120000, type: 'open',
      rounds: [6, 6, 6, 10, 10, 10, 10, 11, 11].map((legs, r) => ({
        name: ['1. Runde', '2. Runde', '3. Runde', '4. Runde', '5. Runde', '6. Runde', 'Viertelfinale', 'Halbfinale', 'Finale'][r],
        sets: 1, legs, prize: [0, 1250, 2000, 3000, 7500, 12500, 20000, 35000, 60000][r]})),
      about: '160 Spieler, jede Runde wird neu gelost. Du beginnst in Runde 1, die Top 32 steigen in Runde 4 ein.'},
    {id: 'wcup', name: 'World Cup of Darts', stage: 'wcup', date: '2027-06-10', when: '10. – 13. Juni',
      venue: 'Eissporthalle, Frankfurt', size: 40, winner: 100000, type: 'groups', team: true, groupDays: 3,
      groupPrize: [6000, 5000],
      rounds: [...[1, 2, 3].map(n => ({name: `Spieltag ${n}`, sets: 1, legs: 4, prize: 0})),
        ...koRounds([8, 8, 8, 10], [10000, 20000, 30000, 48000])],
      about: '40 Länder, immer zu zweit: Ihr werft abwechselnd. 12 Gruppen, nur der Gruppensieger kommt weiter. Die vier besten Länder sind direkt im Achtelfinale.',
      assumed: 'Die Teams sind die von 2026, die für 2027 stehen noch nicht fest.'},
    {id: 'eopen', name: 'European Open', stage: 'eopen', date: '2027-06-18', when: '18. – 20. Juni',
      venue: 'Salzburgarena, Salzburg', size: 128, winner: 120000, seeded: 32,
      rounds: koRounds([6, 6, 6, 10, 10, 11, 11], [1750, 3000, 7500, 12500, 20000, 35000, 60000]),
      about: 'Neu 2027: alle Spieler mit Tour Card.',
      assumed: 'Distanzen und Preisgeldverteilung sind noch nicht veröffentlicht und von mir geschätzt.'},
    {id: 'matchplay', name: 'World Matchplay', stage: 'matchplay', date: '2027-07-17', when: '17. – 25. Juli',
      venue: 'Winter Gardens, Blackpool', size: 32, winner: 225000, margin2: true,
      rounds: koRounds([10, 11, 16, 17, 18], [12500, 22500, 35000, 65000, 125000]),
      field: top16Field(48), about: '32 Spieler. Im Original gewinnt nur, wer zwei Legs Vorsprung hat.'},
    {id: 'wsf', name: 'World Series Finals', stage: 'wsf', date: '2027-09-16', when: '16. – 19. Sep.',
      venue: 'AFAS Live, Amsterdam', size: 32, winner: 100000,
      rounds: koRounds([6, 10, 10, 11, 11], [5000, 10000, 17500, 30000, 60000]),
      field: (t, rng) => ({seeds: ranks(1, 8), others: pick(ranks(9, 40), 23, rng)}),
      about: '32 Spieler, die Top 8 sind gesetzt.'},
    {id: 'gp', name: 'World Grand Prix', stage: 'gp', date: '2027-09-27', when: '27. Sep. – 3. Okt.',
      venue: 'Mattioli Arena, Leicester', size: 32, winner: 150000, doubleIn: true,
      rounds: koRounds([[2, 3], [3, 3], [3, 3], [5, 3], [6, 3]], [7500, 20000, 35000, 50000, 80000]),
      field: top16Field(48), about: '32 Spieler, Double In und Double Out: Jedes Leg beginnt und endet auf einem Doppel.'},
    {id: 'euro', name: 'European Championship', stage: 'euro', date: '2027-10-26', when: '26. – 31. Okt.',
      venue: 'Westfalenhallen, Dortmund', size: 48, winner: 150000,
      rounds: koRounds([6, 6, 10, 10, 11, 11], [5000, 7500, 20000, 35000, 50000, 80000]),
      field: (t, rng) => ({seeds: ranks(1, 16), others: pick(ranks(17, 64), 31, rng)}),
      about: '48 Spieler, die Top 16 haben in Runde 1 ein Freilos.',
      assumed: 'Das Feld wächst 2027 auf 48. Ablauf der zwei ersten Runden und deren Preisgeld sind geschätzt.'},
    {id: 'slam', name: 'Grand Slam of Darts', stage: 'slam', date: '2027-11-06', when: '6. – 14. Nov.',
      venue: 'Aldersley, Wolverhampton', size: 48, winner: 200000, type: 'groups', groupDays: 3, groupPrize: [12500, 5000],
      rounds: [...[1, 2, 3].map(n => ({name: `Spieltag ${n}`, sets: 1, legs: 5, prize: 0})),
        ...koRounds([10, 16, 16, 16], [20000, 35000, 60000, 100000])],
      about: '48 Spieler in 16 Dreiergruppen, nur der Gruppensieger kommt ins Achtelfinale.'},
    {id: 'pcf', name: 'Players Championship Finals', stage: 'pcf', date: '2027-11-26', when: '26. – 28. Nov.',
      venue: 'Butlin’s, Minehead', size: 128, winner: 130000, seeded: 32,
      rounds: koRounds([6, 6, 6, 10, 10, 11, 11], [2000, 4000, 7000, 15000, 27500, 40000, 70000]),
      about: '128 Spieler.', assumed: 'Das Feld wächst 2027 auf 128. Die zusätzliche Runde und ihr Preisgeld sind geschätzt.'}
  ];

  /* Premier League: 10 Spieler, 15 Spielabende zu je 8 (jeder pausiert dreimal), dann Abend 16 und Finalabend */
  const PL_CITIES = ['Glasgow', 'Berlin', 'Newcastle', 'Belfast', 'Cardiff', 'Nottingham', 'Dublin', 'Antwerpen',
    'Brighton', 'Manchester', 'Rotterdam', 'Liverpool', 'Birmingham', 'Leeds', 'Aberdeen', 'Sheffield'];
  const NIGHTS = 15, NIGHT16 = 45, FINALS = 48;
  const PL = {id: 'pl', name: 'Premier League', title: 'Premier-League-Sieger', stage: 'pl', date: '2027-02-04', when: '4. Feb. – 27. Mai',
    venue: '16 Städte, Finale in London', size: 10, type: 'league', winner: 350000,
    placePrize: [350000, 170000, 110000, 110000, 95000, 90000, 85000, 80000, 75000, 75000], nightBonus: 10000,
    rounds: [
      ...PL_CITIES.flatMap((city, n) => ['Viertelfinale', 'Halbfinale', 'Finale'].map(name => (
        {name, chip: `Abend ${n + 1}`, city, sets: 1, legs: 6, prize: 0}))),
      {name: 'Halbfinale', chip: 'Finalabend', city: 'London', sets: 1, legs: 10, prize: 0},
      {name: 'Finale', chip: 'Finalabend', city: 'London', sets: 1, legs: 11, prize: 0}
    ],
    about: 'Du und die neun Besten der Welt. Abendsieg 5 Punkte, Finale 3, Halbfinale 2. Die besten 8 spielen Abend 16, die besten 4 den Finalabend.',
    assumed: 'Wer 2027 eingeladen wird, steht erst nach der WM fest. Preisgeld nach 2026, die Plätze 9 und 10 geschätzt.'};

  /* World Series: 8 PDC-Stars gegen 8 Spieler aus der Region */
  const WS_EVENTS = [
    ['bahrain', 'Bahrain Darts Masters', '2027-01-14', '14. – 15. Jan.', 'Sakhir', ['PHI', 'JPN', 'HKG', 'CHN', 'IND', 'MAC', 'SGP', 'THA', 'MNG']],
    ['dubai', 'Dubai Darts Masters', '2027-01-22', '22. – 23. Jan.', 'Dubai', ['PHI', 'JPN', 'HKG', 'CHN', 'IND', 'MAC', 'SGP', 'THA', 'MNG']],
    ['sweden', 'Swedish Darts Masters', '2027-06-04', '4. – 5. Juni', 'Göteborg', ['SWE', 'DEN', 'NOR', 'FIN', 'LAT', 'LTU']],
    ['us', 'US Darts Masters', '2027-06-25', '25. – 26. Juni', 'New York', ['USA', 'CAN', 'TTO']],
    ['denmark', 'Danish Darts Masters', '2027-07-02', '2. – 3. Juli', 'Kopenhagen', ['DEN', 'SWE', 'NOR', 'FIN', 'LAT', 'LTU']],
    ['nz', 'New Zealand Darts Masters', '2027-08-13', '13. – 14. Aug.', 'Auckland', ['NZL', 'AUS']],
    ['australia', 'Australian Darts Masters', '2027-08-20', '20. – 21. Aug.', 'Wollongong', ['AUS', 'NZL']]
  ];
  const regionField = codes => (t, rng) => {
    const stars = pick(ranks(1, 12), 8, rng).sort((a, b) => ALL.indexOf(Players.get(a)) - ALL.indexOf(Players.get(b)));
    const local = shuffle(ALL.filter(p => codes.includes(p.code) && !stars.includes(p.id)).map(p => p.id), rng).slice(0, 7);
    const filler = pick(ranks(129, ALL.length).filter(id => !local.includes(id)), 7 - local.length, rng);
    return {seeds: stars, others: [...local, ...filler]};
  };
  const WORLD_SERIES = WS_EVENTS.map(([id, name, date, when, venue, codes]) => ({
    id: 'ws-' + id, name, stage: 'ws', date, when, venue, size: 16, winner: 30000,
    rounds: koRounds([6, 6, 7, 8], [1750, 5000, 10000, 16000]), field: regionField(codes),
    about: '8 Stars der PDC gegen 8 Spieler aus der Region. Du gehörst zur Region.'}));

  const ET_EVENTS = [
    ['Baltic Sea Darts Open', '02-12', '12. – 14. Feb.'], ['Poland Darts Open', '02-19', '19. – 21. Feb.'],
    ['International Darts Open', '02-26', '26. – 28. Feb.'], ['Darts Grand Prix de France', '03-19', '19. – 21. März'],
    ['German Darts Grand Prix', '03-27', '27. – 29. März'], ['European Darts Grand Prix', '04-02', '2. – 4. Apr.'],
    ['European Darts Trophy', '04-16', '16. – 18. Apr.'], ['Austrian Darts Open', '05-07', '7. – 9. Mai'],
    ['Czech Darts Open', '05-21', '21. – 23. Mai'], ['European Darts Open', '07-09', '9. – 11. Juli'],
    ['Slovak Darts Open', '08-27', '27. – 29. Aug.'], ['Belgian Darts Open', '09-03', '3. – 5. Sep.'],
    ['Swiss Darts Trophy', '09-10', '10. – 12. Sep.'], ['Hungarian Darts Trophy', '10-08', '8. – 10. Okt.'],
    ['Dutch Darts Championship', '10-15', '15. – 17. Okt.']
  ];
  const EUROPEAN_TOUR = ET_EVENTS.map(([name, day, when], n) => ({
    id: 'et-' + (n + 1), name, stage: 'et', date: '2027-' + day, when, venue: `European Tour ${n + 1}`, size: 48, winner: 35000,
    rounds: koRounds([6, 6, 6, 6, 7, 8], [2000, 3500, 5000, 8000, 10000, 15000]),
    field: (t, rng) => ({seeds: ranks(1, 16), others: pick(ranks(17, 128), 31, rng)}),
    about: '48 Spieler, die Top 16 haben in Runde 1 ein Freilos.'}));

  const PC_DATES = ('02-08 M|02-09 M|02-16 W|02-17 W|02-23 W|02-24 W|03-15 L|03-16 L|04-12 W|04-13 W|04-20 L|04-21 L|05-03 H|05-04 H|05-17 H|05-18 H|' +
    '05-31 W|06-01 W|06-15 H|06-16 H|07-05 L|07-06 L|07-27 H|07-28 H|08-24 L|08-25 L|09-07 L|09-08 L|09-21 B|09-22 B|10-05 W|10-06 W|10-19 T|10-20 T').split('|');
  const PC_VENUES = {M: 'Milton Keynes', W: 'Wigan', L: 'Leicester', H: 'Hildesheim', B: 'Den Bosch', T: 'Maastricht'};
  const CHAMPIONSHIPS = PC_DATES.map((entry, n) => {
    const [day, v] = entry.split(' ');
    return {id: 'pc-' + (n + 1), name: `Players Championship ${n + 1}`, stage: 'pc', date: '2027-' + day,
      when: `${+day.slice(3)}.${+day.slice(0, 2)}.`, venue: PC_VENUES[v], size: 128, winner: 15000, seeded: 32,
      rounds: koRounds([6, 6, 6, 6, 6, 7, 8], [0, 1250, 2000, 3000, 4000, 6500, 10000]),
      about: '128 Spieler mit Tour Card, ein Tag, kein Publikum.'};
  });

  const EVENTS = [...MAJORS, PL, ...WORLD_SERIES, ...EUROPEAN_TOUR, ...CHAMPIONSHIPS];
  const byId = new Map(EVENTS.map(e => [e.id, e]));
  /* Nimmt eine Kennung, ein Turnier oder dessen Beschreibung (die Karriere hat eigene, z. B. Qualifikationen) */
  const event = x => typeof x === 'string' ? byId.get(x) : x.winner !== undefined ? x : x.def || byId.get(x.ev || 'wm');

  /* ---------- Distanz je Länge ----------
     Original = echte Distanzen, Verkürzt = immer First to 4 Legs, Jones = immer First to 2 Legs. */
  const FIXED_LEGS = {verkuerzt: 4, jones: 2};
  function format(ev, length, r) {
    const round = event(ev).rounds[r];
    if (length === 'original') return {sets: round.sets, legs: round.legs};
    return {sets: 1, legs: FIXED_LEGS[length] || FIXED_LEGS.jones};
  }
  /** Regeln für eine Partie der Runde r, so wie die Spielregeln sie erwarten. */
  function rules(t, r) {
    const d = event(t), f = format(d, t.length, r);
    return {start: 501, sets: f.sets, legs: f.legs, tiebreak: !!d.tiebreak && f.sets > 1, margin2: !!d.margin2 && t.length === 'original', doubleIn: !!d.doubleIn};
  }

  /* ---------- Teilnehmer ---------- */
  const COUNTRY = new Map(Players.countries());
  const proOffset = name => Players.find(name)?.offset ?? Players.offset(null, null);
  const person = p => ({name: p.name, pid: p.id, nick: p.nick, nat: p.code});

  /* Daten eines eigenen Spielers in diesem Turnier */
  const human = (t, id) => t.humans?.[id] || {own: t.own, myAvg: t.myAvg};
  const partnerOf = (t, id) => t.partners?.[id] || t.partner;
  const offsetOf = (t, id) => t.off?.[id] ?? Players.get(id)?.offset ?? Players.offset(null, null);

  /** Wer steckt hinter einer Kennung: Profi, Team oder du. */
  function entrant(t, id) {
    if (isHuman(id)) {
      const own = human(t, id).own;
      const me = {name: own.name, pid: own.id, nick: own.nick, nat: own.nat};
      if (!event(t).team) return me;
      const p = partnerOf(t, id);
      const mate = p.type === 'human'
        ? {type: 'human', name: p.name, pid: p.id}
        : {type: 'computer', name: Players.get(p.pid).name, pid: p.pid};
      return {name: COUNTRY.get(own.nat) || own.nat, pid: 't-' + own.nat.toLowerCase(), nick: '', nat: own.nat,
        members: [{type: 'human', name: me.name, pid: me.pid}, mate]};
    }
    if (id.startsWith('T:')) {
      const team = t.teams[id];
      return {name: COUNTRY.get(team.code) || team.code, pid: 't-' + team.code.toLowerCase(), nick: '', nat: team.code,
        members: team.names.map(name => ({type: 'computer', name, pid: Players.find(name)?.id || Players.slug(name)}))};
    }
    return person(Players.get(id));
  }

  const value = (base, offset) => Math.max(15, Math.round((base + offset) * 10) / 10);
  /** Neuer Average eines eigenen Spielers mitten im Turnier: gilt für alle Partien, die noch nicht begonnen haben. */
  function setAverage(t, id, avg) {
    const me = t.humans?.[id];
    if (me) me.myAvg = avg;
    // daran werden auch die Partien der Computer untereinander gemessen
    if (!me || me.own.id === t.own.id) t.myAvg = avg;
  }
  const teamOffset = (t, team) => team.off || team.names.map(proOffset);
  /* Gegner werden am Average dessen gemessen, gegen den sie spielen */
  const base = (t, vs) => isHuman(vs) ? human(t, vs).myAvg : t.myAvg;
  /** Average eines Teilnehmers. vs = sein Gegner */
  function average(t, id, vs) {
    if (isHuman(id)) {
      const mine = human(t, id).myAvg;
      if (!event(t).team) return mine;
      const p = partnerOf(t, id);
      if (p.type === 'computer') return value(mine, offsetOf(t, p.pid) / 2);
      const other = HUMANS.map(h => human(t, h)).find(h => h.own.id === p.id);
      return Math.round((mine + (other?.myAvg ?? mine)) * 5) / 10;
    }
    if (id.startsWith('T:')) return value(base(t, vs), teamOffset(t, t.teams[id]).reduce((a, b) => a + b, 0) / 2);
    return value(base(t, vs), offsetOf(t, id));
  }
  /** Average eines einzelnen Teammitglieds */
  const memberAverage = (t, name, vs) => {
    const id = Players.find(name)?.id || Players.slug(name);
    return value(base(t, vs), t.off?.[id] ?? proOffset(name));
  };

  /* ---------- Turnierbaum ---------- */
  const match = (a, b) => b === null ? {p: [a, null], w: 0, score: null, avg: null} : {p: [a, b], w: null, score: null, avg: null};
  const pairs = ids => Array.from({length: ids.length / 2}, (_, k) => match(ids[2 * k], ids[2 * k + 1]));

  /* Gesetzte auf ihre Plätze, Freilose daneben, alle anderen zugelost */
  function bracket(seeds, others, rng) {
    const entrants = seeds.length + others.length;
    const size = 2 ** Math.ceil(Math.log2(entrants));
    const byes = size - entrants;
    const free = shuffle(others, rng), slots = [];
    if (!seeds.length) {                        // Qualifikation: alle gelost, Freilose verteilt
      return shuffle(Array.from({length: size / 2}, (_, k) => k < byes), rng)
        .map(bye => match(free.pop(), bye ? null : free.pop()));
    }
    const block = size / seeds.length;
    for (const seed of seedOrder(seeds.length)) {
      slots.push(seeds[seed - 1]);
      for (let k = 1; k < block; k++) slots.push(k === 1 && byes ? null : free.pop());
    }
    return pairs(slots);
  }

  /* Auslosung der WM: 'echt' wie 2027, 'neu' lost alle Ungesetzten neu. Du ersetzt einen Qualifikanten. */
  function drawWm(t, mode, rng) {
    let field = Players.draw.map(([name, seed]) => ({id: Players.find(name).id, seed}));
    if (mode === 'neu') {
      const free = shuffle(field.filter(f => !+f.seed), rng);
      field = field.map(f => +f.seed ? f : free.pop());
    }
    const qualifiers = field.flatMap((f, k) => f.seed === 'Q' ? [k] : []);
    const spot = qualifiers[Math.floor(rng() * qualifiers.length)];
    t.seeds = Object.fromEntries(field.filter(f => +f.seed).map(f => [f.id, +f.seed]));
    return pairs(field.map((f, k) => k === spot ? YOU : f.id));
  }

  /* Vorbereitung je Turnierart, liefert die erste Runde */
  const START = {
    ko(t, d, rng) {
      if (d.id === 'wm' && !t.field) return drawWm(t, t.mode, rng);
      let field = t.field;
      if (!field) {
        const {seeds, others} = d.field ? d.field(t, rng) : {seeds: ranks(1, d.seeded), others: ranks(d.seeded + 1, d.size - 1)};
        field = {seeds, others: [...others, YOU]};
      }
      t.seeds = Object.fromEntries(field.seeds.map((id, k) => [id, k + 1]));
      return bracket(field.seeds, field.others, rng);
    },
    open(t, d, rng) {
      t.joins = t.field?.joins || {1: ranks(65, 96), 2: ranks(33, 64), 3: ranks(1, 32)};
      return pairs(shuffle(t.field?.first || [...ranks(97, 128), ...pick(ranks(129, ALL.length), 31, rng), YOU], rng));
    },
    groups(t, d, rng) {
      let seeded, others;
      if (d.team) {
        t.teams = {};
        let list = t.field?.teams;
        if (!list) {
          list = Players.cup.map(([code, a, b, seed]) => ({id: 'T:' + code, code, names: [a, b], seed}));
          // dein Team ersetzt die Auswahl deines Landes, sonst ein ungesetztes Land
          const mine = list.find(x => x.code === t.own.nat) || pick(list.filter(x => !x.seed), 1, rng)[0];
          mine.id = YOU;
        }
        for (const x of list) if (!isHuman(x.id)) t.teams[x.id] = {code: x.code, names: x.names, off: x.off};
        const id = x => x.id;
        const byes = list.filter(x => x.seed && x.seed <= 4).sort((a, b) => a.seed - b.seed).map(id);
        seeded = list.filter(x => x.seed > 4).sort((a, b) => a.seed - b.seed).map(id);
        others = list.filter(x => !x.seed).map(id);
        t.byes = byes;
        t.seeds = Object.fromEntries([...byes, ...seeded].map((x, k) => [x, k + 1]));
      } else {
        seeded = t.field?.seeds || ranks(1, 16);
        others = t.field?.others || [...pick(ranks(17, 80), 31, rng), YOU];
        t.byes = [];
        t.seeds = Object.fromEntries(seeded.map((id, k) => [id, k + 1]));
      }
      const free = shuffle(others, rng);
      t.groups = seeded.map(head => [head, free.pop(), free.pop()]);
      return matchday(t, 0);
    },
    league(t, d, rng) {
      t.players = t.field?.players || [YOU, ...ranks(1, 9)];
      const order = shuffle(t.players, rng);
      // Wer an welchem Abend pausiert: jeder genau dreimal
      t.rest = shuffle([...order.map((p, i) => [p, order[(i + 1) % 10]]), ...[0, 1, 2, 3, 4].map(i => [order[i], order[i + 5]])], rng);
      t.seeds = {};
      return night(t, 0, rng);
    }
  };

  /* Dreiergruppe: jeder spielt an zwei der drei Spieltage */
  const DAYS = [[0, 2], [1, 2], [0, 1]];
  const matchday = (t, day) => t.groups.map((g, k) => Object.assign(match(g[DAYS[day][0]], g[DAYS[day][1]]), {group: k}));
  const night = (t, n, rng) => pairs(shuffle(t.players.filter(p => !t.rest[n].includes(p)), rng));
  const winners = round => round.map(m => m.p[m.w]);

  /** Tabelle einer Gruppe: 2 Punkte je Sieg, dann Leg-Differenz */
  function groupTable(t, k) {
    const ids = t.groups[k];
    const rows = ids.map((id, order) => ({id, order, played: 0, won: 0, legsFor: 0, legsAgainst: 0, pts: 0}));
    const played = [];
    for (const round of t.rounds.slice(0, 3)) for (const m of round) {
      if (m.group !== k || m.w === null) continue;
      played.push(m);
      m.p.forEach((id, side) => {
        const row = rows[ids.indexOf(id)];
        row.played++;
        row.legsFor += m.score[side];
        row.legsAgainst += m.score[1 - side];
        if (m.w === side) { row.won++; row.pts += 2; }
      });
    }
    const direct = (a, b) => {
      const m = played.find(x => x.p.includes(a.id) && x.p.includes(b.id));
      return m ? (m.p[m.w] === a.id ? -1 : 1) : 0;
    };
    return rows.sort((a, b) => b.pts - a.pts || (b.legsFor - b.legsAgainst) - (a.legsFor - a.legsAgainst) ||
      b.legsFor - a.legsFor || direct(a, b) || a.order - b.order);
  }

  /** Premier-League-Tabelle aus den Ligaabenden (ohne Finalabend) */
  function leagueTable(t, upTo = FINALS) {
    const rows = new Map(t.players.map((id, order) => [id, {id, order, pts: 0, nights: 0, won: 0, played: 0, diff: 0}]));
    t.rounds.slice(0, Math.min(upTo, FINALS)).forEach((round, r) => {
      const stage = r % 3;                      // 0 Viertelfinale, 1 Halbfinale, 2 Finale
      for (const m of round) {
        if (m.w === null) continue;
        m.p.forEach((id, side) => {
          const row = rows.get(id);
          row.played++;
          row.diff += m.score[side] - m.score[1 - side];
          if (m.w === side) row.won++;
        });
        const loser = rows.get(m.p[1 - m.w]), winner = rows.get(m.p[m.w]);
        if (stage === 1) loser.pts += 2;
        if (stage === 2) { loser.pts += 3; winner.pts += 5; winner.nights++; }
      }
    });
    return [...rows.values()].sort((a, b) => b.pts - a.pts || b.nights - a.nights || b.won - a.won || b.diff - a.diff || a.order - b.order);
  }

  /* Nach der Runde r: die nächste Runde auslosen */
  const NEXT = {
    ko: (t, d, r) => pairs(winners(t.rounds[r])),
    open: (t, d, r, rng) => pairs(shuffle([...winners(t.rounds[r]), ...(t.joins[r + 1] || [])], rng)),
    groups(t, d, r, rng) {
      if (r < d.groupDays - 1) return matchday(t, r + 1);
      if (r > d.groupDays - 1) return pairs(winners(t.rounds[r]));
      const top = t.groups.map((g, k) => groupTable(t, k)[0].id);
      if (t.byes.length) {                     // World Cup: 4 Freigestellte gegen je einen von 12 Gruppensiegern
        const free = shuffle(top, rng), slots = [];
        for (const seed of seedOrder(4)) slots.push(t.byes[seed - 1], free.pop(), free.pop(), free.pop());
        return pairs(slots);
      }
      return pairs(seedOrder(16).map(seed => top[seed - 1]));
    },
    league(t, d, r, rng) {
      const next = r + 1;
      if (next < NIGHT16) return next % 3 ? pairs(winners(t.rounds[r])) : night(t, next / 3, rng);
      if (next === NIGHT16) {
        const table = leagueTable(t, NIGHT16);
        return pairs(seedOrder(8).map(seed => table[seed - 1].id));
      }
      if (next === FINALS) {
        const table = leagueTable(t);
        return pairs(seedOrder(4).map(seed => table[seed - 1].id));
      }
      return pairs(winners(t.rounds[r]));
    }
  };

  const type = d => d.type || 'ko';

  function create(evId, {id, mode = 'echt', length, myAvg, dbl, own, partner = null, partners, humans, off, field, def, fast = false, rng = Math.random}) {
    const d = def || event(evId);
    const t = {id, ev: d.id, mode, length, myAvg, dbl, own, partner, seeds: {}, rounds: [], champion: null};
    for (const [key, v] of Object.entries({def, partners, humans, off, field, fast})) if (v) t[key] = v;
    if (d.team && !t.partner && !t.partners) {
      const best = ALL.find(p => p.code === own.nat) || ALL[0];
      t.partner = {type: 'computer', pid: best.id};
    }
    t.rounds.push(START[type(d)](t, d, rng));
    delete t.field;                             // steckt jetzt im Baum
    return advance(t, rng);
  }

  /* Schnelle Rechnung statt Dart für Dart, für die vielen Partien der Karriere.
     Die Chancen je Leg sind an der Dart-Simulation geeicht. */
  function quick(t, r, forms, rng) {
    const cfg = rules(t, r);
    const slope = .44 / Math.pow((forms[0] + forms[1]) / 2, .41);
    const first = 1 / (1 + Math.exp(-((forms[0] - forms[1]) * slope + .45)));    // wenn Seite 0 anwirft
    const second = 1 / (1 + Math.exp(-((forms[0] - forms[1]) * slope - .45)));
    const legs = [0, 0], sets = [0, 0];
    let starter = rng() < .5 ? 0 : 1;
    for (;;) {
      const i = rng() < (starter === 0 ? first : second) ? 0 : 1;
      starter = 1 - starter;
      legs[i]++;
      const lead = legs[i] - legs[1 - i];
      let set = legs[i] >= cfg.legs;
      if (set && cfg.sets <= 1 && cfg.margin2) set = lead >= 2 || legs[i] >= cfg.legs + 3;
      if (!set) continue;
      if (cfg.sets <= 1) return {w: i, score: legs.slice()};
      if (++sets[i] >= cfg.sets) return {w: i, score: sets.slice()};
      legs[0] = legs[1] = 0;
    }
  }

  /** Eine Partie zweier Computerspieler. */
  function simulate(t, r, m, rng = Math.random) {
    const forms = m.p.map((id, k) => Math.max(10, average(t, id, m.p[1 - k]) + Math.max(-3, Math.min(3, Bot.gauss(rng) * 1.5))));
    if (t.fast) return {...quick(t, r, forms, rng), avg: forms.map(f => Math.round((f + Bot.gauss(rng) * 1.5) * 10) / 10)};
    const cfg = {...rules(t, r), starter: rng() < .5 ? 0 : 1};
    const sigma = forms.map(Bot.sigmaFor);
    const s = Engine.newState(cfg);
    while (!s.done) {
      const rest = s.p[s.turn].rest;
      Engine.apply(cfg, s, Bot.throwVisit(rest, sigma[s.turn], rng, cfg.doubleIn && rest === cfg.start));
    }
    return {w: s.winner, score: s.p.map(p => cfg.sets > 1 ? p.sets : p.legs), avg: s.p.map(p => Engine.summary(p.stats).avg)};
  }

  /** Die nächste offene Partie mit einem eigenen Spieler, sonst null. */
  const myMatch = t => t.champion ? null : t.rounds[t.rounds.length - 1].find(m => m.w === null && m.p.some(isHuman)) || null;

  /** Die Partie, in der ein eigener Spieler im K.-o.-Feld ausgeschieden ist, sonst null. */
  function lostMatch(t) {
    if (!['ko', 'open'].includes(type(event(t)))) return null;
    for (let r = t.rounds.length - 1; r >= 0; r--) {
      const match = t.rounds[r].find(m => m.w !== null && !m.locked && m.p.every(p => p !== null) && !isHuman(m.p[m.w]) && m.p.some(isHuman));
      if (match) return {r, match};
    }
    return null;
  }

  /** Diese Niederlage zurücknehmen: die Partie ist wieder offen, spätere Runden entfallen. */
  function reopen(t) {
    const lost = lostMatch(t);
    if (!lost) return null;
    t.rounds.length = lost.r + 1;
    Object.assign(lost.match, {w: null, score: null, avg: null});
    t.champion = null;
    delete t.qualified;
    return lost.match;
  }

  /* mine = {won, score: [du, Gegner], avg: [du, Gegner], me} für die Partie von myMatch */
  function playRound(t, mine, rng = Math.random) {
    if (t.champion) return t;
    const d = event(t), r = t.rounds.length - 1;
    const own = myMatch(t);
    if (own) {
      if (!mine) throw new Error('Deine Partie ist noch offen.');
      const me = own.p.indexOf(mine.me || own.p.find(isHuman)), turned = list => me ? [list[1], list[0]] : list.slice();
      Object.assign(own, {w: mine.won ? me : 1 - me, score: turned(mine.score), avg: turned(mine.avg)});
      if (myMatch(t)) return t;                   // erst noch die Partie des zweiten Spielers
    }
    for (const m of t.rounds[r]) if (m.w === null) Object.assign(m, simulate(t, r, m, rng));
    if (r === d.rounds.length - 1) {
      if (d.spots) t.qualified = winners(t.rounds[r]);
      t.champion = winners(t.rounds[r])[0];
    } else t.rounds.push(NEXT[type(d)](t, d, r, rng));
    return t;
  }

  /** Kann dieser Spieler noch einmal drankommen? */
  function alive(t, who) {
    const d = event(t), r = t.rounds.length - 1;
    const ids = who ? [who] : HUMANS;
    const inRound = t.rounds[r].some(m => m.p.some(p => ids.includes(p)));
    if (type(d) === 'groups' && r < d.groupDays) return [...t.groups.flat(), ...t.byes].some(p => ids.includes(p));
    if (type(d) === 'league') {
      if (r < NIGHT16) return t.players.some(p => ids.includes(p));
      if (r < FINALS) return leagueTable(t, NIGHT16).slice(0, 8).some(x => ids.includes(x.id));
    }
    // UK Open: die Gesetzten steigen erst in einer späteren Runde ein
    if (type(d) === 'open') return inRound || Object.entries(t.joins).some(([k, list]) => +k > r && list.some(p => ids.includes(p)));
    return inRound;
  }

  /* Runden ohne eigene Partie (spielfrei, Gruppenpause) laufen von selbst weiter */
  function advance(t, rng = Math.random) {
    while (!t.champion && !myMatch(t) && alive(t)) playRound(t, null, rng);
    return t;
  }
  /** Ergebnis eintragen und bis zur nächsten eigenen Partie weiterlaufen. */
  const report = (t, mine, rng = Math.random) => advance(playRound(t, mine, rng), rng);
  const finish = (t, rng = Math.random) => {
    while (!t.champion) {
      const own = myMatch(t);
      // nur wenn jemand aussteigt, obwohl er noch dran wäre: die Partie wird berechnet
      if (own) Object.assign(own, simulate(t, t.rounds.length - 1, own, rng));
      playRound(t, null, rng);
    }
    return t;
  };

  /* Platz in der Premier League, auch nach dem Finalabend */
  function leaguePlace(t, who) {
    const lost = t.rounds.slice(FINALS).findIndex(round => round.some(m => m.p.includes(who) && m.w !== null && m.p[m.w] !== who));
    return lost === 1 ? 2 : lost === 0 ? 3 : t.champion === who ? 1 : leagueTable(t).findIndex(x => x.id === who) + 1;
  }

  /** Ist dieser Spieler überhaupt im Feld? */
  const takesPart = (t, who) => [...t.rounds.flat().flatMap(m => m.p), ...(t.byes || []), ...(t.players || []),
    ...(t.groups || []).flat(), ...Object.values(t.joins || {}).flat()].includes(who);

  /** Wo steht ein eigener Spieler? {type: 'play' | 'wait' | 'out' | 'champion' | 'qualified', round, prize, match, place} */
  function status(t, who = YOU) {
    const d = event(t), last = t.rounds.length - 1;
    if (!takesPart(t, who)) return {type: 'none', round: 0, prize: 0, match: null};
    const own = t.champion ? null : t.rounds[last].find(m => m.w === null && m.p.includes(who));
    const bonus = type(d) === 'league' ? d.nightBonus * leagueTable(t).find(x => x.id === who).nights : 0;
    if (own) return {type: 'play', round: last, prize: null, match: own};
    if (d.spots) {
      if (t.qualified?.includes(who)) return {type: 'qualified', round: last, prize: 0, match: null};
    } else if (t.champion === who) return {type: 'champion', round: d.rounds.length - 1, prize: d.winner + bonus, match: t.rounds[last][0], place: 1};
    // noch dabei, aber erst ist der andere eigene Spieler dran
    const beatenHere = t.rounds[last].some(m => m.p.includes(who) && m.w !== null && m.p[m.w] !== who);
    const stays = type(d) === 'league' || (type(d) === 'groups' && last < d.groupDays);
    if (!t.champion && (stays || !beatenHere) && alive(t, who)) return {type: 'wait', round: last, prize: null, match: null};

    const firstKo = type(d) === 'groups' ? d.groupDays : 0;
    if (type(d) === 'league') {
      const place = leaguePlace(t, who);
      return {type: 'out', round: last, prize: d.placePrize[place - 1] + bonus, match: null, place};
    }
    for (let r = firstKo; r <= last; r++) {
      const lost = t.rounds[r].find(m => m.p.includes(who) && m.w !== null && m.p[m.w] !== who);
      if (lost) return {type: 'out', round: r, prize: d.rounds[r].prize, match: lost};
    }
    const group = t.groups.findIndex(g => g.includes(who));
    const place = groupTable(t, group).findIndex(x => x.id === who) + 1;
    return {type: 'out', round: d.groupDays - 1, prize: d.groupPrize[place - 2], match: null, place, group};
  }

  /** Preisgeld aller Teilnehmer eines beendeten Turniers. */
  function payouts(t) {
    const d = event(t), money = {};
    if (type(d) === 'league') {
      const table = leagueTable(t);
      for (const row of table) money[row.id] = d.placePrize[leaguePlace(t, row.id) - 1] + d.nightBonus * row.nights;
      return money;
    }
    const firstKo = type(d) === 'groups' ? d.groupDays : 0;
    if (firstKo) t.groups.forEach((g, k) => groupTable(t, k).forEach((row, i) => { if (i) money[row.id] = d.groupPrize[i - 1]; }));
    for (let r = firstKo; r < t.rounds.length; r++)
      for (const m of t.rounds[r]) if (m.p[1] !== null && m.w !== null) money[m.p[1 - m.w]] = d.rounds[r].prize;
    if (t.champion && !d.spots) money[t.champion] = d.winner;
    return money;
  }

  /** Verlierer und Sieger jeder Runde, z. B. für Punktewertungen */
  const beaten = t => t.rounds.map(round => round.filter(m => m.p[1] !== null && m.w !== null).map(m => ({winner: m.p[m.w], loser: m.p[1 - m.w]})));

  const api = {YOU, HUMANS, isHuman, EVENTS, WS_EVENTS, event, format, rules, create, entrant, average, memberAverage, setAverage, simulate, myMatch, lostMatch, reopen, playRound, report,
    finish, alive, status, takesPart, payouts, beaten, groupTable, leagueTable, koRounds, seedOrder, shuffle};
  if (node) module.exports = api; else root.Tour = api;
})(this);
