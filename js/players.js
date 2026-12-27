/* Profis: Daten aufbereiten und die Spielstärke relativ zu deinem Average bestimmen. */
(function (root) {
  'use strict';
  const data = typeof module !== 'undefined' ? require('./players-data.js') : root.PlayerData;

  const NATIONS = {
    'England': ['England', 'ENG'], 'Netherlands': ['Niederlande', 'NED'], 'Wales': ['Wales', 'WAL'],
    'Germany': ['Deutschland', 'GER'], 'Northern Ireland': ['Nordirland', 'NIR'], 'Scotland': ['Schottland', 'SCO'],
    'Poland': ['Polen', 'POL'], 'Australia': ['Australien', 'AUS'], 'Ireland': ['Irland', 'IRL'], 'Belgium': ['Belgien', 'BEL'],
    'Czech Republic': ['Tschechien', 'CZE'], 'Sweden': ['Schweden', 'SWE'], 'Latvia': ['Lettland', 'LAT'],
    'Austria': ['Österreich', 'AUT'], 'Spain': ['Spanien', 'ESP'], 'France': ['Frankreich', 'FRA'], 'Norway': ['Norwegen', 'NOR'],
    'Canada': ['Kanada', 'CAN'], 'Lithuania': ['Litauen', 'LTU'], 'Slovenia': ['Slowenien', 'SLO'],
    'Switzerland': ['Schweiz', 'SUI'], 'Philippines': ['Philippinen', 'PHI'], 'Croatia': ['Kroatien', 'CRO'],
    'Finland': ['Finnland', 'FIN'], 'Hungary': ['Ungarn', 'HUN'], 'United States': ['USA', 'USA'], 'Denmark': ['Dänemark', 'DEN'],
    'Slovakia': ['Slowakei', 'SVK'], 'Argentina': ['Argentinien', 'ARG'], 'Turkey': ['Türkei', 'TUR'], 'Macau': ['Macau', 'MAC'],
    'Hong Kong': ['Hongkong', 'HKG'], 'Japan': ['Japan', 'JPN'], 'Kenya': ['Kenia', 'KEN'], 'South Africa': ['Südafrika', 'RSA'],
    'Portugal': ['Portugal', 'POR'], "People's Republic of China": ['China', 'CHN'], 'India': ['Indien', 'IND'],
    'New Zealand': ['Neuseeland', 'NZL'],
    'Gibraltar': ['Gibraltar', 'GIB'], 'Italy': ['Italien', 'ITA'], 'Mongolia': ['Mongolei', 'MNG'], 'Singapore': ['Singapur', 'SGP'],
    'Thailand': ['Thailand', 'THA'], 'Trinidad and Tobago': ['Trinidad und Tobago', 'TTO']
  };

  const slug = name => name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').replace(/ø/g, 'o')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'spieler';

  /* Abstand zu deinem Average nach Weltrang: Nr. 1 liegt 5 Punkte darüber, das Ende der Liste knapp 3 darunter */
  const CURVE = [[1, 5], [2, 3.4], [4, 2.6], [8, 1.4], [12, 0.8], [16, 0.6], [32, 0], [64, -0.8], [128, -2], [230, -2.7]];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function byRank(rank) {
    if (!rank) return -2.2;
    for (let k = 1; k < CURVE.length; k++) {
      const [r2, o2] = CURVE[k], [r1, o1] = CURVE[k - 1];
      if (rank <= r2) return o1 + (rank - r1) / (r2 - r1) * (o2 - o1);
    }
    return CURVE[CURVE.length - 1][1];
  }

  /* Die Form bei der laufenden WM verschiebt den Wert um höchstens 1 Punkt */
  function offset(rank, wmAvg) {
    const form = wmAvg ? clamp((wmAvg - 91) * 0.1, -1, 1) : 0;
    return Math.round(clamp(byRank(rank) + form, -3, 5) * 10) / 10;
  }

  const all = data.players.map(([name, nation, rank, money, nick, wmAvg, wm]) => {
    const [country, code] = NATIONS[nation] || [nation, nation.slice(0, 3).toUpperCase()];
    return {id: slug(name), name, country, code, rank, money, nick, wmAvg, wm: !!wm, offset: offset(rank, wmAvg)};
  }).sort((a, b) => (a.rank || 999) - (b.rank || 999) || b.offset - a.offset || a.name.localeCompare(b.name));

  const byName = new Map(all.map(p => [p.name.toLowerCase(), p]));
  const find = name => byName.get(String(name).trim().toLowerCase()) || null;
  const byId = new Map(all.map(p => [p.id, p]));
  const get = id => byId.get(id) || null;
  /* Spieler, die erst in der Karriere auftauchen: auffindbar, aber nicht in der Profi-Liste */
  function register({id, name, code, nick = ''}) {
    if (byId.has(id)) return;
    const p = {id, name, code, nick, country: code, rank: null, money: 0, wmAvg: null, wm: false, offset: offset(null, null)};
    byId.set(id, p);
    if (!byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), p);
  }
  /** Average, den dieser Profi spielt, wenn du `mine` eingestellt hast. */
  const average = (player, mine) => Math.max(15, Math.round((mine + player.offset) * 10) / 10);
  const countries = () => [...new Map(Object.values(NATIONS).map(([n, c]) => [c, n]))].sort((a, b) => a[1].localeCompare(b[1], 'de'));

  const api = {all, find, get, register, average, offset, slug, countries, draw: data.draw, cup: data.cup, stand: data.stand, abgerufen: data.abgerufen};
  if (typeof module !== 'undefined') module.exports = api; else root.Players = api;
})(this);
