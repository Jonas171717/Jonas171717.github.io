/* Oberfläche der Karriere: Anmeldung, nächster Termin, Kalender, Ranglisten, Erfolge. */
(function (root) {
  'use strict';

  root.KarriereUI = function (app) {
    const {$, $$, esc, de, load, store, settings, saveSettings} = app;
    const pounds = n => '£' + Math.round(n).toLocaleString('de-DE');
    const MONTHS = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
    const dateText = date => { const [m, d] = date.split('-').map(Number); return `${d}. ${MONTHS[m - 1]}`; };

    let c = load('darts.karriere', null);
    let view = null;                     // offene Menüseite, null = Karriere
    if (c) Karriere.load(c);
    const save = () => store('darts.karriere', c);
    const run = () => c?.step?.t || null;
    const nameOf = id => Tour.isHuman(id) ? c.p[id].own.name : Players.get(id)?.name || id;
    const formatText = f => f.sets > 1 ? `First to ${f.sets} Sätze` : `First to ${f.legs} Legs`;

    /* ---------- Start einer Karriere ---------- */
    const ownOptions = (list, chosen) => list.map(p => `<option value="${p.id}"${p.id === chosen ? ' selected' : ''}>${esc(p.name)}</option>`).join('');
    const stepper = (key, value) => `<span class="stepper"><button type="button" data-step="${key}:-1">−</button><input id="f-${key}" type="number" min="15" max="110" value="${value}" aria-label="Average"><button type="button" data-step="${key}:1">+</button></span>`;
    const lengthSeg = () => '<div class="seg" data-field="kLength"><button type="button" data-v="original">Original</button><button type="button" data-v="verkuerzt">Verkürzt</button><button type="button" data-v="jones">Jones</button></div><small class="mute">Original: echte Distanzen · Verkürzt: First to 4 Legs · Jones: First to 2 Legs</small>';

    function renderStart() {
      const others = settings.players.filter(p => p.id !== settings.activeId);
      $('#k-body').innerHTML = `<section class="knext kintro wall stage-wm">${Hallen.svg('wm')}<small>Deine Karriere</small><h2>Vom Amateur zum Weltmeister</h2></section>
      ${window.HANDY ? '<p class="warn">Du hast schon eine Karriere am Laptop? Dann starte hier keine neue. Öffne sie dort einmal mit Internet, danach erscheint sie hier.</p>' : ''}
      <div class="t-new">
        <section class="card">
          <h3>Neue Karriere</h3>
          <label>Dein Spieler<select id="f-kme">${ownOptions(settings.players, settings.activeId)}</select></label>
          <label>Dein Average heute ${stepper('kAvg0', settings.setup.myAvg)}</label>
          <label>Zweiter Spieler (gemeinsame Karriere)<select id="f-kmate"><option value="">niemand, ich spiele allein</option>${ownOptions(others)}</select></label>
          <label>Average des zweiten Spielers ${stepper('kAvg1', settings.setup.myAvg)}</label>
          <h3>Länge der Partien</h3>
          ${lengthSeg()}
          <label class="check"><input id="f-kdbl" type="checkbox"${settings.setup.dbl ? ' checked' : ''}> Doppelquote erfassen</label>
          <button type="button" class="btn start" data-act="kstart">Karriere starten</button>
        </section>
        <section class="card ktext">
          <h3>So läuft es</h3>
          <p>Du fängst im Januar 2027 ohne Tour Card an.</p>
          <ol>
            <li><b>Q-School:</b> Drei Tage Vorrunde, vier Tage Finalstufe. Wer ein Tagesfinale erreicht oder genug Punkte sammelt, bekommt die Tour Card für zwei Jahre.</li>
            <li><b>Ohne Karte:</b> Challenge Tour und Qualifikationen. Die besten zwei der Challenge Tour steigen auf.</li>
            <li><b>Mit Karte:</b> Players Championships, European Tour und die großen Turniere, sobald du dich qualifizierst.</li>
            <li><b>Am Saisonende</b> behalten die besten 64 der Order of Merit ihre Karte.</li>
          </ol>
          <p class="mute">Vor jedem Turnier stellst du deinen Average neu ein, die Gegner richten sich danach. Du kannst jedes Turnier auch auslassen.</p>
        </section>
      </div>`;
      app.syncSegments();
    }

    function start() {
      const humans = [$('#f-kme').value, $('#f-kmate').value].filter(Boolean)
        .map((id, i) => ({...settings.players.find(p => p.id === id), avg: app.limit('kAvg' + i, $('#f-kAvg' + i).value)}));
      settings.activeId = humans[0].id;
      settings.setup.myAvg = humans[0].avg;
      saveSettings();
      app.removeMatches(m => m.cfg.tour?.career);
      c = Karriere.create({humans, length: settings.setup.kLength, dbl: $('#f-kdbl').checked});
      save();
      app.go('career');
    }

    /* ---------- Einmalig: die verlorene Q-School-Partie nachholen ---------- */
    const RESCUE_BEFORE = 1798239900000;                    // nur für Niederlagen bis zum 26.12.2026
    const lostDay = () => Karriere.lostDay(c, load('darts.stats', []), RESCUE_BEFORE);
    function rescueCard() {
      const lost = lostDay();
      return lost ? `<section class="card rescue"><div><b>Verlorene Partie nachholen</b>
        <small>${esc(lost.day)}, Runde ${lost.round} gegen ${esc(lost.foe)}. Du führst 1:0.</small></div>
        <button type="button" class="btn" data-act="krescue">Zurück zu dieser Partie</button></section>` : '';
    }
    function rescue() {
      const lost = lostDay();
      if (!lost) return;
      const foe = Karriere.rewind(c, lost, {length: settings.setup.kLength});
      if (!foe) return app.confirmDialog('Das hat nicht geklappt', 'Die Partie lässt sich nicht wiederherstellen. An deiner Karriere wurde nichts geändert.', 'Verstanden');
      KarriereExtras.unrecord(c, c.humans[0], {pid: foe, name: lost.foe}, lost.past[lost.past.length - 1].score);
      app.removeMatches(m => m.cfg.tour?.career);
      save();
      app.openTour();
    }

    /* ---------- Nächster Termin ---------- */
    function nextCard() {
      const info = Karriere.now(c);
      const {item, def, who} = info;
      const title = info.stage === 'quali' ? def.name : item.name;
      const head = `<small>Nächster Termin · ${dateText(item.date)} ${c.year}${def.venue && info.stage === 'main' ? ' · ' + esc(def.venue) : ''}</small>
        <h2>${esc(title)}</h2>
        ${def.about ? `<p>${esc(def.about)}</p>` : ''}`;
      const t = run();
      if (t) {
        const open = Tour.myMatch(t);
        return `<section class="knext wall stage-${def.stage}">${Hallen.svg(def.stage)}${head}${open ? lengthSeg() : ''}<div class="kbtns">
          <button type="button" class="btn" data-act="kopen">${open ? 'Weiter zum Turnier' : 'Ergebnis ansehen'}</button>
          ${open ? '<button type="button" class="btn ghost" data-act="kskip">Aussteigen, Rest berechnen</button>' : '<button type="button" class="btn ghost" data-act="knext">Weiter in der Karriere</button>'}</div></section>`;
      }
      const length = settings.setup.kLength;
      const rounds = def.rounds.length;
      const first = formatText(Tour.format(def, length, 0)), last = formatText(Tour.format(def, length, rounds - 1));
      const distance = def.type === 'league' || first === last ? first : `${first}, am Ende ${last}`;
      const players = who.map(id => {
        const i = Tour.HUMANS.indexOf(id);
        return `<div class="kp"><div><b>${esc(nameOf(id))}</b><small>${esc(info.why[id] || '')}</small></div>
          <label>Average heute ${stepper('kAvg' + i, c.p[id].avg)}</label>
          ${who.length > 1 ? `<label class="check"><input type="checkbox" id="f-kplay${i}" checked> spielt mit</label>` : ''}</div>`;
      }).join('');
      return `<section class="knext kbig wall stage-${def.stage}">${Hallen.svg(def.stage)}${head}
        ${players}
        ${who.map(taskLine).join('')}
        <p><b>${distance}</b>${def.doubleIn ? ' · Double In' : ''}${def.margin2 && length === 'original' ? ' · zwei Legs Vorsprung' : ''}${def.winner ? ` · Sieger ${pounds(def.winner)}` : ''}</p>
        ${lengthSeg()}
        <div class="kbtns">
          <button type="button" class="btn" data-act="kplay">Melden und spielen</button>
          <button type="button" class="btn ghost" data-act="kskip">Auslassen</button>
          <button type="button" class="btn ghost" data-act="kfast">Bis zum nächsten TV-Turnier vorspulen</button>
        </div></section>`;
    }

    function options() {
      const info = Karriere.now(c), avgs = {}, without = [];
      for (const id of info.who) {
        const i = Tour.HUMANS.indexOf(id);
        avgs[id] = app.limit('kAvg' + i, $('#f-kAvg' + i).value);
        if ($('#f-kplay' + i) && !$('#f-kplay' + i).checked) without.push(id);
      }
      return {avgs, without, length: settings.setup.kLength};
    }

    function play() {
      const opts = options();
      if (opts.without.length === Karriere.now(c).who.length) return skip();
      Karriere.start(c, opts);
      save();
      app.openTour();
    }

    function skip() {
      Karriere.skip(c);
      app.removeMatches(m => m.cfg.tour?.career);
      save();
      app.go('career');
    }

    async function fast() {
      if (!await app.confirmDialog('Vorspulen?', 'Alles bis zum nächsten TV-Turnier mit deiner Beteiligung wird ohne dich gespielt. Auch eine Q-School, die noch davor liegt.', 'Vorspulen')) return;
      Karriere.fastForward(c);
      save();
      app.go('career');
    }

    /** Turnier abschließen und im Kalender weiter. */
    function next() {
      Karriere.finishStage(c);
      app.removeMatches(m => m.cfg.tour?.career);
      save();
      app.go('career');
    }

    /* ---------- Stand ---------- */
    /* ---------- Spielerkarte ---------- */
    const CARD_STYLES = [['neon', 'Neon'], ['gold', 'Gold'], ['carbon', 'Carbon'], ['flamme', 'Flamme']];
    function playerCard(id) {
      const rec = c.p[id], mine = settings.players.find(p => p.id === rec.own.id);
      const value = kind => Karriere.ranking(c, kind).find(x => x.id === id).v;
      const at = kind => { const n = Karriere.place(c, kind, id); return n ? `Platz ${n} · ${kind === 'ws' ? value(kind) + ' Punkte' : pounds(value(kind))}` : 'noch nichts'; };
      const card = Karriere.hasCard(c, id), rank = Karriere.place(c, 'oom', id);
      const champion = rec.titles.some(t => t.stage === 'wm');
      const status = champion ? 'Weltmeister' : rank && rank <= 16 ? 'Top 16' : card && rank && rank <= 64 ? 'Top 64' : card ? 'Tour-Card-Profi' : 'Amateur';
      const path = [['Tour Card', rec.card > 0], ['TV-Bühne', !!rec.onTv || rec.tv.length > 0], ['Erster Titel', rec.titles.length > 0], ['Top 16', !!rank && rank <= 16], ['Weltmeister', champion]];
      const style = CARD_STYLES.some(x => x[0] === mine?.card) ? mine.card : 'neon';
      const rows = [['Tour Card', card ? `bis Ende ${rec.card}` : 'keine'], ['Order of Merit', at('oom')], ['Pro Tour', at('pt')],
        ...(card ? [] : [['Challenge Tour', at('ct')]])];
      return `<section class="pcard pc-${style}">
        <div class="pc-top"><span>${status}</span><b>${esc(rec.own.nat)}</b></div>
        <div class="pc-art">${Trikots.svg(mine?.trikot)}<span class="ava" data-p="${rec.own.id}" data-name="${esc(rec.own.name)}"></span></div>
        <h3>${esc(rec.own.name)}</h3><small class="pc-nick">${rec.own.nick ? '„' + esc(rec.own.nick) + '“' : '&nbsp;'}</small>
        <div class="pc-fans">★ ${KarriereExtras.ensure(c, id).fans.toLocaleString('de-DE')} Fans</div>
        <div class="pc-stats">
          <div><b class="num">${rec.avg}</b><small>Average</small></div>
          <div><b class="num">${rank || '–'}</b><small>Rang</small></div>
          <div><b class="num">${rec.titles.length}</b><small>Titel</small></div>
          <div><b class="num">${pounds(rec.total)}</b><small>Preisgeld</small></div>
        </div>
        <ol class="pc-path" aria-label="Karriereweg">${path.map(([label, done]) => `<li class="${done ? 'done' : ''}">${label}</li>`).join('')}</ol>
        <table>${rows.map(([a, b]) => `<tr><td>${a}</td><td class="num">${b}</td></tr>`).join('')}</table>
        ${mine ? `<div class="pc-styles" role="group" aria-label="Kartenstil">${CARD_STYLES.map(([v, label]) => `<button type="button" class="pc-${v}" data-act="kstyle" data-style="${v}" data-own="${mine.id}" aria-label="Kartenstil ${label}" title="${label}" aria-pressed="${v === style}"></button>`).join('')}</div>` : ''}
      </section>`;
    }

    function joinBox() {
      if (c.humans.length > 1) return '';
      const others = settings.players.filter(p => p.id !== c.p['@'].own.id);
      if (!others.length) return '<section class="card kcard"><h3>Zweiter Spieler</h3><p class="mute">Lege unter „Mein Spieler“ einen zweiten Spieler an, dann kann er hier jederzeit einsteigen.</p></section>';
      return `<section class="card kcard"><h3>Zweiter Spieler</h3>
        <label>Wer steigt ein?<select id="f-kjoin">${ownOptions(others)}</select></label>
        <label>Average heute ${stepper('kAvg1', settings.setup.myAvg)}</label>
        <button type="button" class="btn ghost" data-act="kjoin">Dazuholen</button>
        <small class="mute">Beginnt als Amateur ohne Tour Card. Aus deiner Karriere wird eine gemeinsame.</small></section>`;
    }

    /* ---------- Reiter ---------- */
    function newsView() {
      const own = c.humans.flatMap(id => c.p[id].results.slice(0, 8).map(r => ({...r, who: c.p[id].own.name})))
        .sort((a, b) => b.year - a.year || b.date.localeCompare(a.date)).slice(0, 10);
      const mine = own.map(r => `<tr><td>${dateText(r.date)} ${r.year}</td><td>${esc(r.name)}</td>${c.humans.length > 1 ? `<td>${esc(r.who)}</td>` : ''}<td>${esc(r.text)}</td><td class="num">${r.prize ? pounds(r.prize) : ''}</td></tr>`).join('');
      const world = c.news.slice(0, 14).map(n => `<tr><td>${dateText(n.date)} ${n.year}</td><td>${esc(n.name)}</td><td>${esc(n.winner)}</td></tr>`).join('');
      return `<div class="kcols">
        <div><h4>Deine letzten Ergebnisse</h4>${mine ? `<table class="ktable">${mine}</table>` : '<p class="mute">Noch keine.</p>'}</div>
        <div><h4>Sieger in der Darts-Welt</h4>${world ? `<table class="ktable">${world}</table>` : '<p class="mute">Die Saison hat noch nicht begonnen.</p>'}</div></div>`;
    }

    function calendarView() {
      const done = new Map();
      for (const id of c.humans) for (const r of c.p[id].results.slice().reverse()) if (r.year === c.year)
        done.set(r.name, [done.get(r.name), (c.humans.length > 1 ? c.p[id].own.name + ': ' : '') + r.text].filter(Boolean).join(' · '));
      const winners = new Map(c.news.filter(n => n.year === c.year).map(n => [n.name, n.winner]));
      const rows = Karriere.CALENDAR.map((item, i) => item.type === 'qsend' ? '' :
        `<tr class="${i === c.pos ? 'me next' : i < c.pos ? 'past' : ''}"><td>${dateText(item.date)}</td><td>${esc(item.name)}</td><td>${esc(done.get(item.name) || '')}</td><td>${winners.has(item.name) ? '🏆 ' + esc(winners.get(item.name)) : ''}</td></tr>`).join('');
      return `<table class="ktable">${rows}</table>`;
    }

    function rankingView() {
      const kind = settings.setup.kRank;
      const list = Karriere.ranking(c, kind).filter(x => x.v > 0);
      const shown = list.map((x, i) => ({...x, n: i + 1})).filter(x => x.n <= 64 || Tour.isHuman(x.id));
      const rows = shown.map(x => `<tr class="${Tour.isHuman(x.id) ? 'me' : ''}${x.n === 64 && kind === 'oom' ? ' cut' : ''}"><td>${x.n}</td><td>${esc(nameOf(x.id))}</td><td>${Karriere.hasCard(c, x.id) ? 'Tour Card' : ''}</td><td class="num">${kind === 'ws' ? x.v : pounds(x.v)}</td></tr>`).join('');
      return `<div class="seg" data-field="kRank"><button type="button" data-v="oom">Order of Merit</button><button type="button" data-v="pt">Pro Tour</button><button type="button" data-v="ct">Challenge Tour</button><button type="button" data-v="ws">World Series</button></div>
        ${rows ? `<table class="ktable">${rows}</table>` : '<p class="mute">In dieser Saison noch ohne Einträge.</p>'}`;
    }

    function honoursView() {
      const titles = c.humans.map(id => `<div><h4>Titel von ${esc(c.p[id].own.name)}</h4>${c.p[id].titles.length
        ? `<table class="ktable">${c.p[id].titles.slice().reverse().map(x => `<tr><td>${x.year}</td><td>🏆 ${esc(x.name)}</td></tr>`).join('')}</table>`
        : '<p class="mute">Noch keiner.</p>'}</div>`).join('');
      const seasons = c.history.map(s => `<tr><td>${s.year}</td><td>Nr. 1: ${esc(nameOf(s.no1))}</td><td>${c.humans.filter(id => s.players[id]).map(id =>
        esc(`${c.p[id].own.name}: ${s.players[id].rank ? 'Platz ' + s.players[id].rank : 'ohne Platz'}, ${s.players[id].card ? 'mit Karte' : 'ohne Karte'}`)).join(' · ')}</td></tr>`).join('');
      return `<div class="kcols">${titles}</div>${seasons ? `<h4>Vergangene Saisons</h4><table class="ktable">${seasons}</table>` : ''}`;
    }

    /* ---------- Postfach, Woche, Ziele, Rivalen ---------- */
    const news = () => c.humans.reduce((n, id) => n + KarriereExtras.unread(c, id), 0);
    const owner = id => c.humans.length > 1 ? `<h4>${esc(c.p[id].own.name)}</h4>` : '';
    function taskLine(id) {
      const task = KarriereExtras.ensure(c, id).task;
      if (!task) return '';
      return `<p class="ktask${task.done ? ' done' : ''}"><span>${task.done ? '✔ Aufgabe erfüllt' : 'Matchaufgabe'}</span>${c.humans.length > 1 ? esc(c.p[id].own.name) + ': ' : ''}${esc(task.text)}</p>`;
    }

    function postView() {
      const mails = c.humans.flatMap(id => KarriereExtras.ensure(c, id).inbox.map(m => ({...m, owner: id})))
        .sort((a, b) => b.year - a.year || b.date.localeCompare(a.date) || b.id - a.id);
      const html = mails.map(m => {
        const ch = m.challenge;
        const action = !ch ? '' : ch.done ? `<b class="mail-res">${ch.won ? 'Gewonnen' : 'Verloren'}</b>`
          : `<button type="button" class="btn" data-act="kchallenge" data-id="${m.owner}" data-mail="${m.id}">Annehmen und spielen</button>`;
        return `<article class="mail${m.unread ? ' unread' : ''}"><header><b>${esc(m.title)}</b><small>${esc(m.from)} · ${dateText(m.date)} ${m.year}${c.humans.length > 1 ? ' · an ' + esc(c.p[m.owner].own.name) : ''}</small></header><p>${esc(m.text)}</p>${action}</article>`;
      }).join('');
      return html || '<p class="mute">Noch keine Post.</p>';
    }
    /* Gelesen ist, was du im Postfach gesehen hast */
    function markRead() {
      for (const id of c.humans) for (const m of KarriereExtras.ensure(c, id).inbox) m.unread = false;
      save();
    }

    function weekView() {
      return c.humans.map(id => {
        const x = KarriereExtras.ensure(c, id), t = x.training;
        if (!t) return owner(id) + '<p class="mute">Gerade steht kein Termin an.</p>';
        const drill = t.result === null
          ? `<div class="kdrill"><label>Dein Ergebnis<input id="f-ktr-${id}" type="number" inputmode="numeric" min="0" max="${t.max}"></label><button type="button" class="btn" data-act="ktrain" data-id="${id}">Eintragen</button></div>`
          : `<p class="kdone${t.ok ? ' ok' : ''}">${t.ok ? `✔ Geschafft mit ${t.result}. 25 neue Fans.` : `${t.result} erreicht, Ziel war ${t.target}. Trotzdem 5 neue Fans fürs Üben.`}</p>`;
        return `${owner(id)}<div class="kcols">
          <div class="kbox"><h4>Trainingswoche: ${esc(t.title)}</h4><p>${esc(t.text)}</p><p><b>Ziel: ${t.target}${t.kind === 'score' ? ' Punkte' : ' Treffer'}</b> · bringt 25 Fans</p>${drill}</div>
          <div class="kbox"><h4>Matchaufgabe</h4>${x.task ? `<p>${esc(x.task.text)}</p><p class="kdone${x.task.done ? ' ok' : ''}">${x.task.done ? '✔ Erfüllt' : 'Noch offen · bringt 40 Fans'}</p>` : ''}</div></div>`;
      }).join('');
    }

    function goalsView() {
      return c.humans.map(id => {
        const x = KarriereExtras.ensure(c, id), rank = Karriere.place(c, 'oom', id);
        const goals = x.goals.map(g => {
          const share = Math.min(1, g.have / g.n);
          const stand = g.done ? '✔ geschafft' : g.kind === 'wins' ? `${g.have} von ${g.n}` : g.kind === 'rank' ? (rank ? 'zurzeit Platz ' + rank : 'noch ohne Platz') : 'offen';
          return `<li class="${g.done ? 'done' : ''}"><div><b>${esc(g.text)}</b><small>${stand} · ${g.reward} Fans</small></div><i><i style="width:${Math.round(share * 100)}%"></i></i></li>`;
        }).join('');
        return `${owner(id)}<p class="kfans"><b class="num">${x.fans.toLocaleString('de-DE')}</b> Fans</p><ul class="kgoals">${goals}</ul>`;
      }).join('');
    }

    function rivalsView() {
      return c.humans.map(id => {
        const rows = KarriereExtras.rivals(c, id).slice(0, 40).map(r => `<tr class="${r.rival ? 'me' : ''}"><td>${esc(r.name)}${r.rival ? ' <span class="rtag">Rivale</span>' : ''}</td><td class="num">${r.w}:${r.l}</td><td>${r.last ? `${r.last.won ? 'Sieg' : 'Niederlage'} ${r.last.score} · ${esc(r.last.event)} ${r.last.year}` : ''}</td></tr>`).join('');
        return `${owner(id)}${rows ? `<table class="ktable"><tr><th>Gegner</th><th>Siege : Niederlagen</th><th>Zuletzt</th></tr>${rows}</table>` : '<p class="mute">Noch keine Gegner. Deine Bilanz füllt sich mit jedem Match.</p>'}
          <p class="mute">Zum Rivalen wird, wer dir dreimal begegnet oder nach einem knappen Duell ein zweites Mal.</p>`;
      }).join('');
    }

    function train(b) {
      const input = $('#f-ktr-' + CSS.escape(b.dataset.id));
      if (input.value === '') return input.focus();
      KarriereExtras.train(c, b.dataset.id, Number(input.value));
      save();
      app.go('career');
    }

    function acceptChallenge(b) {
      const h = b.dataset.id, mail = KarriereExtras.ensure(c, h).inbox.find(m => m.id === Number(b.dataset.mail));
      if (!mail?.challenge || mail.challenge.done) return;
      const me = c.p[h], key = mail.challenge.key, foe = Players.get(key);
      const offset = c.p[key]?.off ?? foe?.offset ?? 0;
      app.startMatch({start: 501, sets: 1, legs: 2, stage: 'quick', trackDoubles: c.dbl, title: 'Herausforderung', starter: Math.round(Math.random()),
        challenge: {me: h, mail: mail.id, key},
        players: [{type: 'human', name: me.own.name, pid: me.own.id, nick: me.own.nick, nat: me.own.nat},
          {type: 'computer', name: mail.challenge.name, pid: key, nick: foe?.nick || '', nat: foe?.code || c.p[key]?.nat, avg: Players.average({offset}, me.avg)}]});
    }

    /* Vor dem Wiederholen: die Niederlage aus der Rivalen-Bilanz streichen */
    function forget(t, match) {
      for (const h of match.p.filter(Tour.isHuman)) {
        const foe = match.p.find(id => id !== h), e = Tour.entrant(t, foe);
        if (c?.p[h] && !e.members) KarriereExtras.unrecord(c, h, {pid: Tour.isHuman(foe) ? foe : e.pid || foe, name: e.name}, match.score);
      }
    }

    /* ---------- Ergebnisse aus gespielten Matches ---------- */
    function played(m) {
      const r = c && Erfolge.matchRecord(m.cfg, m.visits);
      if (!r) return;
      for (const h of c.humans) {
        const p = r.people.find(x => x.pid === c.p[h].own.id);
        if (!p) continue;
        const other = m.cfg.players[1 - p.side];
        const mate = other.type === 'human' && c.humans.find(x => c.p[x].own.id === other.pid);
        KarriereExtras.match(c, {id: h, opp: other.members ? null : {pid: mate || other.pid, name: other.name},
          won: r.winner === p.side, score: [r.score[p.side], r.score[1 - p.side]], avg: p.darts ? p.points / p.darts * 3 : 0,
          highVisit: p.highVisit, highFinish: p.highFinish, s180: p.s180, s140: p.s140, event: (m.cfg.title || '').split(' · ')[0]});
      }
      save();
    }

    function challengeDone(match) {
      const ch = match.cfg.challenge, r = c && Erfolge.matchRecord(match.cfg, match.visits);
      if (!r || !c.p[ch.me]) return;
      KarriereExtras.answerChallenge(c, ch.me, ch.mail, {pid: ch.key, name: match.cfg.players[1].name}, r.winner === 0, r.score);
      save();
    }

    /** Text für die Paarung vor dem Match: Bilanz gegen diesen Gegner */
    function balance(humanId, foeId, foe) {
      if (!c?.p[humanId] || foe.members) return '';
      const h = KarriereExtras.h2h(c, humanId, Tour.isHuman(foeId) ? foeId : foe.pid || foe.name);
      return h ? `Bilanz ${h.w}:${h.l}${KarriereExtras.isRival(h) ? ' · RIVALE' : ''}` : 'erstes Duell';
    }

    /* ---------- Reiter unter dem nächsten Termin ---------- */
    const TABS = {news: ['News', newsView], calendar: ['Kalender', calendarView], ranking: ['Ranglisten', rankingView], honours: ['Erfolge', honoursView]};
    function renderPanel() {
      const tab = TABS[settings.setup.kTab] ? settings.setup.kTab : 'news';
      $('#k-panel').innerHTML = TABS[tab][1]();
      app.syncSegments();
      $$('[data-field="kTab"] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab));
    }

    /* ---------- Menü oben rechts ---------- */
    const PAGES = {post: ['Postfach', postView], week: ['Diese Woche', weekView], goals: ['Ziele & Fans', goalsView],
      rivals: ['Rivalen', rivalsView], room: ['Dartzimmer', () => zimmer.html()]};
    /* kurzer Stand hinter jedem Menüpunkt */
    function hint(key) {
      const each = fn => c.humans.map(id => KarriereExtras.ensure(c, id)).reduce((n, x) => n + fn(x), 0);
      if (key === 'post') return news() ? `${news()} neu` : '';
      if (key === 'week') return each(x => x.training && x.training.result === null ? 1 : 0) ? 'Training offen' : '';
      if (key === 'goals') return each(x => x.fans).toLocaleString('de-DE') + ' Fans';
      if (key === 'rivals') { const n = c.humans.reduce((sum, id) => sum + KarriereExtras.rivals(c, id).filter(r => r.rival).length, 0); return n ? String(n) : ''; }
      const cups = c.humans.reduce((sum, id) => sum + c.p[id].titles.length, 0);
      return cups ? `${cups} ${cups === 1 ? 'Pokal' : 'Pokale'}` : '';
    }
    function renderHeader() {
      const open = !!c && !c.review;
      const [first, ...rest] = (view ? PAGES[view][0] : 'Meine Karriere').split(' ');
      $('#k-title').innerHTML = rest.length ? `${esc(first)} <em>${esc(rest.join(' '))}</em>` : esc(first);
      $('#k-back').dataset.act = view ? 'career' : 'home';
      $('#k-date').textContent = c ? `Saison ${c.year}` : '';
      $('#k-menubox').hidden = !open;
      openMenu(false);
      if (!open) return;
      $('#k-badge').textContent = news();
      $('#k-badge').hidden = !news();
      $('#k-menu').innerHTML = Object.entries(PAGES).map(([key, [label]]) =>
        `<button type="button" data-act="kview" data-view="${key}" class="${key === view ? 'on' : ''}"><span>${label}</span><small>${hint(key)}</small></button>`).join('');
    }
    function openMenu(on) {
      $('#k-menu').hidden = !on;
      $('#k-menubtn').setAttribute('aria-expanded', on);
    }
    document.addEventListener('click', e => { if (!e.target.closest('#k-menubox')) openMenu(false); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') openMenu(false); });

    function renderPage() {
      $('#k-body').innerHTML = view === 'room' ? PAGES.room[1]() : `<section class="card kpage"><div id="k-page">${PAGES[view][1]()}</div></section>`;
      app.paintPhotos();
      if (view === 'post') {
        markRead();
        $('#k-badge').hidden = true;
        $('#k-menu [data-view="post"] small').textContent = '';
      }
    }

    /* ---------- Saisonübersicht ---------- */
    function renderReview() {
      const s = c.review;
      const cards = c.humans.filter(id => s.players[id]).map(id => {
        const p = s.players[id];
        const card = p.card ? (p.had ? 'Du behältst deine Tour Card.' : 'Du hast dir eine Tour Card geholt!') : (p.had ? 'Die Tour Card ist weg. Im Januar geht es über die Q-School zurück.' : 'Noch ohne Tour Card.');
        return `<div class="kp"><div><b>${esc(c.p[id].own.name)}</b><small>Order of Merit: ${p.rank ? 'Platz ' + p.rank + ' · ' + pounds(p.earned) : 'ohne Preisgeld'}${p.ct ? ' · Challenge Tour Platz ' + p.ct : ''}</small><small>${card}</small></div></div>`;
      }).join('');
      $('#k-body').innerHTML = `<section class="knext wall stage-wm">${Hallen.svg('wm')}<small>Saison ${s.year} ist vorbei</small>
        <h2>Nummer 1 der Welt: ${esc(nameOf(s.no1))}</h2>${cards}
        <p>Die Spielstärken haben sich verschoben, ein paar Spieler hören auf, neue Talente kommen dazu.</p>
        <div class="kbtns"><button type="button" class="btn" data-act="kseason">Saison ${c.year} beginnen</button></div></section>`;
    }

    /* Name, Spitzname und Nation folgen „Mein Spieler“ */
    function follow() {
      let changed = false;
      for (const h of c.humans) {
        const own = c.p[h].own, p = settings.players.find(x => x.id === own.id);
        if (!p || (p.name === own.name && p.nick === own.nick && p.nat === own.nat)) continue;
        Object.assign(own, {name: p.name, nick: p.nick, nat: p.nat});
        c.p[h].nat = p.nat;
        changed = true;
      }
      if (changed) save();
    }

    function render() {
      if (c) follow();
      app.settle();
      if (c) { KarriereExtras.sync(c); save(); }
      if (!c || c.review) view = null;
      renderHeader();
      if (!c) return renderStart();
      if (c.review) return renderReview();
      if (view) return renderPage();
      $('#k-body').innerHTML = `<div class="khub">
        <div class="kmain">${rescueCard()}${nextCard()}
          <section class="card kpanel"><div class="seg" data-field="kTab">${Object.entries(TABS).map(([v, [label]]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div><div id="k-panel"></div></section></div>
        <aside class="kside">${c.humans.map(playerCard).join('')}${joinBox()}
          <button type="button" class="link" data-act="kdelete">Karriere löschen</button></aside></div>`;
      renderPanel();
    }

    function join() {
      const own = settings.players.find(p => p.id === $('#f-kjoin').value);
      Karriere.join(c, own, app.limit('kAvg1', $('#f-kAvg1').value));
      save();
      app.go('career');
    }

    async function remove() {
      if (!await app.confirmDialog('Karriere löschen?', 'Alle Saisons, Titel und Ranglisten dieser Karriere sind danach weg.', 'Löschen')) return;
      c = null;
      app.removeMatches(m => m.cfg.tour?.career);
      store('darts.karriere', null);
      app.go('career');
    }

    function summary() {
      if (!c) return 'Von der Q-School bis zum Weltmeister: Tour Card, Ranglisten, Qualifikationen.';
      if (c.review) return `Saison ${c.review.year} ist vorbei. Die Übersicht wartet.`;
      return `Saison ${c.year} · Nächster Termin: ${Karriere.now(c).item.name}`;
    }

    function changeLength() {
      const onTour = $('.screen.on')?.id === 'tour';
      if (run()) {
        Karriere.setLength(c, settings.setup.kLength);
        // eine geöffnete Partie ohne Wurf beginnt im neuen Format
        app.removeMatches(m => m.cfg.tour?.career && !m.visits.length);
        save();
      }
      if (onTour) app.openTour();
      else app.go('career');
    }

    function segment(field) {
      if (!c || c.review) return;
      if ((field === 'kTab' || field === 'kRank') && !view) renderPanel();
      if (field === 'kLength') changeLength();
    }

    /* Kartenstil gehört zum eigenen Spieler */
    function cardStyle(b) {
      const own = settings.players.find(p => p.id === b.dataset.own);
      if (!own) return;
      own.card = b.dataset.style;
      saveSettings();
      // nur die Karte umfärben, damit die Seite nicht nach oben springt
      const card = b.closest('.pcard');
      card.className = 'pcard pc-' + own.card;
      card.querySelectorAll('.pc-styles button').forEach(x => x.setAttribute('aria-pressed', x === b));
    }

    /** true, wenn der Klick zur Karriere gehörte */
    function click(b, act) {
      const actions = {career: () => { view = null; app.go('career'); }, kstart: start, kplay: play, kskip: skip, kfast: fast, knext: next,
        kopen: app.openTour, krescue: rescue, kmenu: () => openMenu($('#k-menu').hidden), kjoin: join, kdelete: remove, kseason: () => { Karriere.nextSeason(c); save(); app.go('career'); }};
      if (act === 'kstyle') { cardStyle(b); return true; }
      if (act === 'kview') { view = b.dataset.view; app.go('career'); return true; }
      if (act === 'kroom') { zimmer.pick(b); return true; }
      if (act === 'ktrain') { train(b); return true; }
      if (act === 'kchallenge') { acceptChallenge(b); return true; }
      if (!actions[act]) return false;
      actions[act]();
      return true;
    }

    const zimmer = KarriereZimmer({$, esc, settings, saveSettings, data: () => c, boardSvg: app.boardSvg, render});

    const setAverage = (id, avg) => { c.p[id].avg = avg; save(); };
    /* Der Abgleich hat den Spielstand ausgetauscht */
    function reload() {
      c = load('darts.karriere', null);
      if (c) Karriere.load(c);
      view = null;
    }

    return {reload, render, run, save, click, summary, lengthSeg, setAverage, forget, segment, played, challengeDone, balance, data: () => c, hasCard: id => !!c && Karriere.hasCard(c, id),
      has: ownId => !!c && c.humans.some(h => c.p[h].own.id === ownId)};
  };
})(this);
