/* Selbst gezeichnete Turnierhallen als SVG. Die Farben kommen von der Klasse .wall.stage-… (--wall, --wall2, --light). */
(function () {
  'use strict';

  const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const L = 'var(--light)', W = 'var(--wall)', D = 'var(--wall2)';
  const shape = (d, fill, extra = '') => `<path d="${d}" style="fill:${fill}" ${extra}/>`;
  const stroke = (d, color, width, extra = '') => `<path d="${d}" fill="none" style="stroke:${color}" stroke-width="${width}" ${extra}/>`;
  const dot = (x, y, r, fill, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${fill}" ${extra}/>`;
  const box = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" style="fill:${fill}" ${extra}/>`;
  const times = (n, fn) => Array.from({length: n}, (_, i) => fn(i)).join('');

  const board = (x, y, r) => dot(x, y, r, '#0c0d10') + dot(x, y, r * .8, '#e9e2cf')
    + times(10, i => {
      const a = i * .6283, b = a + .3141;
      return shape(`M${x} ${y}L${x + Math.cos(a) * r * .8} ${y + Math.sin(a) * r * .8}A${r * .8} ${r * .8} 0 0 1 ${x + Math.cos(b) * r * .8} ${y + Math.sin(b) * r * .8}Z`, '#17181c');
    })
    + `<circle cx="${x}" cy="${y}" r="${r * .5}" fill="none" stroke="#c4202e" stroke-width="${r * .07}"/><circle cx="${x}" cy="${y}" r="${r * .76}" fill="none" stroke="#178a4c" stroke-width="${r * .07}"/>`
    + dot(x, y, r * .1, '#178a4c') + dot(x, y, r * .045, '#c4202e');

  const garland = (y, colors, step) => stroke(`M0 ${y}Q300 ${y + 46} 600 ${y}T1200 ${y}`, '#fff', 1.5, 'opacity=".5"')
    + times(Math.floor(1200 / step), i => {
      const x = i * step + 10, t = (x % 600) / 600, drop = y + 92 * t * (1 - t) * (x < 600 ? 1 : -1);
      return shape(`M${x} ${drop}h${step * .6}l${-step * .3} ${step * .75}Z`, colors[i % colors.length]);
    });

  /* Das Besondere jeder Bühne */
  const MOTIFS = {
    arches: () => times(7, i => {
      const x = 60 + i * 165;
      return shape(`M${x} 300V120a48 48 0 0 1 96 0V300Z`, L, 'opacity=".16"') + stroke(`M${x} 300V120a48 48 0 0 1 96 0V300M${x + 48} 74V300M${x} 150h96M${x} 220h96`, L, 3, 'opacity=".45"');
    }),
    rings: () => times(5, i => `<ellipse cx="820" cy="150" rx="${120 + i * 90}" ry="${42 + i * 30}" fill="none" style="stroke:${i % 2 ? L : '#fff'}" stroke-width="${i % 2 ? 9 : 3}" opacity="${(.5 - i * .08).toFixed(2)}"/>`),
    chandeliers: () => [330, 720, 1080].map((x, n) => {
      const y = n === 1 ? 118 : 96;
      return stroke(`M${x} 0V${y}`, '#e8c877', 2) + stroke(`M${x - 70} ${y}Q${x} ${y + 52} ${x + 70} ${y}M${x - 44} ${y - 26}Q${x} ${y + 8} ${x + 44} ${y - 26}`, '#e8c877', 4)
        + times(9, i => dot(x - 68 + i * 17, y + 26 - Math.abs(i - 4) * 6, 4, '#fff6d8') + dot(x - 68 + i * 17, y + 40 - Math.abs(i - 4) * 6, 2.5, L));
    }).join('') + garland(34, ['#fff', L], 42),
    hexagons: () => times(5, row => times(14, col => {
      const x = col * 92 + (row % 2) * 46, y = 60 + row * 52, on = (row * 7 + col * 5) % 9;
      return stroke(`M${x} ${y - 30}l26 15v30l-26 15l-26-15v-30Z`, L, 2, `opacity="${on < 2 ? .7 : .18}"`) + (on === 0 ? shape(`M${x} ${y - 30}l26 15v30l-26 15l-26-15v-30Z`, L, 'opacity=".28"') : '');
    })),
    columns: r => times(34, i => {
      const h = 60 + r() * 200, x = i * 36 + 6;
      return times(Math.floor(h / 16), k => box(x, 300 - k * 16, 22, 11, k > h / 26 ? '#fff' : L, `opacity="${(.14 + k * .022).toFixed(2)}"`));
    }),
    diamonds: r => times(46, () => {
      const x = r() * 1200, y = 40 + r() * 220, s = 8 + r() * 34;
      return shape(`M${x} ${y - s}L${x + s * .7} ${y}L${x} ${y + s}L${x - s * .7} ${y}Z`, r() > .6 ? '#fff' : L, `opacity="${(.08 + r() * .3).toFixed(2)}"`);
    }),
    curtain: () => times(24, i => shape(`M${i * 52} 0h52q-14 150 0 310h-52q14-160 0-310Z`, i % 2 ? D : W, 'opacity=".85"'))
      + shape('M0 0H1200V42' + times(8, i => `q-75 ${i % 2 ? 44 : 60} -150 0`) + 'Z', '#e3b64d')
      + stroke('M0 300H1200', '#e3b64d', 5),
    boards: () => times(6, i => {
      const x = 90 + i * 205;
      return box(x - 58, 108, 116, 150, D, 'opacity=".9" rx="8"') + stroke(`M${x - 58} 108h116`, L, 4) + board(x, 172, 34) + box(x - 26, 224, 52, 18, '#0c0d10', 'rx="3"')
        + stroke(`M${x - 50} 258l-8 60M${x + 50} 258l8 60`, '#0c0d10', 5);
    }) + times(5, i => box(120 + i * 230, 30, 150, 12, '#fff', 'opacity=".75" rx="6"')),
    bunting: () => garland(40, [L, '#fff', '#e3b64d'], 36) + garland(104, ['#fff', L], 48),
    flags: () => [34, 112].map((y, row) => stroke(`M0 ${y}H1200`, '#fff', 1.5, 'opacity=".6"') + times(19, i => {
      const c = [['#111', '#d00', '#fc0'], ['#ae1c28', '#fff', '#21468b'], ['#fff', '#c8102e', '#fff'], ['#009246', '#fff', '#ce2b37'], ['#006aa7', '#fecc00', '#006aa7'], ['#0b4ea2', '#fff', '#ee1c25'], ['#000', '#fae042', '#ed2939']][(i * 3 + row * 2) % 7];
      return times(3, k => box(i * 64 + 14, y + k * 13, 42, 13, c[k]));
    })).join(''),
    skyline: r => dot(880, 96, 46, '#fff', 'opacity=".85"') + times(22, i => {
      const x = i * 56 - 6, h = 70 + r() * 180;
      return box(x, 300 - h, 50, h, D, 'opacity=".95"') + times(Math.floor(h / 22), k => times(3, c => r() > .55 ? box(x + 9 + c * 13, 310 - h + k * 20, 6, 9, L) : ''));
    })
  };
  const STAGES = {wm: 'arches', pl: 'rings', matchplay: 'chandeliers', slam: 'hexagons', euro: 'columns', gp: 'diamonds', masters: 'curtain',
    ukopen: 'boards', qs: 'boards', ct: 'boards', pc: 'boards', eopen: 'bunting', et: 'bunting', wcup: 'flags', ws: 'skyline', wsf: 'skyline', pcf: 'columns'};

  let count = 0;
  function svg(stage) {
    const id = 'hl' + (++count), r = random(4391 + String(stage).length * 977);
    const crowd = (y, size, fill, raise) => times(Math.ceil(1200 / (size * 1.9)), i => {
      const x = i * size * 1.9 + r() * size, h = y + r() * size * .7;
      return dot(x, h, size * .55, fill) + shape(`M${x - size} 430C${x - size} ${h + size * .2} ${x + size} ${h + size * .2} ${x + size} 430Z`, fill)
        + (r() < raise ? stroke(`M${x - size * .6} ${h + size}L${x - size * 1.1} ${h - size * 1.1}`, fill, size * .34, 'stroke-linecap="round"') : '');
    });
    return `<svg class="hall" viewBox="0 0 1200 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${D}"/><stop offset=".7" style="stop-color:${W}"/><stop offset="1" style="stop-color:${D}"/></linearGradient>
        <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:${L}" stop-opacity=".55"/><stop offset="1" style="stop-color:${L}" stop-opacity="0"/></linearGradient>
        <linearGradient id="${id}f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".72"/><stop offset=".55" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
      </defs>
      ${box(0, 0, 1200, 420, `url(#${id}s)`)}
      <g opacity="${STAGES[stage] === 'boards' ? .5 : .85}">${MOTIFS[STAGES[stage] || 'columns'](r)}</g>
      ${[150, 420, 690, 960, 1130].map((x, i) => shape(`M${x} 14L${x - 120 + i * 18} 360H${x + 40 + i * 18}Z`, `url(#${id}b)`, 'opacity=".4"')).join('')}
      ${stroke('M0 10H1200M0 26H1200' + times(40, i => `M${i * 30} 10l15 16l15-16`), '#07080b', 3)}
      ${[150, 420, 690, 960, 1130].map(x => box(x - 11, 24, 22, 16, '#07080b', 'rx="4"') + dot(x, 42, 7, '#fff')).join('')}
      <g>
        ${box(880, 318, 290, 16, '#0b0c10', 'rx="4"')}${stroke('M880 318H1170', L, 3)}
        ${box(975, 176, 100, 142, '#0b0c10', 'rx="8"')}${stroke('M975 176h100', L, 4)}${board(1025, 232, 38)}
        ${dot(922, 236, 13, '#05060a')}${shape('M906 318v-52q16-26 34 0v52Z', '#05060a')}${stroke('M936 262l30-14', '#05060a', 8, 'stroke-linecap="round"')}
      </g>
      ${crowd(362, 17, D, .28)}
      ${crowd(398, 24, '#05060a', .18)}
      ${box(0, 0, 1200, 420, `url(#${id}f)`)}
    </svg>`;
  }

  window.Hallen = {svg};
})();
