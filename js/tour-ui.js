/* Oberfläche der Turniere: Kalender, Anmeldung, Turnierbaum, Gruppen, Tabelle. */
(function (root) {
  'use strict';

  root.TourUI = function (app) {
    const {$, $$, esc, de, load, store, settings, saveSettings} = app;
    const {isHuman} = Tour;
    const CAREER = 'career';
    const pounds = n => '£' + n.toLocaleString('de-DE');

    /* ---------- Gespeicherte Turniere: je Turnier eines ---------- */
    let runs = load('darts.turniere', null);
    if (!runs) {                        // früher gab es nur die WM
      const old = load('darts.wm', null);
      runs = old ? {wm: old} : {};
      store('darts.turniere', runs);
    }
    const save = () => store('darts.turniere', runs);
    /* Das Turnier der Karriere liegt bei der Karriere, alle anderen hier */
    const run = key => key === CAREER ? app.career.run() : runs[key];
    let current = Tour.EVENTS.some(e => e.id === settings.event) ? settings.event : 'wm';
    let view = null;                    // gewählte Runde, 'groups' oder Abend; null = dort, wo du gerade bist

    const runningMatch = t => t && app.matches().find(m => m.cfg.tour?.id === t.id);

    /* Zu Ende gespielte Partien in ihr Turnier eintragen */
    function settle() {
      for (const t of [...Object.values(runs), app.career.run()].filter(Boolean)) {
        const m = runningMatch(t);
        if (!m || !Tour.myMatch(t)) continue;
        const s = Engine.replay(m.cfg, m.visits);
        if (!s.done) continue;
        const useSets = m.cfg.sets > 1;
        const own = Tour.myMatch(t);
        Tour.report(t, {me: m.cfg.tour.me, won: s.winner === 0, score: s.p.map(p => useSets ? p.sets : p.legs), avg: s.p.map(p => Engine.summary(p.stats).avg)});
        own.locked = true;               // ab jetzt Gespieltes zählt endgültig, kein Wiederholen
        if (t === app.career.run()) app.career.played(m);
        app.removeMatches(x => x.cfg.tour?.id === t.id);
        view = null;
        save();
        app.career.save();
      }
    }

    /* ---------- Texte ---------- */
    const formatText = f => f.sets > 1 ? `First to ${f.sets} Sätze (je ${f.legs} Legs)` : `First to ${f.legs} Legs`;
    const groupName = k => 'Gruppe ' + String.fromCharCode(65 + k);
    const name = (t, id) => Tour.entrant(t, id).name;
    const mineOf = m => m.p.find(isHuman);                  // eigener Spieler zuerst
    const foeOf = m => m.p.find(id => id !== mineOf(m));

    function roundLabel(t, r, m) {
      const round = Tour.event(t).rounds[r];
      const group = m && m.group !== undefined ? groupName(m.group) + ' · ' : '';
      return (round.chip ? round.chip + (round.city ? ` (${round.city})` : '') + ' · ' : '') + group + round.name;
    }

    function line(t) {
      const st = Tour.status(t);
      if (st.type === 'champion') return 'Gewonnen!';
      if (st.type === 'out') return 'Ausgeschieden';
      if (st.type !== 'play') return 'läuft';
      return `${roundLabel(t, st.round, st.match)} gegen ${name(t, foeOf(st.match))}`;
    }

    function summary() {
      settle();
      const open = Object.entries(runs).filter(([, t]) => Tour.status(t).type === 'play');
      if (!open.length) return 'WM, alle Majors, Premier League, World Series und Pro Tour.';
      return open.slice(0, 2).map(([id, t]) => `${Tour.event(id).name}: ${line(t)}`).join(' · ') + (open.length > 2 ? ` und ${open.length - 2} weitere` : '');
    }

    /* ---------- Kalender ---------- */
    function renderEvents() {
      settle();
      const groups = [
        ['Majors und TV-Turniere', e => !/^(ws|et|pc)-/.test(e.id), ''],
        ['World Series', e => e.id.startsWith('ws-'), ''],
        ['European Tour', e => e.id.startsWith('et-'), 'small'],
        ['Players Championships', e => e.id.startsWith('pc-'), 'tiny']
      ];
      const badge = e => {
        const t = runs[e.id];
        if (!t) return '';
        const type = Tour.status(t).type;
        return `<em>${type === 'play' ? 'läuft' : type === 'champion' ? '🏆 gewonnen' : 'ausgeschieden'}</em>`;
      };
      $('#ev-list').innerHTML = groups.map(([title, test, cls]) => {
        const list = Tour.EVENTS.filter(test).sort((a, b) => a.date.localeCompare(b.date));
        return `<h3>${title}</h3><div class="events ${cls}">${list.map(e => cls === 'tiny'
          ? `<button type="button" class="ev wall stage-${e.stage}" data-event="${e.id}" title="${esc(e.name)}, ${esc(e.venue)}"><b>PC ${e.id.slice(3)}</b><small>${e.when}</small>${badge(e)}</button>`
          : `<button type="button" class="ev wall stage-${e.stage}" data-event="${e.id}"><small>${e.when}</small><b>${esc(e.name)}</b><span>${esc(e.venue)}</span>${badge(e)}</button>`).join('')}</div>`;
      }).join('');
    }

    /* ---------- Turnierseite ---------- */
    function renderTour() {
      settle();
      const career = current === CAREER, t = run(current);
      if (career && !t) return app.go('career');
      const ev = Tour.event(career ? t : current);
      $('#t-title').textContent = ev.name;
      const back = $('#t-back');
      back.dataset.act = career ? 'career' : 'events';
      $('#t-new').hidden = !!t;
      $('#t-run').hidden = !t;
      if (!t) return renderSignUp();
      renderNext(t);
      renderBody(t);
    }

    function renderSignUp() {
      const ev = Tour.event(current);
      $('#f-tme').innerHTML = settings.players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
      $('#f-tme').value = settings.activeId;
      $('#f-tAvg').value = settings.setup.myAvg;
      $('#f-tdbl').checked = settings.setup.dbl;
      $('#t-drawbox').hidden = ev.id !== 'wm';
      $('#t-matebox').hidden = !ev.team;
      if (ev.team) fillMates();
      $('#t-about').textContent = ev.about;
      $('#t-assumed').textContent = ev.assumed || '';
      $('#t-when').textContent = `${ev.when} · ${ev.venue}`;
      app.syncSegments();
      renderFormat();
    }

    /* World Cup: Wer spielt mit dir? */
    function fillMates() {
      const me = settings.players.find(p => p.id === $('#f-tme').value) || app.active();
      const pros = Players.all.filter(p => p.code === me.nat).slice(0, 6);
      const others = settings.players.filter(p => p.id !== me.id);
      $('#f-tmate').innerHTML = others.map(p => `<option value="o:${p.id}">${esc(p.name)} (wirft selbst)</option>`).join('') +
        (pros.length ? pros : Players.all.slice(0, 1)).map(p => `<option value="p:${p.id}">${esc(p.name)} (Computer)</option>`).join('');
      if (pros.length) $('#f-tmate').value = 'p:' + pros[0].id;
      $('#t-matehint').textContent = `Ihr spielt für das Land, das bei ${me.name} eingestellt ist.`;
    }

    function renderFormat() {
      const ev = Tour.event(current), length = settings.setup.tLength;
      const rows = [];
      ev.rounds.forEach((round, r) => {
        const distance = formatText(Tour.format(ev.id, length, r));
        let label = round.name, prize = round.prize;
        if (ev.type === 'groups' && r < ev.groupDays) { label = 'Gruppenphase'; prize = null; }
        if (ev.type === 'league') { label = round.chip === 'Finalabend' ? 'Finalabend ' + round.name : 'Abende 1 bis 16'; prize = null; }
        if (!rows.some(x => x.label === label)) rows.push({label, distance, prize});
      });
      const money = v => v === null ? '' : pounds(v);
      const extra = ev.type === 'groups' ? `<tr><td>Gruppenzweiter / -dritter</td><td></td><td class="num">${ev.groupPrize.map(pounds).join(' / ')}</td></tr>` : '';
      $('#t-format').innerHTML = `<tr><th>Runde</th><th>Distanz</th><th>Preisgeld bei Aus</th></tr>` +
        rows.map(x => `<tr><td>${x.label}</td><td>${x.distance}</td><td class="num">${money(x.prize)}</td></tr>`).join('') + extra +
        `<tr><td>Sieger</td><td></td><td class="num">${pounds(ev.winner)}${ev.team ? ' je Team' : ''}</td></tr>` +
        (ev.type === 'league' ? `<tr><td>Platz 2 bis 10</td><td></td><td class="num">${pounds(ev.placePrize[1])} bis ${pounds(ev.placePrize[9])}</td></tr><tr><td>Abendsieg extra</td><td></td><td class="num">${pounds(ev.nightBonus)}</td></tr>` : '');
    }

    /* Wie ist es für diesen eigenen Spieler ausgegangen? */
    function outcome(t, id) {
      const ev = Tour.event(t), st = Tour.status(t, id), who = name(t, id);
      const money = st.prize ? `Preisgeld ${pounds(st.prize)}` : '';
      // Q-School Finalstufe: wer im Tagesfinale steht, hat die Karte
      if (ev.id.startsWith('qsf') && t.rounds[ev.rounds.length - 1]?.some(m => m.p.includes(id)))
        return {head: `${who} hat die Tour Card!`, detail: st.type === 'champion' ? 'Und den Tagessieg dazu.' : 'Tagesfinale erreicht.'};
      if (st.type === 'champion') return {head: `${who} ${ev.team ? 'gewinnen' : 'gewinnt'}: ${ev.title || ev.name}!`, detail: money};
      if (st.type === 'qualified') return {head: `${who} ist qualifiziert!`, detail: ev.id.startsWith('qs1') ? 'Du stehst in der Finalstufe.' : 'Es geht ins Hauptturnier.'};
      if (st.type === 'wait') return {head: `${who} ist noch dabei`, detail: ''};
      const where = st.match ? `gegen ${name(t, st.match.p.find(x => x !== id))}` : st.group !== undefined ? `${st.place}. in ${groupName(st.group)}` : `Platz ${st.place}`;
      const stage = st.match ? roundLabel(t, st.round) : st.group !== undefined ? 'Gruppenphase' : 'Liga';
      return {head: `Ausgeschieden: ${stage}`, detail: [where, money].filter(Boolean).join(' · ')};
    }

    function renderNext(t) {
      const ev = Tour.event(t), box = $('#t-next'), open = Tour.myMatch(t), career = current === CAREER;
      const avatar = p => `<span class="ava" data-p="${p.pid}" data-name="${esc(p.name)}" title="${esc(p.name)}: Foto wählen"></span>`;
      const who = (id, cls, vs) => {
        const p = Tour.entrant(t, id), seed = t.seeds[id];
        const detail = [seed ? 'Nr. ' + seed + ' gesetzt' : '', p.members ? p.members.map(m => m.name).join(' / ') : p.nat, 'Average ' + de(Tour.average(t, id, vs))];
        if (career && cls === 'right') detail.push(app.career.balance(vs, id, p));
        return `<div class="who ${cls}">${(p.members || [p]).map(avatar).join('')}<div><b>${esc(p.name)}</b><small>${esc(detail.filter(Boolean).join(' · '))}</small></div></div>`;
      };
      box.className = 'tnext wall stage-' + ev.stage + (open ? '' : ' solo');
      if (open) {
        const round = t.rounds.length - 1, mine = mineOf(open), foe = foeOf(open);
        const sure = ev.id.startsWith('qsf') && round === ev.rounds.length - 1 ? '<span>Die Tour Card ist schon sicher!</span>' : '';
        const link = career ? '<button type="button" class="link" data-act="career">Zurück zur Karriere</button>'
          : '<button type="button" class="link" data-act="tnew">Turnier abbrechen und neu starten</button>';
        // eine angefangene Partie behält ihr Format, bis sie neu gestartet wird
        const running = runningMatch(t), chosen = formatText(Tour.format(t, t.length, round));
        const distance = running ? formatText(running.cfg) : chosen;
        // auch der Average: die angefangene Partie behält den alten
        const stale = running && [side(t, mine, foe), side(t, foe, mine)].some((p, k) => averages(p) !== averages(running.cfg.players[k]));
        const news = [distance !== chosen && chosen, stale && 'neuem Average'].filter(Boolean).join(' und ');
        const again = running ? `<button type="button" class="btn ghost" data-act="trematch">Partie neu starten${news ? ' mit ' + news : ''}</button>` : '';
        const own = [mine, foe].filter(isHuman);
        const steppers = own.map(id => {
          const key = 'tAvg' + Tour.HUMANS.indexOf(id);
          return `<label class="tavg">${own.length > 1 || Tour.HUMANS.indexOf(id) ? esc(name(t, id)) + ': ' : 'Dein '}Average <span class="stepper"><button type="button" data-step="${key}:-1">−</button><input id="f-${key}" data-tavg="${id}" type="number" min="15" max="110" value="${t.humans?.[id]?.myAvg ?? t.myAvg}" aria-label="Average"><button type="button" data-step="${key}:1">+</button></span></label>`;
        }).join('');
        box.innerHTML = `${Hallen.svg(ev.stage)}${who(mine, '', foe)}<div class="mid"><h2>${esc(roundLabel(t, round, open))}</h2><span>${distance}${ev.doubleIn ? ' · Double In' : ''}${open.lead ? ' · du führst 1:0' : ''}</span>${sure}${career ? app.career.lengthSeg() : ''}${steppers}
          <button type="button" class="btn" data-act="tplay">${running ? 'Weiterspielen' : 'Spielen'}</button>${again}${link}</div>${who(foe, 'right', mine)}`;
        app.syncSegments();
        return;
      }
      const players = Tour.HUMANS.filter(id => Tour.takesPart(t, id));
      const lines = players.map(id => outcome(t, id));
      const winner = t.champion && !ev.spots && !players.includes(t.champion) ? `<span>Sieger: ${esc(name(t, t.champion))}</span>` : '';
      const buttons = career ? '<button type="button" class="btn" data-act="knext">Weiter in der Karriere</button>'
        : `${!t.champion ? '<button type="button" class="btn" data-act="trest">Turnier zu Ende spielen lassen</button>' : ''}<button type="button" class="btn ghost" data-act="tnew">Noch einmal spielen</button>`;
      const again = career && Tour.lostMatch(t)
        ? '<button type="button" class="btn ghost" data-act="treplay">Partie wiederholen</button><button type="button" class="btn ghost" data-act="treplaylead">Wiederholen, du führst 1:0</button>' : '';
      const cups = !ev.spots && !ev.id.startsWith('qs') && players.some(id => Tour.status(t, id).type === 'champion') ? Erfolge.cup(ev.stage) : '';
      box.innerHTML = `${Hallen.svg(ev.stage)}<div class="mid">${cups}${lines.map(l => `<h2>${esc(l.head)}</h2>${l.detail ? `<span>${esc(l.detail)}</span>` : ''}`).join('')}${winner}<div class="kbtns">${buttons}${again}</div></div>`;
    }

    /* ---------- Turnierbaum, Gruppen, Tabelle ---------- */
    const sideLine = (t, m, k) => {
      if (!m) return '<div><i></i><span>–</span></div>';
      const id = m.p[k], done = m.w !== null;
      if (id === null) return '<div class="lost"><i></i><span>Freilos</span></div>';
      const result = done && m.score ? `<small class="num" title="Average">${de(m.avg[k])}</small><b class="num">${m.score[k]}</b>` : '';
      return `<div class="${isHuman(id) ? 'me' : ''}${done && m.w !== k ? ' lost' : ''}"><i>${t.seeds[id] || ''}</i><span>${esc(name(t, id))}</span>${result}</div>`;
    };
    const card = (t, m, mine = m && m.p.some(isHuman), path = false) =>
      `<div class="tm${mine && m ? ' own' : path ? ' path' : ''}">${sideLine(t, m, 0)}${sideLine(t, m, 1)}</div>`;

    /* Spalten from..to mit je halb so vielen Partien wie die davor */
    function tree(t, from, to, base) {
      const ev = Tour.event(t), playing = !!Tour.myMatch(t);
      const mySlot = t.rounds[from]?.findIndex(m => m.p.some(isHuman)) ?? -1;
      let html = '<div class="bracket">';
      for (let r = from, i = 0; r <= to; r++, i++) {
        const cells = Array.from({length: base >> i}, (_, k) => {
          const m = t.rounds[r]?.[k];
          const path = !m && playing && mySlot >= 0 && k === mySlot >> i;
          const mine = m ? m.p.some(isHuman) : path;
          return `<div class="cell${mine ? ' me-cell' : ''}">${card(t, m, mine, path)}</div>`;
        }).join('');
        html += `<div class="col" data-col="${r}"><h4>${ev.rounds[r].name}</h4><div class="cells">${cells}</div></div>`;
      }
      return html + '</div>';
    }

    function groupsView(t) {
      const own = k => t.groups[k].some(isHuman);
      const order = t.groups.map((g, k) => k).sort((a, b) => own(b) - own(a) || a - b);
      return '<div class="groups">' + order.map(k => {
        const rows = Tour.groupTable(t, k).map((x, i) =>
          `<tr class="${isHuman(x.id) ? 'me' : ''}"><td>${i + 1}</td><td>${esc(name(t, x.id))}</td><td class="num">${x.played}</td><td class="num">${x.legsFor}:${x.legsAgainst}</td><td class="num">${x.pts}</td></tr>`).join('');
        const matches = t.rounds.slice(0, 3).flat().filter(m => m.group === k).map(m => card(t, m)).join('');
        return `<div class="grp${own(k) ? ' own' : ''}"><h4>${groupName(k)}</h4>
          <table><tr><th></th><th></th><th>Sp</th><th>Legs</th><th>Pkt</th></tr>${rows}</table>${matches}</div>`;
      }).join('') + '</div>';
    }

    function leagueView(t, night) {
      const rows = Tour.leagueTable(t).map((x, i) =>
        `<tr class="${isHuman(x.id) ? 'me' : ''}${i === 3 || i === 7 ? ' cut' : ''}"><td>${i + 1}</td><td>${esc(name(t, x.id))}</td><td class="num">${x.pts}</td><td class="num">${x.nights}</td><td class="num">${x.won}</td><td class="num">${x.diff > 0 ? '+' : ''}${x.diff}</td></tr>`).join('');
      const final = night === 16, from = final ? 48 : night * 3, ev = Tour.event(t);
      const pause = night < 15 ? 'Pause: ' + t.rest[night].map(id => name(t, id)).join(' und ') : night === 15 ? 'Die besten 8 der Tabelle' : 'Die besten 4 der Tabelle';
      return `<div class="league"><div class="standings"><table><tr><th></th><th>Spieler</th><th>Pkt</th><th title="Abendsiege">Siege</th><th title="Gewonnene Partien">Partien</th><th title="Leg-Differenz">Legs</th></tr>${rows}</table></div>
        <div class="nightbox"><p class="mute">${esc(ev.rounds[from].chip)} · ${esc(ev.rounds[from].city)} · ${esc(pause)}</p>${tree(t, from, from + (final ? 1 : 2), final ? 2 : 4)}</div></div>`;
    }

    function openView(t, r) {
      const round = t.rounds[r];
      if (!round) return '<p class="mute pad">Wird erst ausgelost, wenn die Runde davor gespielt ist.</p>';
      const list = round.slice().sort((a, b) => b.p.some(isHuman) - a.p.some(isHuman));
      return '<div class="matches">' + list.map(m => card(t, m)).join('') + '</div>';
    }

    /* Welche Ansicht passt zum Stand? */
    function here(t) {
      const ev = Tour.event(t), r = t.rounds.length - 1;
      if (ev.type === 'league') return r >= 48 ? 16 : Math.floor(r / 3);
      if (ev.type === 'groups') return r < ev.groupDays ? 'groups' : r;
      return r;
    }

    function chips(t) {
      const ev = Tour.event(t);
      if (ev.type === 'league') return [...Array.from({length: 16}, (_, n) => [n, n ? String(n + 1) : 'Abend 1']), [16, 'Finals']];
      const list = ev.rounds.map((round, r) => [r, round.name]);
      return ev.type === 'groups' ? [['groups', 'Gruppen'], ...list.slice(ev.groupDays)] : list;
    }

    function renderBody(t) {
      const ev = Tour.event(t), body = $('#t-body'), shown = view ?? here(t);
      $('#t-chips').innerHTML = chips(t).map(([key, label]) => `<button type="button" data-view="${key}" aria-pressed="${key === shown}">${label}</button>`).join('');
      if (ev.type === 'league') body.innerHTML = leagueView(t, shown);
      else if (ev.type === 'open') body.innerHTML = openView(t, shown);
      else if (shown === 'groups') body.innerHTML = groupsView(t);
      else {
        const from = ev.type === 'groups' ? ev.groupDays : 0;
        const base = ev.type === 'groups' ? 8 : t.rounds[0].length;
        body.innerHTML = tree(t, from, ev.rounds.length - 1, base);
      }
      body.scrollTop = body.scrollLeft = 0;
      const col = $(`.col[data-col="${shown}"]`, body);
      if (col && ev.type !== 'league') {            // zur gewählten Runde, dein Weg in der Mitte
        const cell = $('.me-cell', col) || $('.cell', col);
        body.scrollLeft = Math.max(0, col.offsetLeft - 260);
        body.scrollTop = cell.offsetTop + cell.offsetHeight / 2 - body.clientHeight / 2;
      }
      app.paintPhotos();
    }

    /* ---------- Spielen ---------- */
    const averages = p => [p.avg, ...(p.members || []).map(m => m.avg)].join();

    /* Average mitten im Turnier ändern */
    $('#t-next').addEventListener('change', e => {
      const id = e.target.dataset.tavg;
      if (!id) return;
      const t = run(current), avg = app.limit('tAvg0', e.target.value);
      Tour.setAverage(t, id, avg);
      if (current === CAREER) app.career.setAverage(id, avg);
      save();
      renderNext(t);
      app.paintPhotos();
    });

    function side(t, id, vs) {
      const e = Tour.entrant(t, id), type = isHuman(id) ? 'human' : 'computer';
      if (e.members) return {type, ...e, members: e.members.map(m => m.type === 'computer' ? {...m, avg: Tour.memberAverage(t, m.name, vs)} : {...m})};
      return type === 'human' ? {type, ...e} : {type, ...e, avg: Tour.average(t, id, vs)};
    }

    /* Nach einer Niederlage dieselbe Partie noch einmal, auf Wunsch mit 1:0 für dich */
    function replayLost(lead) {
      const t = run(current), lost = Tour.lostMatch(t);
      if (!lost) return;
      app.career.forget(t, lost.match);
      Tour.reopen(t).lead = lead;
      view = null;
      save();
      app.career.save();
      renderTour();
      app.paintPhotos();
    }

    async function rematch() {
      const running = runningMatch(run(current));
      if (!running) return;
      if (!await app.confirmDialog('Partie neu starten?', 'Der Stand dieser Partie wird gelöscht, ihr beginnt wieder bei 0:0.', 'Neu starten')) return;
      app.removeMatches(m => m.id === running.id);
      play();
    }

    function play() {
      const t = run(current), running = runningMatch(t);
      if (running) return app.openMatch(running);
      const match = Tour.myMatch(t);
      if (!match) return;
      const ev = Tour.event(t), round = t.rounds.length - 1, mine = mineOf(match), foe = foeOf(match);
      app.startMatch({
        ...Tour.rules(t, round), stage: ev.stage, trackDoubles: t.dbl,
        ...(match.lead ? {lead: [1, 0]} : {}), title: `${ev.name} · ${roundLabel(t, round, match)}`, tour: {id: t.id, ev: ev.id, round, me: mine, career: current === CAREER},
        starter: Math.round(Math.random()), players: [side(t, mine, foe), side(t, foe, mine)]
      });
    }

    function start() {
      const ev = Tour.event(current);
      settings.activeId = $('#f-tme').value;
      settings.setup.myAvg = app.limit('myAvg', $('#f-tAvg').value);
      settings.setup.dbl = $('#f-tdbl').checked;
      saveSettings();
      const me = app.active();
      let partner = null;
      if (ev.team) {
        const [kind, id] = $('#f-tmate').value.split(':');
        const own = settings.players.find(p => p.id === id);
        partner = kind === 'o' ? {type: 'human', id, name: own.name} : {type: 'computer', pid: id};
      }
      runs[current] = Tour.create(current, {id: current + '-' + Date.now().toString(36), mode: settings.setup.tDraw, length: settings.setup.tLength,
        myAvg: settings.setup.myAvg, dbl: settings.setup.dbl, own: {id: me.id, name: me.name, nick: me.nick, nat: me.nat}, partner});
      view = null;
      save();
      app.go('tour');
    }

    async function restart() {
      const t = runs[current];
      if (Tour.myMatch(t) && !await app.confirmDialog('Turnier abbrechen?', 'Der Stand und eine laufende Partie werden gelöscht.', 'Neu starten')) return;
      app.removeMatches(x => x.cfg.tour?.id === t.id);
      delete runs[current];
      save();
      app.go('tour');
    }

    function open(id) {
      current = id;
      view = null;
      settings.event = id;
      saveSettings();
      app.go('tour');
    }

    /** true, wenn der Klick zu den Turnieren gehörte */
    function click(b, act) {
      if (b.dataset.event) open(b.dataset.event);
      else if (b.dataset.view !== undefined) { view = b.dataset.view === 'groups' ? 'groups' : Number(b.dataset.view); renderBody(run(current)); }
      else if (act === 'tstart') start();
      else if (act === 'tplay') play();
      else if (act === 'trematch') rematch();
      else if (act === 'treplay' || act === 'treplaylead') replayLost(act === 'treplaylead');
      else if (act === 'trest') { Tour.finish(runs[current]); view = null; save(); renderTour(); app.paintPhotos(); }
      else if (act === 'tnew') restart();
      else return false;
      return true;
    }

    $('#f-tme').addEventListener('change', () => { if (Tour.event(current).team) fillMates(); });

    return {renderEvents, renderTour, renderFormat, summary, settle, click, open, finished: () => Object.values(runs).filter(t => t.champion)};
  };
})(this);
