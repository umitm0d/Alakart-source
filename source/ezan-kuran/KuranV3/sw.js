// KBEM YaHU - Mushaf V3 Çevrimdışı Service Worker
const SHELL_CACHE = 'kuranv3-shell-v7';
const STATIC_ASSETS = [
  './mushaf.html',
  './',
  './fonts/scheherazade-new.ttf',
  './fonts/scheherazade-new-bold.ttf',
  './fonts/amiri-regular.ttf',
  './fonts/amiri-bold.ttf',
  './fonts/noto-naskh-arabic.ttf',
  './fonts/noto-naskh-arabic-bold.ttf',
  './images/mackup.jpeg',
  './images/tezhip_header.png',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
  '../mobile/data/quran-arabic.json',
  '../mobile/data/quran-meal-tr.json'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then(cache => {
      return cache.addAll(STATIC_ASSETS).catch(err => {
        console.warn('[SW KuranV3] Statik kaynak önbellekleme uyarısı:', err);
      });
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== SHELL_CACHE && !k.startsWith('quran-') && !k.startsWith('kbem-')).map(k => caches.delete(k))
      )
    ).then(() => clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (!event.request.url.startsWith('http')) return;

  const url = new URL(event.request.url);

  // 1. Kur'an Tilavet Sesleri (CDN veya yerel MP3)
  if (url.hostname.includes('islamic.network') || url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.open('quran-audio-v1').then(async cache => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        try {
          const res = await fetch(event.request);
          if (res.ok) cache.put(event.request, res.clone());
          return res;
        } catch (_) {
          return cached || new Response('Offline Audio', { status: 503 });
        }
      })
    );
    return;
  }

  // 2. Kur'an Arapça ve Türkçe Meal JSON verileri
  if (url.pathname.includes('quran-arabic.json') || url.pathname.includes('quran-meal-tr.json')) {
    event.respondWith(
      caches.open('quran-text-v1').then(async textCache => {
        const cached = await textCache.match(event.request);
        if (cached) return cached;
        try {
          const res = await fetch(event.request);
          if (res.ok) textCache.put(event.request, res.clone());
          return res;
        } catch (_) {
          const shellMatch = await caches.match(event.request);
          return shellMatch || new Response('Offline Text', { status: 503 });
        }
      })
    );
    return;
  }

  // 3. Statik Sayfa ve Font Kaynakları (Cache-First)
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(res => {
        if (res.ok && (res.type === 'basic' || url.hostname.includes('cdnjs.cloudflare.com'))) {
          const clone = res.clone();
          caches.open(SHELL_CACHE).then(cache => cache.put(event.request, clone));
        }
        return res;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('./mushaf.html');
        }
        return new Response('Offline', { status: 503 });
      });
    })
  );
});
