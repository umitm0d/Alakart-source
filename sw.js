// Konfigürasyon
const CONFIG = {
  API_URL: 'https://umitm0d.github.io/Alakart/umitm0d.json',
  CHECK_INTERVAL: 20000,
  CACHE_NAME: 'umitmod-notifications-v1'
};

let lastNotificationIds = new Set();
let checkIntervalId = null;
let isFirstCheck = true;

self.addEventListener('install', event => {
  console.log('[SW] Service Worker yüklendi');
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  console.log('[SW] Service Worker aktif edildi');
  event.waitUntil(
    self.clients.claim().then(() => {
      console.log('[SW] Tüm sayfalar kontrol altında');
      startBackgroundCheck();
    })
  );
});

function startBackgroundCheck() {
  if (checkIntervalId) {
    clearInterval(checkIntervalId);
  }

  // İlk kontrolü biraz geciktir
  setTimeout(() => {
    checkForNewNotifications();
  }, 3000);

  // Periyodik kontrol
  checkIntervalId = setInterval(() => {
    checkForNewNotifications();
  }, CONFIG.CHECK_INTERVAL);

  console.log('[SW] Arka plan kontrolü başlatıldı - Her ' + (CONFIG.CHECK_INTERVAL / 1000) + ' saniyede');
}

async function checkForNewNotifications() {
  try {
    console.log('[SW] 🔍 Bildirim kontrolü yapılıyor...');

    const response = await fetch(CONFIG.API_URL + '?t=' + Date.now(), {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache'
      }
    });

    if (!response.ok) {
      throw new Error('API hatası: ' + response.status);
    }

    const data = await response.json();
    console.log('[SW] 📦 API yanıtı:', data.length, 'toplam bildirim');

    // İlk kontrolde mevcut bildirimleri gösterme, sadece kaydet
    if (isFirstCheck) {
      data.forEach(item => {
        if (item.new) {
          lastNotificationIds.add(item.id);
        }
      });
      isFirstCheck = false;
      console.log('[SW] İlk kontrol - Mevcut bildirimler kaydedildi');
      return;
    }

    // Yeni bildirimleri bul
    const newNotifications = data.filter(item => {
      const isNew = item.new === true;
      const notShownBefore = !lastNotificationIds.has(item.id);
      return isNew && notShownBefore;
    });

    console.log('[SW] ✨ Yeni bildirim sayısı:', newNotifications.length);

    // Her yeni bildirim için sistem bildirimi göster
    for (const notif of newNotifications) {
      console.log('[SW] 📢 Bildirim gösteriliyor:', notif.name);
      await showSystemNotification(notif);
      lastNotificationIds.add(notif.id);
    }

  } catch (error) {
    console.error('[SW] ❌ Hata:', error);
  }
}

async function showSystemNotification(notif) {
  try {
    const options = {
      body: notif.description || 'Yeni içerik mevcut!',
      icon: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitstore%26forum.png',
      badge: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitstore%26forum.png',
      vibrate: [300, 100, 300, 100, 300],
      tag: 'umitmod-' + notif.id,
      requireInteraction: true,
      silent: false,
      timestamp: Date.now(),
      data: {
        url: notif.url || self.registration.scope,
        id: notif.id,
        name: notif.name
      }
    };

    await self.registration.showNotification('📬 ' + notif.name, options);
    console.log('[SW] ✅ Bildirim gösterildi:', notif.name);

  } catch (error) {
    console.error('[SW] ⚠️ Bildirim gösterme hatası:', error);
  }
}

// Sayfa tarafından (Umitm0dstore.html -> showBrowserNotification) çağrılan
// registration.showNotification() ile gösterilen bildirimler de bu event'i
// tetikler. data.clickId varsa (forum/yorum/puan bildirimleri bunu kullanıyor),
// ana sayfaya postMessage ile haber veriyoruz ki doğru içeriğe yönlendirsin.
self.addEventListener('notificationclick', event => {
  console.log('[SW] 🖱️ Bildirim tıklandı');
  event.notification.close();

  const clickId = event.notification.data && event.notification.data.clickId;
  const fallbackUrl = (event.notification.data && event.notification.data.url) || self.registration.scope;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
      if (clickId) {
        // Açık bir sekme varsa, ona mesaj gönderip odakla - sayfa kendi içinde yönlendirir
        for (const client of clients) {
          if ('focus' in client) {
            client.postMessage({ type: 'NOTIFICATION_CLICK', clickId: clickId });
            return client.focus();
          }
        }
        // Açık sekme yoksa yeni pencere aç
        if (self.clients.openWindow) {
          return self.clients.openWindow(fallbackUrl);
        }
        return;
      }

      // clickId yoksa (arka plan API bildirimleri) eski davranış: odakla veya aç
      for (const client of clients) {
        if ('focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(fallbackUrl);
      }
    })
  );
});

self.addEventListener('notificationclose', event => {
  console.log('[SW] 🔕 Bildirim kapatıldı');
});

self.addEventListener('message', event => {
  if (event.data.type === 'FORCE_CHECK') {
    console.log('[SW] 🔄 Zorla kontrol');
    checkForNewNotifications();
  }
  // Sayfa tarafı (Umitm0dstore.html), yeni bir sürüm "waiting" durumundayken
  // bunu hemen etkinleştirmesini istemek için bu mesajı gönderiyor. Bu,
  // kullanıcı sekmeyi kapatıp açmadan yeni deploy'un devreye girmesini sağlar.
  if (event.data.type === 'SKIP_WAITING') {
    console.log('[SW] ⏭️ skipWaiting çağrılıyor (sayfa isteği üzerine)');
    self.skipWaiting();
  }
});

// Bonus: statik CDN varlıklarını (font, ikon kütüphanesi vb.) cache-first
// stratejisiyle önbellekle. data: URL üzerinden kayıtlı SW'lerde fetch
// interception bazı tarayıcılarda çalışmayabilir — bu durumda bu blok
// sessizce devre dışı kalır, siteyi bozmaz, sadece hızlanma olmaz.
const STATIC_CACHE = 'umitmod-static-v1';
const STATIC_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('fetch', event => {
  try {
    const url = new URL(event.request.url);
    if (event.request.method !== 'GET' || !STATIC_HOSTS.includes(url.hostname)) {
      return; // sadece bilinen statik CDN'leri önbellekle, geri kalanına dokunma
    }
    event.respondWith(
      caches.open(STATIC_CACHE).then(async cache => {
        const cached = await cache.match(event.request);
        if (cached) return cached;
        const response = await fetch(event.request);
        if (response.ok) cache.put(event.request, response.clone());
        return response;
      }).catch(() => fetch(event.request))
    );
  } catch (e) {
    // URL parse hatası vs. — normal ağ isteğine düş
  }
});

console.log('[SW] ✅ Service Worker hazır');
