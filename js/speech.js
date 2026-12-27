/* Einsprechen: was Chrome gehört hat, wird zu Punkten, Darts, Treffern oder „zurück“.
   Die Erkennung selbst kommt von Chrome und braucht Mikrofon und Internet. Das Verstehen ist ohne Oberfläche testbar. */
(function (root) {
  'use strict';

  const WORDS = {null: 0, ein: 1, eins: 1, eine: 1, einen: 1, zwei: 2, zwo: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10,
    elf: 11, zwölf: 12, dreizehn: 13, vierzehn: 14, fünfzehn: 15, sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19};
  const TENS = {zwanzig: 20, dreißig: 30, dreissig: 30, vierzig: 40, fünfzig: 50, sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90};
  const UNDO = ['zurück', 'korrektur', 'korrigieren', 'rückgängig', 'falsch', 'löschen'];
  const MISS = ['no score', 'noscore', 'nichts', 'nix', 'daneben', 'kein', 'keine', 'keinen', 'kein treffer', 'keine punkte', 'überworfen', 'bust'];
  const FILLER = new Set(['punkte', 'punkt', 'ich', 'habe', 'hab', 'geworfen', 'das', 'sind', 'war', 'waren', 'es', 'mal', 'ähm', 'äh', 'also', 'score']);

  /* Ein Zahlwort oder eine Ziffernfolge, sonst null */
  function number(word) {
    if (/^\d{1,3}$/.test(word)) return Number(word);
    if (word in WORDS) return WORDS[word];
    if (word in TENS) return TENS[word];
    let m = /^(.*?)hundert(?:und)?(.*)$/.exec(word);
    if (m) {
      const head = m[1] === '' || m[1] === 'ein' ? 1 : null, tail = m[2] === '' ? 0 : number(m[2]);
      return head && tail !== null && tail < 100 ? 100 + tail : null;
    }
    m = /^(.+?)und(.+)$/.exec(word);
    if (m && m[1] in WORDS && WORDS[m[1]] < 10 && m[2] in TENS) return TENS[m[2]] + WORDS[m[1]];
    return null;
  }

  const clean = text => text.toLowerCase().replace(/[.,;:!?„“"'-]+/g, ' ').replace(/\s+/g, ' ').trim();

  /** Die Summe einer Aufnahme: 0 bis 180, sonst null. */
  function score(text) {
    const whole = clean(text);
    if (MISS.includes(whole)) return 0;
    const words = whole.split(' ').filter(w => !FILLER.has(w));
    if (!words.length) return null;
    // „hundert achtzig“ zusammenziehen, Ziffern aber nie aneinanderkleben
    if (words.length > 1 && words.some(w => /\d/.test(w))) return null;
    const n = number(words.join(''));
    return n !== null && n <= 180 ? n : null;
  }

  /** Einzelne Darts („Triple 20, 5, 1“) als Feldnamen der Engine, höchstens drei, sonst null. */
  function darts(text) {
    const words = clean(text)
      .replace(/\b(single|einfach|halbes|kleines) (bull\w*)/g, '25')
      .replace(/bulls? ?eye|bull s eye/g, 'bull')
      .replace(/\b(triple|tripple|tripel|trippel|dreifach) ?/g, ' t ')
      .replace(/\b(doppel|double|dopple|doppelt) ?/g, ' d ')
      .replace(/\b([td])(\d)/g, '$1 $2')
      .replace(/\bno score\b/g, '0')
      .split(' ').filter(w => w && !FILLER.has(w) && !['und', 'dann', 'single', 'einfach'].includes(w));
    const out = [];
    let ring = '';
    for (const word of words) {
      if (word === 't' || word === 'd') { if (ring) return null; ring = word.toUpperCase(); continue; }
      const n = word === 'bull' ? 50 : MISS.includes(word) ? 0 : number(word);
      if (n === null) return null;
      if (ring) {
        if (n === 50 && ring === 'D') out.push('Bull');
        else if (n >= 1 && n <= 20) out.push(ring + n);
        else return null;
      } else if (n === 50) out.push('Bull');
      else if (n === 25 || n === 0 || (n >= 1 && n <= 20)) out.push(String(n));
      else return null;
      ring = '';
    }
    return !ring && out.length && out.length <= 3 ? out : null;
  }

  /** Treffer bei Around the Clock und Bob's 27 und Antworten auf Rückfragen: 0 bis 3, sonst null. */
  function hits(text) {
    const whole = clean(text);
    if (MISS.includes(whole)) return 0;
    const n = score(whole.replace(/ ?(treffer|darts?|pfeile?)$/, ''));
    return n !== null && n <= 3 ? n : null;
  }

  /** mode: 'score' | 'darts' | 'hits'. Liefert {undo} | {score} | {darts} | {hits} oder null. */
  function parse(text, mode) {
    if (UNDO.includes(clean(text))) return {undo: true};
    const value = mode === 'darts' ? darts(text) : mode === 'hits' ? hits(text) : score(text);
    return value === null ? null : {[mode]: value};
  }

  /* ---------- Zuhören (nur im Browser) ----------
     want() sagt, was gerade gebraucht wird: null = hier nicht, 'wait' = gleich wieder (Computer oder Caller dran),
     sonst der mode für parse(). Solange die App selbst spricht, wird nicht zugehört. */
  function listener({pill, want, onResult}) {
    const Recognition = root.SpeechRecognition || root.webkitSpeechRecognition;
    let rec = null, muted = false, blocked = Recognition ? '' : 'Dieser Browser kann nicht zuhören. Nimm Google Chrome.';
    let heard = '', retryAt = 0, waitedAt = 0, live = false;

    function stop() {
      const old = rec;
      rec = null;
      old?.abort();
    }
    function start() {
      const mine = rec = new Recognition();
      live = false;
      Object.assign(mine, {lang: 'de-DE', continuous: true, interimResults: false, maxAlternatives: 4});
      mine.onstart = () => { if (rec === mine) live = true; };
      mine.onresult = e => {
        if (rec !== mine) return;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const mode = want();
          if (!e.results[i].isFinal || !mode || mode === 'wait') continue;
          const texts = [...e.results[i]].map(a => a.transcript.trim()), at = texts.findIndex(t => parse(t, mode));
          if (at < 0) { heard = `Nicht verstanden: „${texts[0]}“`; continue; }
          heard = `Verstanden: ${texts[at]}`;
          onResult(parse(texts[at], mode));
        }
      };
      mine.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') blocked = 'Mikrofon blockiert. Zum Nochmal-Versuchen hier klicken.';
        else if (e.error === 'audio-capture') blocked = 'Kein Mikrofon gefunden. Zum Nochmal-Versuchen hier klicken.';
        else if (e.error === 'network') { heard = 'Keine Verbindung zur Spracherkennung (Internet?)'; retryAt = Date.now() + 5000; }
      };
      mine.onend = () => { if (rec === mine) { rec = null; retryAt = Math.max(retryAt, Date.now() + 300); } };
      try { mine.start(); } catch { rec = null; retryAt = Date.now() + 1000; }
    }
    function tick() {
      const mode = want(), now = Date.now();
      if (mode === 'wait') waitedAt = now;
      // nach dem Caller kurz warten, damit sein Nachhall nicht mitgezählt wird
      const need = mode && mode !== 'wait' && !muted && !blocked;
      if (need && !rec && now >= retryAt && now - waitedAt > 350) start();
      else if (!need && rec) stop();
      pill.hidden = !mode;
      // die Seite macht unten Platz, damit die Anzeige nichts verdeckt
      document.body.classList.toggle('mic-on', !!mode);
      if (!mode) { heard = ''; return; }
      const state = blocked || muted ? 'off' : mode === 'wait' || !rec || !live ? 'wait' : 'on';
      pill.dataset.state = state;
      const text = blocked || (muted ? 'Mikro aus. Klick zum Einschalten.' : [mode === 'wait' ? 'Mikro pausiert' : state === 'on' ? 'Ich höre zu' : 'Mikro startet', heard].filter(Boolean).join(' · '));
      if (pill.textContent !== text) pill.textContent = text;
    }
    pill.addEventListener('click', () => {
      if (blocked && Recognition) blocked = '';
      else muted = !muted;
      heard = '';
      tick();
    });
    // der Fokus bleibt im Eingabefeld
    pill.addEventListener('mousedown', e => e.preventDefault());
    setInterval(tick, 200);
  }

  const api = {number, score, darts, hits, parse, listener};
  if (typeof module !== 'undefined') module.exports = api; else root.Speech = api;
})(this);
