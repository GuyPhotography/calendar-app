// The app's own files and its font only: network first, the saved copy when the network is
// missing or slow. Google's answers are never saved, so an old calendar cannot come back.
const CACHE = 'calendar-v2';
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
// saved at install, so the app opens offline straight after an update too
const FILES = ['./', 'index.html', 'extras.js', 'voice-ai.js', 'talk.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {}).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(names => Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => clients.claim())
));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const own = url.origin === location.origin;
  if (e.request.method !== 'GET' || !(own || FONTS.includes(url.origin))) return;
  const saved = () => caches.match(e.request, {ignoreSearch: own});
  const fresh = fetch(e.request).then(res => {
    if (res.ok || res.type === 'opaque'){
      const copy = res.clone();
      // one copy per file, whatever ?v= it was asked with
      e.waitUntil(caches.open(CACHE).then(c => c.put(own ? url.origin + url.pathname : e.request, copy)));
    }
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  const late = new Promise(done => setTimeout(done, 2500)).then(saved).then(copy => copy || fresh);
  e.respondWith(Promise.race([fresh, late]).catch(() => saved()));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.openWindow('./'));
});
// a reminder pushed by the server, also when the app is closed
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || 'וואלה יעיל אחי', {body: m.body || '', tag: m.tag, icon: 'icon-192.png', dir: 'rtl', lang: 'he', vibrate: [200, 100, 200]}));
});
