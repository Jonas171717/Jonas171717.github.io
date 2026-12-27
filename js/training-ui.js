/* Oberfläche des Trainings: Auswahl der Spiele und die Spielseite mit Scheibe. */
(function (root) {
  'use strict';

  root.TrainingUI = function (app) {
    const {$, esc, load, store, settings, saveSettings, say} = app;
    const data = Object.assign({run: {}, history: []}, load('darts.training', {}));
    const save = () => store('darts.training', data);
    let open = null;                  // Spiel, das gerade angezeigt wird
    let note = '';                    // Meldung über der Scheibe
    let error = '';
    let entry = [];                   // einzeln eingegebene Darts der laufenden Aufnahme

    const setup = settings.setup;
    const who = () => settings.players.find(p => p.id === setup.trWho) || app.active();
    const runKey = game => who().id + ':' + game;
    const session = () => data.run[runKey(open)];
    const others = () => settings.players.filter(p => p.id !== who().id);
    const rivalId = () => others().some(p => p.id === setup.trRival) ? setup.trRival : setup.trRival === 'gast' ? '' : others()[0]?.id || '';
    const optionsFor = game => ({checkout: {range: setup.trRange, darts: setup.trDarts}, g121: {start: setup.trStart, fail: setup.trFail},
      race: {foe: setup.trFoe, rival: setup.trFoe === 'human' ? rivalId() : '', bot: setup.trBot}, clock: {ring: setup.trRing}, bobs: {}})[game];
    const nameOf = (s, side) => !side ? settings.players.find(p => p.id === s.who)?.name || 'Du'
      : s.opts.foe === 'bot' ? 'Computer' : settings.players.find(p => p.id === s.opts.rival)?.name || 'Gast';
    const botTurn = s => s && Training.GAMES[s.game].input === 'check' && s.opts.foe === 'bot' && Training.replay(s).turn === 1 && !Training.replay(s).done;
    let timer = null;                 // der Computer wirft mit kurzer Pause
    const RING = {single: 'ganze Zahl', double: 'nur Doppel', triple: 'nur Triple'};
    const describe = (game, o) => game === 'checkout' ? `Finishes ${o.range.replace('-', ' bis ')} · ${o.darts} Darts`
      : game === 'g121' ? `ab ${o.start || 121} · 9 Darts · nach Fehlversuch ${o.fail === 'bleibt' ? 'bleibt die Zahl' : 'eins zurück'}`
      : game === 'race' ? `von 40 bis 60 · 3 Darts${o.foe === 'bot' ? ` · gegen Computer (Ø ${o.bot})` : o.foe === 'human' ? ' · zu zweit' : ''}`
      : game === 'clock' ? `1 bis ${o.ring === 'triple' ? '20' : '20 und Bull'} · ${RING[o.ring]}` : 'D1 bis D20 und Bull';
    const amount = (key, v) => v === null ? '–' : key.startsWith('checkout') ? `${v} von ${Training.TASKS}`
      : key.startsWith('clock') ? `${v} Darts` : key.startsWith('g121') ? `${v}` : key === 'race' ? `${v} Aufnahmen` : `${v} Punkte`;
    const bestText = (game, opts) => { const key = Training.keyOf(game, opts); return amount(key, Training.best(data.history, who().id, key)); };

    /* ---------- Auswahl ---------- */
    const seg = (field, options) => `<div class="seg" data-field="${field}">${options.map(([v, label]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div>`;
    const OPTIONS = {
      checkout: () => seg('trRange', Object.keys(Training.RANGES).map(r => [r, r.replace('-', '–')])) + seg('trDarts', [['3', '3 Darts'], ['6', '6 Darts'], ['9', '9 Darts']]),
      race: () => seg('trFoe', [['solo', 'allein'], ['human', 'zu zweit'], ['bot', 'Computer']])
        + (setup.trFoe === 'bot' ? seg('trBot', [30, 40, 50, 60, 75].map(n => [String(n), 'Ø ' + n]))
          : setup.trFoe === 'human' ? `<label class="trwho">Gegen<select id="f-trrival">${others().map(p => `<option value="${p.id}"${p.id === rivalId() ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="gast"${rivalId() ? '' : ' selected'}>Gast</option></select></label>` : ''),
      g121: () => seg('trStart', [['121', 'ab 121'], ['81', 'ab 81']]) + '<small class="mute">Nach einem Fehlversuch</small>' + seg('trFail', [['bleibt', 'gleiche Zahl'], ['zurueck', 'eins zurück']]),
      clock: () => seg('trRing', [['single', 'ganze Zahl'], ['double', 'nur Doppel'], ['triple', 'nur Triple']]),
      bobs: () => ''
    };

    function renderMenu() {
      const cards = Object.entries(Training.GAMES).map(([id, g]) => {
        const s = data.run[runKey(id)], going = s && s.inputs.length && !Training.replay(s).done;
        return `<section class="card tcard"><h2>${g.name}</h2><p class="mute">${g.about}</p>${OPTIONS[id]()}
          <div class="row-end"><b>Bestwert: ${bestText(id, optionsFor(id))}</b></div>
          <div class="kbtns">${going ? `<button type="button" class="btn" data-train="${id}">Weiterspielen</button><button type="button" class="btn ghost" data-new="${id}">Neu</button>`
            : `<button type="button" class="btn" data-new="${id}">Starten</button>`}</div></section>`;
      }).join('');
      const rows = data.history.filter(h => h.who === who().id).sort((a, b) => b.date - a.date).slice(0, 8).map(h => {
        const [, a, b] = h.key.split(':');
        const opts = h.game === 'checkout' ? {range: a, darts: b} : h.game === 'g121' ? {fail: a, start: b} : {ring: a};
        return `<tr><td>${new Date(h.date).toLocaleDateString('de-DE')}</td><td>${Training.GAMES[h.game].name}</td><td>${describe(h.game, opts)}</td><td>${esc(h.text)}</td></tr>`;
      }).join('');
      $('#tr-body').innerHTML = `<label class="trwho">Wer trainiert?<select id="f-trwho">${settings.players.map(p => `<option value="${p.id}"${p.id === who().id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <div class="tgrid">${cards}</div>
        <section class="card tlog"><h3>Letzte Ergebnisse</h3>${rows ? `<table class="ktable">${rows}</table>` : '<p class="mute">Noch keine. Jedes fertige Spiel steht danach hier.</p>'}</section>`;
    }

    /* ---------- Spielseite ---------- */
    /* Welche Felder auf der Scheibe leuchten */
    function markOf(t) {
      if (t === 'Bull') return {ring: 'DB'};
      if (t === '25') return {ring: 'B'};
      const ring = t[0] === 'D' || t[0] === 'T' ? t[0] : 'S';
      return {n: Number(ring === 'S' ? t : t.slice(1)), ring};
    }
    function marks(s, st) {
      if (st.done) return [];
      if (s.game === 'clock') {
        const ring = {single: 'A', double: 'D', triple: 'T'}[s.opts.ring];
        return st.target === Training.BULL ? [{ring: s.opts.ring === 'double' ? 'DB' : 'B'}] : [{n: st.target, ring}];
      }
      if (s.game === 'bobs') return [st.target === Training.BULL ? {ring: 'DB'} : {n: st.target, ring: 'D'}];
      const route = setup.trRoute && Engine.checkout(st.rest);
      return route ? route.map((t, i) => ({...markOf(t), faint: i > 0})) : [];
    }

    function view(s, st) {
      const target = st.target === Training.BULL ? 'Bull' : st.target;
      const bestNow = bestText(s.game, s.opts);
      if (s.game === 'checkout') {
        const ok = st.results.filter(r => r.ok).length;
        return {big: st.done ? `${ok}/${Training.TASKS}` : st.rest, label: st.done ? 'gecheckt' : `Finish ${s.tasks[st.i]}`,
          chips: st.done ? [] : [`Aufgabe ${st.i + 1} von ${Training.TASKS}`, `Noch ${st.dartsLeft} Darts`],
          boxes: [['Gecheckt', ok], ['Verpasst', st.results.length - ok], ['Bestwert', bestNow]]};
      }
      if (s.game === 'race') {
        const solo = s.opts.foe === 'solo';
        return {big: st.done ? (solo ? Training.GOAL : 'Sieg') : st.rest,
          label: st.done ? (solo ? 'geschafft' : `für ${esc(nameOf(s, st.winner))}`) : solo ? 'Checke die' : `${esc(nameOf(s, st.turn))} checkt`,
          chips: solo ? [`Ziel ${Training.GOAL}`] : st.nums.map((n, i) => `${esc(nameOf(s, i))}: ${n}`),
          boxes: [['Aufnahmen', st.visits[0]], ['Gecheckt', st.hits[0]], ['Bestwert', bestNow]]};
      }
      if (s.game === 'g121') {
        const ok = st.results.filter(r => r.ok).length;
        return {big: st.rest, label: `Ziel ${st.target}`, chips: [`Noch ${st.dartsLeft} Darts`],
          boxes: [['Versuche', st.results.length], ['Geschafft', ok], ['Bestwert', bestNow]]};
      }
      if (s.game === 'clock')
        return {big: st.done ? st.darts : (s.opts.ring === 'single' || st.target === Training.BULL ? '' : s.opts.ring[0].toUpperCase()) + target,
          label: st.done ? 'Darts gebraucht' : 'Triff jetzt', chips: st.done ? [] : [`Feld ${st.i + 1} von ${st.targets.length}`],
          hint: st.done ? '' : RING[s.opts.ring],
          boxes: [['Darts', st.darts], ['Noch offen', st.targets.length - st.i], ['Bestwert', bestNow]]};
      return {big: st.done ? (st.failed ? 'Aus' : st.score) : (st.target === Training.BULL ? 'Bull' : 'D' + target),
        label: st.done ? (st.failed ? 'unter null gerutscht' : 'Punkte am Ende') : `Punktestand ${st.score}`,
        chips: st.done ? [] : [`Runde ${st.i + 1} von 21`], hint: st.done ? '' : `Treffer +${st.value} · kein Treffer −${st.value}`,
        boxes: [['Punkte', st.score], ['Doppelquote', st.thrown ? Math.round(st.hits / st.thrown * 100) + ' %' : '–'], ['Bestwert', bestNow]]};
    }

    /* ---------- Dart für Dart ---------- */
    function addDart(label) {
      const st = Training.replay(session());
      if (st.done) return true;
      error = '';
      entry.push(label);
      const v = Engine.visitFromDarts(st.rest, entry);
      // neun Darts beim 121 bzw. 3, 6 oder 9 beim Checkout-Trainer: immer volle Aufnahmen
      if (!v.complete) { render(); return false; }
      entry = [];
      add({score: v.score, darts: v.darts, dbl: v.dbl, d: v.d, ...(v.bust ? {bust: true} : {})});
      return true;
    }
    function popDart() {
      entry.pop();
      render();
    }
    function typed({labels, error: wrong}) {
      if (wrong) { error = wrong; return render(); }
      for (const label of labels) if (addDart(label)) break;
    }

    /* Einsprechen: was wird im Training gerade gebraucht, und was kam an */
    function listening() {
      if (!open || !session() || Training.replay(session()).done || Training.GAMES[open].input === 'check') return null;
      return Training.GAMES[open].input === 'hits' ? 'hits' : settings.input;
    }
    function heard(r) {
      if (r.undo) undo();
      else if (r.hits !== undefined) { const button = $(`#tr-body [data-hits="${r.hits}"]`); if (button && !button.disabled) hits(r.hits); }
      else if (r.darts) typed({labels: r.darts});
      else if (r.score !== undefined) add({score: r.score});
    }

    function renderPlay() {
      const s = session(), st = Training.replay(s), g = Training.GAMES[s.game], v = view(s, st);
      const score = g.input === 'score', check = g.input === 'check';
      const byDart = score && !st.done && settings.input === 'darts';
      const partly = byDart && entry.length ? Engine.visitFromDarts(st.rest, entry) : null;
      if (partly) v.big = partly.left;
      const left = partly ? partly.left : st.rest;
      const route = (score || check) && !st.done && Engine.checkout(left, byDart ? Math.min(3 - entry.length, st.dartsLeft) : 3);
      const hint = error || ((score || check) && !st.done ? (!setup.trRoute ? '' : route ? `Checkout: <b>${route.join(' · ')}</b>` : 'Erst stellen') : v.hint || '');
      const max = s.game === 'clock' && !st.done ? Math.min(3, st.targets.length - st.i) : 3;
      const input = st.done
        ? `<div class="kbtns"><button type="button" class="btn" data-new="${s.game}">Noch einmal</button><button type="button" class="btn ghost" data-act="training">Zur Übersicht</button></div>`
        : check
          ? `<div class="hitrow two"><button type="button" data-check="1"${botTurn(s) ? ' disabled' : ''}>Gecheckt</button><button type="button" data-check="0"${botTurn(s) ? ' disabled' : ''}>Nicht geschafft</button></div>`
        : byDart
          ? `<div class="darts3">${DartPad.slots(entry, partly ? partly.score : 0)}</div>
             <form class="entry free"><input class="num" autocomplete="off" maxlength="20" ${window.HANDY ? 'inputmode="none"' : ''} placeholder="z.B. t20 + Enter" aria-label="Darts"><button class="btn" type="submit">Eintragen</button></form>`
        : score
          ? `<div class="quick">${[26, 41, 45, 60, 100].map(n => `<button type="button" data-tscore="${n}">${n}</button>`).join('')}<button type="button" data-tscore="0">0</button></div>
             <form class="entry"><input class="num" inputmode="${window.HANDY ? 'none' : 'numeric'}" autocomplete="off" maxlength="3" placeholder="Punkte" aria-label="Aufnahme"><button class="btn" type="submit">Eintragen</button></form>
             ${route ? `<button type="button" class="btn ghost" data-tscore="${st.rest}">${st.rest} gecheckt!</button>` : ''}`
          : `<small class="mute">Wie viele Treffer in dieser Aufnahme?${window.HANDY ? '' : ' (Tasten 0 bis 3)'}</small>
             <div class="hitrow">${[0, 1, 2, 3].map(n => `<button type="button" data-hits="${n}"${n > max ? ' disabled' : ''}>${n}</button>`).join('')}</div>`;
      $('#tr-body').innerHTML = `<div class="train">
        <section class="card player turn">
          <h2>${g.name}</h2><div class="sub">${esc(who().name)}${window.HANDY ? '' : ' · ' + describe(s.game, s.opts)}</div>
          <div class="legs">${v.chips.map(c => `<span>${c}</span>`).join('')}</div>
          <div class="tlabel">${v.label}</div>
          <div class="rest num">${v.big}</div>
          <div class="say${error ? ' err' : ''}" aria-live="polite">${hint}</div>
          ${input}
          <div class="stats">${v.boxes.map(([label, value]) => `<div><small>${label}</small><b class="num">${value}</b></div>`).join('')}</div>
        </section>
        <section class="boardcard wall stage-quick">
          <div class="banner heavy">${g.name}</div>
          <div class="board">${app.boardSvg(marks(s, partly ? {...st, rest: left} : st))}</div>
          <div class="caller heavy" aria-live="polite">${esc(note)}</div>
          ${byDart ? '<div class="keys" id="tr-pad"></div>' : ''}
        </section></div>`;
      // das Tastenfeld behält Doppel/Triple nur bis zum nächsten Dart
      if (byDart) DartPad.mount($('#tr-pad'), addDart, popDart);
      if (!window.HANDY) $('#tr-body .entry input')?.focus({preventScroll: true});
      clearTimeout(timer);
      if (botTurn(s)) timer = setTimeout(throwBot, 1200);
    }

    function throwBot() {
      const s = session();
      if (!open || !$('#training').classList.contains('on') || !botTurn(s)) return;
      const rest = Training.replay(s).rest, v = Bot.throwVisit(rest, Bot.sigmaFor(s.opts.bot));
      add({ok: !v.bust && v.score === rest, bot: true});
    }

    function render() {
      $('#tr-title').innerHTML = open ? esc(Training.GAMES[open].name) : 'Mein <em>Training</em>';
      $('#tr-back').dataset.act = open ? 'training' : 'home';      // im Spiel zurück zur Übersicht
      $('#tr-tools').hidden = !open;
      if (!open) { renderMenu(); return app.syncSegments(); }
      const s = session();
      $('#tr-undo').disabled = !s.inputs.length && !entry.length;
      const route = $('#tr-route');
      route.hidden = Training.GAMES[open].input === 'hits';
      route.textContent = setup.trRoute ? 'Weg ausblenden' : 'Weg anzeigen';
      renderPlay();
    }

    /* ---------- Ablauf ---------- */
    async function start(game) {
      const old = data.run[runKey(game)];
      // Beim 121 ist der Bestwert schon gesichert, sonst ginge ein angefangenes Spiel verloren
      if (old && game !== 'g121' && old.inputs.length && !Training.replay(old).done
        && !await app.confirmDialog('Neu starten?', 'Das angefangene Spiel wird verworfen.', 'Neu starten')) return;
      data.run[runKey(game)] = Training.create(game, who().id, optionsFor(game));
      entry = [];
      save();
      show(game);
    }

    function show(game) {
      open = game; note = error = '';
      entry = [];
      app.go('training');
    }

    function add(input) {
      const s = session(), before = Training.replay(s);
      error = Training.check(s, input) || '';
      if (error) return render();
      s.inputs.push(input);
      const after = Training.replay(s);
      data.history = Training.record(data.history, s);
      save();
      app.record(s);
      announce(s, before, after, input);
      render();
    }

    function announce(s, before, after, input) {
      if (Training.GAMES[s.game].input === 'check') {
        const side = before.turn, name = nameOf(s, side);
        note = input.ok ? `${name}: ${before.rest} gecheckt, weiter mit ${after.nums[side]}` : `${name}: nicht geschafft, weiter mit ${after.nums[side]}`;
        if (after.done) note = s.opts.foe === 'solo' ? `${Training.GOAL} erreicht!` : `${name} gewinnt!`;
        if (input.ok) { app.react(0, true); say('Game shot, and the leg', {file: 'leg', gong: !settings.crowd}); }
        return;
      }
      if (Training.GAMES[s.game].input === 'hits') {
        if (s.game === 'bobs') note = input.hits ? `+${input.hits * before.value}` : `−${before.value}`;
        else note = input.hits ? `${input.hits} Treffer` : 'Daneben';
        if (after.done) note = after.failed ? 'Game over' : 'Geschafft!';
        return;
      }
      const done = after.results.length > before.results.length ? after.results[after.results.length - 1] : null;
      if (done?.ok) { note = `Game shot! ${done.num} gecheckt`; app.react(0, true); say('Game shot, and the leg', {file: 'leg', gong: !settings.crowd}); }
      else {
        const score = after.last.bust ? 0 : input.score;
        note = done ? `${done.num} nicht geschafft` : after.last.bust ? 'Überworfen' : String(score);
        app.react(score);
        say(score ? String(score) : 'No score', {file: score});
      }
    }

    async function hits(n) {
      const s = session(), st = Training.replay(s);
      if (st.done) return;
      const input = {hits: n};
      // Letztes Ziel getroffen: nur die wirklich geworfenen Darts zählen
      if (s.game === 'clock' && n > 0 && st.i + n === st.targets.length && n < 3) {
        const darts = await app.choose('Geschafft! Mit welchem Dart?', [1, 2, 3].filter(d => d >= n).map(d => ({label: `${d}. Dart`, value: d})));
        if (!darts) return;
        input.darts = darts;
      }
      add(input);
    }

    function undo() {
      if (entry.length) return popDart();
      const s = session();
      if (!s?.inputs.length) return;
      clearTimeout(timer);
      while (s.inputs.length > 1 && s.inputs.at(-1).bot) s.inputs.pop();     // den Wurf des Computers mit zurück
      s.inputs.pop();
      const had = data.history.some(h => h.sid === s.id);
      data.history = Training.record(data.history, s);
      if (had && !data.history.some(h => h.sid === s.id)) store('darts.weg', {...load('darts.weg', {}), ['t:' + s.id]: Date.now()});
      note = 'Zurückgenommen'; error = '';
      save();
      app.record(s);
      render();
    }

    /** true, wenn der Klick zum Training gehörte */
    function click(b, act) {
      if (act === 'training') { open = null; entry = []; app.go('training'); }
      else if (act === 'tundo') undo();
      else if (act === 'troute') { setup.trRoute = !setup.trRoute; saveSettings(); render(); }
      else if (b.dataset.train) show(b.dataset.train);
      else if (b.dataset.new) start(b.dataset.new);
      else if (b.dataset.tscore !== undefined) add({score: Number(b.dataset.tscore)});
      else if (b.dataset.hits !== undefined) hits(Number(b.dataset.hits));
      else if (b.dataset.check !== undefined) { if (!botTurn(session())) add({ok: b.dataset.check === '1'}); }
      else return false;
      return true;
    }

    function key(e) {
      if (!open) return;
      if (e.ctrlKey && e.key.toLowerCase() === 'z' && !e.target.value) { e.preventDefault(); undo(); }
      else if (e.key === 'Backspace' && entry.length && !e.target.value) { e.preventDefault(); popDart(); }
      else if (Training.GAMES[open].input === 'check' && /^[01]$/.test(e.key) && !e.repeat) {
        const button = $(`#tr-body [data-check="${e.key}"]`);
        if (button && !button.disabled) { e.preventDefault(); add({ok: e.key === '1'}); }
      }
      else if (Training.GAMES[open].input === 'hits' && /^[0-3]$/.test(e.key) && !e.repeat) {
        const button = $(`#tr-body [data-hits="${e.key}"]`);
        if (button && !button.disabled) { e.preventDefault(); hits(Number(e.key)); }
      }
    }

    $('#training').addEventListener('change', e => {
      if (e.target.id === 'f-trwho') setup.trWho = e.target.value;
      else if (e.target.id === 'f-trrival') setup.trRival = e.target.value;
      else return;
      entry = [];
      saveSettings();
      render();
    });

    return {
      render, click, key, typed, listening, heard,
      drills: list => { data.history = list; save(); },          // Bestwerte vom anderen Gerät
      score: n => add({score: n}),
      segment: () => render()
    };
  };
})(this);
