/* Das Dartzimmer: füllt sich mit Pokalen, Plakaten und Fanstücken. Alles selbst gezeichnet. */
(function (root) {
  'use strict';

  const WALLS = [['backstein', 'Backstein', '#8d4a39'], ['holz', 'Holz', '#7a5232'], ['nacht', 'Nachtblau', '#1c2a55'], ['gruen', 'Clubgrün', '#14503a']];
  const FLOORS = [['parkett', 'Parkett', '#a9743f'], ['teppich', 'Teppich', '#8e1f2c'], ['fliesen', 'Schachbrett', '#55585f']];
  const LIGHTS = [['warm', 'Warm', '#ffcf7a'], ['blau', 'Blau', '#4aa3ff'], ['rot', 'Rot', '#ff4d5e'], ['gruen', 'Grün', '#3ee896'], ['pink', 'Pink', '#ff63d6']];
  /* Ab so vielen Fans steht etwas Neues im Zimmer */
  const REWARDS = [[250, 'schal', 'Fanschal'], [500, 'neon', 'Neonschild mit deinem Namen'], [1000, 'sessel', 'Ledersessel'], [2500, 'bar', 'Kühlschrank'], [5000, 'gold', 'Goldene Scheibe']];

  const ART = {
    schal: `<svg viewBox="0 0 200 44" class="r-scarf" aria-label="Fanschal"><g style="fill:var(--accent)"><rect x="18" y="6" width="164" height="30"/></g><g fill="#fff"><rect x="34" y="6" width="12" height="30"/><rect x="154" y="6" width="12" height="30"/><text x="100" y="28" text-anchor="middle" font-size="19" font-weight="900" font-style="italic">★ 180 ★</text></g><path d="M4 8h14M4 14h14M4 20h14M4 26h14M4 32h14M182 8h14M182 14h14M182 20h14M182 26h14M182 32h14" style="stroke:var(--accent)" stroke-width="3"/></svg>`,
    sessel: `<svg viewBox="0 0 140 110" class="r-item" aria-label="Ledersessel"><ellipse cx="70" cy="104" rx="66" ry="6" fill="#000" opacity=".35"/><path d="M28 56V22c0-22 84-22 84 0v34Z" fill="#6d3b22"/><path d="M8 52c0-14 24-14 24 0v14h76V52c0-14 24-14 24 0v36H8Z" fill="#8a4c2c"/><rect x="30" y="62" width="80" height="18" rx="7" fill="#a35d38"/><path d="M18 88v14M122 88v14" stroke="#2b1a10" stroke-width="8"/></svg>`,
    bar: `<svg viewBox="0 0 80 130" class="r-item" aria-label="Kühlschrank"><ellipse cx="40" cy="124" rx="38" ry="5" fill="#000" opacity=".35"/><rect x="8" y="6" width="64" height="116" rx="9" fill="#d9dde6"/><rect x="14" y="12" width="52" height="96" rx="5" fill="#182231"/><g fill="#f0a52e"><rect x="20" y="26" width="9" height="22" rx="3"/><rect x="35" y="26" width="9" height="22" rx="3"/><rect x="50" y="26" width="9" height="22" rx="3"/></g><g fill="#3fbf72"><rect x="20" y="68" width="9" height="22" rx="3"/><rect x="35" y="68" width="9" height="22" rx="3"/><rect x="50" y="68" width="9" height="22" rx="3"/></g><path d="M16 50h48M16 92h48" stroke="#8b93a6" stroke-width="3"/><rect x="62" y="44" width="4" height="30" rx="2" fill="#fff"/></svg>`
  };

  root.KarriereZimmer = function (app) {
    const {esc, settings, saveSettings} = app;

    const look = own => Object.assign({wall: 'backstein', floor: 'parkett', light: 'warm'}, settings.players.find(p => p.id === own)?.room);
    const color = (list, key) => (list.find(x => x[0] === key) || list[0])[2];

    function poster(p) {
      return `<figure class="poster wall stage-${p.stage}">${Hallen.svg(p.stage)}<figcaption><b>${esc(p.name)}</b><small>${p.year}</small>${p.won ? '<em>Sieger</em>' : ''}</figcaption></figure>`;
    }

    function room(id) {
      const c = app.data(), rec = c.p[id], x = KarriereExtras.ensure(c, id);
      const mine = settings.players.find(p => p.id === rec.own.id), set = look(rec.own.id);
      const has = key => x.fans >= REWARDS.find(r => r[1] === key)[0];
      const posters = (x.posters || []).slice(0, 4).map(poster);
      while (posters.length < 4) posters.push(`<figure class="poster empty"><figcaption><small>${posters.length ? 'Noch ein Platz für ein Plakat' : 'Dein erstes TV-Turnier'}</small></figcaption></figure>`);
      const cups = rec.titles.slice().reverse();
      const next = REWARDS.find(r => x.fans < r[0]);
      const board = app.boardSvg().replace('<svg ', `<svg class="r-board${has('gold') ? ' gold' : ''}" `);
      const swatches = (label, key, list) => `<div><span>${label}</span>${list.map(([v, name, col]) =>
        `<button type="button" data-act="kroom" data-own="${rec.own.id}" data-k="${key}" data-v="${v}" style="background:${col}" aria-label="${label}: ${name}" title="${name}" aria-pressed="${set[key] === v}"></button>`).join('')}</div>`;

      return `<section class="card kpage">
        ${c.humans.length > 1 ? `<h3>Zimmer von ${esc(rec.own.name)}</h3>` : ''}
        <div class="room rw-${set.wall} rf-${set.floor}" style="--neon:${color(LIGHTS, set.light)}">
          <div class="r-wall">
            <div class="r-posters">${posters.join('')}</div>
            <div class="r-mid">
              ${has('neon') ? `<div class="r-neon">${esc(rec.own.nick || rec.own.name)}</div>` : ''}
              ${has('schal') ? ART.schal : ''}
              <div class="r-cabinet">${board}</div>
            </div>
            <div class="r-right">
              <div class="r-frame" title="Dein Trikot">${Trikots.svg(mine?.trikot)}</div>
              ${rec.card > 0 ? `<div class="r-cert"><small>Professional Darts</small><b>TOUR CARD</b><span>${esc(rec.own.name)}</span></div>` : ''}
            </div>
          </div>
          <div class="r-shelf">${cups.length
            ? cups.slice(0, 16).map(t => `<figure title="${esc(t.name)} ${t.year}">${Erfolge.cup(t.stage)}<figcaption>${esc(t.name)}<br>${t.year}</figcaption></figure>`).join('')
              + (cups.length > 16 ? `<b class="r-more">+${cups.length - 16}</b>` : '')
            : '<p>Hier steht bald dein erster Pokal.</p>'}</div>
          <div class="r-floor"><div>${has('sessel') ? ART.sessel : ''}</div><i></i><div>${has('bar') ? ART.bar : ''}</div></div>
        </div>
        <div class="r-tools">${swatches('Wand', 'wall', WALLS)}${swatches('Boden', 'floor', FLOORS)}${swatches('Licht', 'light', LIGHTS)}</div>
        <p class="r-next">${next ? `Nächstes Stück: <b>${next[2]}</b> ab ${next[0].toLocaleString('de-DE')} Fans (du hast ${x.fans.toLocaleString('de-DE')}).` : 'Alle Fanstücke stehen im Zimmer.'}
          Pokale kommen mit jedem Titel, Plakate mit jedem TV-Turnier.</p>
      </section>`;
    }

    function pick(b) {
      const own = settings.players.find(p => p.id === b.dataset.own);
      if (!own) return;
      own.room = {...look(own.id), [b.dataset.k]: b.dataset.v};
      saveSettings();
      app.render();
    }

    return {html: () => app.data().humans.map(room).join(''), pick};
  };
})(this);
