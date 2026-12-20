const CACHE_NAME = 'stuvvy-shell-v2';
const STATIC_ASSETS = [
  '/offline',
  '/STUVVY-LOGO.jpeg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/_next/') ||
    url.searchParams.has('_rsc')
  ) {
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        if (!self.navigator.onLine) {
          const offlineFallback = await caches.match('/offline');
          if (offlineFallback) return offlineFallback;
        }
        return Response.error();
      })
    );
    return;
  }

  // Static images/icons only: network-first with cache fallback
  if (/\.(?:jpg|jpeg|png|webp|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((c) => c || Response.error()))
    );
  }
});

// Native Web Push Notifications (Rs.0/month, unlimited)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Stuvvy Delivery Update',
    body: 'Check your meal status and live tracking inside Stuvvy.',
    url: '/#delivery-logs',
    tag: 'stuvvy-update',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/STUVVY-LOGO.jpeg',
      badge: '/STUVVY-LOGO.jpeg',
      tag: payload.tag || 'stuvvy-update',
      renotify: true,
      data: { url: payload.url || '/#delivery-logs' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/#delivery-logs';
  const resolvedUrl = new URL(targetUrl, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          try {
            await client.focus();
          } catch {}
          try {
            client.postMessage({ type: 'STUVVY_NOTIFICATION_CLICK', url: targetUrl });
          } catch {}
          if ('navigate' in client) {
            try {
              await client.navigate(resolvedUrl);
            } catch {}
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(resolvedUrl);
      }
    })
  );
});
