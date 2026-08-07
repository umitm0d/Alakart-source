// Konfigürasyon
const CONFIG = {
  API_URL: 'https://umitm0d.github.io/Alakart/umitm0d.json',
  CHECK_INTERVAL: 20000,
  CACHE_NAME: 'umitmod-notifications-v2'
};

// === Firebase Cloud Messaging (forum push bildirimleri için) ===
// data-only mesaj gönderiliyor (bkz. forum-push-worker.js), böylece bildirim
// gösterimini ve app badge'ini tamamen burada kontrol ediyoruz.
// NOT: Bu blok başarısız olursa (importScripts/initializeApp hatası), aşağıdaki
// ham 'push' event handler'ı (bkz. dosya sonu) devreye girip yine de bildirimi
// göstermeye çalışır — tek noktadan bağımlı kalmamak için iki katmanlı korumadayız.
let fcmBackgroundHandlerReady = false;
function showPushNotificationFromData(data) {
  const title = data.title || '📬 Yeni bildirim';
  if ('setAppBadge' in self.navigator) {
    self.navigator.setAppBadge().catch(() => {});
  }
  return self.registration.showNotification(title, {
    body: data.body || '',
    icon: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitstore%26forum.png',
    badge: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitm0d9.png',
    vibrate: [300, 100, 300, 100, 300],
    tag: 'push-' + (data.clickId || data.topicId || Date.now()),
    requireInteraction: false,
    timestamp: Date.now(),
    data: {
      url: data.link || self.registration.scope,
      clickId: data.clickId || null
    }
  });
}

try {
  importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-app-compat.js');
  importScripts('https://www.gstatic.com/firebasejs/10.13.0/firebase-messaging-compat.js');

  firebase.initializeApp({
    apiKey: "AIzaSyDoG6Y9hYmPs97jJEuhGpUU58q4eycTvZ0",
    authDomain: "umitstore-4ed52.firebaseapp.com",
    databaseURL: "https://umitstore-4ed52-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "umitstore-4ed52",
    storageBucket: "umitstore-4ed52.firebasestorage.app",
    messagingSenderId: "917111956712",
    appId: "1:917111956712:web:7324f683cf735be3e9d55d"
  });

  const messaging = firebase.messaging();

  messaging.onBackgroundMessage(payload => {
    try {
      return showPushNotificationFromData(payload.data || {});
    } catch (e) {
      console.error('[SW] Forum push gösterilemedi (onBackgroundMessage):', e);
    }
  });

  fcmBackgroundHandlerReady = true;
  console.log('[SW] ✅ Firebase Messaging background handler kuruldu');
} catch (e) {
  // ÖNEMLİ: Bu artık "normal olabilir" değil — arka plan/kapalı uygulama push'unun
  // hiç gelmemesinin en olası sebebi burasıdır. Hatayı açıkça logluyoruz ki
  // chrome://inspect > Service Workers konsolunda görülüp teşhis edilebilsin.
  console.error('[SW] ❌ Firebase Messaging KURULAMADI — arka plan push bildirimleri çalışmayacak. Hata:', e && (e.message || e));
}

// Firebase Messaging SDK'sı her nedense onBackgroundMessage'ı kuramadıysa
// (yukarıdaki catch'e düştüyse), ham 'push' event'ini burada yakalayıp
// yine de bildirimi göstermeye çalışıyoruz. FCM web push'ları data-only
// gönderildiğinde payload, event.data üzerinden JSON olarak okunabilir.
self.addEventListener('push', event => {
  if (fcmBackgroundHandlerReady) return; // SDK zaten hallediyor, çift bildirim olmasın
  if (!event.data) return;
  try {
    const payload = event.data.json();
    const data = (payload && (payload.data || payload)) || {};
    event.waitUntil(showPushNotificationFromData(data).catch(e => {
      console.error('[SW] Forum push gösterilemedi (fallback push handler):', e);
    }));
  } catch (e) {
    console.error('[SW] push event verisi okunamadı:', e);
  }
});

let checkIntervalId = null;

// Uygulama sürümlerinin son bilinen halini kalıcı olarak (Cache Storage'da)
// tutuyoruz — SW her birkaç dakikada bir kapanıp yeniden başlayabildiği için
// bunu bellekte (JS değişkeninde) tutmak veriyi kaybettiriyordu.
const APP_VERSIONS_CACHE = 'umitmod-app-versions-v2';
const SNAPSHOT_KEY = 'https://umitmod.local/__app_versions_snapshot__';

async function loadAppVersionsSnapshot() {
  try {
    const cache = await caches.open(APP_VERSIONS_CACHE);
    const res = await cache.match(SNAPSHOT_KEY);
    if (!res) return null; // hiç kayıt yok -> ilk çalıştırma
    return await res.json();
  } catch (e) {
    console.error('[SW] snapshot okunamadı:', e);
    return null;
  }
}

async function saveAppVersionsSnapshot(map) {
  try {
    const cache = await caches.open(APP_VERSIONS_CACHE);
    await cache.put(SNAPSHOT_KEY, new Response(JSON.stringify(map), {
      headers: { 'Content-Type': 'application/json' }
    }));
  } catch (e) {
    console.error('[SW] snapshot kaydedilemedi:', e);
  }
}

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
    console.log('[SW] 🔍 Uygulama güncelleme kontrolü yapılıyor...');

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
    console.log('[SW] 📦 API yanıtı:', data.length, 'uygulama');

    // Önceki bilinen id -> version haritası (kalıcı, Cache Storage'dan)
    const prevMap = await loadAppVersionsSnapshot();

    // Şimdiki id -> imza haritası (version + url + size birlikte — bazen
    // apk linki değişip version numarası unutulup güncellenmeyebiliyor,
    // bu yüzden sadece version'a değil üçüne birden bakıyoruz)
    const newMap = {};
    data.forEach(app => {
      newMap[app.id] = JSON.stringify({
        version: app.version || '',
        url: app.url || '',
        size: app.size || ''
      });
    });

    if (prevMap === null) {
      // İlk çalıştırma: mevcut durumu sessizce kaydet, hiçbir şey için bildirim gösterme
      await saveAppVersionsSnapshot(newMap);
      console.log('[SW] İlk kontrol - mevcut sürümler kaydedildi, bildirim gösterilmedi');
      return;
    }

    for (const app of data) {
      const prevSig = prevMap[app.id];
      const currSig = newMap[app.id];
      if (prevSig === undefined) {
        // Bu id önceki snapshot'ta hiç yoktu -> yeni eklenmiş uygulama
        console.log('[SW] 🆕 Yeni uygulama:', app.name);
        await showAppEventNotification(app, 'added');
      } else if (prevSig !== currSig) {
        // Aynı uygulama ama version/url/size'dan biri değişmiş -> güncellenmiş
        let prevVersion = app.version || '';
        try { prevVersion = JSON.parse(prevSig).version || prevVersion; } catch (e) {}
        console.log('[SW] 🔄 Güncellenmiş uygulama:', app.name, prevSig, '->', currSig);
        await showAppEventNotification(app, 'updated', prevVersion);
      }
    }

    await saveAppVersionsSnapshot(newMap);

  } catch (error) {
    console.error('[SW] ❌ Hata:', error);
  }
}

async function showAppEventNotification(app, kind, prevVersion) {
  try {
    const version = app.version || '—';
    const title = kind === 'added'
      ? `🆕 ${app.name} eklendi`
      : `🔄 ${app.name} güncellendi`;
    const body = kind === 'added'
      ? `Yeni uygulama: v${version}`
      : (prevVersion && prevVersion !== version
          ? `${app.name} apk v${version} sürümüne güncellendi (önceki: v${prevVersion})`
          : `${app.name} apk dosyası güncellendi (v${version})`);

    const options = {
      body,
      icon: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitstore%26forum.png',
      badge: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/umitmod_full_192.png',
      vibrate: [300, 100, 300, 100, 300],
      tag: 'umitmod-app-' + app.id + '-' + version,
      requireInteraction: true,
      silent: false,
      timestamp: Date.now(),
      data: {
        url: app.url || self.registration.scope,
        id: app.id,
        name: app.name
      }
    };

    await self.registration.showNotification(title, options);
    console.log('[SW] ✅ Bildirim gösterildi:', title);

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
        // Açık bir sekme/PWA varsa: postMessage'ı yine gönderiyoruz (sayfa zaten
        // açıksa ve dinleyici bağlıysa en hızlı/animasyonsuz yol bu), AMA buna
        // TEK BAŞINA güvenmiyoruz — PWA arka plandan öne gelirken postMessage bazen
        // sayfanın mesaj dinleyicisi henüz kurulmadan gönderiliyor ve sessizce
        // kayboluyor (bu yüzden kullanıcı "ana sayfada kalıyor" diye görüyordu).
        // Asıl garanti olarak client.navigate() ile doğrudan ?forumTopic=... URL'ine
        // yönlendiriyoruz; bu tarayıcı seviyesinde çalışır, sayfanın JS'inin hazır
        // olmasına bağlı değildir ve sayfa yeniden yüklenince zaten en baştaki
        // ?forumTopic= deep-link işleyicisi devreye girip konuyu açar.
        for (const client of clients) {
          if ('focus' in client) {
            try { client.postMessage({ type: 'NOTIFICATION_CLICK', clickId: clickId }); } catch (e) {}
            await client.focus().catch(() => {});
            if ('navigate' in client) {
              try {
                return await client.navigate(fallbackUrl);
              } catch (e) {
                // navigate başarısız olursa (ör. izin verilmeyen origin), en azından
                // odaklanmış sekmeyle yetin - postMessage yine de denenmiş olur.
                return client;
              }
            }
            return client;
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
const STATIC_CACHE = 'umitmod-static-v2';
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
