// Network first, cache as a fallback so the app opens offline
const CACHE = 'calendar-v1';
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      if (res.ok) caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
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
