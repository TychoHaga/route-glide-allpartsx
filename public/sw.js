// Minimal PWA Service Worker — network-first for same-origin static assets only
// Never cache HTML documents or API/auth requests to avoid stale app/auth state
const CACHE_NAME = 'allparts-static-v2';

// Install: skip waiting immediately
self.addEventListener('install', (event) => {
  console.log('[SW] Installing');
  self.skipWaiting();
});

// Activate: clear ALL old caches, claim clients, auto-reload
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating');
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.map(k => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll().then(clients => {
        clients.forEach(client => client.postMessage({ type: 'SW_ACTIVATED' }));
      }))
  );
});

// Fetch: ALWAYS network-first, cache only as offline fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle GET requests
  if (request.method !== 'GET') return;

  // Never intercept navigations/documents
  if (request.mode === 'navigate' || request.destination === 'document') return;

  // Only cache same-origin static assets
  if (url.origin !== self.location.origin) return;

  const isStaticAsset = ['script', 'style', 'image', 'font', 'manifest'].includes(request.destination);
  if (!isStaticAsset) return;

  event.respondWith(
    fetch(request)
      .then(response => {
        // Cache a clone for offline fallback (only successful responses)
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
        }
        return response;
      })
      .catch(async () => {
        // Offline: try cache
        const cached = await caches.match(request);
        if (cached) return cached;

        return new Response('Offline', { status: 503 });
      })
  );
});

// Message handler
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Push notifications
self.addEventListener('push', (event) => {
  let data = {
    title: 'AllParts Route',
    body: 'Je hebt een nieuwe melding',
    icon: '/assets/allparts-a-logo-v2.png',
    badge: '/assets/allparts-a-logo-v2.png',
    data: { action_url: '/', timestamp: Date.now() }
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = {
        title: parsed.title || data.title,
        body: parsed.body || parsed.message || data.body,
        icon: parsed.icon || data.icon,
        badge: parsed.badge || data.badge,
        data: {
          action_url: parsed.data?.action_url || parsed.action_url || '/',
          type: parsed.type || parsed.data?.type,
          priority: parsed.priority || parsed.data?.priority,
          timestamp: Date.now()
        }
      };
    } catch (e) {
      console.error('[SW] Error parsing push data:', e);
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon,
      badge: data.badge,
      tag: data.data?.type || 'notification-' + Date.now(),
      vibrate: [100, 50, 100],
      data: data.data,
      actions: [
        { action: 'open', title: 'Openen' },
        { action: 'dismiss', title: 'Sluiten' }
      ]
    })
  );
});

// Notification click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const url = event.notification.data?.action_url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.focus();
          if (url !== '/') client.navigate(url);
          return;
        }
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});

// Background sync
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync:', event.tag);
});