// Deep Edge service worker (Dec 20): receives web-push alerts and opens the installed app when tapped (not Safari).
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open('deep-edge-shell').then(function (k) { return k.add(new Request('./', { cache: 'no-cache' })); }).catch(function () {}));   // a saved copy exists from the first visit
});
self.addEventListener('activate', function (e) { e.waitUntil(Promise.all([self.clients.claim(), note()])); });
// Dec 21: the app opens without a connection. Always the network first (updates are never delayed); the saved copy is used only when the network fails.
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok && !r.redirected && u.pathname.replace(/index\.html$/, '') === new URL('./', self.location).pathname) { var c = r.clone(); e.waitUntil(caches.open('deep-edge-shell').then(function (k) { return k.put('./', c); }).catch(function () {})); }
    return r;
  }).catch(function () { return caches.open('deep-edge-shell').then(function (k) { return k.match('./'); }).then(function (r) { return r || Response.error(); }); }));
});
// Dec 26: writes down when each alert arrives (last 40, kept on this phone only), so the app can tell when one was sent but never got here.
var noting = Promise.resolve();
function note(x) {
  noting = noting.then(function () { return caches.open('deep-edge-data'); }).then(function (k) {
    return k.match('./kept/pushes.json').then(function (r) { return r ? r.json() : null; }).catch(function () { return null; }).then(function (L) {
      L = L && L.since ? L : { since: new Date().toISOString(), list: [] }; if (x) L.list = (L.list || []).concat(x).slice(-40);
      return k.put('./kept/pushes.json', new Response(JSON.stringify(L)));
    });
  }).catch(function () {});
  return noting;
}
self.addEventListener('push', function (e) {
  var d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  var show = self.registration.showNotification(d.title || 'Message', { body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', data: { url: d.url || './' }, tag: d.tag || undefined });
  e.waitUntil(Promise.all([show, note({ at: d.at || new Date().toISOString(), got: new Date().toISOString() })]));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) { var c = list[i]; if ('focus' in c) { try { c.navigate(url); } catch (x) {} return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
