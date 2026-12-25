// Yeni sürümde eski önbelleği ezmek için sürüm numarasını arttırdık
const CACHE = 'kbem-asistan-v8';
const API_HOSTS = ['api.aladhan.com', 'nominatim.openstreetmap.org', 'raw.githubusercontent.com', 'cdn.jsdelivr.net'];

self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('quran-') && !k.startsWith('risale-')).map(k => caches.delete(k)))
    ).then(() => clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (!e.request.url.startsWith('http')) return;

  const url = new URL(e.request.url);

  // Kur'an ses dosyaları (CDN) çevrimdışı önbellek desteği
  if (url.hostname.includes('islamic.network') || url.pathname.endsWith('.mp3')) {
    e.respondWith(
      caches.open('quran-audio-v1').then(async cache => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        try {
          const res = await fetch(e.request);
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        } catch (_) {
          return cached || new Response('Offline Audio', { status: 503 });
        }
      })
    );
    return;
  }

  // Kur'an metin ve meal JSON dosyaları çevrimdışı önbellek desteği
  if (url.pathname.includes('quran-arabic.json') || url.pathname.includes('quran-meal-tr.json')) {
    e.respondWith(
      caches.open('quran-text-v1').then(async cache => {
        const cached = await cache.match(e.request);
        if (cached) return cached;
        try {
          const res = await fetch(e.request);
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        } catch (_) {
          return cached || new Response('Offline Text', { status: 503 });
        }
      })
    );
    return;
  }

  const isApi = API_HOSTS.some(h => url.hostname.includes(h));

  if (isApi) {
    e.respondWith(fetch(e.request).catch(() => new Response('Offline', { status: 503 })));
    return;
  }

  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && res.type === 'basic') {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => {
      return caches.match(e.request).then(cached => {
        return cached || new Response('Cevrimdisi', { status: 503 });
      });
    })
  );
});

// Push Notification
self.addEventListener('push', (event) => {
  console.log('[SW Mobile] Push bildirimi alindi.');

  let title = 'KBEM Asistan';
  let options = {
    icon: '../assets/pwa/icon-192.png',
    badge: '../assets/pwa/icon-192.png',
    vibrate: [200, 100, 200],
    data: { url: 'https://yahu.kbemyazilim.com.tr/mobile/' },
    requireInteraction: false,
    actions: [
      { action: 'open', title: 'Ac' },
      { action: 'close', title: 'Kapat' }
    ]
  };

  if (event.data) {
    try {
      const data = event.data.json();
      title = data.title || title;
      options.body = data.body || '';
      options.tag = data.tag || 'default';
      options.icon = data.icon || options.icon;
      options.badge = data.badge || options.badge;
      if (data.url) options.data.url = data.url;
      if (data.timestamp) options.timestamp = data.timestamp;
    } catch (e) {
      options.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url || 'https://yahu.kbemyazilim.com.tr/mobile/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      for (let client of windowClients) {
        if (client.url === url || client.url.includes('yahu.kbemyazilim.com.tr')) {
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});

self.addEventListener('sync', (event) => {
  console.log('[SW Mobile] Arka plan senkronizasyonu:', event.tag);
});

self.addEventListener('periodicsync', (event) => {
  console.log('[SW Mobile] Periyodik senkronizasyon:', event.tag);
});
