// Keeps the app shell available offline; live data always comes from the network.
var CACHE = 'llw-883a203de7';
var SHELL = ['./', 'index.html', 'app.css?v=883a203de7', 'app.js?v=883a203de7', 'supabase.js?v=2.120.0', 'manifest.webmanifest', 'icons/icon-192.png'];
self.addEventListener('install', function(e){ e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); })); });
self.addEventListener('activate', function(e){ e.waitUntil(caches.keys().then(function(k){ return Promise.all(k.filter(function(n){ return n !== CACHE; }).map(function(n){ return caches.delete(n); })); }).then(function(){ return self.clients.claim(); })); });
self.addEventListener('fetch', function(e){
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(function(){ return caches.match('index.html'); })); return; }
  e.respondWith(caches.match(e.request).then(function(r){ return r || fetch(e.request); }));
});
