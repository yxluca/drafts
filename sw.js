// Drafts service worker: caches the app shell only. Supabase and CDN requests always go to the network.
const CACHE = 'drafts-shell-v23';
const SHELL = ['./', './index.html', './style.css', './app.js', './router.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// the app page only works from its own folder, so a deep link goes there first
function appPage(u) {
  const root = new URL('./', location.href), rest = u.pathname.slice(root.pathname.length);
  const site = /^(13\/blog|blog|admin|tickets|13)\/(.*)/.exec(rest);
  if (site && site[2]) return Response.redirect(root.href + site[1] + '/?p=' + encodeURIComponent(site[2]));
  return !rest || rest === 'index.html' ? caches.match('./index.html') : Response.redirect(root.href + '?p=' + encodeURIComponent(rest));
}
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  // network first; offline, fall back to the cache (ignoring ?v=), and only hand the app page to page loads
  // no-cache: ask the server whether the file changed, so a fix shows up on the next load, not 10 minutes later
  e.respondWith(fetch(r, { cache: 'no-cache' }).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
    .catch(() => caches.match(r).then(m => m || caches.match(r, { ignoreSearch: true })).then(m => m || (r.mode === 'navigate' ? appPage(u) : Response.error()))));
});
