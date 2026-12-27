/* Die schlanke Fassung fürs Handy: Schnellmatch, Training, Statistiken, Einstellungen.
   Wird nur von der gebauten handy/index.html geladen (tools/handy.py), vor den übrigen Skripten. */
(function (root) {
  'use strict';
  root.HANDY = true;

  /* Was es am Handy nicht gibt: Profis, Turniere, Karriere, Walk-on, Umzug */
  root.PlayerData = {stand: '', abgerufen: '', players: [], draw: [], cup: []};
  const no = () => false, none = () => {};
  root.TourUI = () => ({summary: () => '', click: no, finished: () => [], settle: none, open: none, renderEvents: none, renderTour: none, renderFormat: none});
  root.KarriereUI = () => ({summary: () => '', click: no, data: () => null, has: no, render: none, segment: none, challengeDone: none});
  root.WalkOn = () => ({open: no, run: async () => {}});
  root.Umzug = () => ({render: none});

  /* Gegner ist am Handy zuerst der Computer */
  try {
    const settings = JSON.parse(localStorage.getItem('darts.settings')) || {};
    if (!settings.setup?.type || settings.setup.type === 'pro')
      localStorage.setItem('darts.settings', JSON.stringify({...settings, setup: {...settings.setup, type: 'computer'}}));
  } catch { /* ohne Speicher gelten die Vorgaben der App */ }

  /* ---------- Eigenes Zahlenfeld, damit die Handy-Tastatur nicht den halben Bildschirm verdeckt ---------- */
  function pad(screen) {
    const el = document.createElement('div');
    el.className = 'hpad';
    const key = (value, label = value, cls = '') => `<button type="button" data-k="${value}"${cls ? ` class="${cls}"` : ''}>${label}</button>`;
    el.innerHTML = `<div class="q">${[26, 41, 45, 60, 85, 100].map(n => key('q' + n, n)).join('')}</div>
      <div class="k">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(n)).join('')}${key('del', '⌫')}${key(0)}${key('ok', 'OK', 'ok')}</div>`;
    el.addEventListener('click', e => {
      e.stopPropagation();
      const k = e.target.closest('button')?.dataset.k;
      const input = screen.querySelector('.entry:not(.inactive-space):not(.free) input');
      if (!k || !input) return;
      if (k === 'del') input.value = input.value.slice(0, -1);
      else if (k === 'ok') { if (input.value) input.form.requestSubmit(); }
      else if (k[0] === 'q') { input.value = k.slice(1); input.form.requestSubmit(); }
      else if (input.value.length < 3) input.value = String(Number(input.value + k));
    });
    return el;
  }
  const match = document.querySelector('#match'), training = document.querySelector('#training');
  match.querySelector('.match').append(pad(match));
  training.querySelector('.page').append(pad(training));
})(this);
