// Cuidado Todo Dia service worker: works offline after the first visit.
// Pages: network first (a new deploy shows up at once). Hashed assets: cache first.
const CACHE = 'ctd-v4'; // bump when a public/ file keeps its name but changes (icons, manifest)

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      // an error page must not replace the good copy used offline
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })
      .catch(() => caches.match(req).then((r) => r || caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});

// A tap on a reminder opens the app (or focuses it if already open) on the profile it was for.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const profile = e.notification.data && e.notification.data.profile;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => new URL(c.url).origin === self.location.origin);
    if (open) { if (profile) open.postMessage({ profile }); return open.focus(); }
    return self.clients.openWindow(profile ? './?perfil=' + encodeURIComponent(profile) : './');
  }));
});
