// Keeps the app shell available offline; live data always comes from the network.
var CACHE = 'llw-3d4844462d';
var SHELL = ['./', 'index.html', 'app.css?v=3d4844462d', 'app.js?v=3d4844462d', 'supabase.js?v=2.120.0', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate', function(e){ e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.filter(function(n){ return n !== CACHE; }).map(function(n){ return caches.delete(n); })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(function(){ return caches.match('index.html'); })); return; }
  e.respondWith(caches.match(e.request).then(function(r){ return r || fetch(e.request); }));
});
self.addEventListener('push', function(e){
  var d = {}; try { d = e.data.json(); } catch (x) { d = { title: 'LLW', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'LLW', { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag || undefined, data: { url: d.url || '#alerts' } }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = new URL('./' + ((e.notification.data && e.notification.data.url) || ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) { var c = list[i]; if ('focus' in c) { if ('navigate' in c) c.navigate(url).catch(function(){ }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
