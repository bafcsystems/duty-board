// BAFC duty board service worker: shows push alerts and opens the board's Messages tab.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'BAFC', body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'BAFC message', {
    body: d.body || '',
    tag: d.tag || undefined,
    icon: 'icon-192.png',
    badge: 'badge-72.png',
    requireInteraction: !!d.urgent,
    renotify: !!(d.urgent && d.tag),          // an update to the same call alerts again
    silent: false,
    vibrate: d.urgent ? [600, 200, 600, 200, 600, 200, 600] : [200],   // longer buzz for dispatch (Fred 12/18)
    data: { url: d.url || './#messages', weather: String(d.tag || '').startsWith('weather-'), title: d.title || '', body: d.body || '' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const nd = e.notification.data || {};
  // Weather alerts are not inbox messages, so open them on their own page (Fred 12/23: Flood Watch opened a training reminder)
  const url = new URL(nd.weather ? './alert.html?t=' + encodeURIComponent(nd.title) + '&b=' + encodeURIComponent(nd.body)
                                 : (nd.url || './#messages'), self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!url.endsWith('#messages')) {               // dispatch, weather and no-ambulance alerts go to their own page, not Messages
      const any = all.find(c => c.url.startsWith(self.registration.scope));
      if (any && 'navigate' in any) { await any.navigate(url); await any.focus(); return; }
      await self.clients.openWindow(url); return;
    }
    const board = all.find(c => c.url.startsWith(self.registration.scope) && !c.url.includes('display.html') && !c.url.includes('admin.html'));
    if (board) { await board.focus(); board.postMessage('open-messages'); return; }
    await self.clients.openWindow(url);
  })());
});
