/* Seite „Statistiken“: alles aus Matches und Training, je Spieler, nach Modus und Spiel filterbar. */
(function (root) {
  'use strict';

  root.StatistikUI = function (app) {
    const {$, esc, de, load, settings, saveSettings} = app;
    const pct = (part, whole) => whole ? Math.round(part / whole * 100) + ' %' : '–';
    const num = n => n.toLocaleString('de-DE');
    const day = t => new Date(t).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: '2-digit'});

    const KINDS = [['alle', 'Alle'], ['quick', 'Schnellmatch'], ['tour', 'Turniere'], ['career', 'Karriere'], ['training', 'Training']];
    const X01 = [['501', '501'], ['301', '301'], ['101', '101']];
    const DRILLS = () => Object.entries(Training.GAMES).map(([id, g]) => [id, g.name]);
    const gamesFor = kind => [['alle', 'Alle Spiele'], ...(kind === 'training' ? DRILLS() : kind === 'alle' ? [...X01, ...DRILLS()] : X01)];

    const who = () => settings.players.find(p => p.id === settings.setup.sWho) || app.active();
    const seg = (field, options) => `<div class="seg wrap" data-field="${field}">${options.map(([v, label]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div>`;
    const tiles = list => `<div class="tiles">${list.map(([label, value]) => `<div><small>${label}</small><b class="num">${value}</b></div>`).join('')}</div>`;
    const card = (title, body) => `<section class="card pad"><h3>${title}</h3>${body}</section>`;
    const table = (head, rows) => `<div class="scroll"><table class="ktable"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows}</table></div>`;

    /* ---------- Verlauf ---------- */
    function chart(games) {
      const list = games.filter(g => g.avg !== null).slice(-30);
      if (list.length < 2) return '<p class="mute">Der Verlauf erscheint ab dem zweiten Spiel.</p>';
      const W = 1000, H = 220, L = 46, R = 16, T = 14, B = 28;
      const values = list.map(g => g.avg);
      const lo = Math.max(0, Math.floor((Math.min(...values) - 4) / 10) * 10), hi = Math.ceil((Math.max(...values) + 4) / 10) * 10;
      const x = i => L + i * (W - L - R) / (list.length - 1), y = v => T + (hi - v) * (H - T - B) / (hi - lo);
      const step = hi - lo > 50 ? 20 : 10;
      let grid = '';
      for (let v = lo; v <= hi; v += step) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid-line"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
      const line = list.map((g, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(g.avg).toFixed(1)}`).join('');
      const dots = list.map((g, i) => `<g class="pt"><circle class="hit" cx="${x(i)}" cy="${y(g.avg)}" r="14"/><circle class="dot" cx="${x(i)}" cy="${y(g.avg)}" r="5"/>
        <title>${day(g.date)} ${esc(label(g))}: ${de(g.avg)}</title></g>`).join('');
      return `<svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average der letzten ${list.length} Spiele">${grid}
        <text x="${L}" y="${H - 6}">${day(list[0].date)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${day(list[list.length - 1].date)}</text>
        <path class="line" d="${line}"/>${dots}</svg>`;
    }

    const label = g => g.kind === 'training' ? 'Training: ' + g.title : g.title || 'Schnellmatch ' + g.start;

    /* ---------- Wo stecken die Darts? ---------- */
    function heatBoard(f, total) {
      const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return (r * Math.cos(a)).toFixed(1) + ' ' + (r * Math.sin(a)).toFixed(1); };
      const max = Math.max(1, ...Object.entries(f).filter(([k]) => k !== '0').map(([, n]) => n));
      const fill = n => n ? `style="fill:var(--accent)" fill-opacity="${(.15 + .85 * n / max).toFixed(2)}"` : 'style="fill:var(--soft)"';
      const tip = key => `<title>${key}: ${f[key] || 0} (${pct(f[key] || 0, total)})</title>`;
      const ring = (key, r1, r2, a1, a2) => `<path ${fill(f[key])} d="M${pt(r2, a1)}A${r2} ${r2} 0 0 1 ${pt(r2, a2)}L${pt(r1, a2)}A${r1} ${r1} 0 0 0 ${pt(r1, a1)}Z">${tip(key)}</path>`;
      let s = '';
      Engine.ORDER.forEach((n, i) => {
        const a1 = i * 18 - 9, a2 = i * 18 + 9;
        s += ring(String(n), 26, 88, a1, a2) + ring('T' + n, 88, 116, a1, a2) + ring(String(n), 116, 150, a1, a2) + ring('D' + n, 150, 178, a1, a2);
        const [x, y] = pt(198, i * 18).split(' ');
        s += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${n}</text>`;
      });
      s += `<circle r="26" ${fill(f['25'])}>${tip('25')}</circle><circle r="12" ${fill(f.Bull)}>${tip('Bull')}</circle>`;
      return `<svg class="heat" viewBox="-214 -214 428 428" role="img" aria-label="Scheibe mit deinen Treffern: je kräftiger, desto öfter">${s}</svg>`;
    }

    function dartPart(s) {
      if (!s.dd && !Object.keys(s.db).length) return card('Deine Darts',
        '<p class="mute">Noch keine einzeln erfassten Darts. Stell unter „Einstellungen“ die Eingabe auf <b>Jeden Dart</b>, dann siehst du hier, welche Felder du triffst.</p>');
      const sum = (map, keys) => keys.reduce((n, k) => n + (map[k] || 0), 0);
      const around = n => [String(n), 'D' + n, 'T' + n];
      const triples = Object.entries(s.f).filter(([k]) => k[0] === 'T').reduce((n, [, v]) => n + v, 0);
      let out = '';
      if (s.dd) {
        const top = Object.entries(s.f).sort((a, b) => b[1] - a[1]).slice(0, 10);
        out += tiles([['Darts einzeln erfasst', num(s.dd)], ['20 beim Punkten', pct(sum(s.sf, around(20)), s.sc)], ['Triple 20 beim Punkten', pct(sum(s.sf, ['T20']), s.sc)],
          ['1 oder 5 statt 20', pct(sum(s.sf, [...around(1), ...around(5)]), s.sc)], ['Triple insgesamt', pct(triples, s.dd)], ['Neben der Scheibe', pct(s.f['0'] || 0, s.dd)]]);
        out += `<p class="mute">„Beim Punkten“ heißt: Darts, solange noch kein Finish möglich war (Rest über 170).</p>
          <div class="heatrow">${heatBoard(s.f, s.dd)}<div><h4>Häufigste Felder</h4><ul class="bars">${top.map(([k, n]) =>
            `<li><span>${k === '0' ? 'Daneben' : k}</span><i><i style="width:${Math.round(n / top[0][1] * 100)}%"></i></i><b class="num">${n} · ${pct(n, s.dd)}</b></li>`).join('')}</ul></div></div>`;
      }
      const doubles = Object.entries(s.db).sort((a, b) => b[1][0] - a[1][0]);
      if (doubles.length) out += `<h4>Doppel</h4>${table(['Feld', 'Würfe', 'Treffer', 'Quote'],
        doubles.map(([k, [tries, hits]]) => `<tr><td>${k}</td><td class="num">${tries}</td><td class="num">${hits}</td><td class="num">${pct(hits, tries)}</td></tr>`).join(''))}`;
      return card('Deine Darts', out);
    }

    /* ---------- Bestwerte im Training ---------- */
    function bests(id) {
      const history = load('darts.training', {}).history || [];
      const rows = Object.entries(Training.GAMES).map(([game, g]) => {
        const list = history.filter(h => h.who === id && h.game === game);
        const best = [...new Set(list.map(h => h.key))].map(key => {
          const v = Training.best(history, id, key);
          if (v === null) return '';
          const [, a, b] = key.split(':');
          if (game === 'checkout') return `${v}/10 (${a}, ${b} Darts)`;
          if (game === 'clock') return `${v} Darts (${{single: 'ganze Zahl', double: 'Doppel', triple: 'Triple'}[a]})`;
          return game === 'g121' ? `${v} (ab ${b || 121})` : game === 'race' ? `${v} Aufnahmen bis 60` : `${v} Punkte`;
        }).filter(Boolean).join(' · ');
        return `<tr><td>${g.name}</td><td class="num">${list.length}</td><td>${best || '–'}</td></tr>`;
      }).join('');
      return card('Bestwerte im Training', table(['Spiel', 'Ergebnisse', 'Bestwerte'], rows));
    }

    function render() {
      const id = who().id, set = settings.setup, history = app.history();
      const kind = KINDS.some(k => k[0] === set.sKind) ? set.sKind : 'alle';
      const options = gamesFor(kind), game = options.some(o => o[0] === set.sGame) ? set.sGame : 'alle';
      const s = Erfolge.stats(history, id, kind, game);

      const byGame = gamesFor(kind).slice(1).map(([key, name]) => [name, Erfolge.stats(history, id, kind, key)]).filter(([, x]) => x.games.length)
        .map(([name, x]) => `<tr><td>${name}</td><td class="num">${x.games.length}</td><td class="num">${num(x.thrown)}</td><td class="num">${de(x.avg)}</td><td class="num">${x.highVisit || '–'}</td><td class="num">${x.highFinish || '–'}</td></tr>`).join('');
      const rows = s.games.slice(-20).reverse().map(g => `<tr><td>${day(g.date)}</td><td>${esc(label(g))}</td><td>${esc(g.opponent) || '–'}</td>
        <td class="num">${g.kind === 'training' ? 'Training' : g.won === null ? 'nicht beendet' : `${g.won ? '✔ Sieg' : '✘ Niederlage'} ${g.score}`}</td><td class="num">${g.thrown}</td><td class="num">${de(g.avg)}</td></tr>`).join('');

      $('#s-body').innerHTML = `
        <div class="hbar">${seg('sKind', KINDS)}<label class="trwho">Spieler<select id="f-stwho">${settings.players.map(p => `<option value="${p.id}"${p.id === id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
        ${seg('sGame', options)}
        <div class="stathead">
          <section class="card bigavg"><small>Dein Average</small><b class="num">${de(s.avg)}</b><span>First 9: ${de(s.first9)}</span></section>
          ${tiles([['Darts geworfen', num(s.thrown)], ['Matches', s.matches], ['Siege', s.matches ? `${s.wins} · ${pct(s.wins, s.matches)}` : '–'], ['Trainings', s.trainings],
            ['Checkout', s.doubles ? `${pct(s.coHit, s.doubles)} (${s.coHit}/${s.doubles})` : '–'], ['Höchstes Finish', s.highFinish || '–'],
            ['Höchste Aufnahme', s.highVisit || '–'], ['Bestes Leg (501)', s.bestLeg ? s.bestLeg + ' Darts' : '–'],
            ['180er', s.s180], ['140+', s.s140], ['100+', s.s100], ['60+', s.s60]])}
        </div>
        ${byGame ? card('Nach Spiel', table(['Spiel', 'Gespielt', 'Darts', 'Average', 'Höchste Aufnahme', 'Höchstes Finish'], byGame)) : ''}
        ${card('Average der letzten Spiele', chart(s.games))}
        ${dartPart(s)}
        ${card('Letzte Spiele', rows ? table(['Datum', 'Spiel', 'Gegner', 'Ergebnis', 'Darts', 'Average'], rows) : '<p class="mute">Noch nichts gespielt.</p>')}
        ${kind === 'alle' || kind === 'training' ? bests(id) : ''}`;
      app.syncSegments();
      // Filter, die es hier nicht gibt, zeigen „Alle“
      for (const [field, value] of [['sKind', kind], ['sGame', game]])
        $('#s-body').querySelectorAll(`[data-field="${field}"] button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === value));
    }

    $('#stats').addEventListener('change', e => {
      if (e.target.id !== 'f-stwho') return;
      settings.setup.sWho = e.target.value;
      saveSettings();
      render();
    });

    return {render, segment: () => render()};
  };
})(this);
