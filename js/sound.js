/* Töne aus dem Browser selbst: Publikum, Gong, Einlaufmusik. Dazu eigene Walk-on-Musik im Speicher von Chrome. */
(function (root) {
  'use strict';

  let ctx = null;
  function audio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx ||= new Ctx();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  let noiseBuffer = null;
  function noise(a) {
    if (!noiseBuffer) {
      noiseBuffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const d = noiseBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = a.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    return src;
  }

  /* Ton mit weichem Ein- und Ausschwingen */
  function voice(a, out, {freq, at, length, type = 'sine', gain = .2, to = null}) {
    const osc = a.createOscillator(), g = a.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, at + length);
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + .015);
    g.gain.exponentialRampToValueAtTime(.0001, at + length);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + length + .05);
  }

  function hiss(a, out, {at, length, type, freq, q = 1, gain, attack = .005}) {
    const src = noise(a), f = a.createBiquadFilter(), g = a.createGain();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(.0001, at + length);
    src.connect(f).connect(g).connect(out);
    src.start(at, Math.random());
    src.stop(at + length + .05);
    return f;
  }

  function master(a, volume) {
    const g = a.createGain();
    g.gain.value = volume;
    g.connect(a.destination);
    return g;
  }

  /** Jubel. strength 1 (kurzer Applaus) bis 3 (die Halle steht) */
  function cheer(volume, strength = 1) {
    const a = audio();
    if (!a || !volume) return;
    const out = master(a, volume), t = a.currentTime + .02, length = .7 + strength * .7;
    const roar = hiss(a, out, {at: t, length, type: 'bandpass', freq: 650, q: .7, gain: .09 * strength, attack: .18});
    roar.frequency.linearRampToValueAtTime(1100, t + length * .4);
    roar.frequency.linearRampToValueAtTime(600, t + length);
    // Klatschen: viele kurze Schläge
    for (let i = 0; i < 26 * strength; i++)
      hiss(a, out, {at: t + Math.random() * length * .85, length: .04, type: 'highpass', freq: 1400 + Math.random() * 1600, gain: .03 + Math.random() * .05});
    if (strength > 2) for (const [f, d] of [[520, .1], [660, .35]]) voice(a, out, {freq: f, at: t + d, length: .9, type: 'triangle', gain: .05, to: f * 1.25});
  }

  function gong(volume) {
    const a = audio();
    if (!a || !volume) return;
    const out = master(a, volume), t = a.currentTime + .02;
    voice(a, out, {freq: 659, at: t, length: .6, gain: .18});
    voice(a, out, {freq: 880, at: t + .14, length: .9, gain: .18});
  }

  /* ---------- Einlaufmusik: eigene kleine Melodie je Spieler ---------- */
  function seeded(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }

  /** Spielt etwa sieben Sekunden und gibt {stop, seconds} zurück */
  function fanfare(seed, volume) {
    const a = audio();
    if (!a || !volume) return {stop() {}, seconds: 4};
    const rng = seeded(seed), pick = list => list[Math.floor(rng() * list.length)];
    const out = master(a, volume * .8), t0 = a.currentTime + .06;
    const base = pick([98, 110, 123.5, 130.8, 146.8]), beat = 60 / pick([124, 132, 140, 148]);
    const SCALE = [0, 3, 5, 7, 10, 12, 15], note = step => base * 2 ** (step / 12);
    const bass = [0, pick([0, 3]), pick([5, -2]), pick([7, 3])];
    const riff = Array.from({length: 8}, () => pick(SCALE));
    for (let bar = 0; bar < 3; bar++)
      for (let b = 0; b < 4; b++) {
        const at = t0 + (bar * 4 + b) * beat;
        voice(a, out, {freq: 150, to: 45, at, length: .18, gain: .5});                                   // Bassdrum
        if (b % 2) hiss(a, out, {at, length: .16, type: 'bandpass', freq: 1800, q: .8, gain: .22});      // Snare
        for (const off of [0, .5]) hiss(a, out, {at: at + off * beat, length: .05, type: 'highpass', freq: 7000, gain: .07});
        voice(a, out, {freq: note(bass[b]), at, length: beat * .9, type: 'square', gain: .07});
        if (bar) for (const off of [0, .5]) {                                                            // Bläser ab Takt 2
          const step = riff[(b * 2 + off * 2) % 8];
          for (const detune of [1, 1.006]) voice(a, out, {freq: note(step) * 4 * detune, at: at + off * beat, length: beat * .45, type: 'sawtooth', gain: .035});
        }
      }
    const end = t0 + 12 * beat;
    for (const step of [0, 7, 12]) voice(a, out, {freq: note(step) * 2, at: end, length: 1.3, type: 'sawtooth', gain: .06});
    hiss(a, out, {at: end, length: 1.4, type: 'highpass', freq: 5000, gain: .12});
    return {seconds: end - t0 + 1, stop() { out.gain.setTargetAtTime(0, a.currentTime, .12); setTimeout(() => out.disconnect(), 600); }};
  }

  /* ---------- Eigene Musik: liegt in IndexedDB, für localStorage wäre sie zu groß ---------- */
  function db() {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('dartsapp', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('walkon');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
  }
  async function run(mode, act) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction('walkon', mode), req = act(tx.objectStore('walkon'));
      tx.oncomplete = () => { d.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { d.close(); reject(tx.error); };
    });
  }
  const music = {
    get: id => run('readonly', s => s.get(id)).catch(() => null),
    set: (id, name, blob) => run('readwrite', s => s.put({name, blob}, id)),
    remove: id => run('readwrite', s => s.delete(id)).catch(() => {}),
    clear: () => run('readwrite', s => s.clear()),
    async all() {
      const keys = await run('readonly', s => s.getAllKeys()).catch(() => []);
      const out = {};
      for (const k of keys) out[k] = await this.get(k);
      return out;
    }
  };

  /** Datei oder Blob abspielen. Liefert {stop, ready}; ready = Länge in Sekunden oder null, wenn es nicht geht */
  function play(source, volume) {
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    const el = new Audio(url);
    el.volume = volume;
    let timer = null;
    const ready = el.play().then(() => new Promise(done => {
      const length = () => done(Number.isFinite(el.duration) ? el.duration : 30);
      if (el.readyState >= 1) length(); else el.onloadedmetadata = length;
    })).catch(() => null);
    return {ready, stop() {
      if (timer) return;
      timer = setInterval(() => {
        if (el.volume > .08) { el.volume -= .08; return; }
        clearInterval(timer);
        el.pause();
        if (typeof source !== 'string') URL.revokeObjectURL(url);
      }, 40);
    }};
  }

  root.Sound = {cheer, gong, fanfare, play, music, unlock: audio};
})(this);
