/* HayMedics Pharmacy - clean-up worker.
   The old Apps Script version of this page installed a service worker on some phones.
   This replacement removes itself and its saved copies, so everyone gets the new app. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.registration.unregister(); })
      .then(function () { return self.clients.matchAll({ type: 'window' }); })
      .then(function (wins) { wins.forEach(function (w) { w.navigate(w.url); }); })
  );
});
