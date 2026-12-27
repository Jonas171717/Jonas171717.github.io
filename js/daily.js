/* Daily Challenges: jeden Tag drei Aufgaben, für alle Spieler dieselben. Zwei erkennt die App selbst an den
   Würfen des Tages (Statistik-Einträge), die verrückte hakt man selbst ab. Oberer Teil ohne Oberfläche, testbar. */
(function (root) {
  'use strict';

  const dayKey = time => { const d = new Date(time); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const before = day => { const [y, m, d] = day.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1, 12).getTime()); };

  /* längste Folge aufeinanderfolgender Aufnahmen eines Spiels, auf die die Regel passt */
  const run = (games, fits) => games.reduce((max, g) => {
    let n = 0;
    (g.v || []).forEach((score, i, all) => { n = fits(score, i, all, n) ? n + 1 : 0; max = Math.max(max, n); });
    return max;
  }, 0);

  /* count(Aufnahmen, Finishes, Spiele) = wie weit man ist; need = wann es geschafft ist. Finish = [Zahl, Darts] */
  const task = (id, text, count, need = 1) => ({id, text, count, need});
  const checked = (id, text, fits, need) => task(id, text, (v, co) => co.filter(fits).length, need);
  const CHECK = [
    ...[16, 20, 24, 32, 36, 40, 45].map(n => checked('co' + n, `Check die ${n}.`, f => f[0] === n)),
    checked('over', 'Check eine Zahl über 40.', f => f[0] > 40),
    checked('first', 'Check eine Zahl mit dem ersten Dart.', f => f[1] === 1),
    checked('odd', 'Check eine ungerade Zahl.', f => f[0] % 2 === 1),
    checked('three', 'Checke dreimal.', () => true, 3)
  ];
  const exact = (n, extra = '') => task('x' + n, `Wirf genau ${n}${extra}.`, v => v.filter(s => s === n).length);
  const SCORE = [
    exact(26, ', das Frühstück'), ...[22, 33, 41, 44, 45, 55, 57, 60, 63].map(n => exact(n)),
    task('ton', 'Wirf eine 100 oder mehr.', v => v.filter(s => s >= 100).length),
    task('sixty', 'Wirf dreimal 60 oder mehr.', v => v.filter(s => s >= 60).length, 3),
    task('row', 'Wirf dreimal hintereinander mindestens 45.', (v, co, games) => run(games, s => s >= 45), 3),
    task('climb', 'Steigere dich über drei Aufnahmen hintereinander.', (v, co, games) => run(games, (s, i, all, n) => !n || s > all[i - 1]), 3),
    task('snap', 'Wirf eine Schnapszahl (11, 22, 33 …).', v => v.filter(s => /^(\d)\1+$/.test(s)).length),
    task('twin', 'Wirf zweimal dieselbe Punktzahl über 40.', v => Math.max(0, ...v.filter(s => s > 40).map(s => v.filter(x => x === s).length)), 2),
    task('sum', 'Sammle heute 1500 Punkte.', v => v.reduce((a, s) => a + s, 0), 1500)
  ];
  const CRAZY = [
    ['shanghai', 'Shanghai auf die 7: Single, Double und Triple in einer Aufnahme.'],
    ['doubles', 'Triff zwei verschiedene Doppel in einer Aufnahme.'],
    ['madhouse', 'Triff die 20, die 1 und die 5 in einer Aufnahme.'],
    ['bull', 'Triff in einer Aufnahme das Bull (25 oder 50).'],
    ['cluster', 'Stecke alle drei Darts in dasselbe Zahlenfeld.'],
    ['street', 'Triff 1, 2 und 3 nacheinander in einer Aufnahme.'],
    ['neighbours', 'Triff drei Felder, die auf der Scheibe nebeneinander liegen.'],
    ['otherhand', 'Wirf mit der anderen Hand eine Aufnahme über 20.'],
    ['oneleg', 'Wirf auf einem Bein eine Aufnahme über 30.'],
    ['call', 'Sag ein Triple an und triff es.'],
    ['nineteen', 'Triff mit drei Darts dreimal die 19.'],
    ['opposite', 'Triff zwei Felder, die sich genau gegenüberliegen, in einer Aufnahme.']
  ].map(([id, text]) => ({id, text, manual: true, need: 1}));

  /** Die drei Aufgaben eines Tages: auf jedem Gerät und für jeden Spieler gleich */
  function challenges(day) {
    let seed = 2166136261;
    for (const c of 'jones-' + day) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    return [CHECK, SCORE, CRAZY].map(pool => {
      seed = Math.imul(seed ^ (seed >>> 15), 2246822519) ^ (seed >>> 13);
      return pool[(seed >>> 0) % pool.length];
    });
  }

  /** Die drei Aufgaben mit Stand für einen Spieler. history = darts.stats, ticks = darts.daily */
  function state(history, ticks, pid, day) {
    const games = history.filter(m => dayKey(m.date) === day).flatMap(m => m.people.filter(p => p.pid === pid));
    const v = games.flatMap(g => g.v || []), co = games.flatMap(g => g.co || []);
    return challenges(day).map(c => {
      const have = c.manual ? (ticks[`${day}:${pid}:tick`]?.on ? 1 : 0) : Math.min(c.need, c.count(v, co, games));
      return {id: c.id, text: c.text, manual: !!c.manual, need: c.need, have, done: have >= c.need};
    });
  }

  /** Merkt sich für heute und gestern, ob alle drei geschafft sind. Gibt das neue ticks zurück oder null. */
  function mark(history, ticks, pids, today, now = Date.now()) {
    let next = null;
    for (const day of [today, before(today)]) for (const pid of pids) {
      const key = `${day}:${pid}:all`, on = state(history, ticks, pid, day).every(c => c.done);
      if (on !== !!(next || ticks)[key]?.on) next = {...(next || ticks), [key]: {on, upd: now}};
    }
    return next;
  }

  /** Tage in Folge mit allen drei Aufgaben; ein noch offener heutiger Tag bricht die Serie nicht */
  function streak(ticks, pid, today) {
    const full = day => ticks[`${day}:${pid}:all`]?.on;
    let day = full(today) ? today : before(today), n = 0;
    for (; full(day); day = before(day)) n++;
    return n;
  }

  const api = {dayKey, before, challenges, state, mark, streak, CHECK, SCORE, CRAZY};
  if (typeof module !== 'undefined') { module.exports = api; return; }

  /* ---------- Karte auf der Startseite ---------- */
  root.Daily = function (app) {
    const {$, esc, load, store, settings, saveSettings, active} = app;
    const box = $('#daily');
    const who = () => settings.players.find(p => p.id === settings.setup.dWho) || active();

    function check() {
      const next = mark(app.history(), load('darts.daily', {}), settings.players.map(p => p.id), dayKey(Date.now()));
      if (next) store('darts.daily', next);
    }

    function render() {
      check();
      const today = dayKey(Date.now()), ticks = load('darts.daily', {}), me = who();
      const list = state(app.history(), ticks, me.id, today), done = list.filter(c => c.done).length;
      const days = streak(ticks, me.id, today);
      const select = settings.players.length > 1
        ? `<select id="f-dwho" aria-label="Spieler">${settings.players.map(p => `<option value="${p.id}"${p.id === me.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>` : '';
      const row = c => {
        const inner = `<span class="dbox" aria-hidden="true">${c.done ? '✓' : ''}</span><span class="dtext">${c.text}<small>${
          c.done ? 'geschafft' : c.manual ? 'antippen, wenn geschafft' : c.need > 1 ? `${c.have} von ${c.need} · zählt automatisch` : 'zählt automatisch'}</small></span>`;
        return c.manual ? `<button type="button" class="ditem${c.done ? ' done' : ''}" data-tick aria-pressed="${c.done}">${inner}</button>`
          : `<div class="ditem${c.done ? ' done' : ''}">${inner}</div>`;
      };
      box.innerHTML = `<div class="dhead"><span class="kicker">Daily Challenges</span><b>${done === 3 ? 'Alle drei geschafft!' : done + ' von 3'}</b>
        <small>Serie: ${days} ${days === 1 ? 'Tag' : 'Tage'}</small>${select}</div>${list.map(row).join('')}`;
    }

    box.addEventListener('click', e => {
      if (!e.target.closest('[data-tick]')) return;
      const key = `${dayKey(Date.now())}:${who().id}:tick`, ticks = load('darts.daily', {});
      store('darts.daily', {...ticks, [key]: {on: !ticks[key]?.on, upd: Date.now()}});
      render();
      app.changed();
    });
    box.addEventListener('change', e => {
      if (e.target.id !== 'f-dwho') return;
      settings.setup.dWho = e.target.value;
      saveSettings();
      render();
    });

    return {render, check};
  };
})(this);
