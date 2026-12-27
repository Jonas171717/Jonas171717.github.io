/* Tastenfeld für die Eingabe Dart für Dart: erst Doppel oder Triple, dann die Zahl. */
(function (root) {
  'use strict';

  function mount(el, onDart, onBack) {
    let mod = '';                                        // '', 'D' oder 'T', gilt für den nächsten Dart
    const key = (value, label, cls = '') => `<button type="button" data-dart="${value}"${cls ? ` class="${cls}"` : ''}>${label}</button>`;
    const draw = () => {
      el.innerHTML = Array.from({length: 20}, (_, i) => key(i + 1, mod + (i + 1))).join('') + key('25', '25')
        + `<button type="button" class="mod wide" data-mod="D" aria-pressed="${mod === 'D'}">Doppel</button>`
        + `<button type="button" class="mod wide" data-mod="T" aria-pressed="${mod === 'T'}">Triple</button>`
        + key('Bull', 'Bull') + key('0', 'Daneben', 'miss') + '<button type="button" data-back aria-label="Letzten Dart löschen">⌫</button>';
    };
    el.onclick = e => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mod) mod = mod === b.dataset.mod ? '' : b.dataset.mod;
      else if (b.dataset.dart !== undefined) {
        const v = b.dataset.dart, plain = v === 'Bull' || v === '25' || v === '0';
        const label = plain ? v : mod + v;
        mod = '';
        draw();
        return onDart(label);
      } else onBack();
      draw();
    };
    draw();
  }

  /* Die drei Felder über der Eingabe */
  const slots = (darts, score) => [0, 1, 2].map(i => `<span class="${darts[i] ? 'on' : ''}">${darts[i] === '0' ? '✕' : darts[i] || ''}</span>`).join('')
    + `<b class="num">${darts.length ? score : ''}</b>`;

  root.DartPad = {mount, slots};
})(this);
