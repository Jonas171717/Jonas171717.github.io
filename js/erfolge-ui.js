/* Seiten „Erfolge“ (Trophäenschrank, Abzeichen) und „Einstellungen“ (Ton, Walk-on, Sicherung). */
(function (root) {
  'use strict';

  root.ErfolgeUI = function (app) {
    const {$, esc, de, load, store, settings, saveSettings} = app;
    let matches = load('darts.stats', []);
    let trophies = load('darts.trophies', []);
    const pct = n => n === null ? '–' : Math.round(n * 100) + ' %';
    const day = t => new Date(t).toLocaleDateString('de-DE', {day: '2-digit', month: '2-digit', year: '2-digit'});

    const who = () => settings.players.find(p => p.id === settings.setup.sWho) || app.active();
    const whoSelect = () => `<label class="trwho">Spieler<select id="f-swho">${settings.players.map(p => `<option value="${p.id}"${p.id === who().id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>`;
    const seg = (field, options) => `<div class="seg" data-field="${field}">${options.map(([v, label]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div>`;

    /* ---------- Sammeln: jedes Match und jedes Training, auch angefangene ---------- */
    const KEEP = 3000;
    function keep(id, record) {
      matches = load('darts.stats', matches);
      const old = matches.find(m => m.id === id);
      if (!old && !record) return;
      matches = matches.filter(m => m.id !== id);
      if (record) matches.unshift({id, ...record, date: old?.date || record.date, upd: Date.now()});
      else store('darts.weg', {...load('darts.weg', {}), ['s:' + id]: Date.now()});
      matches = matches.slice(0, KEEP);
      store('darts.stats', matches);
    }
    /** Nach jeder Aufnahme; wird alles zurückgenommen, verschwindet der Eintrag wieder */
    const recordMatch = match => keep(match.id, Erfolge.matchRecord(match.cfg, match.visits, Date.now(), true));
    const recordTraining = session => keep(session.id, Erfolge.trainingRecord(session));
    const forget = id => keep(id, null);                          // gelöschtes Match zählt auch nicht mehr
    const history = () => load('darts.stats', matches);

    /* Sieger alter Karriere-Einträge ohne Bühne: am Namen erkennen */
    const stageOf = name => Tour.EVENTS.find(e => e.name === name)?.stage || (name.startsWith('Challenge') ? 'ct' : 'pc');

    /** Neue Turniersiege in den Schrank stellen */
    function collect() {
      const career = app.careerData();
      const found = [...app.tournaments().flatMap(t => Erfolge.fromTournament(t, Tour)), ...Erfolge.fromCareer(career, stageOf)];
      const next = Erfolge.addTrophies(trophies, found);
      if (next !== trophies) { trophies = next; store('darts.trophies', trophies); }
    }

    /* ---------- Trophäenschrank ---------- */
    const BIG = ['wm', 'pl', 'matchplay', 'gp', 'masters', 'ukopen', 'euro', 'slam', 'pcf', 'wsf', 'eopen', 'wcup'];
    const SERIES = [['ws', 'World Series'], ['et', 'European Tour'], ['pc', 'Players Championship'], ['ct', 'Challenge Tour']];

    function shelf() {
      const mine = trophies.filter(t => t.who === who().id);
      const years = list => [...new Set(list.map(t => t.year))].sort().join(', ');
      const big = BIG.map(id => {
        const list = mine.filter(t => t.stage === id), name = Tour.event(id)?.name || id;
        return `<figure class="trophy wall stage-${id}${list.length ? '' : ' locked'}">${Erfolge.cup(id, !!list.length)}
          <figcaption><b>${esc(name)}</b><small>${list.length ? `${list.length > 1 ? list.length + ' × · ' : ''}${years(list)}` : 'noch offen'}</small></figcaption></figure>`;
      }).join('');
      const small = SERIES.map(([stage, label]) => {
        const list = mine.filter(t => t.stage === stage).sort((a, b) => b.date - a.date);
        return `<section class="card series"><figure class="trophy wall stage-${stage}${list.length ? '' : ' locked'}">${Erfolge.cup(stage, !!list.length)}<figcaption><b>${label}</b><small>${list.length ? list.length + ' Titel' : 'noch keiner'}</small></figcaption></figure>
          <ul>${list.slice(0, 6).map(t => `<li>${esc(t.name)} <small>${t.year}</small></li>`).join('')}${list.length > 6 ? `<li><small>und ${list.length - 6} weitere</small></li>` : ''}</ul></section>`;
      }).join('');
      return `<p class="mute">${mine.length ? `${mine.length} Titel im Schrank.` : 'Noch leer. Gewinne ein Turnier oder die Karriere-Events, dann steht der Pokal hier.'}</p>
        <div class="shelf">${big}</div><div class="shelf small">${small}</div>`;
    }

    /* ---------- Abzeichen: nur aus Matches ---------- */
    function badgeList() {
      const list = Erfolge.badges(Erfolge.stats(history().filter(m => m.kind !== 'training'), who().id));
      return `<section class="card pad"><h3>Abzeichen · ${list.filter(b => b.done).length} von ${list.length}</h3><div class="badges">${list.map(b => `<span class="${b.done ? 'done' : ''}">${b.done ? '★' : '☆'} ${b.name}</span>`).join('')}</div></section>`;
    }

    function render() {
      collect();
      const tab = settings.setup.sTab === 'badges' ? 'badges' : 'cups';
      $('#h-body').innerHTML = `<div class="hbar">${seg('sTab', [['cups', 'Trophäenschrank'], ['badges', 'Abzeichen']])}${whoSelect()}</div>
        ${tab === 'badges' ? badgeList() : shelf()}`;
      app.syncSegments();
      $('#h-body').querySelectorAll('[data-field="sTab"] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === tab));
    }

    /* ---------- Einstellungen ---------- */
    const onOff = field => seg(field, [['an', 'An'], ['aus', 'Aus']]);
    function renderOptions() {
      // Ja/Nein-Einstellungen als Schalter anzeigen
      Object.assign(settings.setup, {oInput: settings.input, oMic: settings.mic ? 'an' : 'aus', oSound: settings.sound ? 'an' : 'aus', oVoice: settings.voice ? 'an' : 'aus', oCrowd: settings.crowd ? 'an' : 'aus', oWalk: settings.walkon});
      const last = load('darts.backup', null);
      $('#o-body').innerHTML = `<div class="ogrid">
        <section class="card pad"><h3>Eingabe</h3>
          ${seg('oInput', [['score', 'Gesamtpunkte'], ['darts', 'Jeden Dart']])}
          <p class="mute"><b>Gesamtpunkte:</b> Du tippst die Summe der Aufnahme ein.</p>
          <p class="mute"><b>Jeden Dart:</b> Du gibst jeden Dart mit dem Tastenfeld ein oder tippst ihn, zum Beispiel <b>t20</b>, <b>d16</b>, <b>5</b>, <b>25</b>, <b>bull</b> oder <b>0</b> für daneben. So weiß die Statistik, welche Felder du triffst.</p>
          <p class="mute">Gilt für alle Matches, für 121 und für den Checkout-Trainer.</p>
          <label>Einsprechen ${onOff('oMic')}</label>
          <p class="mute">Du sagst nach deiner Aufnahme, was du geworfen hast: bei <b>Gesamtpunkte</b> die Summe („sechsunddreißig“), bei <b>Jeden Dart</b> die Felder („Triple 20, 5, 1“). <b>„Zurück“</b> nimmt die letzte Eingabe zurück. Der Computer wirft wie gewohnt. Tippen geht weiterhin.</p>
          <p class="mute">Braucht Mikrofon und Internet. Chrome fragt beim ersten Mal nach dem Mikrofon und schickt zum Erkennen den Ton an Google.</p>
          ${location.protocol === 'file:' ? '<p class="err">Du hast die App als Datei geöffnet. So fragt Chrome jedes Mal neu nach dem Mikrofon. Auf der Startseite steht, wie du mit deinem Spielstand umziehst.</p>' : ''}
        </section>
        <section class="card pad"><h3>Caller und Ton</h3>
          <label>Ansage und Töne ${onOff('oSound')}</label>
          <label>Lautstärke<input id="f-volume" type="range" min="0" max="100" step="5" value="${Math.round(settings.volume * 100)}"></label>
          <label>Computerstimme ${onOff('oVoice')}<small class="mute">Liest vor, wofür es keine Aufnahme gibt, vor allem die Namen beim Walk-on.</small></label>
          <label>Publikum ${onOff('oCrowd')}<small class="mute">Jubel ab 100 Punkten und bei gewonnenen Legs.</small></label>
          <button type="button" class="btn ghost" data-act="otest">Probe hören</button>
        </section>
        <section class="card pad o-walk"><h3>Walk-on</h3>
          ${seg('oWalk', [['immer', 'Immer'], ['turniere', 'Turniere und Karriere'], ['aus', 'Aus']])}
          <p class="mute">Beide Spieler kommen mit Musik auf die Bühne. Mit Leertaste geht es weiter, mit Esc wird alles übersprungen.</p>
          <p class="mute">Eigene Musik wählst du unter „Mein Spieler“. Für Profis kannst du Dateien in den Ordner <b>sounds/walkon</b> legen, benannt wie die Fotos, zum Beispiel <b>luke-littler.mp3</b>.</p>
          <button type="button" class="btn ghost" data-act="owalk">Walk-on ansehen</button>
        </section>
        <section class="card pad"><h3>Spielstand sichern</h3>
          <p class="mute">Karriere, Turniere, Statistiken, Trophäen, Spieler, Fotos und Musik in einer Datei. Leg sie an einen sicheren Ort.</p>
          <p><b>${last ? 'Zuletzt gesichert am ' + day(last) : 'Noch nie gesichert.'}</b></p>
          <button type="button" class="btn" data-act="obackup">Sicherung speichern</button>
          <button type="button" class="btn ghost" data-act="orestore">Sicherung laden</button>
          <input type="file" id="f-restore" accept=".json,application/json" hidden>
          <p class="err" id="o-msg" role="status"></p>
        </section>${app.cards()}</div>`;
      app.syncSegments();
    }

    const dataUrl = blob => new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(blob); });
    const ownKeys = () => Object.keys(localStorage).filter(k => k.startsWith('darts.') && k !== 'darts.backup' && k !== 'darts.umgezogen' && k !== 'darts.sync'
      && k !== 'darts.ksync' && k !== 'darts.karriere.vorher');

    async function packAll() {
      const local = Object.fromEntries(ownKeys().map(k => [k, localStorage.getItem(k)]));
      const audio = {};
      for (const [id, a] of Object.entries(await Sound.music.all())) if (a) audio[id] = {name: a.name, data: await dataUrl(a.blob)};
      return Erfolge.pack(local, audio);
    }

    async function backup() {
      const url = URL.createObjectURL(new Blob([await packAll()], {type: 'application/json'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = `jones-darts-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      store('darts.backup', Date.now());
      renderOptions();
      $('#o-msg').textContent = 'Die Datei liegt in deinem Download-Ordner.';
    }

    async function restore(file) {
      let data;
      try { data = Erfolge.unpack(await file.text()); }
      catch (e) { $('#o-msg').textContent = e.message; return; }
      const when = data.date ? ` vom ${day(data.date)}` : '';
      if (!await app.confirmDialog('Sicherung laden?', `Alles, was jetzt in der App gespeichert ist, wird durch die Sicherung${when} ersetzt.`, 'Ersetzen')) return;
      if (await applyData(data)) location.reload();
      else $('#o-msg').textContent = 'Der Speicher von Chrome ist zu voll. Es wurde nichts geändert.';
    }

    /* Ersetzt den gespeicherten Stand. false = passt nicht in den Speicher, dann bleibt alles wie vorher */
    async function applyData(data) {
      const before = Object.fromEntries(ownKeys().map(k => [k, localStorage.getItem(k)]));
      const write = set => { for (const k of ownKeys()) localStorage.removeItem(k); for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v); };
      try { write(data.local); }
      catch { write(before); return false; }
      try {
        await Sound.music.clear();
        for (const [id, a] of Object.entries(data.audio)) await Sound.music.set(id, a.name, await (await fetch(a.data)).blob());
      } catch { /* Ohne Musik ist der Spielstand trotzdem da */ }
      return true;
    }

    function segment(field) {
      if (field === 'sTab') return render();
      const v = settings.setup[field];
      if (field === 'oSound') settings.sound = v === 'an';
      else if (field === 'oVoice') settings.voice = v === 'an';
      else if (field === 'oCrowd') settings.crowd = v === 'an';
      else if (field === 'oWalk') settings.walkon = v;
      else if (field === 'oInput') settings.input = v;
      else if (field === 'oMic') settings.mic = v === 'an';
      saveSettings();
      app.applyLook();
      if (!settings.sound) app.hush();
    }

    /** true, wenn der Klick zu diesen Seiten gehörte */
    function click(b, act) {
      const actions = {honours: () => app.go('honours'), options: () => app.go('options'), otest: app.test, owalk: app.previewWalkOn,
        obackup: backup, orestore: () => $('#f-restore').click()};
      if (!actions[act]) return false;
      actions[act]();
      return true;
    }

    $('#honours').addEventListener('change', e => {
      if (e.target.id !== 'f-swho') return;
      settings.setup.sWho = e.target.value;
      saveSettings();
      render();
    });
    $('#options').addEventListener('input', e => {
      if (e.target.id !== 'f-volume') return;
      settings.volume = Number(e.target.value) / 100;
      saveSettings();
    });
    $('#options').addEventListener('change', e => {
      if (e.target.id !== 'f-restore') return;
      const file = e.target.files[0];
      e.target.value = '';
      if (file) restore(file);
    });

    const recent = n => history().filter(m => m.kind !== 'training' && m.done !== false).slice(0, n);

    return {packAll, applyData, render, renderOptions, click, segment, recordMatch, recordTraining, forget, history, recent, collect, count: id => trophies.filter(t => t.who === id).length};
  };
})(this);
