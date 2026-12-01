// Offline cache for the app. Change V (e.g. csca-v2) whenever you upload new app files.
const V = 'csca-v22';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'admin.js', 'db.js', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'cosca-logo.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  // Only cache this site and the script/font CDNs. Google and Supabase calls always go to the network.
  if (u.origin !== location.origin && !/(^|\.)(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)$|fonts\.(googleapis|gstatic)\.com$/.test(u.host)) return;
  e.respondWith(caches.match(e.request).then(hit => {
    const net = fetch(e.request).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
      return r;
    }).catch(() => hit);
    return hit || net;
  }));
});
