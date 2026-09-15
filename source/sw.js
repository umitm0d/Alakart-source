// Konfigürasyon
const CONFIG = {
  API_URL: 'https://umitm0d.github.io/Alakart/umitm0d.json',
  CHECK_INTERVAL: 20000,
  CACHE_NAME: 'umitmod-notifications-v2'
};

// Tüm cache adları burada, dosyanın en başında toplanıyor — hem kod boyunca
// nerede kullanılırlarsa kullanılsınlar (JS'te const'lar hoisted OLMADIĞI için
// tanımdan önce kullanmak hataya yol açar, ama tüm script top-level olarak
// event handler'lar tetiklenmeden önce baştan sona çalıştığı için burada sorun
// yok) hem de activate handler'ındaki "eski cache'leri temizle" listesiyle
// tutarlı kalmaları kolaylaşsın diye tek yerde.
const STATIC_CACHE = 'umitmod-static-v2';       // CDN font/ikon kütüphaneleri
const PAGE_CACHE = 'umitmod-pages-v1';          // uygulamanın kendi HTML sayfaları (app shell)

// === Firebase Cloud Messaging (forum push bildirimleri için) ===
// data-only mesaj gönderiliyor (bkz. forum-push-worker.js), böylece bildirim
// gösterimini ve app badge'ini tamamen burada kontrol ediyoruz.
// NOT: Bu blok başarısız olursa (importScripts/initializeApp hatası), aşağıdaki
// ham 'push' event handler'ı (bkz. dosya sonu) devreye girip yine de bildirimi
// göstermeye çalışır — tek noktadan bağımlı kalmamak için iki katmanlı korumadayız.
let fcmBackgroundHandlerReady = false;

// Maç olayına göre titreşim deseni (bkz. forum-push-worker.js matchEvent alanı).
// Web Notification API'sinde özel ses dosyası seçme desteği YOK (spec'ten
// kaldırıldı) — bu yüzden gerçek ses, sayfa/SW hâlâ bellekte çalışıyorsa
// aşağıdaki notifyClientsMatchSound() ile postMessage üzerinden sayfaya
// (Umitm0dstore.html -> playMatchEventSound, Web Audio API) devrediliyor.
// Titreşim, sayfa hiç açık olmasa bile en azından olayı hissettirsin diye
// olay türüne göre ayrıştırıldı.
const MATCH_EVENT_VIBRATE = {
  goal: [200, 80, 200, 80, 400],
  penalty: [120, 70, 120, 70, 120, 70, 400],
  redcard: [120, 70, 120, 70, 120, 70, 400],
  halftime: [700],
  fulltime: [700]
};

function notifyClientsMatchSound(data) {
  if (!data || !data.matchEvent) return;
  self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
    clients.forEach(c => {
      // matchEvent dışında homeName/awayName/homeGoals/awayGoals/scorer/minute
      // gibi tüm alanlar da olduğu gibi geçiriliyor — sayfa tarafındaki
      // MATCH_TOAST (gol/kart/yarı) bunları doğrudan kullanıyor (bkz.
      // Umitm0dstore.html 'PLAY_MATCH_SOUND' dinleyicisi).
      try { c.postMessage({ type: 'PLAY_MATCH_SOUND', matchEvent: data.matchEvent, matchData: data }); } catch (e) {}
    });
  }).catch(() => {});
}

function showPushNotificationFromData(data) {
  const title = data.title || '📬 Yeni bildirim';
  if ('setAppBadge' in self.navigator) {
    self.navigator.setAppBadge().catch(() => {});
  }
  if (data.matchEvent) notifyClientsMatchSound(data);
  return self.registration.showNotification(title, {
    body: data.body || '',
    icon: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitstore%26forum.png',
    badge: 'https://raw.githubusercontent.com/umitm0d/Alakart/refs/heads/main/Umitm0d9.png',
    vibrate: MATCH_EVENT_VIBRATE[data.matchEvent] || [300, 100, 300, 100, 300],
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
    Promise.all([
      self.clients.claim(),
      // [fix] PAGE_CACHE artık her navigasyonda zaten en güncel sürümle
      // üzerine yazıldığı için (bkz. aşağıdaki network-first stratejisi),
      // her yeni SW aktivasyonunda PAGE_CACHE'i TAMAMEN silmek artık güvenli
      // ve tercih edilir — böylece eski bir deploy'dan kalma HTML kopyası
      // hiçbir zaman uzun süre saklanmış olmaz. STATIC_CACHE (CDN varlıkları)
      // ve APP_VERSIONS_CACHE (bildirim sürüm takibi) korunuyor.
      caches.delete(PAGE_CACHE),
      // Bilinen (güncel) cache adları dışında kalan HER ŞEYİ sil — bir önceki
      // SW sürümünden kalan bayat cache'ler (ör. eski PAGE_CACHE/STATIC_CACHE
      // isimleri değiştirildiğinde) hem disk alanı hem de kullanıcının hiç
      // görmemesi gereken eski bir HTML kopyasının bir gün yanlışlıkla
      // kullanılması riskini taşımasın diye.
      caches.keys().then(keys => Promise.all(
        keys
          .filter(key => ![PAGE_CACHE, STATIC_CACHE, APP_VERSIONS_CACHE].includes(key))
          .map(key => { console.log('[SW] Eski cache siliniyor:', key); return caches.delete(key); })
      ))
    ]).then(() => {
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
const STATIC_HOSTS = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

// [fix] KÖK NEDEN — "değişiklikler PWA'da hiç görünmüyor / hep bir sürüm
// geriden geliyor": Aşağıdaki blok önceden "stale-while-revalidate"
// stratejisi kullanıyordu — yani cache'te bir HTML kopyası varsa HER ZAMAN
// önce ONU gösteriyordu, ağdan gelen taze kopya sadece arka planda cache'e
// yazılıp bir SONRAKİ açılışta devreye giriyordu. Bu, kullanıcının her yeni
// deploy'dan sonra "hâlâ eski görünüyor" demesinin tam kaynağıydı: sonsuz bir
// tur-geriden-gelme (her açılışta bir önceki deploy gösteriliyordu).
// ÇÖZÜM: navigasyon istekleri artık NETWORK-FIRST. Ağ hızlıysa (normal durum)
// kullanıcı HER ZAMAN o anki en güncel HTML'i alır — ekstra gecikme yoktur,
// zaten indirilmesi gereken dosya indiriliyordur. Ağ gerçekten yoksa/çok
// yavaşsa (kısa bir timeout sonrası) cache'teki en son bilinen kopyaya
// düşülür, böylece çevrimdışı kullanım hâlâ çalışır. Alınan her taze yanıt
// yine cache'e yazılır ki bir sonraki çevrimdışı açılış da güncel kalsın.
function fetchWithTimeout(request, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(request).then(res => { clearTimeout(timer); resolve(res); }, err => { clearTimeout(timer); reject(err); });
  });
}

self.addEventListener('fetch', event => {
  try {
    const url = new URL(event.request.url);

    // [fix] "ÜmitDPI butonu basınca PWA yenileniyor" KÖK NEDEN: <a href="intent://...">
    // linkine tıklamak tarayıcıda bir "navigate" modlu fetch event'i olarak bu
    // handler'a düşüyordu. new URL() intent:// için de başarıyla parse olduğundan
    // aşağıdaki navigasyon bloğu bu isteği YAKALAYIP kendi cache'indeki HTML'i
    // döndürüyordu — yani native intent çözümü hiç devreye girmeden SW sahte bir
    // "sayfa yenileme" yaratıyordu (kullanıcının gördüğü splash ekranı buydu).
    // ÇÖZÜM: http/https DIŞINDAKİ tüm protokolleri (intent:, mailto:, tel:, vb.)
    // en başta atlıyoruz — event.respondWith HİÇ çağrılmıyor, tarayıcı isteği
    // kendi native scheme çözümleyicisine (Android intent resolver) bırakıyor.
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return;
    }

    // 1) Sayfa navigasyonları (HTML doküman istekleri) — network-first.
    // event.request.mode 'navigate' olur adres çubuğu/PWA açılışı gibi gerçek
    // sayfa geçişlerinde; <script>/<img> gibi alt-kaynak isteklerinde olmaz,
    // bu yüzden bu blok sadece "sayfayı aç" anını hedefler.
    const isNavigation = event.request.mode === 'navigate'
      || (event.request.method === 'GET' && event.request.headers.get('accept') && event.request.headers.get('accept').includes('text/html'));
    if (event.request.method === 'GET' && isNavigation && url.origin === self.location.origin) {
      event.respondWith(
        (async () => {
          const cache = await caches.open(PAGE_CACHE);
          try {
            // 4 saniye içinde ağdan yanıt gelmezse cache'e düş — yavaş bağlantıda
            // sonsuza kadar beklemeyi önler, ama normal koşulda her zaman ağdaki
            // en güncel dosya kullanılır.
            const fresh = await fetchWithTimeout(event.request, 4000);
            if (fresh && fresh.ok) cache.put(event.request, fresh.clone());
            return fresh;
          } catch (e) {
            const cached = await cache.match(event.request);
            if (cached) return cached;
            return new Response('Çevrimdışısınız ve önbellek boş.', { status: 503 });
          }
        })()
      );
      return;
    }

    // 2) Bilinen statik CDN'ler — cache-first (mevcut davranış, değişmedi).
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
