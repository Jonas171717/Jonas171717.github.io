/* Oberfläche: Startseite, Match-Einstellungen, Match, Ergebnis, Speichern. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = t => String(t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const de = n => n === null ? '–' : n.toFixed(1).replace('.', ',');
  const pct = n => n === null ? '–' : Math.round(n * 100) + ' %';

  /* ---------- Speichern ---------- */
  let canStore = true;
  function load(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch { canStore = false; return fallback; }
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { canStore = false; $('#nostore').hidden = false; }
    if (key === 'darts.karriere' || key === 'darts.matches') sync?.touch();      // Spielstand für das andere Gerät
  }
  const settings = Object.assign({
    mode: 'light', color: 'rot', sound: true, volume: 1, voice: true, crowd: true, walkon: 'turniere', input: 'score'
  }, load('darts.settings', {}));
  settings.setup = Object.assign({start: '501', type: 'pro', opp: 'Computer', avg: 44, pro: 'Luke Littler', myAvg: 44,
    guest: 'Gast', legs: 3, sets: 1, starter: 'me', stage: 'quick', dbl: true,
    tLength: 'verkuerzt', tDraw: 'echt', kLength: 'verkuerzt', kTab: 'news', kRank: 'oom',
    trWho: '', trRange: '2-40', trDarts: '6', trFail: 'bleibt', trStart: '121', trFoe: 'solo', trBot: '40', trRival: '', dWho: '', trRing: 'single', trRoute: true, sWho: '', sTab: 'cups', sKind: 'alle', sGame: 'alle'}, settings.setup);
  // Die frühere Länge "Kurz" heißt jetzt "Jones"
  for (const key of ['tLength', 'kLength']) if (settings.setup[key] === 'kurz') settings.setup[key] = 'jones';
  // Eigene Spieler; der erste hat die Kennung "du" (so heißt auch sein Foto)
  if (!settings.players?.length) settings.players = [{id: 'du', name: settings.name || 'Dein Name', nick: '', nat: 'GER', color: ''}];
  if (!settings.players.some(p => p.id === settings.activeId)) settings.activeId = settings.players[0].id;
  const active = () => settings.players.find(p => p.id === settings.activeId);
  let editing = settings.activeId;
  const edited = () => settings.players.find(p => p.id === editing) || active();
  let saved = load('darts.matches', []);
  let tours, career, trainer, honours, walk, statistik, umzug, sync, daily;   // Turniere, Karriere, Training, Erfolge, Walk-on, Statistik, Abgleich: eigene Dateien
  const handy = !!window.HANDY;                                  // die schlanke Fassung fürs Handy (js/handy.js)
  const saveSettings = () => store('darts.settings', settings);

  function saveMatch() {
    // frisch lesen: ein zweiter offener Tab darf keine Matches überschreiben
    saved = load('darts.matches', saved).filter(m => m.id !== match.id);
    if (!state.done || match.cfg.tour) saved.unshift({id: match.id, cfg: match.cfg, visits: match.visits, updated: Date.now()});
    store('darts.matches', saved);
    honours.recordMatch(match);
    daily.check();
    if (state.done && match.cfg.challenge) career.challengeDone(match);
  }

  /* ---------- Symbole ---------- */
  const icon = body => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  const ICONS = {
    sound: icon('<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6"/>'),
    mode: icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>'),
    undo: icon('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 6 6"/>'),
    home: icon('<path d="M9 5v14M15 5v14"/>')
  };
  $$('[data-act="sound"],[data-act="mode"],.info [data-act="undo"],.info [data-act="home"]').forEach(b => b.innerHTML = ICONS[b.dataset.act]);
  $$('[data-logo]').forEach(el => el.outerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="var(--accent)"/><circle cx="20" cy="20" r="12" fill="#fff"/><circle cx="20" cy="20" r="6" fill="var(--accent)"/><path d="M20 20L36 4M31 4h5v5" stroke="var(--ink)" stroke-width="3" fill="none" stroke-linecap="round"/></svg>');

  function applyLook() {
    document.body.dataset.mode = settings.mode;
    document.body.dataset.farbe = settings.color;
    $$('[data-color]').forEach(b => b.setAttribute('aria-pressed', b.dataset.color === settings.color));
    $$('[data-act="sound"]').forEach(b => { b.classList.toggle('off', !settings.sound); b.setAttribute('aria-pressed', settings.sound); });
  }

  /* ---------- Fotos: gewähltes Bild, sonst bilder/spieler/<name>.jpg, sonst Initialen ---------- */
  const photos = {};
  const slug = Players.slug;
  const initials = name => name.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';

  function findPhoto(id) {
    if (id in photos) return;
    photos[id] = null;
    const own = load('darts.foto.' + id, null);
    if (own) { photos[id] = own; return; }
    const img = new Image();
    img.onload = () => { photos[id] = `bilder/spieler/${id}.jpg`; paintPhotos(); };
    img.src = `bilder/spieler/${id}.jpg`;
  }
  function paintPhotos() {
    $$('.ava[data-p]').forEach(a => {
      const id = a.dataset.p;
      findPhoto(id);
      const url = photos[id];
      a.textContent = initials(a.dataset.name || active().name);
      a.style.backgroundImage = url ? `url("${url}")` : '';
      a.classList.toggle('foto', !!url);
    });
  }
  let picking = null;
  const ownPhoto = id => !!load('darts.foto.' + id, null);
  /* Am Handy sind die Spielerfotos aus dem privaten Speicher angekommen */
  function photosArrived() {
    for (const id of Object.keys(photos)) if (!photos[id]) delete photos[id];
    paintPhotos();
  }
  function removePhoto(id) {
    store('darts.foto.' + id, null);
    delete photos[id];
    paintPhotos();
  }
  $('#pick').addEventListener('change', e => {
    const file = e.target.files[0], id = picking;
    e.target.value = '';
    if (!file) return;
    const img = new Image(), src = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement('canvas'), side = Math.min(img.width, img.height);
      c.width = c.height = 320;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, 0, side, side, 0, 0, 320, 320);
      photos[id] = c.toDataURL('image/jpeg', .85);
      store('darts.foto.' + id, photos[id]);
      URL.revokeObjectURL(src);
      paintPhotos();
      if (screen === 'mine') refreshMine();
    };
    img.src = src;
  });

  /* ---------- Caller ----------
     Liegt eine Aufnahme in sounds/caller/, wird sie abgespielt, sonst liest die Computerstimme vor. */
  let lines = [], turnOfSpeech = 0, talking = false, talkedAt = 0, playing = null;
  window.speechSynthesis?.getVoices();          // Stimmenliste früh laden

  function bestVoice() {
    const en = window.speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
    const gb = en.filter(v => v.lang === 'en-GB');
    return en.find(v => v.name === 'Google UK English Male')
      || gb.find(v => /Ryan|Thomas/.test(v.name)) || gb.find(v => /George|Male/.test(v.name)) || gb[0] || null;
  }

  function hush() {
    turnOfSpeech++;
    lines = []; talking = false;
    playing?.pause();
    window.speechSynthesis?.cancel();
  }

  /* file = Dateiname ohne .mp3;
     gong = ohne Computerstimme erklingt stattdessen ein Gong */
  function say(text, {file, queue, gong} = {}) {
    if (!settings.sound) return;
    if (!queue) hush();
    lines.push({text, file, gong});
    if (!talking) speakNext();
  }

  function speakNext() {
    const item = lines.shift(), turn = turnOfSpeech;
    talking = !!item;
    talkedAt = Date.now();
    if (!item) return;
    let finished = false;
    const done = () => { if (!finished && turn === turnOfSpeech) { finished = true; speakNext(); } };
    const synthetic = () => {
      if (turn !== turnOfSpeech) return;
      if (!settings.voice) { if (item.gong) Sound.gong(settings.volume); return done(); }
      if (!window.speechSynthesis) return done();
      const u = new SpeechSynthesisUtterance(item.text);
      u.voice = bestVoice();
      u.lang = 'en-GB';
      u.volume = settings.volume;
      u.onend = u.onerror = done;
      window.speechSynthesis.speak(u);
    };
    if (item.file === undefined) return synthetic();
    let fellBack = false;
    const fallback = () => { if (!fellBack) { fellBack = true; synthetic(); } };
    playing = new Audio(`sounds/caller/${item.file}.mp3`);
    playing.volume = settings.volume;
    playing.onended = done;
    playing.onerror = fallback;
    playing.play().catch(fallback);
  }

  /* Publikum: ab 100 Punkten, bei gewonnenem Leg und zum Matchgewinn */
  function react(score, won) {
    if (!settings.sound || !settings.crowd) return;
    const strength = won === 'match' || score === 180 ? 3 : won || score >= 140 ? 2 : score >= 100 ? 1 : 0;
    if (strength) Sound.cheer(settings.volume, strength);
  }

  /* ---------- Dartscheibe ---------- */
  /* marks = leuchtende Felder: {n, ring: 'S'|'D'|'T'|'A' (ganzes Feld)} oder {ring: 'B'|'DB'} für Bull */
  function boardSvg(marks = [], darts = '') {
    const pt = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); };
    const ring = (r1, r2, a1, a2, fill, extra = '') => `<path fill="${fill}"${extra} d="M${pt(r2, a1)}A${r2} ${r2} 0 0 1 ${pt(r2, a2)}L${pt(r1, a2)}A${r1} ${r1} 0 0 0 ${pt(r1, a1)}Z"/>`;
    let s = '<circle r="225" fill="#14151a"/>';
    Engine.ORDER.forEach((n, i) => {
      const a1 = i * 18 - 9, a2 = i * 18 + 9, dark = i % 2 === 0;
      const single = dark ? '#1b1b1d' : '#ecdfbd', hot = dark ? '#c32435' : '#128150';
      s += ring(15.9, 99, a1, a2, single) + ring(99, 107, a1, a2, hot) + ring(107, 162, a1, a2, single) + ring(162, 170, a1, a2, hot);
      const [x, y] = pt(196, i * 18).split(' ');
      s += `<text x="${x}" y="${y}" fill="#f4f4f4" font-family="Bahnschrift,sans-serif" font-size="27" font-weight="700" text-anchor="middle" dominant-baseline="central">${n}</text>`;
    });
    s += '<circle r="15.9" fill="#128150"/><circle r="6.35" fill="#c32435"/>';
    const RADII = {S: [[15.9, 99], [107, 162]], D: [[162, 170]], T: [[99, 107]], A: [[15.9, 170]]};
    for (const m of marks) {
      const look = ` fill-opacity="${m.faint ? .3 : .75}" stroke="#ffd21f" stroke-width="${m.faint ? 2 : 4}"`;
      if (m.ring === 'B' || m.ring === 'DB') s += `<circle r="${m.ring === 'B' ? 15.9 : 6.35}" fill="#ffd21f"${look}/>`;
      else {
        const a = Engine.ORDER.indexOf(m.n) * 18;
        for (const [r1, r2] of RADII[m.ring]) s += ring(r1, r2, a - 9, a + 9, '#ffd21f', look);
      }
    }
    return `<svg viewBox="-228 -228 456 456" role="img" aria-label="Dartscheibe">${s}${darts}</svg>`;
  }
  $('#board').innerHTML = boardSvg([], '<g id="darts"></g>');
  const showDarts = hits => $('#darts').innerHTML = hits.map(h => {
    // Fehlwürfe weit außerhalb am Rand zeigen
    const f = Math.min(1, 218 / (Math.hypot(h.x, h.y) || 1));
    return `<circle cx="${h.x * f}" cy="${h.y * f}" r="7" fill="#ffd21f" stroke="#000" stroke-width="2.5"/>`;
  }).join('');

  /* ---------- Bildschirme ---------- */
  let screen = 'home';
  function go(name) {
    screen = name;
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === name));
    if (name === 'home') renderHome();
    if (name === 'pros') renderPros();
    if (name === 'mine') renderMine();
    if (name === 'events') tours.renderEvents();
    if (name === 'tour') tours.renderTour();
    if (name === 'career') career.render();
    if (name === 'training') trainer.render();
    if (name === 'honours') honours.render();
    if (name === 'stats') statistik.render();
    if (name === 'options') honours.renderOptions();
    paintPhotos();
    honours.collect();
    if (['home', 'result', 'stats', 'options', 'career', 'tour'].includes(name)) sync?.soon();
  }

  /* Nur die Startseite hat Reiter: für alles, was dort keine eigene Kachel hat */
  function renderTabs() {
    const tabs = [['pros', 'Profis'], ['mine', 'Mein Spieler'], ['stats', 'Statistiken'], ['honours', 'Erfolge'], ['options', 'Einstellungen']]
      .filter(([act]) => !handy || act === 'stats' || act === 'options');
    $('[data-tabs]').innerHTML = tabs.map(([act, label]) => `<button data-act="${act}">${label}</button>`).join('');
  }

  const NATION_LIST = Players.countries();
  /* Trikot des Spielers und die zehn Vorschaubilder zur Auswahl */
  const shirt = p => Trikots.svg(p.trikot);
  function paintTrikots(box, p) {
    if (!box.childElementCount) box.innerHTML = Trikots.list.map(t => `<button type="button" data-trikot="${t.id}" aria-label="Trikot ${t.name}" title="${t.name}">${Trikots.svg(t.id, true)}</button>`).join('');
    const mine = Trikots.find(p.trikot).id;
    [...box.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.trikot === mine));
  }
  function setAvatar(el, p) { el.dataset.p = p.id; el.dataset.name = p.name; el.title = p.name + ': Foto wählen'; }

  function renderHome() {
    const me = active();
    $('#homeshirt').innerHTML = shirt(me);
    paintTrikots($('#hometrikots'), me);
    $('#nostore').hidden = canStore;
    umzug?.render();
    $('#homewm').textContent = tours.summary();
    $('#homecareer').textContent = career.summary();
    daily?.render();
    saved = load('darts.matches', saved);
    const quickMatches = saved.filter(m => !m.cfg.tour);
    const played = honours?.recent(10) || [];
    const running = quickMatches.map(m => {
      const s = Engine.replay(m.cfg, m.visits), useSets = m.cfg.sets > 1;
      const score = s.p.map(p => useSets ? p.sets : p.legs).join(':');
      const when = new Date(m.updated).toLocaleString('de-DE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
      return `<li><div><b>${esc(m.cfg.players[0].name)} gegen ${esc(m.cfg.players[1].name)}</b>
        <small>${m.cfg.start} · ${useSets ? 'Sätze' : 'Legs'} ${score} · Rest ${s.p[0].rest}:${s.p[1].rest} · ${when}</small></div>
        <button class="btn" data-resume="${m.id}">Weiter</button>
        <button class="btn ghost" data-delete="${m.id}" aria-label="Löschen">✕</button></li>`;
    });
    const finished = played.map(r => {
      const mine = r.people[0], won = r.winner === mine.side;
      const result = r.people.length > 1 ? `${esc(r.names[r.winner])} gewinnt` : won ? 'Sieg' : 'Niederlage';
      const when = new Date(r.date).toLocaleString('de-DE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'});
      return `<li><div><b>${esc(r.names[0])} gegen ${esc(r.names[1])}</b>
        <small>${esc(r.title || String(r.start))} · ${result} ${r.score.join(':')} · Average ${r.avgs.map(a => de(a)).join(' : ')} · ${when}</small></div></li>`;
    });
    $('#saved').innerHTML = running.concat(finished).join('')
      || '<li class="mute">Noch kein Match gespielt. Jedes Match wird nach jeder Aufnahme automatisch gesichert.</li>';
    $('#homestats').hidden = !finished.length;
  }

  /* ---------- Einstellungen für ein neues Match ---------- */
  const LIMITS = {avg: [15, 110], myAvg: [15, 110], tAvg: [15, 110], kAvg0: [15, 110], kAvg1: [15, 110], tAvg0: [15, 110], tAvg1: [15, 110], legs: [1, 15], sets: [1, 7]};
  const FIELDS = ['avg', 'myAvg', 'legs', 'sets'];       // Zahlenfelder im Schnellmatch
  const limit = (k, v) => Math.round(Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], Number(v) || LIMITS[k][0])));
  $('#prolist').innerHTML = Players.all.map(p => `<option value="${esc(p.name)}">${esc([p.rank ? 'Nr. ' + p.rank : '', p.nick].filter(Boolean).join(' · '))}</option>`).join('');

  function openSetup() {
    const s = settings.setup;
    $('#f-me').innerHTML = settings.players.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    $('#f-me').value = settings.activeId;
    $('#ownlist').innerHTML = settings.players.map(p => `<option value="${esc(p.name)}"></option>`).join('');
    for (const k of ['opp', 'pro', 'guest']) $('#f-' + k).value = s[k];
    for (const k of FIELDS) $('#f-' + k).value = s[k];
    $('#f-stage').value = s.stage;
    $('#f-dbl').checked = s.dbl;
    syncSegments();
    preview();
    go('setup');
  }
  function syncSegments() {
    const s = settings.setup;
    $$('.seg').forEach(g => $$('button', g).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === s[g.dataset.field])));
    $$('[data-for]').forEach(group => {
      const on = group.dataset.for === s.type;
      group.hidden = !on;
      $$('input', group).forEach(i => i.disabled = !on);
    });
  }
  function preview() {
    const pro = Players.find($('#f-pro').value), mine = limit('myAvg', $('#f-myAvg').value);
    $('#f-preview').textContent = pro ? `${pro.name} spielt heute etwa ${de(Players.average(pro, mine))}` : 'Wähle einen Profi aus der Liste.';
  }

  $('#setupform').addEventListener('submit', e => {
    e.preventDefault();
    const s = settings.setup;
    const pro = Players.find($('#f-pro').value);
    if (s.type === 'pro' && !pro) {
      $('#f-pro').setCustomValidity('Diesen Namen gibt es nicht in der Liste.');
      $('#f-pro').reportValidity();
      return;
    }
    settings.activeId = $('#f-me').value;
    s.opp = $('#f-opp').value.trim() || 'Computer';
    s.guest = $('#f-guest').value.trim() || 'Gast';
    if (pro) s.pro = pro.name;
    for (const k of FIELDS) s[k] = limit(k, $('#f-' + k).value);
    s.stage = $('#f-stage').value;
    s.dbl = $('#f-dbl').checked;
    saveSettings();
    const own = p => ({type: 'human', name: p.name, pid: p.id, nick: p.nick, nat: p.nat});
    const me = active();
    let opp;
    if (s.type === 'pro') opp = {type: 'computer', name: pro.name, pid: pro.id, nick: pro.nick, nat: pro.code, avg: Players.average(pro, s.myAvg)};
    else if (s.type === 'computer') opp = {type: 'computer', name: s.opp, pid: slug(s.opp), avg: s.avg};
    else {
      const other = settings.players.find(p => p.id !== me.id && p.name.toLowerCase() === s.guest.toLowerCase());
      opp = other ? own(other) : {type: 'human', name: s.guest, pid: 'gast-' + slug(s.guest)};
    }
    startMatch({
      start: Number(s.start), legs: s.legs, sets: s.sets, stage: s.stage, trackDoubles: s.dbl,
      starter: s.starter === 'me' ? 0 : s.starter === 'opp' ? 1 : Math.round(Math.random()),
      players: [own(me), opp]
    });
  });

  /* ---------- Profis ---------- */
  const MONTHS = {January: 'Januar', February: 'Februar', March: 'März', April: 'April', May: 'Mai', June: 'Juni', July: 'Juli', August: 'August', September: 'September', October: 'Oktober', November: 'November', December: 'Dezember'};
  const germanDate = t => t.replace(/^(\d+) (\w+)/, (_, d, m) => `${d}. ${MONTHS[m] || m}`);
  $('#p-nation').innerHTML = '<option value="">Alle Nationen</option>' +
    NATION_LIST.filter(([code]) => Players.all.some(p => p.code === code)).map(([code, name]) => `<option value="${code}">${esc(name)}</option>`).join('');
  $('#p-source').textContent = `Weltrangliste vom ${germanDate(Players.stand)}, Daten aus der englischen Wikipedia (CC BY-SA). Die Abstufung ist aus Rang und WM-Average berechnet.`;

  function renderPros() {
    $('#p-avg').value = settings.setup.myAvg;
    listPros();
  }
  function listPros() {
    const q = $('#p-search').value.trim().toLowerCase(), nation = $('#p-nation').value, onlyWm = $('#p-wm').checked;
    const mine = limit('myAvg', $('#p-avg').value);
    const rows = Players.all.filter(p => (!q || (p.name + ' ' + p.nick).toLowerCase().includes(q)) && (!nation || p.code === nation) && (!onlyWm || p.wm));
    $('#p-table').innerHTML = `<thead><tr><th>Rang</th><th>Spieler</th><th>Nation</th><th>Preisgeld</th><th>Stärke</th><th>Spielt bei dir</th><th></th></tr></thead><tbody>` +
      (rows.map(p => `<tr><td class="num">${p.rank || '–'}</td>
        <td class="who"><span class="ava" data-p="${p.id}" data-name="${esc(p.name)}" title="${esc(p.name)}: Foto wählen"></span><span>${esc(p.name)}<small>${p.nick ? '„' + esc(p.nick) + '“' : ''}</small></span></td>
        <td title="${esc(p.country)}">${p.code}</td><td class="num">${p.money ? '£' + p.money.toLocaleString('de-DE') : '–'}</td>
        <td class="num">${p.offset > 0 ? '+' : ''}${de(p.offset)}</td><td class="num plays">${de(Players.average(p, mine))}</td>
        <td><button class="btn" data-pro="${esc(p.name)}">Spielen</button></td></tr>`).join('') || '<tr><td colspan="7">Niemand gefunden.</td></tr>') + '</tbody>';
    paintPhotos();
  }
  for (const id of ['p-search', 'p-nation', 'p-wm']) $('#' + id).addEventListener('input', listPros);
  $('#p-avg').addEventListener('change', e => {
    settings.setup.myAvg = limit('myAvg', e.target.value);
    saveSettings();
    renderPros();
  });

  /* ---------- Eigene Spieler ---------- */
  $('#m-nat').innerHTML = NATION_LIST.map(([code, name]) => `<option value="${code}">${esc(name)}</option>`).join('');

  function renderMine() {
    const p = edited();
    editing = p.id;
    $('#m-name').value = p.name;
    $('#m-nick').value = p.nick;
    $('#m-nat').value = p.nat;
    refreshMine();
  }
  function refreshMine() {
    const p = edited();
    $('#m-list').innerHTML = settings.players.map(x => `<li><button type="button" data-own="${x.id}" aria-pressed="${x.id === editing}">
      <span class="ava" data-p="${x.id}" data-name="${esc(x.name)}"></span>${esc(x.name)}${[x.id === settings.activeId ? 'aktiv' : '', career.has(x.id) ? 'Karriere' : ''].filter(Boolean).map(t => `<em>${t}</em>`).join('')}</button></li>`).join('');
    $('#m-shirt').innerHTML = shirt(p);
    paintTrikots($('#m-trikots'), p);
    setAvatar($('#m-ava'), p);
    $('#m-nophoto').hidden = !ownPhoto(p.id);
    showMusic(p.id);
    paintWalkOn(p);
    $('#m-use').disabled = p.id === settings.activeId;
    $('#m-delete').disabled = settings.players.length === 1;
    paintPhotos();
  }
  /* Lichtfarbe, Effekt und Nebel des eigenen Walk-ons */
  function paintWalkOn(p) {
    const set = WalkOnStil.style(p, p.name);
    $('#m-wocolor').innerHTML = WalkOnStil.COLORS.map(([v, name, col]) => `<button type="button" data-look="color" data-v="${v}" style="background:${col}" aria-label="Licht ${name}" title="${name}" aria-pressed="${set.color === v}"></button>`).join('');
    $('#m-woeffect').innerHTML = WalkOnStil.EFFECTS.map(([v, name]) => `<button type="button" data-look="effect" data-v="${v}" aria-pressed="${set.effect === v}">${name}</button>`).join('');
    $('#m-wofog').checked = set.fog;
  }
  function setWalkOn(key, value) {
    const p = edited();
    p.walk = {...WalkOnStil.style(p, p.name), [key]: value};
    p.upd = Date.now();
    saveSettings();
    paintWalkOn(p);
  }
  $('#m-wofog').addEventListener('change', e => setWalkOn('fog', e.target.checked));

  async function showMusic(id) {
    const m = await Sound.music.get(id);
    if (edited().id !== id) return;
    $('#m-music').textContent = m ? 'Walk-on-Musik: ' + m.name : 'Ohne eigene Datei spielt beim Walk-on eine kurze Melodie.';
    $('#m-musicoff').hidden = !m;
  }
  let listening = null;
  function stopListening() {
    listening?.stop();
    listening = null;
    $('#m-listen').textContent = 'Anhören';
  }
  async function listen() {
    if (listening) return stopListening();
    const p = edited(), own = await Sound.music.get(p.id);
    Sound.unlock();
    listening = own ? Sound.play(own.blob, settings.volume) : Sound.fanfare(p.name, settings.volume);
    $('#m-listen').textContent = 'Stopp';
  }
  $('#pickmusic').addEventListener('change', async e => {
    const file = e.target.files[0], id = editing;
    e.target.value = '';
    if (!file) return;
    stopListening();
    if (file.size > 20e6) { $('#m-music').textContent = 'Die Datei ist größer als 20 MB. Nimm eine kürzere.'; return; }
    try { await Sound.music.set(id, file.name, file); showMusic(id); }
    catch { $('#m-music').textContent = 'Chrome konnte die Musik nicht speichern.'; }
  });
  for (const [id, key] of [['m-name', 'name'], ['m-nick', 'nick'], ['m-nat', 'nat']]) $('#' + id).addEventListener('input', e => {
    const p = edited();
    p[key] = e.target.value.trim() || (key === 'name' ? 'Spieler' : '');
    p.upd = Date.now();
    saveSettings();
    refreshMine();
  });

  /* ---------- Match ---------- */
  let match = null, state = null;
  let timers = [], pending = null;     // pending = Computeraufnahme, die gerade gezeigt wird
  let entry = [];                      // einzeln eingegebene Darts der laufenden Aufnahme
  const byDart = () => settings.input === 'darts';
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  function stopTimers() { timers.forEach(clearTimeout); timers = []; }

  async function startMatch(cfg) {
    if (walk.open()) return;
    // Tagesform: der Computer spielt in diesem Match etwas über oder unter seinem Average
    for (const p of cfg.players.flatMap(x => x.members || [x]))
      if (p.type === 'computer') p.form = Math.max(10, p.avg + Math.max(-2, Math.min(2, Bot.gauss(Math.random) * 1.2)));
    if (settings.walkon === 'immer' || (settings.walkon === 'turniere' && cfg.tour)) await walk.run(cfg);
    openMatch({id: Date.now().toString(36), cfg, visits: []});
    say('Game on', {file: 'gameon', gong: true});
  }

  function openMatch(m) {
    stopTimers();
    pending = null;
    entry = [];
    match = {id: m.id, cfg: m.cfg, visits: m.visits.slice()};
    state = Engine.replay(match.cfg, match.visits);
    const stage = match.cfg.stage;
    $$('#match .wall').forEach(w => w.className = w.className.replace(/ ?stage-\w+/g, '') + ' stage-' + stage);
    $('#banner').textContent = match.cfg.title || $(`#f-stage option[value="${stage}"]`).textContent;
    $('#caller').textContent = '';
    buildPlayers();
    saveMatch();
    go('match');
    render();
    nextTurn(900);
  }

  function buildPlayers() {
    $$('#match .player').forEach((card, i) => {
      const p = match.cfg.players[i], id = p.pid || (i === 0 ? 'du' : slug(p.name));
      const avatar = (q, qid) => `<span class="ava big" data-p="${qid}" data-name="${esc(q.name)}" title="${esc(q.name)}: Foto wählen"></span>`;
      const sub = p.members ? p.members.map(m => m.name).join(' · ') : [p.nick ? '„' + p.nick + '“' : '', p.nat || ''].filter(Boolean).join(' · ');
      card.innerHTML = `
        ${p.members ? `<div class="pair">${p.members.map(m => avatar(m, m.pid)).join('')}</div>` : avatar(p, id)}
        <h2>${esc(p.name)}</h2>
        <div class="sub">${esc(sub)}</div>
        <div class="legs"></div>
        <div class="rest num"></div>
        <div class="say" aria-live="polite"></div>
        <div class="darts3" hidden></div>
        <form class="entry${byDart() ? ' free' : ''}">
          <input class="num" inputmode="${handy ? 'none' : byDart() ? 'text' : 'numeric'}" enterkeyhint="done" autocomplete="off" maxlength="${byDart() ? 20 : 3}" placeholder="${handy ? 'Punkte' : byDart() ? 'z.B. t20 + Enter' : 'Punkte + Enter'}" aria-label="Aufnahme von ${esc(p.name)}">
        </form>
        <div class="avgbox"><div><small>Average</small><b class="num"></b></div><div><small>First 9</small><b class="num"></b></div></div>`;
    });
  }

  /* Darts der letzten Computeraufnahme im laufenden Leg (end = diese Aufnahme hat ein Leg beendet) */
  function lastBotVisit() {
    const last = match.visits.length - 1;
    for (let k = last; k >= 0; k--) {
      const v = match.visits[k];
      if (v.end && k < last) return null;
      if (v.hits) return v;
    }
    return null;
  }

  const atThrow = () => Engine.thrower(match.cfg, state);

  let notice = ['', ''];               // Meldung je Spieler (Fehler, Überworfen)
  function render() {
    const cfg = match.cfg, useSets = cfg.sets > 1;
    $('#i-game').textContent = cfg.start + (cfg.doubleIn ? ' DI/DO' : ' DO');
    $('#i-length').textContent = useSets ? `${cfg.sets} Sätze` : `${cfg.legs} ${cfg.legs === 1 ? 'Leg' : 'Legs'}${cfg.margin2 ? ', +2' : ''}`;
    const deciding = cfg.tiebreak && state.p.every(p => p.sets === cfg.sets - 1) && state.p.every(p => p.legs >= cfg.legs - 1);
    const suddenDeath = deciding && state.p.every(p => p.legs === 2 * cfg.legs - 1);
    const close = cfg.margin2 && state.p.every(p => p.legs >= cfg.legs - 1);
    const last = close && state.p.every(p => p.legs === cfg.legs + 2);
    $('#i-now').textContent = suddenDeath || last ? 'Sudden Death' : deciding ? `Tie-Break, Leg ${state.legNo}` : close ? `Leg ${state.legNo}, +2 nötig` : useSets ? `Satz ${state.setNo}, Leg ${state.legNo}` : `Leg ${state.legNo}`;
    $('[data-act="undo"]', $('#match')).disabled = !pending && !entry.length && Engine.undo(cfg, match.visits) === match.visits;

    $$('#match .player').forEach((card, i) => {
      const p = state.p[i], sum = Engine.summary(p.stats);
      const turn = !state.done && state.turn === i;
      const team = !!cfg.players[i].members;
      const who = turn ? atThrow() : cfg.players[i];
      const human = turn && who.type === 'human';
      const typing = human;
      card.classList.toggle('turn', turn);
      $('.legs', card).innerHTML = (useSets ? `<span>Sätze ${p.sets}</span>` : '') + `<span>Legs ${p.legs}</span>`;
      // Beim Einzeldart zählt der Rest schon während der Aufnahme herunter
      const darting = typing && byDart();
      const partly = darting && entry.length ? Engine.visitFromDarts(p.rest, entry, cfg.doubleIn && p.rest === cfg.start) : null;
      const rest = partly ? partly.left : p.rest;
      $('.rest', card).textContent = rest;
      const slots = $('.darts3', card);
      slots.hidden = !darting;
      if (darting) slots.innerHTML = DartPad.slots(entry, partly ? partly.score : 0);

      const say = $('.say', card), route = Engine.checkout(rest, darting ? 3 - entry.length : 3);
      say.classList.toggle('err', !!notice[i]);
      if (notice[i]) say.textContent = notice[i];
      else if (human && route) say.innerHTML = `${team ? esc(who.name) + ' · ' : ''}Checkout: <b>${route.join(' · ')}</b>`;
      else if (human && cfg.doubleIn && rest === cfg.start) say.textContent = (team ? who.name + ': ' : '') + 'erst ein Doppel, dann zählt es';
      else if (human) say.textContent = team ? who.name + ' wirft' : '';
      else say.textContent = turn && team ? who.name + ' wirft' : '';

      $('.entry', card).classList.toggle('inactive-space', !typing);
      const out = $$('.avgbox b', card);
      out[0].textContent = de(sum.avg);
      out[1].textContent = de(sum.first9);
    });

    if (!pending) { const v = lastBotVisit(); showDarts(v ? v.hits : []); }
    $('#m-pad').hidden = !(byDart() && !state.done && !pending && atThrow().type === 'human');
    $('[data-act="skip"]').hidden = !pending;
    paintPhotos();
    focusInput();
  }

  function focusInput() {
    if (handy || screen !== 'match' || !$('#ask').hidden) return;     // am Handy tippt man auf dem eigenen Zahlenfeld
    const input = $('.entry:not(.inactive-space) input', $('#match'));
    if (input) input.focus({preventScroll: true});
  }

  function nextTurn(delay) {
    if (state.done || atThrow().type !== 'computer') return;
    later(computerTurn, delay);
  }

  function botVisit(i, p) {
    const cfg = match.cfg, side = state.p[i], mates = cfg.players[i].members;
    // wirfst du im Team mit, gleicht der Computerpartner dein Leg nicht aus
    if (mates?.some(m => m.type === 'human'))
      return Bot.throwVisit(side.rest, Bot.sigmaFor(p.form), Math.random, cfg.doubleIn && side.rest === cfg.start);
    const form = mates ? mates.reduce((sum, m) => sum + m.form, 0) / mates.length : p.form;
    return Bot.legVisit({rest: side.rest, start: cfg.start, darts: side.legDarts, visits: side.legVisits, doubleIn: cfg.doubleIn}, form);
  }

  function computerTurn() {
    const i = state.turn, p = atThrow(), rest = state.p[i].rest;
    notice = ['', ''];
    pending = Object.assign(botVisit(i, p), {shown: 0});
    showDarts([]);
    $('#caller').textContent = '';
    const step = () => {
      pending.shown++;
      showDarts(pending.hits.slice(0, pending.shown));
      $('#caller').textContent = pending.hits[pending.shown - 1].t;
      render();
      later(pending.shown < pending.hits.length ? step : finishPending, 750);
    };
    render();
    later(step, 450);
  }

  function finishPending() {
    if (!pending) return;
    stopTimers();
    const {shown, ...visit} = pending;
    pending = null;
    commit(visit);
  }

  /* Eine Aufnahme übernehmen, ansagen und speichern */
  function commit(visit) {
    match.visits.push(visit);
    state = Engine.replay(match.cfg, match.visits);
    const r = state.last, name = match.cfg.players[r.player].name;
    if (r.legWon) visit.end = true;
    notice = ['', ''];
    entry = [];
    saveMatch();

    let call, delay = 1100;
    react(r.score, r.matchWon ? 'match' : r.legWon);
    $('#caller').classList.toggle('max', r.score === 180);
    if (r.matchWon) { call = `Game, Set and Match: ${name}`; say('Game shot, and the match', {file: 'match', gong: !settings.crowd}); }
    else if (r.legWon) {
      call = r.setWon ? `Satz für ${name}!` : `Game shot! Leg für ${name}`;
      say(r.setWon ? 'Game shot, and the set' : 'Game shot, and the leg', {file: r.setWon ? 'set' : 'leg', gong: !settings.crowd});
      delay = 2600;
    } else {
      call = r.bust ? 'Überworfen' : String(r.score);
      say(r.bust || !r.score ? 'No score' : r.score === 180 ? 'One hundred and eighty!' : String(r.score), {file: r.bust ? 0 : r.score});
      if (r.bust) notice[r.player] = 'Überworfen';
    }
    $('#caller').textContent = call;
    render();
    if (state.done) {
      later(showResult, 1800);
    } else nextTurn(delay);
  }

  /* ---------- Eingabe eines Menschen ---------- */
  async function enter(score) {
    if (!match || state.done || pending || atThrow().type !== 'human' || !$('#ask').hidden) return false;
    const i = state.turn, rest = state.p[i].rest;
    const error = Engine.validate(rest, score, match.cfg.doubleIn && rest === match.cfg.start);
    if (error) { notice[i] = error; render(); return false; }
    const visit = {score, darts: 3, dbl: null};
    const q = Engine.questions(match.cfg, rest, score);
    if (q) {
      const asked = match;
      const answers = await askDarts(q, rest, score);
      if (!answers || match !== asked) { focusInput(); return false; }
      if (answers.darts) visit.darts = answers.darts;
      else if (score === rest) visit.darts = Engine.minDarts(rest);
      if (answers.dbl !== undefined) visit.dbl = answers.dbl;
    } else if (score === rest) visit.darts = Engine.minDarts(rest);
    stopTimers();
    commit(visit);
    return true;
  }

  /* ---------- Dart für Dart ---------- */
  function addDart(label) {
    if (!match || state.done || pending || atThrow().type !== 'human' || !$('#ask').hidden) return false;
    const i = state.turn, rest = state.p[i].rest;
    notice = ['', ''];
    entry.push(label);
    const v = Engine.visitFromDarts(rest, entry, match.cfg.doubleIn && rest === match.cfg.start);
    if (!v.complete) { render(); return false; }
    stopTimers();
    commit({score: v.score, darts: v.darts, dbl: v.dbl, d: v.d, ...(v.bust ? {bust: true} : {})});
    return true;                        // die Aufnahme ist zu Ende
  }
  function popDart() {
    entry.pop();
    render();
  }
  /* Getippt: ein Dart oder mehrere mit Leerzeichen, z.B. „t20 20 5“ */
  function typedDarts(text) {
    const labels = text.split(/[\s,;]+/).filter(Boolean).map(t => [t, Engine.parseDart(t)]);
    const wrong = labels.find(([, label]) => !label);
    return wrong ? {error: `„${wrong[0]}“ kenne ich nicht. Beispiele: 20, t20, d16, 25, bull, 0`} : {labels: labels.map(x => x[1])};
  }
  DartPad.mount($('#m-pad'), label => { addDart(label); focusInput(); }, () => { popDart(); });

  /* ---------- Einsprechen ---------- */
  // falls Chrome das Ende einer Ansage verschluckt, wird nach ein paar Sekunden trotzdem wieder zugehört
  const callerTalks = () => talking && Date.now() - talkedAt < 6000;
  function wantVoice() {
    if (!settings.mic) return null;
    const playingHere = screen === 'match' && match && !state.done, mode = screen === 'training' ? trainer.listening() : null;
    if (!playingHere && !mode) return null;
    if (callerTalks() || walk.open()) return 'wait';
    if (dialog) return dialog.key ? 'hits' : 'wait';          // Rückfrage nach den Doppel-Darts: eine Zahl
    if (mode) return mode;
    return pending || atThrow().type !== 'human' ? 'wait' : settings.input;
  }
  function heardVoice(r) {
    if (dialog) { if (r.undo) dialog.close(null); else if (r.hits !== undefined) dialog.key?.(String(r.hits)); return; }
    if (screen === 'training') return trainer.heard(r);
    if (r.undo) { if (entry.length) popDart(); else undo(); }
    else if (r.darts) { for (const label of r.darts) if (addDart(label)) break; }
    else if (r.score !== undefined) enter(r.score);
  }

  /* ---------- Dialoge ---------- */
  let dialog = null;                   // {close, key}
  function openDialog(title, build) {
    return new Promise(resolve => {
      const close = value => { $('#ask').hidden = true; dialog = null; resolve(value); };
      $('#ask-title').textContent = title;
      $('#ask-body').innerHTML = '';
      $('#ask-buttons').innerHTML = '';
      dialog = {close, key: null};
      build(close);
      $('#ask').hidden = false;
      document.activeElement?.blur();
    });
  }
  function button(label, cls, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = label; b.onclick = onClick;
    return b;
  }
  const confirmDialog = (title, text, yes) => openDialog(title, close => {
    $('#ask-body').innerHTML = `<p>${esc(text)}</p>`;
    $('#ask-buttons').append(button(yes, 'btn', () => close(true)), button('Abbrechen', 'btn ghost', () => close(false)));
  });

  const choose = (title, options) => openDialog(title, close => {
    $('#ask-buttons').append(...options.map(o => button(o.label, 'btn', () => close(o.value))), button('Abbrechen', 'btn ghost', () => close(null)));
  });

  function askDarts(q, rest, score) {
    const finish = score === rest;
    return openDialog(finish ? `${rest} gecheckt!` : 'Darts aufs Doppel?', close => {
      const answer = {};
      const route = Engine.checkout(rest);
      const draw = () => {
        const body = $('#ask-body');
        body.innerHTML = '';
        const row = (label, key, options) => {
          const p = document.createElement('p'); p.textContent = label;
          const box = document.createElement('div'); box.className = 'choice';
          options.forEach(n => {
            const b = button(String(n), '', () => pick(key, n));
            b.setAttribute('aria-pressed', answer[key] === n);
            box.append(b);
          });
          body.append(p, box);
        };
        if (q.darts) row('Mit wie vielen Darts?', 'darts', q.darts);
        if (q.dbl) row(finish ? 'Wie viele davon aufs Doppel?' : 'Wie viele Darts gingen aufs Doppel?', 'dbl', dblOptions());
      };
      const dblOptions = () => {
        if (!finish) return q.dbl;
        const darts = answer.darts || (q.darts ? 3 : route.length);
        return q.dbl.filter(n => n <= darts - route.length + 1);
      };
      const pick = (key, n) => {
        answer[key] = n;
        if (key === 'darts' && q.dbl) {
          const options = dblOptions();
          if (options.length === 1) answer.dbl = options[0];
          else if (!options.includes(answer.dbl)) delete answer.dbl;
        }
        if ((!q.darts || answer.darts) && (!q.dbl || answer.dbl !== undefined)) close(answer);
        else draw();
      };
      if (!q.darts && q.dbl && dblOptions().length === 1) answer.dbl = dblOptions()[0];
      if (!q.darts && answer.dbl !== undefined) { setTimeout(() => close(answer)); return; }
      dialog.key = k => {
        const n = Number(k);
        if (q.darts && !answer.darts) { if (q.darts.includes(n)) pick('darts', n); }
        else if (q.dbl && dblOptions().includes(n)) pick('dbl', n);
      };
      draw();
      $('#ask-buttons').append(button('Abbrechen (Esc)', 'btn ghost', () => close(null)));
    });
  }

  /* ---------- Ergebnis ---------- */
  function showResult() {
    const cfg = match.cfg, useSets = cfg.sets > 1, w = state.winner;
    const head = $('#r-head');
    head.className = 'winner wall stage-' + cfg.stage;
    head.innerHTML = `<h1>${esc(cfg.players[w].name)} gewinnt</h1><p>${useSets ? 'Sätze' : 'Legs'} ${state.p.map(p => useSets ? p.sets : p.legs).join(' : ')}</p>`;
    const [a, b] = state.p.map(p => ({...p.stats, ...Engine.summary(p.stats)}));
    const rows = [
      ['Average', s => de(s.avg)], ['First 9', s => de(s.first9)],
      ['Checkout', s => s.doubles ? `${pct(s.checkout)} (${s.coHit}/${s.doubles})` : '–'],
      ['Höchstes Finish', s => s.highFinish || '–'], ['Höchste Aufnahme', s => s.highVisit],
      ['180er', s => s.s180], ['140+', s => s.s140], ['100+', s => s.s100],
      ['Bestes Leg', s => s.bestLeg ? s.bestLeg + ' Darts' : '–'], ['Gewonnene Legs', s => s.legsTotal]
    ];
    $('#r-table').innerHTML = `<tr><th>${esc(cfg.players[0].name)}</th><th></th><th>${esc(cfg.players[1].name)}</th></tr>` +
      rows.map(([label, f]) => `<tr><td>${f(a)}</td><td class="label">${label}</td><td>${f(b)}</td></tr>`).join('');
    $('[data-act="rematch"]').hidden = !!cfg.tour;
    $('#r-home').textContent = cfg.tour ? 'Zurück zum Turnier' : cfg.challenge ? 'Zurück zur Karriere' : 'Zur Startseite';
    $('#r-home').classList.toggle('ghost', !cfg.tour);
    go('result');
  }

  function undo() {
    if (!match) return;
    if (entry.length) return popDart();      // erst die einzelnen Darts zurück
    pending = null;
    stopTimers();
    const visits = Engine.undo(match.cfg, match.visits);
    if (visits === match.visits) { render(); nextTurn(700); return; }
    hush();
    notice = ['', ''];
    openMatch({id: match.id, cfg: match.cfg, visits});
    $('#caller').textContent = 'Aufnahme zurückgenommen';
  }

  function leaveMatch() {
    if (pending) finishPending();      // angefangenen Computerwurf noch speichern
    stopTimers();
    hush();
    const tour = match?.cfg.tour, challenge = match?.cfg.challenge;
    match = state = null;
    if (tour) tours.open(tour.career ? 'career' : tour.ev || 'wm');
    else go(challenge ? 'career' : 'home');
  }

  /* ---------- Bedienung ---------- */
  document.addEventListener('click', async e => {
    const avatar = e.target.closest('.ava[data-p]');
    if (avatar) { picking = avatar.dataset.p; $('#pick').click(); return; }
    const b = e.target.closest('button');
    if (!b) return;
    const act = b.dataset.act, seg = b.closest('.seg');
    if (listening && act !== 'listen') stopListening();
    if (seg) {
      const s = settings.setup, field = seg.dataset.field;
      s[field] = b.dataset.v;
      saveSettings();
      syncSegments();
      if (field === 'tLength') tours.renderFormat();
      if (field.startsWith('k')) career.segment(field);
      if (field.startsWith('tr')) trainer.segment(field);
      if (['sTab', 'oSound', 'oVoice', 'oCrowd', 'oWalk', 'oInput', 'oMic'].includes(field)) honours.segment(field);
      if (['sKind', 'sGame'].includes(field)) statistik.segment(field);
    } else if (b.dataset.step) {
      const [k, d] = b.dataset.step.split(':'), input = $('#f-' + k);
      input.value = limit(k, Number(input.value) + Number(d));
      input.dispatchEvent(new Event('change', {bubbles: true}));
      preview();
    } else if (b.dataset.color) { settings.color = b.dataset.color; saveSettings(); applyLook(); }
    else if (act === 'mode') { settings.mode = settings.mode === 'dark' ? 'light' : 'dark'; saveSettings(); applyLook(); }
    else if (act === 'sound') {
      settings.sound = !settings.sound; saveSettings(); applyLook();
      if (!settings.sound) hush();
      focusInput();
    }
    else if (act === 'setup') openSetup();
    else if (act === 'events') go('events');
    else if (career.click(b, act)) return;
    else if (trainer.click(b, act)) return;
    else if (act === 'photo') { picking = editing; $('#pick').click(); }
    else if (act === 'nophoto') { removePhoto(editing); refreshMine(); }
    else if (act === 'music') $('#pickmusic').click();
    else if (act === 'listen') listen();
    else if (b.dataset.look) setWalkOn(b.dataset.look, b.dataset.v);
    else if (act === 'wotest') {
      const p = edited();
      walk.run({stage: 'wm', title: 'So sieht dein Walk-on aus', solo: true, players: [{type: 'human', name: p.name, pid: p.id, nick: p.nick, nat: p.nat}]});
    }
    else if (act === 'musicoff') { stopListening(); await Sound.music.remove(editing); showMusic(editing); }
    else if (honours.click(b, act)) return;
    else if (tours.click(b, act)) return;
    else if (act === 'pros') go('pros');
    else if (act === 'mine') { editing = settings.activeId; go('mine'); }
    else if (act === 'randompro') {
      const pool = Players.all.filter(p => p.rank && p.rank <= 128);
      $('#f-pro').value = pool[Math.floor(Math.random() * pool.length)].name;
      $('#f-pro').setCustomValidity('');
      preview();
    }
    else if (act === 'newplayer') {
      const p = {id: 'p' + Date.now().toString(36), name: 'Neuer Spieler', nick: '', nat: 'GER', color: '#1f6fd6'};
      settings.players.push(p);
      editing = p.id;
      saveSettings();
      renderMine();
      $('#m-name').select();
    }
    else if (act === 'homestats') { settings.setup.sKind = 'alle'; settings.setup.sGame = 'alle'; settings.setup.sWho = settings.activeId; go('stats'); }
    else if (act === 'stats') go('stats');
    else if (act === 'useplayer') { settings.activeId = editing; saveSettings(); refreshMine(); }
    else if (act === 'deleteplayer') {
      if (await confirmDialog('Spieler löschen?', `${edited().name} wird entfernt. Gespeicherte Matches bleiben.`, 'Löschen')) {
        Sound.music.remove(editing);
        settings.players = settings.players.filter(p => p.id !== editing);
        store('darts.weg', {...load('darts.weg', {}), ['p:' + editing]: Date.now()});
        if (!settings.players.some(p => p.id === settings.activeId)) settings.activeId = settings.players[0].id;
        editing = settings.activeId;
        saveSettings();
        renderMine();
      }
    }
    else if (b.dataset.pro) { settings.setup.type = 'pro'; settings.setup.pro = b.dataset.pro; openSetup(); }
    else if (b.dataset.own) { editing = b.dataset.own; renderMine(); }
    else if (b.dataset.trikot) {
      const own = !!b.closest('#m-trikots');
      Object.assign(own ? edited() : active(), {trikot: b.dataset.trikot, upd: Date.now()}); saveSettings();
      own ? refreshMine() : renderHome();
    }
    else if (act === 'home') { if (screen === 'match' || screen === 'result') leaveMatch(); else go('home'); }
    else if (act === 'skip') finishPending();
    else if (act === 'undo') undo();
    else if (act === 'rematch') {
      const cfg = JSON.parse(JSON.stringify(match.cfg));
      cfg.starter = 1 - cfg.starter;
      startMatch(cfg);
    }
    else if (b.dataset.quick) enter(Number(b.dataset.quick));
    else if (b.dataset.resume) { const m = saved.find(x => x.id === b.dataset.resume); if (m) openMatch(m); }
    else if (b.dataset.delete) {
      const id = b.dataset.delete;
      if (await confirmDialog('Match löschen?', 'Der Spielstand ist danach weg, und das Spiel zählt auch nicht mehr in deinen Statistiken.', 'Löschen')) {
        saved = load('darts.matches', saved).filter(x => x.id !== id);
        store('darts.matches', saved);
        honours.forget(id);
        daily.check();
        renderHome();
        sync.soon();
      }
    }
  });

  window.addEventListener('storage', () => { if (screen === 'home') renderHome(); });

  document.addEventListener('submit', async e => {
    const form = e.target.closest('.entry');
    if (!form) return;
    e.preventDefault();
    const input = $('input', form), text = input.value.trim();
    if (form.classList.contains('free')) {
      if (!text) return;
      if (form.closest('#training')) return trainer.typed(typedDarts(text));
      const {labels, error} = typedDarts(text);
      if (error) { notice[state.turn] = error; render(); input.select(); return; }
      input.value = '';
      for (const label of labels) if (addDart(label)) break;
      return;
    }
    if (!/^\d{1,3}$/.test(text)) return;
    if (form.closest('#training')) return trainer.score(Number(text));
    if (await enter(Number(text))) input.value = '';
    else input.select();
  });

  document.addEventListener('input', e => {
    if (e.target.matches('.entry:not(.free) input')) e.target.value = e.target.value.replace(/\D/g, '');
  });

  document.addEventListener('keydown', e => {
    if (dialog) {
      if (e.key === 'Escape') dialog.close(null);
      else if (dialog.key && /^\d$/.test(e.key)) { e.preventDefault(); dialog.key(e.key); }
      return;
    }
    if (screen === 'training') return trainer.key(e);
    if (screen !== 'match') return;
    if (pending && (e.key === ' ' || e.key === 'Escape')) { e.preventDefault(); finishPending(); }
    else if (e.ctrlKey && e.key.toLowerCase() === 'z' && !e.target.value) { e.preventDefault(); undo(); }
    else if (e.key === 'Backspace' && entry.length && !e.target.value) { e.preventDefault(); popDart(); }
  });

  $('#f-pro').addEventListener('input', e => { e.target.setCustomValidity(''); preview(); });
  $('#f-pro').addEventListener('focus', e => e.target.select());
  $('#f-myAvg').addEventListener('input', preview);

  const removeMatches = test => { saved = load('darts.matches', saved).filter(m => !test(m)); store('darts.matches', saved); };
  career = KarriereUI({$, $$, esc, de, load, store, settings, saveSettings, limit, go, confirmDialog, syncSegments, removeMatches,
    openTour: () => tours.open('career'), settle: () => tours.settle(), startMatch, paintPhotos, boardSvg});
  tours = TourUI({$, $$, esc, de, load, store, settings, saveSettings, active, limit, go, openMatch, startMatch, confirmDialog,
    paintPhotos, syncSegments, matches: () => saved, removeMatches, career});
  trainer = TrainingUI({$, esc, load, store, settings, saveSettings, active, go, say, react, boardSvg, choose, confirmDialog, syncSegments,
    record: s => { honours.recordTraining(s); daily.check(); }});
  walk = WalkOn({$, esc, de, settings, slug, paintPhotos, bestVoice});
  honours = ErfolgeUI({$, esc, de, load, store, settings, saveSettings, active, go, applyLook, confirmDialog, syncSegments, hush,
    cards: () => sync.card(),
    careerData: () => career.data(), tournaments: () => tours.finished(),
    test: () => { Sound.unlock(); react(180); say('One hundred and eighty!', {file: 180}); },
    previewWalkOn: () => {
      const me = active(), pro = Players.find('Luke Littler');
      walk.run({stage: 'wm', title: 'So sieht der Walk-on aus', players: [{type: 'human', name: me.name, pid: me.id, nick: me.nick, nat: me.nat},
        {type: 'computer', name: pro.name, pid: pro.id, nick: pro.nick, nat: pro.code, avg: Players.average(pro, settings.setup.myAvg)}]});
    }});
  statistik = StatistikUI({$, esc, de, load, settings, saveSettings, active, syncSegments, history: () => honours.history()});
  umzug = Umzug({box: $('#umzug'), wanted: () => settings.mic, pack: honours.packAll, unpack: Erfolge.unpack, apply: honours.applyData,
    confirm: confirmDialog, flash: () => location.reload()});
  daily = Daily({$, esc, load, store, settings, saveSettings, active, history: () => honours.history(), changed: () => sync.soon()});
  sync = Abgleich({$, esc, load, store, settings, saveSettings, active, handy,
    drills: list => trainer.drills(list),
    redraw: () => { if (screen === 'options') honours.renderOptions(); },
    changed: () => {                       // neue Daten vom anderen Gerät
      if (screen === 'home') renderHome();
      else if (screen === 'stats') statistik.render();
      else if (screen === 'options' && !$('#options input:focus')) honours.renderOptions();
      paintPhotos();
    },
    photosArrived,
    busy: () => screen === 'match' || screen === 'result' || !$('#ask').hidden,
    careerApplied: both => {                // die Karriere vom anderen Gerät ist da
      saved = load('darts.matches', saved);
      career.reload();
      if (screen === 'home') renderHome();
      else if (screen === 'career') career.render();
      else if (screen === 'tour' && $('#t-back').dataset.act === 'career') go('career');
      if (both) confirmDialog('Karriere abgeglichen', 'Auf beiden Geräten wurde weitergespielt. Es gilt der Stand vom anderen Gerät, weil er weiter oder neuer ist.', 'Verstanden');
    },
    careerKept: () => { if (screen !== 'match') confirmDialog('Karriere abgeglichen', 'Auf beiden Geräten wurde weitergespielt. Es gilt der Stand von diesem Gerät, weil er weiter oder neuer ist.', 'Verstanden'); }});
  // unter localhost: alles in Chrome ablegen, damit die App auch ohne Server aufgeht, und den Speicher nicht wegräumen lassen
  if (location.protocol.startsWith('http') && navigator.serviceWorker) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    navigator.storage?.persist?.();
  }
  applyLook();
  renderTabs();
  Speech.listener({pill: $('#mic'), want: wantVoice, onResult: heardVoice});
  go('home');
  // Adresse mit #verbinden: gleich zum Feld für den Schlüssel
  if (location.hash === '#verbinden') {
    go('options');
    $('.sync-card').scrollIntoView({block: 'center'});
    $('#f-token')?.focus({preventScroll: true});
  }
})();
