/* Zehn eigene Dart-Trikots (Vorderseite), komplett als SVG gezeichnet: keine Fotos, keine echten Marken. */
(function () {
  'use strict';

  const BODY = 'M150 40C128 48 104 54 82 66C60 92 38 134 20 178L72 200C80 180 88 166 96 154C104 200 108 240 104 280C100 330 96 380 96 412C150 428 250 428 304 412C304 380 300 330 296 280C292 240 296 200 304 154C312 166 320 180 328 200L380 178C362 134 340 92 318 66C296 54 272 48 250 40C232 30 168 30 150 40Z';
  const NECK = 'M150 40C160 66 180 80 200 80C220 80 240 66 250 40';

  /* Zufall mit festem Startwert: jedes Trikot sieht immer gleich aus. */
  const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
  const line = (d, color, width, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${extra}/>`;
  const rect = fill => `<rect width="400" height="440" fill="${fill}"/>`;
  const sides = color => path('M96 150C130 220 134 320 118 430H80V150Z', color) + path('M304 150C270 220 266 320 282 430H320V150Z', color);
  const shoulders = color => path('M0 0H400V190L318 66C296 104 250 100 250 40L150 40C150 100 104 104 82 66L0 190Z', color);

  function flames(r) {
    let out = rect('#111216');
    for (const [color, base, high, step] of [['#8f0f16', 440, 210, 34], ['#e4380f', 444, 165, 30], ['#ff8a0a', 448, 118, 27], ['#ffd23a', 452, 72, 24]]) {
      for (let x = 70; x < 340; x += step) {
        const h = high * (.55 + r() * .55), w = step * (1 + r() * .5), lean = (r() - .5) * 46;
        out += path(`M${x - w / 2} ${base}C${x - w / 2} ${base - h * .45} ${x + lean * .9} ${base - h * .55} ${x + lean} ${base - h}C${x + lean * .2} ${base - h * .6} ${x + w} ${base - h * .45} ${x + w / 1.4} ${base}Z`, color);
      }
    }
    for (const [x, dir] of [[20, 1], [380, -1]]) {
      for (const [color, len] of [['#8f0f16', 70], ['#e4380f', 52], ['#ff8a0a', 34]]) {
        out += path(`M${x - dir * 8} 188C${x + dir * 10} ${178 - len * .5} ${x + dir * 22} ${180 - len * .6} ${x + dir * 30} ${170 - len}C${x + dir * 28} ${180 - len * .5} ${x + dir * 52} ${180 - len * .4} ${x + dir * 58} 204Z`, color);
      }
    }
    return out;
  }

  function shards(r) {
    let out = rect('#0c1922');
    const colors = ['#12c4da', '#0a8098', '#7cecf6', '#14414f', '#0fa0bb'];
    for (let y = 70; y < 440; y += 26) for (let x = 14; x < 390; x += 30) {
      const edge = Math.abs(x + 15 - 200) / 190, chance = (y - 90) / 400 + edge * .55 - .25;
      if (r() > chance) continue;
      const flip = r() > .5 ? 26 : 0;
      out += path(`M${x} ${y + flip}L${x + 30} ${y + 26 - flip}L${x + (flip ? 30 : 0)} ${y + (flip ? 26 : 0)}Z`, colors[Math.floor(r() * colors.length)], `opacity="${(.55 + r() * .45).toFixed(2)}"`);
    }
    return out;
  }

  function bolts() {
    let out = rect('#f7c600') + sides('#141416') + shoulders('#141416');
    const bolt = (x, y, s, color) => `<path transform="translate(${x} ${y}) rotate(14) scale(${s})" d="M26 0L-18 92H8L-30 190L52 66H20L58 0Z" fill="${color}"/>`;
    out += bolt(128, 150, 1.45, '#141416') + bolt(122, 146, 1.45, '#fff') + bolt(134, 156, 1.3, '#141416');
    out += bolt(250, 252, .85, '#141416') + bolt(98, 270, .6, '#141416');
    for (let i = 0; i < 6; i++) out += line(`M${60 + i * 12} 430L${200 + i * 30} 250`, '#141416', 2.5, 'opacity=".35"');
    return out;
  }

  function germany(r) {
    let out = rect('#17181c');
    const brush = (x, width, color) => {
      let d = `M${x} 440`, right = [];
      for (let y = 440; y >= 60; y -= 20) {
        const cx = x + (440 - y) * .42;
        d += `L${(cx + (r() - .5) * 14).toFixed(1)} ${y}`;
        right.unshift(`L${(cx + width + (r() - .5) * 14).toFixed(1)} ${y}`);
      }
      return path(d + right.reverse().join('') + 'Z', color);
    };
    out += brush(92, 40, '#c8102e') + brush(146, 30, '#f2b705') + brush(58, 12, '#c8102e') + brush(188, 8, '#f2b705');
    for (let i = 0; i < 90; i++) out += `<circle cx="${90 + r() * 220}" cy="${180 + r() * 250}" r="${(r() * 2.4).toFixed(1)}" fill="${r() > .5 ? '#c8102e' : '#f2b705'}"/>`;
    return out;
  }

  function racing() {
    return rect('#f3f4f6') + shoulders('#10264d') + sides('#10264d')
      + line('M96 176C150 240 140 330 122 430', '#d71f2c', 11) + line('M304 176C250 240 260 330 278 430', '#d71f2c', 11)
      + line('M96 196C136 250 126 340 108 430', '#d71f2c', 4) + line('M304 196C264 250 274 340 292 430', '#d71f2c', 4)
      + line('M82 66C110 108 150 100 150 52', '#d71f2c', 6) + line('M318 66C290 108 250 100 250 52', '#d71f2c', 6)
      + path('M20 178L72 200L90 168L38 144Z', '#10264d') + path('M380 178L328 200L310 168L362 144Z', '#10264d');
  }

  function hexagons(r) {
    let out = rect('#0a1233');
    for (let row = 0; row < 19; row++) for (let col = 0; col < 17; col++) {
      const x = col * 26 + (row % 2) * 13, y = row * 23, strength = Math.max(0, (y - 120) / 300);
      const hex = `M${x} ${y - 13}l11.5 6.500v13l-11.5 6.500l-11.5 -6.500v-13Z`;
      out += line(hex, '#3f7bff', 1, 'opacity=".28"');
      if (r() < strength * .9) out += path(hex, r() > .8 ? '#8fc0ff' : '#2a62e8', `opacity="${(strength * (.5 + r() * .5)).toFixed(2)}"`);
    }
    return out + line('M80 130C160 170 240 170 320 130', '#8fc0ff', 3, 'opacity=".7"');
  }

  function waves(r, id) {
    let out = `<linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#25104f"/><stop offset=".55" stop-color="#7c1fb0"/><stop offset="1" stop-color="#ec2f8c"/></linearGradient>` + rect(`url(#${id}w)`);
    for (let i = 0; i < 16; i++) {
      const y = 190 + i * 15;
      out += line(`M0 ${y}C90 ${y - 70} 150 ${y + 50} 230 ${y - 10}S350 ${y - 80} 400 ${y - 40}`, i % 4 ? '#ff9ad5' : '#5ee7ff', i % 4 ? 1.6 : 4, `opacity="${.25 + (i % 4 ? 0 : .5)}"`);
    }
    return out;
  }

  function gold(r, id) {
    let out = `<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a6416"/><stop offset=".45" stop-color="#f7dc8a"/><stop offset=".65" stop-color="#b98a24"/><stop offset="1" stop-color="#f1cf72"/></linearGradient>` + rect('#101012');
    for (let x = 8; x < 400; x += 13) out += line(`M${x} 0V440`, '#c9a24a', 1, 'opacity=".28"');
    return out + shoulders(`url(#${id}g)`) + line('M82 66C104 116 160 118 172 70', '#101012', 4)
      + line('M318 66C296 116 240 118 228 70', '#101012', 4) + line('M108 160C132 250 132 330 116 430', `url(#${id}g)`, 9)
      + line('M292 160C268 250 268 330 284 430', `url(#${id}g)`, 9);
  }

  function splatter(r) {
    let out = rect('#bd1421') + shoulders('#131316');
    const blot = (cx, cy, size) => {
      let s = `<circle cx="${cx}" cy="${cy}" r="${size}" fill="#131316"/>`;
      for (let i = 0; i < 38; i++) {
        const a = r() * 6.283, d = size * (.7 + r() * 2.1);
        s += `<circle cx="${(cx + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" r="${(r() * size * .34 * (1 - d / (size * 3.4))).toFixed(1)}" fill="#131316"/>`;
        if (i % 6 === 0) s += line(`M${cx} ${cy}l${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`, '#131316', (r() * 4 + 1).toFixed(1), 'stroke-linecap="round"');
      }
      return s;
    };
    return out + blot(122, 350, 30) + blot(286, 410, 34) + blot(292, 232, 17) + blot(96, 210, 10) + blot(206, 420, 14);
  }

  function emerald() {
    let out = rect('#0d7a4e') + sides('#0d1512');
    for (let i = 0; i < 7; i++) {
      const o = i * 17;
      out += line(`M${60 + o} 440C${80 + o} 330 ${250 + o * .4} 330 ${330} ${150 + o}`, i % 3 ? '#7ef0b2' : '#fff', i % 3 ? 2 : 6, `opacity="${i % 3 ? .6 : .9}"`);
    }
    return out + path('M20 178L72 200L92 164L40 140Z', '#0d1512') + path('M380 178L328 200L308 164L360 140Z', '#0d1512');
  }

  const LIST = [
    {id: 'flammen', name: 'Flammen', paint: flames, trim: '#ff6a0a', base: '#111216', collar: 'stand'},
    {id: 'eis', name: 'Eisscherben', paint: shards, trim: '#12c4da', base: '#0c1922', collar: 'round'},
    {id: 'blitz', name: 'Blitz', paint: bolts, trim: '#f7c600', base: '#141416', collar: 'polo'},
    {id: 'deutschland', name: 'Schwarz-Rot-Gold', paint: germany, trim: '#f2b705', base: '#17181c', collar: 'stand'},
    {id: 'racing', name: 'Racing', paint: racing, trim: '#d71f2c', base: '#10264d', collar: 'polo'},
    {id: 'waben', name: 'Waben', paint: hexagons, trim: '#3f7bff', base: '#0a1233', collar: 'stand'},
    {id: 'welle', name: 'Neonwelle', paint: waves, trim: '#5ee7ff', base: '#2a1256', collar: 'round'},
    {id: 'gold', name: 'Goldkante', paint: gold, trim: '#d9b253', base: '#101012', collar: 'polo'},
    {id: 'spritzer', name: 'Farbspritzer', paint: splatter, trim: '#f3f4f6', base: '#131316', collar: 'round'},
    {id: 'smaragd', name: 'Smaragd', paint: emerald, trim: '#7ef0b2', base: '#0d1512', collar: 'stand'}
  ];
  const find = id => LIST.find(t => t.id === id) || LIST[0];

  function collar(t) {
    const {trim, base} = t, out = [];
    if (t.collar === 'stand') {
      out.push(path('M150 40C160 66 180 80 200 80C220 80 240 66 250 40L243 29C235 52 220 64 200 64C180 64 165 52 157 29Z', base),
        line('M157 29C165 52 180 64 200 64C220 64 235 52 243 29', trim, 3.5),
        line('M200 80V168', '#0b0c0f', 5), line('M200 80V168', '#cfd3da', 1.6, 'stroke-dasharray="2.5 2"'),
        `<rect x="196.5" y="84" width="7" height="19" rx="3" fill="#dfe3ea" stroke="#5b606b"/>`);
    } else if (t.collar === 'polo') {
      out.push(path('M191 76h18v82l-9 7-9-7Z', base, 'stroke="#000" stroke-opacity=".35"'));
      for (const y of [96, 122, 148]) out.push(`<circle cx="200" cy="${y}" r="3.6" fill="#e9ebef" stroke="#565b66"/>`);
      for (const d of ['M157 30L150 40C160 64 180 78 200 82L181 108C162 94 147 76 136 52Z', 'M243 30L250 40C240 64 220 78 200 82L219 108C238 94 253 76 264 52Z']) {
        out.push(path(d, '#000', 'opacity=".35" transform="translate(0 4)"'), path(d, base), line(d, trim, 2.5));
      }
    } else {
      out.push(line(NECK, base, 13), line('M153 45C164 69 182 86 200 86C218 86 236 69 247 45', trim, 3),
        line(NECK, '#000', 13, 'opacity=".18" stroke-dasharray="1.5 2.5"'));
    }
    return out.join('');
  }

  /* Aufnäher: eigenes kleines Zielscheiben-Zeichen und zwei Schriftzüge */
  const badges = t => `<g font-family="Bahnschrift, Segoe UI, sans-serif" font-weight="700" text-anchor="middle">
    <g transform="translate(254 140)">
      <circle r="17" fill="#fff"/><circle r="14" fill="#15161a"/><circle r="9.500" fill="none" stroke="#d71f2c" stroke-width="3"/><circle r="5" fill="#fff"/><circle r="2.400" fill="#d71f2c"/>
      <rect x="-31" y="21" width="62" height="13" rx="3" fill="#fff"/><text y="31" font-size="10" fill="#15161a">JONES DARTS</text>
    </g>
    <g transform="translate(147 142)">
      <rect x="-27" y="-13" width="54" height="26" rx="4" fill="#15161a" stroke="${t.trim}" stroke-width="1.5"/>
      <text y="-1" font-size="10" fill="#fff">TREBLE</text><text y="10" font-size="11" fill="${t.trim}">★ 20 ★</text>
    </g>
    <g transform="translate(340 130) rotate(62)"><rect x="-21" y="-9" width="42" height="18" rx="3" fill="#fff"/><text y="5" font-size="13" fill="#15161a">180</text></g>
    <g transform="translate(60 130) rotate(-62)"><rect x="-21" y="-9" width="42" height="18" rx="3" fill="#fff"/><text y="4" font-size="10" fill="#15161a">BULL'S</text></g>
  </g>`;

  let count = 0;
  /* small = Vorschaubild ohne Stoffkörnung */
  function svg(trikot, small) {
    const t = find(trikot), id = 'tk' + (++count);
    const cuffs = ['M20 178L72 200L79 185L27 163Z', 'M380 178L328 200L321 185L373 163Z'];
    return `<svg viewBox="0 0 400 446" role="img" aria-label="Trikot ${t.name}">
      <defs>
        <clipPath id="${id}c"><path d="${BODY}"/></clipPath>
        <linearGradient id="${id}x" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#000" stop-opacity=".5"/><stop offset=".2" stop-color="#000" stop-opacity=".16"/><stop offset=".25" stop-color="#000" stop-opacity=".3"/>
          <stop offset=".38" stop-color="#fff" stop-opacity=".13"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".74" stop-color="#000" stop-opacity=".08"/>
          <stop offset=".76" stop-color="#000" stop-opacity=".3"/><stop offset=".82" stop-color="#000" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".55"/>
        </linearGradient>
        <linearGradient id="${id}y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
        <filter id="${id}b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>
        ${small ? '' : `<filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  1.6 0 0 0 -.55"/></filter>`}
      </defs>
      <ellipse cx="200" cy="432" rx="118" ry="11" fill="#000" opacity=".3" filter="url(#${id}b)"/>
      ${path('M150 40C168 26 232 26 250 40C240 66 220 80 200 80C180 80 160 66 150 40Z', '#0a0b0e')}
      ${line('M157 34C178 25 222 25 243 34', t.trim, 4)}
      <rect x="187" y="39" width="26" height="14" rx="2" fill="#e9ebef"/><text x="200" y="49" text-anchor="middle" font-family="Bahnschrift, sans-serif" font-size="10" font-weight="700" fill="#15161a">XL</text>
      <g clip-path="url(#${id}c)">
        ${t.paint(random(7919), id)}
        ${cuffs.map(d => path(d, t.base) + line(d, t.trim, 2)).join('')}
        ${small ? '' : `<rect width="400" height="440" filter="url(#${id}n)" opacity=".22"/>`}
        ${rect(`url(#${id}x)`)}${rect(`url(#${id}y)`)}
        <g filter="url(#${id}b)" fill="none" stroke-linecap="round">
          ${line('M98 156C118 180 142 192 166 232', '#000', 9, 'opacity=".32"')}${line('M106 152C130 172 154 186 180 222', '#fff', 6, 'opacity=".16"')}
          ${line('M302 156C282 190 256 206 236 250', '#000', 9, 'opacity=".32"')}${line('M294 150C272 178 250 192 226 232', '#fff', 6, 'opacity=".14"')}
          ${line('M108 372C142 362 164 340 182 310', '#000', 8, 'opacity=".24"')}${line('M292 384C262 376 236 356 222 326', '#000', 8, 'opacity=".22"')}
          ${line('M120 392C170 378 230 396 282 382', '#fff', 7, 'opacity=".13"')}${line('M152 92C176 112 224 112 248 92', '#000', 12, 'opacity=".4"')}
          ${line('M50 140C62 152 76 158 92 158M350 140C338 152 324 158 308 158', '#000', 8, 'opacity=".25"')}
        </g>
        ${line('M82 66C102 98 106 128 96 154M318 66C298 98 294 128 304 154', '#000', 1.6, 'opacity=".5"')}
        ${line('M85 66C105 98 109 128 99 155M315 66C295 98 291 128 301 155', '#fff', 1, 'opacity=".25"')}
        ${line('M96 403C150 419 250 419 304 403', '#fff', 1, 'stroke-dasharray="4 3" opacity=".35"')}
        ${badges(t)}
      </g>
      ${line(BODY, '#000', 1.5, 'opacity=".45"')}
      ${collar(t)}
    </svg>`;
  }

  window.Trikots = {list: LIST, find, svg};
})();
