/* Abgleich zwischen Laptop und Handy über einen privaten Speicher auf GitHub.
   Dort liegen stand.json (Statistiken, Trainings-Bestwerte, Spieler) und caller.json (die Caller-Stimme fürs Handy).
   Der Schlüssel bleibt nur auf dem Gerät (darts.sync) und kommt nicht in die Sicherungsdatei. */
(function (root) {
  'use strict';

  /* ---------- Zusammenführen, ohne Oberfläche, damit testbar ---------- */
  const PLACEHOLDER = 'Dein Name';
  const STATS_MAX = 3000, DRILLS_MAX = 500;
  const stamp = x => x.upd || x.date || 0;
  const newer = (mine, theirs) => stamp(mine) > stamp(theirs) ? mine : theirs;       // gleich alt: der gemeinsame Stand gilt

  function union(mine, theirs, key, pick) {
    const map = new Map(mine.map(x => [x[key], x]));
    for (const x of theirs) map.set(x[key], map.has(x[key]) ? pick(map.get(x[key]), x) : x);
    return [...map.values()];
  }
  const player = (mine, theirs) => mine.name === PLACEHOLDER && theirs.name !== PLACEHOLDER ? theirs
    : theirs.name === PLACEHOLDER && mine.name !== PLACEHOLDER ? mine : newer(mine, theirs);

  /** weg = Gelöschtes mit Zeitpunkt, sonst käme es vom anderen Gerät wieder */
  function merge(local, remote) {
    const weg = {...local.weg};
    for (const [k, t] of Object.entries(remote.weg || {})) weg[k] = Math.max(weg[k] || 0, t);
    const alive = (prefix, key) => x => !(weg[prefix + x[key]] >= stamp(x));
    const order = (a, b) => b.date - a.date || (String(a.id || a.sid) < String(b.id || b.sid) ? -1 : 1);
    const stats = union(local.stats, remote.stats || [], 'id', newer).filter(alive('s:', 'id')).sort(order).slice(0, STATS_MAX);
    const drills = union(local.drills, remote.drills || [], 'sid', newer).filter(alive('t:', 'sid')).sort(order).slice(0, DRILLS_MAX);
    const players = union(local.players, remote.players || [], 'id', player).filter(p => !(('p:' + p.id) in weg && weg['p:' + p.id] >= (p.upd || 0)));
    const daily = {...local.daily};                                  // Daily Challenges: je Haken gilt der neuere
    for (const [k, x] of Object.entries(remote.daily || {})) if (!daily[k] || x.upd >= daily[k].upd) daily[k] = x;
    return {v: 1, stats, drills, players: players.length ? players : local.players, weg, daily};
  }

  /* Gleicher Inhalt, egal in welcher Reihenfolge */
  const sorted = v => Array.isArray(v) ? v.map(sorted)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  const byKey = key => (a, b) => String(a[key]) < String(b[key]) ? -1 : 1;
  const canon = d => JSON.stringify(sorted({stats: [...(d.stats || [])].sort(byKey('id')), drills: [...(d.drills || [])].sort(byKey('sid')),
    players: [...(d.players || [])].sort(byKey('id')), weg: d.weg || {}, daily: d.daily || {}}));
  const same = (a, b) => canon(a) === canon(b);

  const toBase64 = bytes => {
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(text);
  };
  const fromBase64 = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

  /* ---------- GitHub ---------- */
  const API = 'https://api.github.com';
  const REPO = 'jones-darts-daten';
  const VOICE_CACHE = 'jones-darts-stimme';

  root.Abgleich = function (app) {
    const {$, esc, load, store, settings, saveSettings} = app;
    const config = () => load('darts.sync', null);
    let status = '', busy = false, again = false, timer = null;

    function say(text) {
      status = text;
      const el = $('#sync-msg');
      if (el) el.textContent = text;
    }

    async function gh(token, path, {method = 'GET', body, raw} = {}) {
      let res;
      try {
        res = await fetch(API + path, {method, cache: 'no-store', body: body && JSON.stringify(body), signal: AbortSignal.timeout(120000),
          headers: {Authorization: 'Bearer ' + token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json'}});
      } catch { throw Object.assign(new Error('Gerade kein Internet. Der Abgleich wird später nachgeholt.'), {status: 0}); }
      if (res.ok) {
        try { return raw ? await res.text() : await res.json(); }
        catch { throw Object.assign(new Error('Die Übertragung ist abgebrochen. Sie wird später nachgeholt.'), {status: 0}); }
      }
      const message = res.status === 401 ? 'Der Schlüssel ist ungültig oder abgelaufen.'
        : res.status === 403 ? 'GitHub verweigert den Zugriff. Hat der Schlüssel bei „Contents“ das Recht „Read and write“?'
        : res.status === 404 ? `Den Speicher „${REPO}“ finde ich nicht. Gibt es ihn, und darf der Schlüssel darauf zugreifen?`
        : `GitHub antwortet mit Fehler ${res.status}.`;
      throw Object.assign(new Error(message), {status: res.status});
    }

    const list = async ({token, repo}) => {
      try { return await gh(token, `/repos/${repo}/contents`); }
      catch (e) { if (e.status === 404) return []; throw e; }        // noch ganz leer
    };
    const download = ({token, repo}, name) => gh(token, `/repos/${repo}/contents/${name}`, {raw: true});
    const upload = ({token, repo}, name, text, sha) => gh(token, `/repos/${repo}/contents/${name}`,
      {method: 'PUT', body: {message: 'Abgleich', content: toBase64(new TextEncoder().encode(text)), ...(sha ? {sha} : {})}});

    /* ---------- Stand auf diesem Gerät ---------- */
    const read = () => ({v: 1, stats: load('darts.stats', []), drills: load('darts.training', {}).history || [],
      players: settings.players, weg: load('darts.weg', {}), daily: load('darts.daily', {})});

    function write(data) {
      store('darts.stats', data.stats);
      store('darts.weg', data.weg);
      store('darts.daily', data.daily);
      app.drills(data.drills);
      settings.players = data.players;
      if (!settings.players.some(p => p.id === settings.activeId)) settings.activeId = settings.players[0].id;
      saveSettings();
      app.changed();
    }

    /* ---------- Caller-Stimme: der Laptop legt sie ab, das Handy holt sie ---------- */
    async function voice(cfg, files) {
      const file = files.find(f => f.name === 'caller.json');
      if (app.handy) {
        if (!file || file.sha === cfg.stimme) return;
        say('Die Caller-Stimme wird geladen …');
        const clips = JSON.parse(await download(cfg, 'caller.json'));
        const cache = await caches.open(VOICE_CACHE);
        for (const [name, data] of Object.entries(clips))
          if (/^[\w-]+\.mp3$/.test(name))
            await cache.put(new URL('sounds/caller/' + name, location.href).href, new Response(fromBase64(data), {headers: {'Content-Type': 'audio/mpeg'}}));
        store('darts.sync', {...cfg, stimme: file.sha});
      } else if (!file && location.protocol.startsWith('http')) {
        const names = (await (await fetch('dateien.json', {cache: 'no-store'})).json()).filter(f => f.startsWith('sounds/caller/'));
        if (!names.length) return;
        say('Die Caller-Stimme wird für das Handy abgelegt …');
        const clips = {};
        for (const path of names) {
          const res = await fetch(path);
          if (res.ok) clips[path.split('/').pop()] = toBase64(new Uint8Array(await res.arrayBuffer()));
        }
        await upload(cfg, 'caller.json', JSON.stringify(clips));
      }
    }

    async function run() {
      const cfg = config();
      if (!cfg) return;
      if (busy) { again = true; return; }
      busy = true;
      say('Gleiche ab …');
      try {
        let files;
        for (let attempt = 0; ; attempt++) {
          files = await list(cfg);
          const file = files.find(f => f.name === 'stand.json');
          const remote = file ? JSON.parse(await download(cfg, 'stand.json')) : {};
          const local = read(), merged = merge(local, remote);      // erst nach dem Laden lesen: nichts überschreiben
          if (!same(merged, local)) write(merged);
          if (file && same(merged, remote)) break;
          try { await upload(cfg, 'stand.json', JSON.stringify(merged), file?.sha); break; }
          catch (e) { if (attempt >= 2 || ![409, 422].includes(e.status)) throw e; }     // das andere Gerät war schneller
        }
        try { await voice(cfg, files); say(`Abgeglichen um ${new Date().toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr.`); }
        catch (e) { say('Statistiken abgeglichen, die Stimme noch nicht: ' + e.message); }
      } catch (e) { say(e.message); }
      busy = false;
      if (again) { again = false; soon(); }
    }

    function soon() {
      clearTimeout(timer);
      if (config()) timer = setTimeout(run, 800);
    }

    async function connect() {
      const token = $('#f-token').value.trim();
      if (!token) return say('Füg zuerst deinen Schlüssel ein.');
      say('Verbinde …');
      try {
        const me = await gh(token, '/user');
        const repo = `${me.login}/${REPO}`;
        const info = await gh(token, `/repos/${repo}`);
        if (!info.private) return say(`„${REPO}“ ist öffentlich, dann könnte jeder mitlesen. Stell den Speicher auf GitHub auf „Private“.`);
        store('darts.sync', {token, repo});
        app.redraw();
        run();
      } catch (e) { say(e.message); }
    }

    /** Die Karte in den Einstellungen */
    function card() {
      const cfg = config();
      const name = app.handy ? `<section class="card pad"><h3>Dein Spieler</h3>
        <label>Name<input id="f-myname" maxlength="20" value="${esc(app.active().name)}"></label></section>` : '';
      return `${name}<section class="card pad sync-card"><h3>Handy und Laptop</h3>
        ${cfg ? `<p>Verbunden mit <b>${esc(cfg.repo)}</b>. Statistiken und Spieler werden von selbst abgeglichen.</p>
          <button type="button" class="btn" data-sync="now">Jetzt abgleichen</button>
          <button type="button" class="btn ghost" data-sync="off">Trennen</button>`
        : `<p>Hält die Statistiken auf beiden Geräten gleich. Füg hier deinen GitHub-Schlüssel ein, auf beiden Geräten denselben.</p>
          <input type="password" id="f-token" autocomplete="off" placeholder="Schlüssel einfügen" aria-label="GitHub-Schlüssel">
          <button type="button" class="btn" data-sync="connect">Verbinden</button>`}
        <p class="err" id="sync-msg" role="status">${esc(status)}</p></section>`;
    }

    $('#options').addEventListener('click', e => {
      const act = e.target.closest('[data-sync]')?.dataset.sync;
      if (act === 'connect') connect();
      else if (act === 'now') run();
      else if (act === 'off') { localStorage.removeItem('darts.sync'); status = 'Getrennt. Auf diesem Gerät bleibt alles erhalten.'; app.redraw(); }
    });
    $('#options').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'f-token') connect(); });
    $('#options').addEventListener('change', e => {
      if (e.target.id !== 'f-myname') return;
      Object.assign(app.active(), {name: e.target.value.trim() || PLACEHOLDER, upd: Date.now()});
      saveSettings();
      soon();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });
    root.addEventListener('online', soon);

    return {card, soon, run};
  };

  if (typeof module !== 'undefined') module.exports = {merge, same};
})(this);
