/* Erzeugt von tools/handy.py. Die App liegt auf dem Handy und startet ohne Internet. */
const VERSION = 'jd-handy-08f463d478';
const FILES = ["./", "css/handy.css", "css/style.css", "icon-192.png", "icon-512.png", "icon-maskable.png", "js/abgleich.js", "js/app.js", "js/bot.js", "js/daily.js", "js/dartpad.js", "js/engine.js", "js/erfolge-ui.js", "js/erfolge.js", "js/hallen.js", "js/handy.js", "js/karriere-extras.js", "js/karriere-ui.js", "js/karriere.js", "js/players-data.js", "js/players.js", "js/sound.js", "js/speech.js", "js/statistik-ui.js", "js/tour-ui.js", "js/training-ui.js", "js/training.js", "js/trikots.js", "js/turniere.js", "js/zimmer.js", "manifest.webmanifest", "index.html"];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION)
  .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('jd-handy-') && k !== VERSION).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
/* Auch die geladene Caller-Stimme (js/abgleich.js) kommt von hier */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request)));
});
