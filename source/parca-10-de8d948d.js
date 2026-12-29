
    (function() {
      let tvLoaded = false;
      // [bugfix: "gömülüyken Xtream yayınları açmıyor"] KÖK NEDEN:
      // ensureTvLoaded() tvLoaded=true bayrağını iframe.srcdoc atanmadan
      // ÖNCE, senkron olarak set ediyordu (sadece "yükleme başlatıldı"
      // anlamına geliyordu — "iframe gerçekten hazır" değil). Ama
      // tvSendLoadAndLaunch() TAM OLARAK bu bayrağa bakıp "tvLoaded true
      // ise hemen gönder" kararı veriyordu. Sonuç: openXtreamInTv() ilk
      // açılışta openTv()->ensureTvLoaded() çağırır çağırmaz tvLoaded
      // true olduğu için, iframe'in 'load' event'i HENÜZ ateşlenmeden ve
      // içindeki tv-izle.html kendi message dinleyicisini bağlamadan
      // load-and-launch postMessage'ı hemen gönderiliyordu — mesaj boşa
      // gidiyor, kanal/Xtream hiç açılmıyordu. Çözüm: "srcdoc atandı" ile
      // "iframe gerçekten yüklendi" ayrı bayraklara ayrıldı; gönderim
      // kararı SADECE tvIframeReady'e bakıyor.
      let tvIframeReady = false;
      // Sekmeler arası geçişte yayının arkada gereksiz yere internet/pil
      // harcamaya devam etmemesi için otomatik durdur/devam mekanizması.
      // tvManuallyStopped: kullanıcı durdur butonuna kendi basmışsa true olur,
      // bu durumda başka sekmeden TV'ye dönülse bile otomatik devam etmez.
      // tvAutoPaused: sekme değişimi yüzünden otomatik durduysa true olur.
      let tvManuallyStopped = false;
      let tvAutoPaused = false;
      // [bugfix, bkz. ensureTvLoaded] iframe henüz gerçekten hazır değilken
      // gelen bir load-and-launch isteği burada bekletilir, 'load'
      // event'inde otomatik gönderilir.
      let tvPendingLaunch = null;
      function tvPostToIframe(type) {
        const iframe = document.getElementById('tvIframe');
        if (!iframe || !iframe.contentWindow) return;
        try { iframe.contentWindow.postMessage({ source: 'umitmod-store', type: type }, '*'); } catch (e) {}
      }
      function tvUpdateStopBtn() {
        const btn = document.getElementById('tvStopBtn');
        if (!btn) return;
        const stopped = tvManuallyStopped || tvAutoPaused;
        btn.innerHTML = stopped ? '<i class="fas fa-play"></i>' : '<i class="fas fa-pause"></i>';
        btn.title = stopped ? 'Yayını başlat' : 'Yayını durdur';
      }
      // [perf: "uygulama televizyonlarda çok geç açılıyor"] 2MB+ base64'ü bayt bayt JS
      // döngüsüyle çözmek zayıf TV kutularında saniyeler sürüyordu. Yerel data: fetch ile
      // çözüm (native, hızlı) + sonuç bir kez önbelleğe alınır. Hata olursa eski yönteme düşer.
      function tvDecodeHtmlOnce(srcEl) {
        if (window.__tvHtmlCache) return Promise.resolve(window.__tvHtmlCache);
        if (window.__tvHtmlPromise) return window.__tvHtmlPromise;
        window.__tvHtmlPromise = (async () => {
          const b64 = srcEl.textContent.trim();
          let html;
          try {
            const r = await fetch('data:application/octet-stream;base64,' + b64);
            html = new TextDecoder('utf-8').decode(await r.arrayBuffer());
          } catch (e) { html = b64ToUtf8Tv(b64); }
          window.__tvHtmlCache = html;
          return html;
        })();
        window.__tvHtmlPromise.catch(() => { window.__tvHtmlPromise = null; });
        return window.__tvHtmlPromise;
      }
      // "TV İzle ile Başla" açıksa: splash sürerken TV HTML'ini önceden çöz + hls.js'i önceden indirmeye başla.
      function umitTvPrewarm() {
        try { if (typeof umitmodGetStartWithTv !== 'function' || !umitmodGetStartWithTv()) return; } catch (e) { return; }
        try {
          const l = document.createElement('link');
          l.rel = 'preload'; l.as = 'script';
          l.href = 'https://cdn.jsdelivr.net/npm/hls.js@1.7.1/dist/hls.min.js';
          document.head.appendChild(l);
        } catch (e) {}
        const srcEl = document.getElementById('tvSourceB64');
        if (srcEl) setTimeout(() => { tvDecodeHtmlOnce(srcEl).catch(() => {}); }, 0);
      }
      function b64ToUtf8Tv(b64str) {
        const bin = atob(b64str);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder('utf-8').decode(bytes);
      }
      // [fix: "TV İzle içindeki son izlenen kanal / kaldığın yerden devam
      // her açılışta sıfırlanıyor"] TV İzle, about:srcdoc origin'inde
      // çalıştığından kendi localStorage'ı her yeni srcdoc atamasında boş
      // başlar. TV İzle içindeki umitTvSyncStorageToStore() bu sayfanın
      // "umittv_*" anahtarlarını postMessage ile buraya (tv-storage-sync
      // handler'ına, aşağıda) gönderip GERÇEK (kalıcı) localStorage'a
      // yazdırıyor; biz de burada srcdoc'u yazmadan hemen önce o kalıcı
      // veriyi geri toplayıp HTML'in başındaki #tvStorageSnapshot script
      // tag'ine JSON olarak gömüyoruz — TV İzle açılır açılmaz (kendi
      // ilk <script> bloğunda, bkz. tv-izle.html başı) bunu okuyup kendi
      // (yeni, boş) localStorage'ına geri yazıyor.
      const TV_STORAGE_PREFIX = 'umittv_';
      // [yeni özellik: "Listem/Favori/İzlendi cihazlar arası senkron"] Bu anahtarlar
      // "son yazan kazanır" ile ÜZERİNE YAZILMAZ — hem localStorage'a hem Firebase'e
      // (users/{uid}/tvStorage/{anahtar}) BİRLEŞTİREREK yazılır. Aksi halde telefon
      // ve TV aynı anda açıkken biri eskimiş kopyasıyla diğerinin eklediklerini silerdi.
      // Kayıt biçimi (TV İzle tarafı aynı): { id: zamanDamgası | {at,...veri} | {del:1,at} }.
      // Her id için en yeni "at" kazanır; silme mezar taşı ({del:1}) olarak tutulur ki
      // silinen kayıt diğer cihazdan geri gelmesin; 45 günden eski mezar taşları temizlenir.
      const TV_MERGE_KEYS = ['umittv_sv_fav','umittv_sv_list','umittv_sv_drop','umittv_sv_watched','umittv_ep_watched','umittv_ep_later','umittv_sv_seen','umittv_sv_follow'];
      function tvMergeFlagJson(a, b) {
        let A = {}, B = {};
        try { A = JSON.parse(a || '{}') || {}; } catch (e) { A = {}; }
        try { B = JSON.parse(b || '{}') || {}; } catch (e) { B = {}; }
        if (typeof A !== 'object' || Array.isArray(A)) A = {};
        if (typeof B !== 'object' || Array.isArray(B)) B = {};
        const at = v => typeof v === 'number' ? v : (v && typeof v === 'object' ? (v.at || 0) : (v ? 1 : 0));
        const cutoff = Date.now() - 45 * 864e5, out = {};
        Object.keys(Object.assign({}, A, B)).sort().forEach(k => {
          const x = A[k], y = B[k]; let v;
          if (x === undefined) v = y; else if (y === undefined) v = x;
          else { const ax = at(x), ay = at(y); v = ay > ax ? y : (ax > ay ? x : ((x && x.del) ? y : x)); }
          if (v && v.del && (v.at || 0) < cutoff) return;
          out[k] = v;
        });
        return JSON.stringify(out);
      }
      function tvCollectPersistedStorage() {
        const out = {};
        try {
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.indexOf(TV_STORAGE_PREFIX) === 0) out[k] = localStorage.getItem(k);
          }
        } catch (e) {}
        return out;
      }
      // [fix: "düşük performans modunda TV İzle yükleme ekranında logo titriyor"]
      // Yükleme ekranındaki (logo + halka + "Liste doğrudan yükleniyor...") sürekli
      // animasyonlar (glow/titreşim/dönme) düşük performanslı cihazlarda kare
      // atlayıp logoyu titretiyordu. TV İzle kaynağı build'de ayrı gömüldüğünden
      // seçicilerine bağımlı olmadan, srcdoc'a küçük bir betik eklenir: düşük
      // performans/TV modunda yükleme katmanını metninden bulur ve içindeki
      // (ilerleme çubuğu hariç) tüm sonsuz animasyon/filtre/gölge titreşimlerini durdurur.
      // [istek: TV İzle'den dönünce geri geçmişi temiz olsun] iframe'in history.pushState girdilerine "derinlik" yazar
      // (tv-izle dosyası zaten aynı kancayı içerir; __umitHistDepthHook bayrağıyla ikinci kez kurulmaz). Eski TV İzle sürümlerinde de çalışır.
      function tvInjectHistDepthHook(html) {
        try {
          const code = '(' + function () {
            if (window.__umitHistDepthHook) return; window.__umitHistDepthHook = true;
            try {
              var H = window.history, P = H.pushState, R = H.replaceState;
              var depth = function () { try { var st = H.state; return (st && typeof st === 'object' && (st.__umitD | 0)) || 0; } catch (e) { return 0; } };
              var tag = function (st, d) { if (!st || typeof st !== 'object') return st; var c = {}, k; for (k in st) c[k] = st[k]; c.__umitD = d; return c; };
              H.pushState = function (st, t, u) { try { st = tag(st, depth() + 1); } catch (e) {} return P.call(H, st, t, u); };
              H.replaceState = function (st, t, u) { try { st = tag(st, depth()); } catch (e) {} return R.call(H, st, t, u); };
              window.__umitHistDepth = depth;
            } catch (e) {}
          }.toString() + ')();';
          const tag = '\x3cscript>' + code + '\x3c/script>';
          if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + tag);
          return tag + html;
        } catch (e) {
          return html;
        }
      }
      function tvInjectLiteLoaderFix(html) {
        /* [perf: "uygulama açılırken ilk ~10 sn UI donuyor (TVBox)"] KÖK NEDEN: Eski sürüm, iframe'e enjekte ettiği
           betikle ilk 30 sn boyunca (MutationObserver + 1 sn'lik interval) her 200 ms'de TV İzle belgesinin TÜM metin
           düğümlerini TreeWalker + toLocaleLowerCase('tr-TR') ile tarayıp ("yükleniyor" ara) ve bulduğu katmandaki her
           eleman için getComputedStyle (zorunlu stil/layout hesabı) çağırıyordu. TV İzle bu sırada kanal listesini kurup
           DOM'u sürekli değiştirdiğinden her tarama tam stil hesabına mal oluyor, ana thread (Store UI dahil, aynı
           süreçte) açılışta saniyelerce donuyordu. Yükleme katmanı TV İzle'de sabit #loading kimliğine sahip; gereken
           tek şey katmandaki sonsuz animasyon/filtre/gölgeyi kapatmak. Bunu artık JS taraması yerine tek bir CSS
           kuralıyla (sıfır çalışma zamanı maliyeti) yapıyoruz; ilerleme çubuğu (.ld-bar) eskisi gibi muaf. Hafif mod
           (umit-lite) sınıfı da ilk boyamadan önce uygulanıyor (eskiden iframe hazır olunca mesajla geliyordu). */
        try {
          const code = '(' + function () {
            try {
              var lite = false;
              try { var pd = parent.document; lite = pd.body.classList.contains('low-perf') || pd.documentElement.classList.contains('tv-device'); } catch (e) {}
              if (!lite) return;
              var de = document.documentElement;
              de.classList.add('umit-lite');
              var st = document.createElement('style');
              st.id = 'umitLiteLoaderCss';
              st.textContent = '#loading,#loading *:not(.ld-bar):not(.ld-bar *){animation:none!important;transition:none!important;filter:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;will-change:auto!important;text-shadow:none!important}#loading img{backface-visibility:hidden}';
              (document.head || de).appendChild(st);
            } catch (e) {}
          }.toString() + ')();';
          const tag = '\x3cscript>' + code + '\x3c/script>';
          if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + tag);
          return tag + html;
        } catch (e) {
          return html;
        }
      }
      /* [istek: "TV İzle açıkken hâlâ eski yükleniyor"] Gömülü TV İzle sürümü eski olsa bile içindeki #loading
         ekranı modern/büyük görünsün diye CSS doğrudan srcdoc'a enjekte edilir. */
      function tvInjectModernLoader(html) {
        try {
          const tag = '\x3cstyle id="umitModernLoaderCss">html #loading{gap:clamp(22px,4.2vmin,56px)!important;background:radial-gradient(ellipse at 50% 42%,rgba(249,115,22,.16) 0%,transparent 55%),var(--bg0)!important}html #loading .ld-badge{position:relative;width:clamp(130px,30vmin,340px)!important;height:clamp(130px,30vmin,340px)!important;box-shadow:0 0 0 1px rgba(255,255,255,.08)!important}html #loading .ld-badge::after{inset:-6%!important;box-shadow:0 0 clamp(40px,8vmin,110px) rgba(249,115,22,.65)!important}html #loading .ld-badge::before{content:\'\';position:absolute;inset:-9%;border-radius:50%;pointer-events:none;z-index:2;background:conic-gradient(from 0deg,transparent 0deg,transparent 90deg,var(--acc,#f97316) 270deg,var(--acc2,#fbbf24) 350deg,transparent 360deg);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - clamp(5px,1vmin,12px)),#000 calc(100% - clamp(5px,1vmin,12px) + 1px));mask:radial-gradient(farthest-side,transparent calc(100% - clamp(5px,1vmin,12px)),#000 calc(100% - clamp(5px,1vmin,12px) + 1px));will-change:transform;animation:umLdSpin 1.4s linear infinite!important;animation-duration:1.4s!important;animation-iteration-count:infinite!important;animation-play-state:running!important}@keyframes umLdSpin{to{transform:rotate(360deg)}}html #loading .ld-logo-img{width:62%!important;height:62%!important}html #loading .ld-bar{width:clamp(260px,46vw,820px)!important;height:clamp(6px,1vmin,12px)!important;border-radius:999px!important;background:rgba(255,255,255,.1)!important}html #loading .ld-fill{border-radius:999px!important}html #loading .ld-msg{font-size:clamp(1.05rem,3vmin,2.2rem)!important;font-weight:600;letter-spacing:.06em!important;text-transform:none!important;color:var(--text,#fff)!important;opacity:.92;text-align:center;max-width:90vw}\x3c/style>' + '\x3cstyle id="umitV104InnerCss">html:root:root #loading .ld-bar,html:root:root #loading .ld-sweep{display:none!important}html:root:root #loading #ldpct{display:block!important;font-size:clamp(2.2rem,9vmin,5rem)!important;color:var(--acc2,#fb923c)!important;margin-top:0!important}#epg-panel:not(.open){border-top-width:0!important;border-top-color:transparent!important}:fullscreen #epg-panel:not(.open),html.fs-fallback #epg-panel:not(.open){display:none!important}:fullscreen #sb,html.fs-fallback #sb,html.vod-full #sb{display:none!important}\x3c/style>';
          if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (m) => m + tag);
          return tag + html;
        } catch (e) { return html; }
      }
      function tvInjectStorageSnapshot(html) {
        try {
          const snap = JSON.stringify(tvCollectPersistedStorage());
          // JSON içinde kapanan script tag'i dizisi geçerse (teorik olarak
          // kanal ismi vb. serbest metin barındırdığından) HTML parser'ın
          // script tag'ini erken kapatmasını önlemek için kaçış
          // uyguluyoruz. Regex'in kendisinde de aynı diziyi çıplak
          // yazmamak için karakter kodundan (\x3c = '<') oluşturuyoruz —
          // aksi halde bu KAYNAK dosyanın kendisi (build script'in
          // <script> regex'i) burada yanlışlıkla script'i erken kapatmış
          // sayabilir.
          const closeTagPattern = new RegExp('\x3c\\/script', 'gi');
          const safeSnap = snap.replace(closeTagPattern, '\x3c\\/script');
          return html.replace('__TV_STORAGE_SNAPSHOT__', () => safeSnap);
        } catch (e) {
          return html;
        }
      }
      // [yeni özellik: bkz. tvSyncStorageToCloud'daki uzun not] Giriş yapmış
      // kullanıcı için, TV İzle iframe'i yüklenmeden HEMEN ÖNCE Firebase'deki
      // "users/{uid}/tvStorage" kaydını çekip bu cihazın localStorage'ına
      // yazar — böylece başka bir cihazda eklenen listeler/veriler bu
      // cihazda TV İzle ilk açıldığı anda zaten mevcut olur. Misafir
      // kullanıcıda (currentUser yok) hiçbir şey yapmadan hemen döner,
      // önceki (sadece-yerel) davranış korunur. Ağ hatası/zaman aşımı
      // durumunda da sessizce yerel veriyle devam edilir — kullanıcı hiç
      // beklemede kalmasın diye 2.5sn üst sınır konuldu.
      async function tvPullCloudStorageIfLoggedIn() {
        if (typeof currentUser === 'undefined' || !currentUser || !currentUser.uid) return;
        if (typeof firebaseDB === 'undefined' || !firebaseDB) return;
        try {
          const snap = await Promise.race([
            firebaseDB.ref('users/' + currentUser.uid + '/tvStorage').once('value'),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500))
          ]);
          const val = snap.val();
          if (!val || typeof val !== 'object') return;
          for (const k in val) {
            if (Object.prototype.hasOwnProperty.call(val, k) && k.indexOf(TV_STORAGE_PREFIX) === 0) {
              if (TV_MERGE_KEYS.indexOf(k) >= 0 && typeof val[k] === 'string') {
                localStorage.setItem(k, tvMergeFlagJson(localStorage.getItem(k), val[k]));
              } else {
                localStorage.setItem(k, val[k]);
              }
            }
          }
        } catch (e) { /* bulut okunamadı, mevcut yerel veriyle devam */ }
        // [istek: "Umitmodtv hala tablette gözükmüyor ben manuel eklemek
        // zorunda kaldim" — kök neden: bulutta ("users/{uid}/tvStorage")
        // ÜmitModTV markalı liste eklenmeden ÖNCE kaydedilmiş eski bir
        // "umittv_pls" anlık görüntüsü varsa, yukarıdaki döngü bunu her
        // TV İzle açılışında yerel localStorage'ın üzerine yazıyor — TV
        // İzle içindeki loadPls() marka listesini eklese ve savePls() ile
        // hem yerel hem buluta geri yazsa bile, KULLANICI TV'yi kapatıp
        // tekrar açtığında (özellikle Store'un buluta yazma işi henüz
        // tamamlanmadan) eski bulut kaydı geri gelip marka listesini bir
        // kez daha siliyordu — kullanıcı manuel eklemek zorunda kalıyordu.
        // Çözüm: TV İzle'nin KENDİ loadPls() mantığını burada da (Store
        // tarafında, iframe'e enjekte etmeden HEMEN ÖNCE) tekrarlıyoruz —
        // localStorage'daki "umittv_pls" listesinde marka listesi
        // (brand:true veya bilinen URL) yoksa burada da en başa ekleyip
        // hem localStorage'a hem (giriş yapılmışsa) buluta geri yazıyoruz.
        // Böylece TV İzle iframe'i hiç açılmadan önce bile marka listesi
        // garanti hale geliyor; loadPls() içindeki aynı mantık bunu bir
        // daha bulur ve dokunmadan geçer (zaten var), tekrar silme riski
        // kalmıyor.
        /* Otomatik ÜmitModTV marka listesi eklemesi KALDIRILDI. Varsa (yerel + bulut) temizlenir;
           listeler yalnızca M3U Listeleri'nde "ÜmitTV'de göster" açık olanlardan gelir. */
        try {
          const PLKEY_STORE = 'umittv_pls';
          const __SRV = window.__UMIT_SRV || {};
          const BRAND_URL = __SRV.brandUrl || '';
          const OLD_BRAND_URLS = __SRV.oldBrandUrls || [];
          const raw = localStorage.getItem(PLKEY_STORE);
          let list = [];
          if (raw) { try { list = JSON.parse(raw) || []; } catch (e) { list = []; } }
          if (!Array.isArray(list)) list = [];
          const kept = list.filter(p => !(p && p.brand));
          if (kept.length !== list.length) {
            localStorage.setItem(PLKEY_STORE, JSON.stringify(kept));
            if (currentUser && currentUser.uid && firebaseDB) {
              firebaseDB.ref('users/' + currentUser.uid + '/tvStorage/' + PLKEY_STORE)
                .set(JSON.stringify(kept)).catch(() => {});
            }
          }
        } catch (e) { /* sessiz */ }
      }
      async function ensureTvLoaded() {
        return; /* TV İzle kaldırıldı */
        if (tvLoaded) return;
        tvLoaded = true;
        tvIframeReady = false;
        try { if (window.umitTvLdBegin) window.umitTvLdBegin(); } catch (e) {}
        const iframe = document.getElementById('tvIframe');
        const overlay = document.getElementById('tvLoadingOverlay');
        const srcEl = document.getElementById('tvSourceB64');
        if (!iframe || !srcEl) return;
        // [fix: "TV İzle otomatik çok geç yükleniyor"] Eskiden srcdoc, Firebase bulut
        // çekimi (2.5sn'ye kadar) bitmeden atanmıyordu. Artık en fazla 450ms beklenir;
        // geç gelen bulut verisi iframe yüklenince 'cloud-storage-update' ile iletilir
        // (tvWatchCloudPlsLive zaten liste değişimlerini canlı gönderiyor).
        const tvPullP = tvPullCloudStorageIfLoggedIn();
        await Promise.race([tvPullP, new Promise(r => setTimeout(r, 200))]);
        tvPullP.then(() => {
          const sendLate = () => {
            try {
              TV_MERGE_KEYS.forEach(k => {
                const v = localStorage.getItem(k);
                if (v && iframe.contentWindow) iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'cloud-storage-update', key: k, data: v }, '*');
              });
            } catch (e) {}
          };
          if (tvIframeReady) sendLate();
          else iframe.addEventListener('load', () => setTimeout(sendLate, 400), { once: true });
        }).catch(() => {});
        try {
          // [perf] 700KB+ base64 çözümü bir kez yapılır, sonraki yenile/yeniden açılışlarda önbellekten.
          let html = await tvDecodeHtmlOnce(srcEl);
          html = tvInjectStorageSnapshot(html);
          html = tvInjectLiteLoaderFix(html);
          html = tvInjectModernLoader(html);
          html = tvInjectHistDepthHook(html);
          // [fix: "TV İzle yükleniyor diyor, ses var görüntü yok, uzun süre sonra görüntü geliyor"]
          // KÖK NEDEN: "yükleniyor" katmanı (opak, iframe'in üstünde) ve tvIframeReady yalnızca iframe'in
          // 'load' olayında kaldırılıyordu. 'load', belgenin TÜM alt kaynakları (kanal logoları, fontlar,
          // harici script/CSS, görseller) bitene kadar gelmez; yavaş/yanıt vermeyen bir kaynak dakikalarca
          // bekletebilir. Oynatıcı ise sayfa betikleri çalışır çalışmaz kendi başına yayını başlattığı için
          // SES geliyor, görüntü ise opak katmanın ARKASINDA kalıyordu. ÇÖZÜM: hazır-rutini artık
          // belge ayrıştırması bitince (readyState interactive/complete, 'load'u beklemeden) bir kez çalışır;
          // 'load' sadece yedek olarak aynı rutini (idempotent) tekrar tetikler.
          let tvReadyDone = false;
          let tvReadyPoll = null;
          const tvOnIframeReady = () => {
            if (tvReadyDone) return;
            tvReadyDone = true;
            if (tvReadyPoll) { clearInterval(tvReadyPoll); tvReadyPoll = null; }
            tvIframeReady = true;
            if (overlay) { if (window.umitTvLdFinish) window.umitTvLdFinish(overlay); else overlay.style.display = 'none'; }
            tvSendTheme();
            tvSendTvState();
            // [perf] TV kutusu / düşük performans / TV girişi: iframe'i hafif moda al
            // (backdrop-filter, gölge, animasyon kapanır → kanal listesi açıkken kasma azalır).
            try {
              if (document.documentElement.classList.contains('tv-device') ||
                  document.documentElement.classList.contains('umit-tvlogin') ||
                  document.body.classList.contains('low-perf')) {
                iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'umit-lite' }, '*');
              }
            } catch (e) {}
            // TVBox D-pad: aynı sebeple (bkz. ensureStudioLoaded), TV İzle
            // iframe'ine de yüklenince otomatik focus veriyoruz.
            iframe.focus();
            // [bugfix] iframe hazır olur olmaz, tam da bu bekleme
            // yüzünden kuyrukta bırakılmış bir load-and-launch isteği
            // varsa (bkz. tvSendLoadAndLaunch) şimdi gönderiliyor.
            if (tvPendingLaunch) {
              const p = tvPendingLaunch;
              tvPendingLaunch = null;
              tvSendLoadAndLaunch(p);
            }
            // [yeni özellik: "telefondan m3u eklenince TV ekranı açıkken bile
            // anlık görünsün"] iframe mesaj almaya hazır olur olmaz bulut
            // listesi dinleyicisini başlatıyoruz — daha erken başlatılırsa
            // (iframe henüz load olmadan) gelen ilk postMessage kaybolabilirdi.
            tvWatchCloudPlsLive();
          };
          iframe.addEventListener('load', () => {
            if (tvReadyDone) { try { tvSendTheme(); } catch (e) {} return; }
            tvOnIframeReady();
          }, { once: true });
          iframe.srcdoc = html;
          // srcdoc atandıktan sonra belge ayrıştırması bitince (load'u beklemeden) hazır say.
          // Eski about:blank belgesini yanlışlıkla "hazır" saymamak için srcdoc içeriğine özgü
          // bir işaret (#app) aranır ve scriptlerin oturması için kısa bir pay bırakılır.
          const tvPollStart = Date.now();
          tvReadyPoll = setInterval(() => {
            if (tvReadyDone) { clearInterval(tvReadyPoll); tvReadyPoll = null; return; }
            try {
              const d = iframe.contentDocument;
              if (d && d.readyState !== 'loading' && d.getElementById('app') && d.querySelector('video')) {
                clearInterval(tvReadyPoll); tvReadyPoll = null;
                setTimeout(tvOnIframeReady, 150);
                return;
              }
            } catch (e) {}
            if (Date.now() - tvPollStart > 60000) { clearInterval(tvReadyPoll); tvReadyPoll = null; }
          }, 100);
        } catch (e) {
          console.error('TV İzle yüklenemedi:', e);
          if (overlay) overlay.innerHTML = '<i class="fas fa-triangle-exclamation"></i> TV İzle yüklenemedi.';

        }
      }

      // ================= Radyo (tam ekran sekme + mini-player) =================
      // [yeniden tasarım] Radyo artık TV İzle (openTv/closeTv) ile BİREBİR
      // AYNI mimaride çalışır: openRadio() radyo.html'in GERÇEK arayüzünü
      // (#radioView içindeki #radioIframe, tam boyut) tam ekran gösterir;
      // diğer tüm openX() fonksiyonları (openTv, openForum, openStoreHome vb.)
      // radyo açıksa onu da kapatır — TAM DURDURMADAN, sadece view'ı gizleyip
      // sesi arka planda çalar bırakarak (bkz. closeRadio(fullyStop), closeTv
      // ile birebir aynı iki-modlu desen). Tam ekrandan çıkılınca sağ altta
      // beliren #radioMiniPlayer sadece durum gösterir (kanal adı/logosu +
      // play/pause + ✕); üstüne tıklanınca openRadio() ile tam ekrana geri
      // dönülür. Mini-player'ın ✕'i closeRadio(true) çağırır: bu TAM
      // durdurmadır — ses durur, iframe sıfırlanır, mini-player kaybolur.
      let radioLoaded = false;
      let radioIframeReady = false;
      let radioCurrentlyPlaying = false;
      let radioManuallyStopped = false;
      let radioCurrentName = '';
      let radioCurrentGroup = '';
      let radioCurrentLogo = '';
      async function ensureRadioLoaded() {
        if (radioLoaded) return;
        radioLoaded = true;
        radioIframeReady = false;
        const iframe = document.getElementById('radioIframe');
        const overlay = document.getElementById('radioLoadingOverlay');
        const srcEl = document.getElementById('radioSourceB64');
        if (!iframe || !srcEl) return;
        // [fix: "UI çok geç açılıyor"] ensureTvLoaded() decode'dan önce
        // `await tvPullCloudStorageIfLoggedIn()` çağırdığı için tarayıcıya
        // bir event-loop turu (ve dolayısıyla bir repaint fırsatı) veriyordu;
        // burada eşdeğer bir await hiç YOKTU. openRadio() radioView'ı
        // display:flex yapıp overlay'i gösterdikten HEMEN sonra, aynı senkron
        // JS yığınında dev base64 string'i atob() ile çözüp bayt bayt
        // Uint8Array'e dolduruyorduk — tarayıcı bu blok bitmeden hiçbir
        // repaint yapamadığı için kullanıcı, decode süresi boyunca (özellikle
        // zayıf cihaz/TVBox'ta yüzlerce ms) ekranın donduğunu/geç açıldığını
        // görüyordu. Çözüm: decode'dan önce çift requestAnimationFrame ile
        // tarayıcıya "yükleniyor" overlay'ini boyama fırsatı veriyoruz — TV
        // İzle'nin await'inin sağladığı yield'in eşdeğeri.
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        try {
          const html = b64ToUtf8Tv(srcEl.textContent.trim());
          iframe.addEventListener('load', () => {
            radioIframeReady = true;
            if (overlay) overlay.style.display = 'none';
            try { radioSendTheme(); } catch (e) {}
            setTimeout(() => { try { radioSendTheme(); } catch (e) {} }, 400);
          }, { once: true });
          iframe.srcdoc = html;
        } catch (e) {
          console.error('Radyo yüklenemedi:', e);
          if (overlay) overlay.innerHTML = '<i class="fas fa-triangle-exclamation"></i> Radyo yüklenemedi.';
        }
      }
      function radioSendCommand(action) {
        const iframe = document.getElementById('radioIframe');
        if (!iframe || !iframe.contentWindow) return;
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'radio-command', action: action }, '*');
        } catch (e) {}
      }
      function radioUpdateMiniPlayerUi() {
        const icon = document.getElementById('radioMiniPlayerPlayIcon');
        if (icon) icon.className = radioCurrentlyPlaying ? 'fas fa-pause' : 'fas fa-play';
        if (!radioCurrentlyPlaying && typeof radioMiniClearSpectrum === 'function') radioMiniClearSpectrum();
        const miniEl = document.getElementById('radioMiniPlayer');
        if (miniEl) miniEl.classList.toggle('paused', !radioCurrentlyPlaying);
        const nameEl = document.getElementById('radioMiniPlayerName');
        const groupEl = document.getElementById('radioMiniPlayerGroup');
        if (nameEl) nameEl.textContent = radioCurrentName || 'Radyo';
        if (groupEl) groupEl.textContent = radioCurrentGroup || '\u00a0';
        const logoImg = document.getElementById('radioMiniPlayerLogo');
        const logoIcon = document.getElementById('radioMiniPlayerIcon');
        if (logoImg && logoIcon) {
          if (radioCurrentLogo) {
            logoImg.src = radioCurrentLogo;
            logoImg.style.display = 'block';
            logoIcon.style.display = 'none';
          } else {
            logoImg.style.display = 'none';
            logoIcon.style.display = '';
          }
        }
      }
      // Radyo iframe'inden gelen kanal adı/logo/oynatma durumu bildirimlerini
      // dinleyip mini-player'ı güncelliyoruz (tam ekran açıkken de state
      // güncel tutulur, mini-player'a düşüldüğünde hazır olsun diye).
      window.addEventListener('message', function (ev) {
        const d = ev.data;
        if (!d || d.source !== 'umitradio-iframe') return;
        if (d.type === 'radio-meta') {
          radioCurrentName = d.name || 'Radyo';
          radioCurrentGroup = d.group || '';
          radioCurrentLogo = d.logo || '';
          radioUpdateMiniPlayerUi();
        } else if (d.type === 'radio-state') {
          radioCurrentlyPlaying = !!d.playing;
          radioUpdateMiniPlayerUi();
        } else if (d.type === 'radio-voice-info') {
          radioMiniShowToast(d.text || '');
        } else if (d.type === 'radio-sleep-done') {
          radioMiniShowToast('<span class="radio-mini-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></span>' + ' Uyku zamanlayıcısı: radyo durduruldu');
          radioMiniUpdateSleepCountdown(false, 0);
        } else if (d.type === 'radio-sleep-tick') {
          radioMiniUpdateSleepCountdown(!!d.active, d.secondsLeft || 0);
        } else if (d.type === 'radio-voice-result') {
          radioMiniShowToast(d.matched ? '<span class="radio-mini-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span> ' + d.matched : '<span class="radio-mini-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></span> "' + (d.heard || '') + '" bulunamadı');
        } else if (d.type === 'radio-theme') {
          radioMiniApplyTheme(d.primary, d.secondary);
        } else if (d.type === 'radio-spectrum') {
          radioMiniDrawSpectrum(d.bars);
        }
      });
      // ---------- Mini-player: tema rengi ----------
      // radyo.html içindeki applyTheme() her tema değişiminde bize
      // 'radio-theme' postMessage'ı yolluyor; burada mini player'ın CSS
      // değişkenlerini güncelleyerek arka plan, ikon ve buton renklerinin
      // radyo.html'de seçili temayla birebir aynı olmasını sağlıyoruz.
      function radioMiniApplyTheme(primary, secondary) {
        const mini = document.getElementById('radioMiniPlayer');
        if (!mini) return;
        if (primary) mini.style.setProperty('--radio-mini-primary', primary);
        if (secondary) mini.style.setProperty('--radio-mini-secondary', secondary);
      }
      // ---------- Mini-player: spektrum ----------
      // radyo.html'in gerçek analyser'ından ~10fps'de gelen 16 barlık
      // frekans örneğini burada minik bir canvas'a çiziyoruz. Web Audio
      // analyser'ı iframe sınırları arasında taşınamadığı için (ayrı
      // AudioContext'ler), veriyi doğrudan sayı dizisi olarak alıp kendi
      // canvas'ımızda çizmek en hafif ve güvenilir yöntem.
      let radioMiniSpecCtx = null, radioMiniSpecCanvas = null;
      function radioMiniDrawSpectrum(bars) {
        if (!Array.isArray(bars) || !bars.length) return;
        if (!radioMiniSpecCanvas) {
          radioMiniSpecCanvas = document.getElementById('radioMiniPlayerSpectrum');
          if (!radioMiniSpecCanvas) return;
          radioMiniSpecCtx = radioMiniSpecCanvas.getContext('2d');
        }
        const wrap = radioMiniSpecCanvas.parentElement;
        const w = (wrap && wrap.clientWidth) || 226;
        const h = (wrap && wrap.clientHeight) || 26;
        if (radioMiniSpecCanvas.width !== w) radioMiniSpecCanvas.width = w;
        if (radioMiniSpecCanvas.height !== h) radioMiniSpecCanvas.height = h;
        const ctx = radioMiniSpecCtx;
        ctx.clearRect(0, 0, w, h);
        const primary = getComputedStyle(document.getElementById('radioMiniPlayer')).getPropertyValue('--radio-mini-primary').trim() || '#6366f1';
        const secondary = getComputedStyle(document.getElementById('radioMiniPlayer')).getPropertyValue('--radio-mini-secondary').trim() || '#8b5cf6';
        const grad = ctx.createLinearGradient(0, h, 0, 0);
        grad.addColorStop(0, primary);
        grad.addColorStop(1, secondary);
        ctx.fillStyle = grad;
        const gap = 2;
        const barW = (w - gap * (bars.length - 1)) / bars.length;
        for (let i = 0; i < bars.length; i++) {
          const v = Math.max(2, (bars[i] / 255) * h);
          const x = i * (barW + gap);
          const rad = Math.min(2, barW / 2);
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, h - v, barW, v, rad);
          else ctx.rect(x, h - v, barW, v);
          ctx.fill();
        }
      }
      function radioMiniClearSpectrum() {
        if (radioMiniSpecCtx && radioMiniSpecCanvas) {
          radioMiniSpecCtx.clearRect(0, 0, radioMiniSpecCanvas.width, radioMiniSpecCanvas.height);
        }
      }
      // ---------- Mini-player: her yöne sürükleme ----------
      // Pointer Events ile üst/alt/sağ/sol her yöne serbestçe sürüklenebilir;
      // ekran dışına taşmaması için sınırlar clamp'leniyor. Basit bir tık ile
      // sürükleme ayrımı: hareket eşiği aşılmazsa tıklama olarak sayılır
      // (openRadio tetiklenir), aşılırsa sürükleme kabul edilip tık iptal olur.
      (function setupRadioMiniDrag() {
        const mini = document.getElementById('radioMiniPlayer');
        const tapArea = document.getElementById('radioMiniPlayerTapArea');
        const handle = document.getElementById('radioMiniPlayerHandle');
        if (!mini || !tapArea) return;

        function clampToViewport(left, top) {
          const rect = mini.getBoundingClientRect();
          const maxLeft = window.innerWidth - rect.width - 4;
          const maxTop = window.innerHeight - rect.height - 4;
          return { left: Math.min(Math.max(4, left), Math.max(4, maxLeft)), top: Math.min(Math.max(4, top), Math.max(4, maxTop)) };
        }

        function currentPos() {
          const rect = mini.getBoundingClientRect();
          return { left: rect.left, top: rect.top };
        }

        function attachDrag(el, onTap, enableSwipe) {
          let dragging = false, moved = false;
          let startX = 0, startY = 0, startLeft = 0, startTop = 0;
          const DRAG_THRESHOLD = 8;
          el.addEventListener('pointerdown', (e) => {
            if (e.target.closest('#radioMiniPlayerPlayBtn') || e.target.closest('#radioMiniPlayerCloseBtn') || e.target.closest('#radioMiniPlayerVoiceBtn') || e.target.closest('#radioMiniPlayerCollapseBtn') || e.target.closest('#radioMiniPlayerHelpBtn') || e.target.closest('#radioMiniPlayerHelp')) return;
            dragging = true; moved = false;
            const pos = currentPos();
            startLeft = pos.left; startTop = pos.top;
            startX = e.clientX; startY = e.clientY;
            mini.style.left = startLeft + 'px';
            mini.style.top = startTop + 'px';
            mini.style.right = 'auto';
            mini.style.bottom = 'auto';
            try { el.setPointerCapture(e.pointerId); } catch (err) {}
          });
          el.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;
            if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
              if (!moved) { moved = true; mini.classList.add('dragging'); }
            }
            if (moved) {
              const p = clampToViewport(startLeft + dx, startTop + dy);
              mini.style.left = p.left + 'px';
              mini.style.top = p.top + 'px';
              if (enableSwipe) {
                if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
                  mini.classList.toggle('swipe-hint-left', dx < -40);
                  mini.classList.toggle('swipe-hint-right', dx > 40);
                } else {
                  mini.classList.remove('swipe-hint-left', 'swipe-hint-right');
                }
              }
            }
          });
          function endDrag(e) {
            if (!dragging) return;
            dragging = false;
            mini.classList.remove('dragging', 'swipe-hint-left', 'swipe-hint-right');
            try { el.releasePointerCapture(e.pointerId); } catch (err) {}
            if (moved) {
              const dx = e.clientX - startX;
              const dy = e.clientY - startY;
              const horizontalSwipe = enableSwipe && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5;
              if (horizontalSwipe) {
                // [istenen özellik] Kart üzerinde sağa/sola sürtme: radyo
                // kanalını değiştirir (kart yerinde kalır, sadece kanal değişir).
                mini.style.left = startLeft + 'px';
                mini.style.top = startTop + 'px';
                if (dx < 0) radioMiniSendVoiceCommand('next', 'Sonraki kanal ▸'); else radioMiniSendVoiceCommand('prev', '◂ Önceki kanal');
              }
              // Dikey/karışık sürükleme ise mevcut konumda bırak (yeniden konumlandırma).
            } else if (onTap) {
              onTap();
            }
          }
          el.addEventListener('pointerup', endDrag);
          el.addEventListener('pointercancel', endDrag);
        }

        attachDrag(tapArea, () => openRadio(), true);

        // [yeniden tasarım] Küçültülmüş hâldeki alt şerit (#radioMiniPlayerHandle)
        // kendi konumunu değiştirmez (CSS ile ekranın altına sabit) — sadece
        // YUKARI sürtme (swipe up) algılar ve kartı geri açar. Kısa bir
        // tıklama da aynı şekilde kartı açar (mobilde sürtme her zaman net
        // algılanmayabildiği için tıklama her zaman bir yedek).
        if (handle) {
          let hDragging = false, hStartY = 0;
          handle.addEventListener('pointerdown', (e) => {
            hDragging = true; hStartY = e.clientY;
            try { handle.setPointerCapture(e.pointerId); } catch (err) {}
          });
          handle.addEventListener('pointerup', (e) => {
            if (!hDragging) return;
            hDragging = false;
            const dy = e.clientY - hStartY;
            try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
            // Yukarı doğru en az 18px sürtme YA DA sürükleme olmadan basit
            // tıklama: her iki durumda da kartı aç.
            if (dy < -18 || Math.abs(dy) < 8) {
              mini.classList.remove('collapsed');
              document.body.classList.remove('radio-mini-collapsed');
              // Kart tekrar açılınca ekranın alt kenarına yapışık kalmasın —
              // önceki serbest konumuna (varsa) ya da varsayılan köşeye dönsün.
              mini.style.left = '';
              mini.style.top = '';
              mini.style.right = '16px';
              mini.style.bottom = '16px';
            }
          });
          handle.addEventListener('pointercancel', () => { hDragging = false; });
        }
      })();
      function radioMiniShowToast(msg) {
        const t = document.getElementById('radioMiniPlayerToast');
        if (!t) return;
        t.innerHTML = msg;
        t.classList.add('show');
        clearTimeout(radioMiniShowToast._t);
        radioMiniShowToast._t = setTimeout(() => t.classList.remove('show'), 1400);
      }
      // ---------- Mini-player: uyku zamanlayıcısı geri sayımı ----------
      // radyo.html'in her saniye yolladığı 'radio-sleep-tick' mesajını
      // sağ alt köşedeki rozette dk:sn olarak gösteriyoruz.
      function radioMiniUpdateSleepCountdown(active, secondsLeft) {
        const el = document.getElementById('radioMiniPlayerSleepCountdown');
        const txt = document.getElementById('radioMiniPlayerSleepCountdownText');
        if (!el || !txt) return;
        if (!active || secondsLeft <= 0) { el.classList.remove('show'); return; }
        const m = Math.floor(secondsLeft / 60);
        const s = secondsLeft % 60;
        txt.textContent = m + ':' + String(s).padStart(2, '0');
        el.classList.add('show');
      }
      // ---------- Mini-player: sesli komut ----------
      // radyo.html'in kendi sesli arama motoruna DOKUNMADAN, mini player'a
      // özel, basit bir SpeechRecognition tabanlı komut dinleyicisi:
      // "sonraki/ileri", "önceki/geri", "durdur/duraklat", "oynat/başlat/devam".
      // [fix: "sesli komutta kanal değişmiyor"] İki gerçek kusur vardı:
      //  1) radioSendCommand() iframe henüz hazır değilse (radioIframeReady
      //     false, ör. mini-player'a düşüldükten hemen sonra ya da tam
      //     durdurma sonrası) komutu SESSİZCE yutuyordu — kullanıcıya hiçbir
      //     geri bildirim yoktu, "next" gönderildi ama iframe boştu.
      //  2) Regex çok dardı; "değiştir", "başka kanal", "atla" gibi çok
      //     doğal söylenişler hiçbir kalıba uymuyordu.
      // Şimdi: iframe hazır değilse toast ile açıkça bildiriyoruz ve
      // regex'i genişlettik.
      let radioMiniRecognition = null, radioMiniListening = false;
      function radioMiniSendVoiceCommand(action, label) {
        const iframe = document.getElementById('radioIframe');
        if (!iframe || !iframe.contentWindow || !radioIframeReady) {
          radioMiniShowToast('<span class="radio-mini-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span> Radyo henüz hazır değil, birazdan tekrar deneyin');
          return;
        }
        radioSendCommand(action);
        radioMiniShowToast(label);
      }
      // Iframe'e keyfi bir komut gönderir (hazır değilse toast)
      function radioMiniSendAction(payload) {
        const iframe = document.getElementById('radioIframe');
        if (!iframe || !iframe.contentWindow || !radioIframeReady) {
          radioMiniShowToast('⚠️ Radyo henüz hazır değil, birazdan tekrar deneyin');
          return;
        }
        console.log('[store-debug] gönderiliyor:', payload);
        try {
          iframe.contentWindow.postMessage(Object.assign({ source: 'umitmod-store', type: 'radio-command' }, payload), '*');
        } catch (e) { console.error('[store-debug] gönderim hatası:', e); }
      }
      // Mini player'da son duyulan komutu kısa süre göster
      function radioMiniSetLastHeard(text) {
        const el = document.getElementById('radioMiniPlayerLastHeard');
        if (!el) return;
        el.textContent = text ? '“' + text + '”' : '';
      }
      function radioMiniSetupVoice() {
        const btn = document.getElementById('radioMiniPlayerVoiceBtn');
        if (!btn) return;
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) { btn.style.opacity = '0.35'; btn.title = 'Bu tarayıcıda sesli komut desteklenmiyor'; return; }
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (radioMiniListening) { try { radioMiniRecognition && radioMiniRecognition.stop(); } catch (err) {} return; }
          try {
            radioMiniRecognition = new SR();
            radioMiniRecognition.lang = 'tr-TR';
            radioMiniRecognition.continuous = false;
            radioMiniRecognition.interimResults = false;
            radioMiniRecognition.maxAlternatives = 1;
            radioMiniRecognition.onstart = () => { radioMiniListening = true; btn.classList.add('listening'); radioMiniShowToast('<span class="radio-mini-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><line x1="12" y1="19" x2="12" y2="22"/></svg></span> Dinliyorum…'); };
            radioMiniRecognition.onend = () => { radioMiniListening = false; btn.classList.remove('listening'); };
            radioMiniRecognition.onerror = (errEv) => {
              radioMiniListening = false; btn.classList.remove('listening');
              if (errEv && errEv.error === 'not-allowed') radioMiniShowToast('<span class="radio-mini-ico"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></span> Mikrofon izni gerekiyor');
              else if (errEv && errEv.error === 'no-speech') radioMiniShowToast('Ses algılanamadı, tekrar deneyin');
            };
            radioMiniRecognition.onresult = (ev2) => {
              const alts = [];
              for (let i = 0; i < ev2.results[0].length; i++) alts.push(ev2.results[0][i].transcript || '');
              let text = (alts[0] || '').toLowerCase().trim();
              // Uyandırma sözcüğü: "ümit" ile başlayan ifadeden sonrasını komut olarak al
              const WAKE = /^(ümit|umit|ümid|umid)[,\s]+/;
              if (WAKE.test(text)) text = text.replace(WAKE, '').trim();
              const norm = text.replace(/[.,!?]/g, '').replace(/\s+/g, ' ').trim();
              // Son duyulan komutu mini player'da göster
              radioMiniSetLastHeard(alts[0] || '');

              const NEXT = /^(sonraki( kanal| radyo)?|ileri|next|geç|değiştir( kanal| radyo)?|başka( kanal| radyo)?|atla|farklı( kanal| radyo)?|başka bir( kanal| radyo)?)$/;
              const PREV = /^(önceki( kanal| radyo)?|geri( git)?|geriye|prev|geri dön)$/;
              const CLOSE = /^(kapat|kapa|radyoyu kapat|radyo kapat|kapatın|çık|kapan)$/;
              const STOP = /^(dur|duraklat|sustur|pause|stop|durdur)$/;
              const PLAY = /^(oynat|başlat|devam( et)?|aç|play|çal)$/;
              const FAV = /^(favorilere ekle|favorime ekle|favori( ekle)?|favorim|favoriye ekle|favorilere al|favorilerime ekle)$/;
              const LAST = /^(son kanal|son radyo|önceki kanala dön|geçmiş|bir önceki kanal|son dinlediğim)$/;
              const WHAT = /^(hangi kanal|hangi radyo|ne çalıyor|bu ne|şu an ne çalıyor|hangi kanal çalıyor)$/;
              const VOL_UP = /^(ses (aç|artır)|sesi (aç|artır)|daha yüksek|sesi yükselt|yükselt)$/;
              const VOL_DOWN = /^(ses (kıs|azalt)|sesi (kıs|azalt)|daha kısık|sesi düşür|kıs)$/;
              const VOL_SET = /^sesi? (%?\s*)?(\d{1,3})\s*(%|yap|ayarla)?$/;
              const SLEEP = /^(?:(\d{1,3}) )?(dakika|dk)(?: sonra)?\s*(?:kapat|kapansın)?$|^(\d{1,3}) dakika sonra kapat$/;

              if (NEXT.test(norm)) { radioMiniSendVoiceCommand('next', 'Sonraki kanal ▸'); return; }
              if (PREV.test(norm)) { radioMiniSendVoiceCommand('prev', '◂ Önceki kanal'); return; }
              if (CLOSE.test(norm)) { closeRadio(true); return; }
              if (STOP.test(norm)) {
                if (radioCurrentlyPlaying) { radioMiniSendVoiceCommand('toggle', 'Duraklatıldı'); radioCurrentlyPlaying = false; radioUpdateMiniPlayerUi(); }
                else radioMiniShowToast('Zaten duraklatılmış');
                return;
              }
              if (PLAY.test(norm)) {
                if (!radioCurrentlyPlaying) { radioMiniSendVoiceCommand('toggle', 'Oynatılıyor'); radioCurrentlyPlaying = true; radioUpdateMiniPlayerUi(); }
                else radioMiniShowToast('Zaten çalıyor');
                return;
              }
              if (FAV.test(norm)) { radioMiniSendAction({ action: 'fav-toggle' }); return; }
              if (LAST.test(norm)) { radioMiniSendAction({ action: 'last-station' }); return; }
              if (WHAT.test(norm)) { radioMiniSendAction({ action: 'speak-now' }); return; }
              if (VOL_UP.test(norm)) { radioMiniSendAction({ action: 'vol-step', delta: 0.1 }); return; }
              if (VOL_DOWN.test(norm)) { radioMiniSendAction({ action: 'vol-step', delta: -0.1 }); return; }
              const vm = norm.match(VOL_SET);
              if (vm) { radioMiniSendAction({ action: 'vol-set', value: Math.min(100, Number(vm[2])) / 100 }); return; }
              const sm = norm.match(SLEEP);
              if (sm) {
                const mins = Number(sm[1] || sm[3] || 0);
                if (mins > 0) { radioMiniSendAction({ action: 'sleep-set', minutes: mins }); return; }
              }
              // Diğer her şey kanal adı
              radioMiniSendAction({ action: 'play-by-name', text: alts[0] || '', alternatives: alts });
            };
            radioMiniRecognition.start();
          } catch (err) { radioMiniListening = false; btn.classList.remove('listening'); }
        });
      }
      radioMiniSetupVoice();
      (function radioMiniSetupHelp() {
        const hb = document.getElementById('radioMiniPlayerHelpBtn');
        const hp = document.getElementById('radioMiniPlayerHelp');
        if (!hb || !hp) return;
        ['pointerdown', 'touchstart', 'mousedown'].forEach(ev =>
          hb.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
        hb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); hp.classList.toggle('open'); });
      })();
      // openRadio() diğer tüm ekranları (TV/Forum/Sohbet/Studio/M3U/Futbol/
      // CS-Ümit) kapatır — openTv() ile birebir aynı desen.
      function openRadio() {
        audioFocusEnter('radio'); // closeTv()'den ÖNCE: owner=radio olsun
        const forumViewElR = document.getElementById('forumView');
        if (forumViewElR && forumViewElR.style.display !== 'none' && typeof closeForum === 'function') closeForum();
        const sohbetViewElR = document.getElementById('sohbetView');
        if (sohbetViewElR && sohbetViewElR.style.display !== 'none' && typeof closeSohbet === 'function') closeSohbet();
        const studioViewElR = document.getElementById('studioView');
        if (studioViewElR && studioViewElR.style.display !== 'none' && typeof closeStudio === 'function') closeStudio();
        const m3uListViewElR = document.getElementById('m3uListView');
        if (m3uListViewElR && m3uListViewElR.style.display !== 'none' && typeof closeM3uList === 'function') closeM3uList();
        const futbolViewElR = document.getElementById('futbolView');
        if (futbolViewElR && futbolViewElR.style.display !== 'none' && typeof closeFutbol === 'function') closeFutbol();
        const csRepoViewElR = document.getElementById('csRepoView');
        if (csRepoViewElR && csRepoViewElR.style.display !== 'none' && typeof closeCsRepo === 'function') closeCsRepo();
        const tvViewElR = document.getElementById('tvView');
        if (tvViewElR && tvViewElR.style.display !== 'none' && typeof closeTv === 'function') closeTv();
        if (typeof liveIsWatchOpen !== 'undefined' && liveIsWatchOpen && typeof liveCloseWatch === 'function') {
          liveCloseWatch();
        }
        tvHideStoreChrome();
        document.getElementById('radioView').style.display = 'flex';
        document.body.classList.add('radio-watching');
        const teaserBtnR = document.getElementById('umitTeaserBtn');
        if (teaserBtnR) teaserBtnR.style.display = 'none';
        const notifBellElR = document.getElementById('notificationBell');
        if (notifBellElR) notifBellElR.style.display = 'none';
        const liveBallElR = document.getElementById('liveBallBtnTop');
        if (liveBallElR) liveBallElR.style.display = 'none';
        if (typeof umitmodSetActiveNav === 'function') umitmodSetActiveNav('radio');
        if (typeof umitmodSaveLastTab === 'function') umitmodSaveLastTab('radio');
        const miniR = document.getElementById('radioMiniPlayer');
        if (miniR) miniR.style.display = 'none';
        ensureRadioLoaded();
        // iframe zaten daha önce yüklenip hazırsa (mini-player'dan tam ekrana
        // dönülüyorsa — sekme değişimi iframe'i yok etmez) ses zaten çalıyor
        // olmalı, ekstra bir komuta gerek yok; kullanıcı manuel durdurduysa da
        // (radioManuallyStopped) otomatik yeniden başlatılmıyor — tıpkı TV
        // İzle'nin tvManuallyStopped mantığı gibi.
      }
      // closeRadio(fullyStop): closeTv ile birebir aynı iki-modlu desen.
      //   closeRadio()      -> sekme değişimi: view gizlenir, ses/iframe canlı
      //                        kalır, sağ altta mini-player belirir.
      //   closeRadio(true)  -> tam durdurma: ses durdurulur, iframe sıfırlanır,
      //                        mini-player de kaybolur (kullanıcı ✕'e bastı).
      function closeRadio(fullyStop) {
        const radioViewEl = document.getElementById('radioView');
        if (radioViewEl) radioViewEl.style.display = 'none';
        document.body.classList.remove('radio-watching');
        document.getElementById('radioNavBadge')?.classList.remove('active');
        // [fix: "geri tuşuna basınca ekran kırmızı boş kalıyor, mağaza
        // içeriği (header/kanallar/hero) hiç geri gelmiyor"] openRadio()
        // içindeki tvHideStoreChrome() bu elemanları gizliyordu; closeTv()
        // ile birebir aynı desende burada da geri getiriyoruz — daha önce
        // bu satırlar eksikti, bu yüzden radyodan her çıkışta mağaza
        // arayüzü kalıcı olarak gizli kalıyordu.
        document.querySelectorAll('main, .search-container, .stats-section, .categories-nav, .filter-section, .hero, .pagination-container, #siteFooter').forEach(el => { el.style.display = ''; });
        const headerElRc = document.querySelector('header');
        if (headerElRc) headerElRc.style.display = '';
        const pagRc = document.getElementById('paginationContainer');
        if (pagRc) pagRc.style.display = '';
        const teaserBtnRc = document.getElementById('umitTeaserBtn');
        if (teaserBtnRc) teaserBtnRc.style.display = '';
        const notifBellElRc = document.getElementById('notificationBell');
        if (notifBellElRc) notifBellElRc.style.display = '';
        const liveBallElRc = document.getElementById('liveBallBtnTop');
        if (liveBallElRc) liveBallElRc.style.display = '';
        if (fullyStop) {
          radioSendCommand('stop');
          radioCurrentlyPlaying = false;
          radioManuallyStopped = true;
          const iframe = document.getElementById('radioIframe');
          if (iframe) {
            try { iframe.srcdoc = ''; } catch (e) {}
            try { iframe.src = 'about:blank'; } catch (e) {}
          }
          radioLoaded = false;
          radioIframeReady = false;
          const overlay = document.getElementById('radioLoadingOverlay');
          if (overlay) {
            overlay.style.display = 'flex';
            overlay.innerHTML = '<i class="fas fa-spinner fa-spin" style="font-size:22px;"></i> Radyo yükleniyor...';
          }
          const mini = document.getElementById('radioMiniPlayer');
          if (mini) { mini.style.display = 'none'; mini.classList.remove('collapsed'); }
          document.body.classList.remove('radio-mini-collapsed');
          radioMiniUpdateSleepCountdown(false, 0);
          audioFocusRelease('radio');
        } else if (radioLoaded) {
          // Başka bir sekmeye geçiliyor — ses arka planda çalmaya devam eder,
          // sağ altta durum göstergesi (mini-player) beliriyor.
          radioManuallyStopped = false;
          radioUpdateMiniPlayerUi();
          const mini = document.getElementById('radioMiniPlayer');
          if (mini) mini.style.display = 'block';
        }
      }
      window.openRadio = openRadio;
      window.radioMiniSendVoiceCommand = radioMiniSendVoiceCommand; // mini player kumanda kısayolları için
      window.closeRadio = closeRadio;
      document.getElementById('radioNavBadge')?.addEventListener('click', () => {
        const radioViewEl = document.getElementById('radioView');
        const isOpen = radioViewEl && radioViewEl.style.display !== 'none';
        if (isOpen) { if (typeof openStoreHome === 'function') openStoreHome(); } else openRadio();
      });
      document.getElementById('radioBackToStoreBtn')?.addEventListener('click', () => { if (typeof openStoreHome === 'function') openStoreHome(); });
      document.getElementById('radioReloadBtn')?.addEventListener('click', () => {
        radioLoaded = false;
        radioManuallyStopped = false;
        ensureRadioLoaded();
      });
      // (Tıklama davranışı artık yukarıdaki attachDrag()'in onTap callback'i
      // ile yönetiliyor — burada ayrı bir 'click' dinleyicisine gerek yok,
      // olsaydı sürükleme bittiğinde openRadio() iki kez tetiklenirdi.)
      // Mini radyo, alt çubuktaki Radyo düğmesinin içine girerek kapanır
      let radioMiniKapaniyor = false;
      function radioMiniKapatAnimasyonlu() {
        if (radioMiniKapaniyor) return;
        const mini = document.getElementById('radioMiniPlayer');
        const hedef = [document.querySelector('#umitTabs .fa-radio')?.closest('button'), document.getElementById('radioNavBadge')]
          .find(el => el && el.getClientRects().length);
        if (!mini || !hedef || !mini.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { closeRadio(true); return; }
        radioMiniKapaniyor = true;
        const m = mini.getBoundingClientRect(), h = hedef.getBoundingClientRect();
        const dx = (h.left + h.width / 2) - (m.left + m.width / 2), dy = (h.top + h.height / 2) - (m.top + m.height / 2);
        // translate/scale: düşük performans modundaki "transform:none" kuralından etkilenmez
        const anim = mini.animate([
          { translate: '0px 0px', scale: '1', opacity: 1 },
          { translate: (dx * 0.55) + 'px ' + (dy * 0.35) + 'px', scale: '0.5', opacity: 1, offset: 0.5 },
          { translate: dx + 'px ' + dy + 'px', scale: '0.06', opacity: 0.2 }
        ], { duration: 480, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' });
        setTimeout(() => {
          closeRadio(true);
          anim.cancel();
          radioMiniKapaniyor = false;
          const ikon = hedef.querySelector('i,svg,img') || hedef;
          if (ikon.animate) ikon.animate([{ scale: '1' }, { scale: '1.55' }, { scale: '0.9' }, { scale: '1' }], { duration: 340, easing: 'ease-out' });
        }, 490);
      }
      document.getElementById('radioMiniPlayerCloseBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        radioMiniKapatAnimasyonlu();
      });
      document.getElementById('radioMiniPlayerPlayBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        radioSendCommand('toggle');
        // İyimser (optimistic) UI güncellemesi — gerçek durum radio-state
        // mesajıyla teyit edilip gerekirse düzeltilecek.
        radioCurrentlyPlaying = !radioCurrentlyPlaying;
        radioUpdateMiniPlayerUi();
      });
      // ---------- Mini-player: küçült / genişlet ----------
      // [yeni özellik: "mini player açılıp kapanır olsun, kullanıcı isterse
      // arka planda çalmaya devam etsin"] Küçültme, oynatmayı DURDURMAZ —
      // sadece kartı gizleyip yerine küçük bir dairesel "bubble" gösterir.
      // Ses/iframe/analiz tamamen aynı şekilde arka planda çalışmaya devam
      // eder; bubble'a tıklanınca kart geri açılır.
      document.getElementById('radioMiniPlayerCollapseBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('radioMiniPlayer')?.classList.add('collapsed');
        document.body.classList.add('radio-mini-collapsed');
      });
      // (Genişletme artık #radioMiniPlayerHandle'ın kendi pointerup mantığı
      // ile yönetiliyor — yukarı sürtme ya da tıklama, bkz. setupRadioMiniDrag.)
      // ---------- Tema senkronizasyonu (Store <-> TV İzle iframe) ----------
      // TV İzle, srcdoc ile ayrı bir document olarak çalıştığından kendi
      // gündüz/gece durumunu bilemez; bu yüzden Store'un aktif tema durumu
      // (data-theme) her değiştiğinde ve iframe her yüklendiğinde postMessage
      // ile iframe'e iletilir (M3U Studio'daki studioSendTheme ile birebir aynı desen).
      function tvSendTheme() {
        const iframe = document.getElementById('tvIframe');
        if (!iframe || !iframe.contentWindow) return;
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        // [istek: "Store'daki tema TV İzle'de de otomatik uygulansın"] Sadece
        // light/dark değil, seçili temanın TAM paleti de gönderiliyor; TV İzle
        // bunu kendi CSS değişkenlerine çevirip uyguluyor.
        let palette = null;
        try {
          const th = umitGetThemeById(document.documentElement.getAttribute('data-theme-id') || UMIT_DEFAULT_THEME_ID);
          palette = {
            id: th.id, name: th.name, primary: th.primary, secondary: th.secondary,
            bg: th.bg, panel: th.panel, text: th.text || null,
            textSecondary: th.textSecondary || null, light: th.light === true
          };
        } catch (e) {}
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'theme', theme: isLight ? 'light' : 'dark', palette: palette }, '*');
        } catch (e) {}
      }
      window.tvSendTheme = tvSendTheme;

      // ---------- Tema senkronizasyonu (Store -> Radyo iframe) ----------
      // [fix: "Radyo tema senkronizasyonda radyonun teması değişmiyor"] Store tema paletini sadece
      // TV İzle ve M3U Studio'ya gönderiyordu; #radioIframe'e hiç gönderilmiyordu.
      function radioSendTheme() {
        const iframe = document.getElementById('radioIframe');
        if (!iframe || !iframe.contentWindow) return;
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        let palette = null;
        try {
          const th = umitGetThemeById(document.documentElement.getAttribute('data-theme-id') || UMIT_DEFAULT_THEME_ID);
          palette = {
            id: th.id, name: th.name, primary: th.primary, secondary: th.secondary,
            bg: th.bg, panel: th.panel, text: th.text || null,
            textSecondary: th.textSecondary || null, light: th.light === true
          };
        } catch (e) {}
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'theme', theme: isLight ? 'light' : 'dark', palette: palette }, '*');
        } catch (e) {}
      }
      window.radioSendTheme = radioSendTheme;
      // Radyo iframe'i tema isterse (theme-request) ya da yeni yüklendiyse aynı fonksiyonla cevapla
      window.addEventListener('message', function(ev) {
        try {
          const f = document.getElementById('radioIframe');
          if (!f || !f.contentWindow || ev.source !== f.contentWindow) return;
          const d = ev.data;
          if (d && d.type === 'theme-request') radioSendTheme();
        } catch (e) {}
      });

      // ---------- Medya tuşları (Bluetooth/araç direksiyonu) senkronizasyonu ----------
      // [fix: "Store'un içine iframe olarak gömülüyken araç/direksiyon medya
      // tuşlarıyla kanal değiştirilemiyor"] Kök sebep: navigator.mediaSession.
      // setActionHandler() önceden SADECE TV İzle'nin kendi about:srcdoc
      // iframe document'ında kayıtlıydı. İşletim sistemi/tarayıcı, Bluetooth
      // "sonraki/önceki parça" gibi donanım medya tuşlarını SADECE üst düzey
      // (top-level) sayfaya iletir — iç içe/srcdoc iframe'lere değil. Bu
      // yüzden TV İzle Store içine gömülü kullanıldığında (yani normal
      // kullanım senaryosunda) bu tuşlar hiçbir zaman iframe'e ulaşmıyordu.
      // Çözüm: gerçek navigator.mediaSession kaydı artık BURADA, Store'un
      // üst sayfasında yapılıyor. Tetiklenince iframe'e {source:'umitmod-store',
      // type:'media-command', action:'...'} postMessage'ı gönderiyoruz — TV
      // İzle içindeki karşılık gelen dinleyici (bkz. tv-izle.html'deki ilgili
      // not) bunu işleyip nextCh()/prevCh()/vid.play() çağırıyor. Kayıt
      // SADECE TV İzle açıkken (tvMediaSessionActive true) etkin tutuluyor —
      // aksi halde Store'un başka bir bölümünde (Forum, video embed'leri vb.)
      // medya tuşlarına yanlışlıkla TV İzle'nin el koyması engellenmiş olur.
      let tvMediaSessionActive = false;
      function tvSendMediaCommand(action) {
        const iframe = document.getElementById('tvIframe');
        if (!iframe || !iframe.contentWindow) return;
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'media-command', action: action }, '*');
        } catch (e) {}
      }
      // [fix: "Fermata/Android Auto'da direksiyon tuşlarıyla kanal değişmiyor"]
      // TV İzle iframe'i kanal değiştiğinde gerçek kanal adını buraya bildirir
      // (bkz. tv-izle.html: updMediaSessionMeta) — üst sayfadaki metadata'yı
      // her zaman sabit "ÜmitTV/TV İzle" bırakmak yerine güncel tutuyoruz.
      // Metadata güncel kalması, bazı araç ünitelerinin/Android sürümlerinin
      // oturumu "durgun" sayıp donanım tuşu yönlendirmesini başka bir
      // uygulamaya kaydırmasını önlemeye yardımcı olur.
      window.addEventListener('message', function (ev) {
        const d = ev.data;
        if (!d || d.source !== 'umittv-iframe' || d.type !== 'tv-media-meta') return;
        if (!tvMediaSessionActive || !('mediaSession' in navigator)) return;
        try {
          navigator.mediaSession.metadata = new MediaMetadata({ title: d.title || 'ÜmitTV', artist: d.artist || 'TV İzle' });
          navigator.mediaSession.playbackState = 'playing';
        } catch (e) {}
      });
      function tvEnableMediaSession(forceReassert) {
        // [fix: "Fermata/Android Auto ekranında direksiyon tuşlarıyla kanal
        // değişmiyor (Spotify/YouTube'da aynı tuşlar çalışıyor)"] Kök sebep:
        // tvMediaSessionActive true olduktan sonra bu fonksiyon erken return
        // ediyordu — ama sekme Android Auto ekranına yansıtılıp arka plana
        // düşüp geri geldiğinde (Chrome/WebView bazı sürümlerde) mevcut
        // navigator.mediaSession handler'ları/playbackState'i native medya
        // oturumu yığınından SESSİZCE düşürüyor; bayrak hâlâ true olduğundan
        // burada bir daha asla yeniden kaydedilmiyordu. Diğer uygulamalarda
        // (Spotify/YouTube) tuşların çalışması bunların kendi native medya
        // servisini sürekli ayakta tutmasından; bizim durumumuzda tazeleme
        // hiç yoktu. forceReassert=true ile bayrağı görmezden gelip
        // setActionHandler + metadata + playbackState'i BASTAN kaydediyoruz
        // (bkz. aşağıdaki visibilitychange dinleyicisi bunu tetikliyor).
        if (tvMediaSessionActive && !forceReassert) return;
        if (!('mediaSession' in navigator)) return;
        tvMediaSessionActive = true;
        try {
          navigator.mediaSession.setActionHandler('play', () => tvSendMediaCommand('play'));
          navigator.mediaSession.setActionHandler('pause', () => tvSendMediaCommand('pause'));
          navigator.mediaSession.setActionHandler('nexttrack', () => tvSendMediaCommand('nexttrack'));
          navigator.mediaSession.setActionHandler('previoustrack', () => tvSendMediaCommand('previoustrack'));
          navigator.mediaSession.setActionHandler('seekforward', () => tvSendMediaCommand('seekforward'));
          navigator.mediaSession.setActionHandler('seekbackward', () => tvSendMediaCommand('seekbackward'));
          // Bazı araç üniteleri, aktif bir "playing" playbackState +
          // metadata görmeden donanım tuşlarını hiç sayfaya iletmeyebiliyor
          // (bkz. MediaSession spesifikasyonu) — TV İzle zaten kendi
          // updMediaSessionMeta/playbackState güncellemelerini kendi
          // document'ında yapıyordu ama üst sayfada hiç MediaMetadata
          // atanmamıştı; burada en azından jenerik bir metadata + "playing"
          // durumu veriyoruz ki araç ünitesi bunu gerçek bir medya oturumu
          // olarak tanısın.
          navigator.mediaSession.metadata = new MediaMetadata({ title: 'ÜmitTV', artist: 'TV İzle' });
          navigator.mediaSession.playbackState = 'playing';
          // [fix: aynı sorun] Chrome/Android, MediaSession'ı yalnızca üst
          // sayfada GERÇEKTEN çalan bir medya elementi varken donanım
          // tuşlarına (BT/direksiyon nexttrack-previoustrack) bağlıyor.
          // Video iframe İÇİNDE oynadığından üst sayfada oynayan hiçbir şey
          // yoktu — bu yüzden tuşlar hiç sayfaya ulaşmıyordu. Sessiz,
          // görünmez keep-alive audio'yu burada başlatıyoruz.
          const ka = document.getElementById('tvMediaKeepAlive');
          if (ka) { ka.volume = 0; ka.play().catch(() => {}); }
        } catch (e) { tvMediaSessionActive = false; }
        // [özellik: "sekme/uygulama değişince otomatik PiP" — Store'a gömülüyken]
        // Kök sebep: requestPictureInPicture kullanıcı jesti ister; tarayıcı
        // 'enterpictureinpicture' action'ını SADECE üst sayfadaki MediaSession'a
        // iletir (iframe'e değil) ve o anda üst sayfaya jest verir. about:srcdoc
        // iframe aynı origin olduğundan jest iframe'e de geçer — videoyu buradan
        // doğrudan PiP'e alıyoruz. Ayrı try: bu action eski tarayıcılarda
        // desteklenmeyebilir, diğer medya tuşu kayıtlarını etkilememeli.
        try { navigator.mediaSession.setActionHandler('enterpictureinpicture', tvEnterPip); } catch (e4) {}
        // iframe içindeki <video>'ya autopictureinpicture özniteliğini üst sayfadan da işle
        try { const _v = tvFindPlayingVideo(); if (_v) { _v.setAttribute('autopictureinpicture',''); _v.autoPictureInPicture = true; _v.disablePictureInPicture = false; } } catch (e5) {}
      }
      function tvEnterPip(ev) {
        const iframe = document.getElementById('tvIframe');
        try { localStorage.setItem('umitPipFired', (ev && ev.action ? 'mediaSession' : 'mesaj') + '@' + Date.now()); localStorage.removeItem('umitPipTop'); } catch (eL) {}
        try {
          const w = iframe && iframe.contentWindow;
          const d = iframe && iframe.contentDocument;
          if (w && w.appSettings && w.appSettings.autoPip === false) return;
          try { if (w && w.localStorage.getItem('umitAutoPip') === '0') return; } catch (e0) {}
          const v = d && d.getElementById('vid');
          if (v && !v.paused && !v.ended && !d.pictureInPictureElement && typeof v.requestPictureInPicture === 'function') {
            v.requestPictureInPicture().catch((err) => { try { localStorage.setItem('umitPipTop', (err && err.name || 'Hata') + ': ' + (err && err.message || '') + ' (paused=' + v.paused + ', rs=' + v.readyState + ')'); } catch (eL) {} tvSendMediaCommand('enterpictureinpicture'); });
            return;
          }
        } catch (e) {}
        tvSendMediaCommand('enterpictureinpicture');
      }
      // TV İzle iframe'i jestsiz PiP'te NotAllowedError alınca üst sayfadan dener.
      window.addEventListener('message', function(ev) {
        const d = ev.data;
        if (!d || d.source !== 'umittv-iframe' || d.type !== 'tv-request-pip') return;
        if (!tvMediaSessionActive) return;
        try { tvEnterPip(); } catch (e) {}
      });
      function tvDisableMediaSession() {
        if (!tvMediaSessionActive) return;
        tvMediaSessionActive = false;
        const ka = document.getElementById('tvMediaKeepAlive');
        if (ka) { try { ka.pause(); } catch (e3) {} }
        if (!('mediaSession' in navigator)) return;
        try {
          ['play', 'pause', 'nexttrack', 'previoustrack', 'seekforward', 'seekbackward', 'enterpictureinpicture'].forEach(a => {
            try { navigator.mediaSession.setActionHandler(a, null); } catch (e2) {}
          });
          navigator.mediaSession.playbackState = 'none';
        } catch (e) {}
      }
      window.tvEnableMediaSession = tvEnableMediaSession;
      window.tvDisableMediaSession = tvDisableMediaSession;
      // [fix: "Fermata/Android Auto ekranında direksiyon tuşlarıyla kanal
      // değişmiyor"] TV İzle açıkken sekme görünürlüğü her "visible" olduğunda
      // (Android Auto ekranına geçiş/geri dönüş, ekran kilidi açma, uygulamalar
      // arası geçiş vb. hep bunu tetikler) MediaSession'ı zorla yeniden
      // onaylıyoruz — yukarıdaki forceReassert sayesinde tvMediaSessionActive
      // bayrağı buna engel olmuyor. TV İzle kapalıyken (tvMediaSessionActive
      // false) bu dinleyici hiçbir şey yapmaz, başka bölümlerin medya
      // tuşlarına yanlışlıkla el koymaz.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && tvMediaSessionActive) {
          tvEnableMediaSession(true);
        }
        // Uygulamaya dönünce TV İzle sekmesi açıksa PiP'ten çık → kendi oynatıcısına dön
        if (document.visibilityState === 'visible') {
          try {
            const tv = document.getElementById('tvView');
            if (tv && tv.style.display !== 'none') { tvPipHeld = true; tvPipBack(); }
          } catch (e) {}
        }
      });
      // Aynı sebep ve desen: bkz. M3U Studio'daki studioSendTvState. TV İzle
      // içindeki kanal listesi ok tuşlarıyla geziliyordu ama ayarlar/diğer
      // butonlar için genel d-pad grid navigasyonu yoktu; bu mesaj, iframe
      // içindeki d-pad betiğinin devreye girmesini sağlar.
      function tvSendTvState() {
        const iframe = document.getElementById('tvIframe');
        if (!iframe || !iframe.contentWindow) return;
        const isTv = document.documentElement.classList.contains('tv-device');
        // [yeni özellik: "TV İzle ile Başla açıkken mobilde de tam ekran/
        // headers'sız başlasın"] window.umitTvWantAutoFullscreen — openTv(true)
        // (yani SADECE "TV İzle ile Başla" otomatik açılış senaryosu, bkz.
        // openTv tanımındaki ilgili not) çağrıldığında true'ya ayarlanan
        // geçici bir bayrak. iframe içindeki tv-izle kodu bunu, kendi
        // otomatik-tam-ekran denemesini SADECE gerçek TV kutularına değil
        // bu senaryoda mobile de uygulamak için kullanıyor (bkz. tv-izle
        // dosyasındaki umitTvApplyTvState/umitTvMaybeAutoFullscreen).
        const wantAutoFullscreen = !!window.umitTvWantAutoFullscreen;
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'tvstate', isTv: isTv, wantAutoFullscreen: wantAutoFullscreen }, '*');
        } catch (e) {}
      }
      window.tvSendTvState = tvSendTvState;
      /* [istek: "sesli komut açıkken Geri tuşu tam ekrandan/TV İzle'den çıkmasın, sadece sesli komutu kapatsın"]
         TV İzle iframe'i sesli komut durumunu 'voice-state' ile bildirir. Açıkken: (1) gerçek tam ekranda Esc
         tuşu tarayıcıdan kilitlenir (Keyboard Lock; destekleyen Chromium WebView/Chrome'da tam ekran çıkışını
         engeller), (2) üst sayfaya düşen Geri/Esc tuşu yalnızca sesli komutu durdurur, (3) popstate (donanım
         Geri) TV'yi kapatmaz, (4) tarayıcı yine de tam ekrandan çıkardıysa tam ekran geri istenir. */
      /* [fix: "TV İzle tam ekran açılırken Geri'ye basınca tam ekrandan çıkmak yerine TV İzle'den çıkıyor"]
         Geri tuşu popstate olarak geliyordu ve TV İzle açıkken (liste/menü/sesli komut yoksa) doğrudan closeTv()
         çalışıyordu; tam ekran hiç dikkate alınmıyordu. Artık: önce yayının üstündeki katman kapanır, sonra tam
         ekran kapanır (TV İzle açık kalır), TV İzle'den çıkış ancak tam ekranda DEĞİLKEN olan Geri ile olur. */
      window.__tvFsLostT = 0; window.__tvFsOwnExitT = 0;
      let __tvWasFs = false;
      function tvStoreIsFs() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
      function tvIframeIsFs() {
        try {
          const f = document.getElementById('tvIframe');
          const d = f && f.contentDocument;
          const root = d && d.documentElement;
          if (root && root.classList.contains('fs-fallback')) return true;
          if (d && (d.fullscreenElement || d.webkitFullscreenElement)) return true;
        } catch (e) {}
        return tvStoreIsFs();
      }
      function tvExitFullscreenFromBack() {
        window.__tvFsOwnExitT = Date.now();
        try {
          const f = document.getElementById('tvIframe');
          const w = f && f.contentWindow, d = f && f.contentDocument;
          const root = d && d.documentElement;
          const iframeFs = !!((root && root.classList.contains('fs-fallback')) || (d && (d.fullscreenElement || d.webkitFullscreenElement)));
          // iframe kendi tam ekran düğmesiyle (toggle) kapanır: fs-fallback sınıfı + kendi tam ekranı birlikte temizlenir
          if (iframeFs && w && typeof w.umitAnimExitFullscreen === 'function') w.umitAnimExitFullscreen();
          else if (iframeFs && w && typeof w.doFullscreen === 'function') w.doFullscreen();
        } catch (e) {}
        try {
          if (tvStoreIsFs()) {
            const r = document.exitFullscreen ? document.exitFullscreen() : (document.webkitExitFullscreen ? document.webkitExitFullscreen() : null);
            if (r && typeof r.catch === 'function') r.catch(() => {});
          }
        } catch (e) {}
        try { window.tvNotifyIframeFullscreenState && window.tvNotifyIframeFullscreenState(); } catch (e) {}
      }
      window.tvIframeIsFs = tvIframeIsFs; window.tvExitFullscreenFromBack = tvExitFullscreenFromBack;
      document.addEventListener('fullscreenchange', function () {
        const now = tvStoreIsFs();
        // Tarayıcı Geri'yi tam ekran çıkışı olarak yuttuysa (kendi çağrımız değilse) birazdan gelecek popstate'i işaretle
        if (__tvWasFs && !now && (Date.now() - window.__tvFsOwnExitT) > 1500 && (function () { const v = document.getElementById('tvView'); return !!v && getComputedStyle(v).display !== 'none'; })()) window.__tvFsLostT = Date.now();
        __tvWasFs = now;
      });
      window.__tvVoiceOn = false; window.__tvVoiceT = 0;
      window.__tvVoiceBusy = function (ms) { return !!window.__tvVoiceOn || (Date.now() - (window.__tvVoiceT || 0)) < (ms || 1200); };
      function tvViewVisibleForVoice() { const v = document.getElementById('tvView'); return !!v && getComputedStyle(v).display !== 'none'; }
      function tvStopIframeVoice() {
        try { const f = document.getElementById('tvIframe'); f && f.contentWindow && f.contentWindow.postMessage({ source: 'umitmod-store', type: 'voice-stop' }, '*'); } catch (e) {}
      }
      window.tvStopIframeVoice = tvStopIframeVoice;
      window.__tvBackT = 0;
      window.addEventListener('keydown', function (ev) {
        const kk = ev.key;
        if (kk === 'Escape' || kk === 'GoBack' || kk === 'BrowserBack' || kk === 'Backspace' || ev.keyCode === 4) window.__tvBackT = Date.now();
      }, true);
      window.addEventListener('keydown', function (ev) {
        if (!window.__tvVoiceOn || !tvViewVisibleForVoice()) return;
        const k = ev.key;
        if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || k === 'Backspace' || ev.keyCode === 4) {
          const a = document.activeElement;
          if (k === 'Backspace' && a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable)) return;
          ev.preventDefault(); ev.stopImmediatePropagation();
          try { const f = document.getElementById('tvIframe'); f && f.contentWindow && f.contentWindow.postMessage({ source: 'umitmod-store', type: 'voice-stop', force: true }, '*'); } catch (e) {}
        }
      }, true);
      document.addEventListener('fullscreenchange', function () {
        if (document.fullscreenElement || !window.__tvVoiceBusy(1200) || !tvViewVisibleForVoice()) return;
        // Sesli komutu burada KAPATMA (mikrofon izni/sistem penceresi de tam ekranı bozabilir); sadece tam ekranı geri iste.
        // Gerçek Geri basışıysa iframe'e voice-stop zaten Geri dinleyicisinden gidiyor.
        try {
          const el = document.documentElement;
          const r = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
          if (r && typeof r.catch === 'function') r.catch(() => { try { tvForceIframeFsFallback(); } catch (e) {} });
        } catch (e) {}
      });
      // TV iframe'i ilk yüklendiğinde parent'tan tema/tv-durumu isteyebilir
      window.addEventListener('message', function(ev) {
        const d = ev.data;
        if (!d || d.source !== 'umitmod-tv') return;
        if (d.type === 'theme-request') tvSendTheme();
        else if (d.type === 'tvstate-request') tvSendTvState();
        // [istek] TV İzle kanal listesindeki ANA SAYFA butonu: Store ana sayfasına dön (tvBackToStoreBtn ile aynı yol)
        else if (d.type === 'go-home' || d.type === 'tv-close') {
          /* [fix: "ev ikonuna basınca TV İzle kapansın; Store'da gezinemiyorum, sağ tuş sesli komut açıyor"] KÖK NEDEN: go-home
             yalnızca closeTv() (duraklat/PiP) çağırıyordu; TV iframe'i canlı ve klavye odağında kalıyordu, bu yüzden Store'daki
             tuşlar gizli iframe'e gidip TV İzle'nin kendi kısayollarını (sağ ok = sesli komut) tetikliyordu. Artık iframe tamamen
             sıfırlanır (closeTv(true)), odak iframe'den alınıp Store'a verilir. 'tv-close' ve 'go-home' arka arkaya gelir; ikincisi no-op. */
          try {
            const tvv = document.getElementById('tvView');
            if (tvv && tvv.style.display !== 'none' && typeof closeTv === 'function') {
              let __dep = (typeof d.depth === 'number') ? d.depth : -1;
              if (__dep < 0) { try { const f0 = document.getElementById('tvIframe'); const w0 = f0 && f0.contentWindow; __dep = (w0 && typeof w0.__umitHistDepth === 'function') ? (w0.__umitHistDepth() | 0) : 0; } catch (e) { __dep = 0; } }
              closeTv(true);
              // [istek: "Store Dön"] tüm geri geçmişini kök ekrana sıfırla (tv-close ile go-home art arda gelir; TV bu noktada
              // artık gizli olduğundan ikincisi burayı atlar).
              try { if (typeof window.umitResetBackHistoryAfterTv === 'function') window.umitResetBackHistoryAfterTv(__dep); } catch (e) {}
            }
          } catch (e) {}
          try { window.__tvVoiceOn = false; if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) {}
          const __tvTakeFocus = function () {
            try { const f = document.getElementById('tvIframe'); if (f) f.blur(); } catch (e) {}
            try { window.focus(); } catch (e) {}
            try { const a = document.activeElement; if (a && a !== document.body && a.tagName === 'IFRAME') a.blur(); } catch (e) {}
          };
          __tvTakeFocus();
          if (d.type === 'go-home') {
            try { if (typeof openStoreHome === 'function') openStoreHome(); } catch (e) {}
            __tvTakeFocus();
            setTimeout(function () {
              __tvTakeFocus();
              try { const b = document.getElementById('storeNavBadge'); if (b && b.focus) b.focus({ preventScroll: true }); } catch (e) {}
            }, 120);
          }
        }
        else if (d.type === 'voice-state') {
          window.__tvVoiceOn = !!d.on; window.__tvVoiceT = Date.now();
          try {
            if (navigator.keyboard) {
              if (d.on && (document.fullscreenElement || document.webkitFullscreenElement)) navigator.keyboard.lock(['Escape']).catch(() => {});
              else if (!d.on && navigator.keyboard.unlock) navigator.keyboard.unlock();
            }
          } catch (e) {}
        }
        // [istek] TV İzle, tam ekranda Geri ile liste kapatılırken tarayıcının tam ekrandan çıkmasını telafi etmek için tam ekranı yeniden ister
        else if (d.type === 'tv-request-fullscreen') {
          try {
            const el = document.documentElement;
            if (!document.fullscreenElement && !document.webkitFullscreenElement) {
              const r = el.requestFullscreen ? el.requestFullscreen() : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
              if (r && typeof r.catch === 'function') r.catch(() => {});
            }
          } catch (e) {}
        }
        // [v5.3 cihazlar arası devam] TV İzle "şu an izlenen" bilgisini gönderir; giriş yapılmışsa
        // users/{uid}/tvNow altına yazılır, diğer cihazlar canlı dinler (bkz. tvWatchCloudPlsLive).
        else if (d.type === 'now-playing' && d.data && typeof d.data === 'object') {
          try {
            if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid && typeof firebaseDB !== 'undefined' && firebaseDB) {
              let dev = localStorage.getItem('umitmod_devid');
              if (!dev) { dev = 'd' + Math.random().toString(36).slice(2, 10); localStorage.setItem('umitmod_devid', dev); }
              const x = d.data;
              firebaseDB.ref('users/' + currentUser.uid + '/tvNow').set({
                n: String(x.n || '').slice(0, 120), u: String(x.u || '').slice(0, 1500),
                t: Math.max(0, Math.floor(+x.t || 0)), vod: x.vod ? 1 : 0, lbl: String(x.lbl || 'Cihaz').slice(0, 24),
                dev: dev, at: Date.now()
              }).catch(() => {});
            }
          } catch (e) {}
        }
        // [fix: "son izlenen kanal/kaldığın yerden devam sıfırlanıyor"]
        // TV İzle (about:srcdoc, kendi localStorage'ı kalıcı değil) kendi
        // "umittv_*" anahtarlarını burada periyodik olarak gönderir; biz
        // bunları Store'un GERÇEK (tarayıcı kalıcı) localStorage'ına
        // yazıyoruz. Bir sonraki ensureTvLoaded() çağrısında
        // tvInjectStorageSnapshot() bu veriyi geri okuyup TV İzle'ye
        // enjekte eder (bkz. yukarısı).
        else if (d.type === 'storage-sync' && d.data && typeof d.data === 'object') {
          try {
            for (const k in d.data) {
              if (Object.prototype.hasOwnProperty.call(d.data, k) && k.indexOf(TV_STORAGE_PREFIX) === 0) {
                if (TV_MERGE_KEYS.indexOf(k) >= 0 && typeof d.data[k] === 'string') {
                  d.data[k] = tvMergeFlagJson(localStorage.getItem(k), d.data[k]);
                }
                localStorage.setItem(k, d.data[k]);
              }
            }
          } catch (e) {}
          // [yeni özellik: "Umitmodstore'da eklediğim TV İzle listesini
          // farklı cihazlarda da görebileyim — senkronizasyon şeklinde"]
          // Kök durum: yukarıdaki blok umittv_* verisini SADECE bu
          // tarayıcının/cihazın localStorage'ına yazıyordu — bu veri
          // cihaza özel kaldığından, aynı hesapla başka bir cihazda (ör.
          // telefon+bilgisayar) TV İzle açıldığında eklenen listeler karşı
          // tarafta hiç görünmüyordu. Çözüm: SADECE giriş yapmış kullanıcı
          // için (currentUser.uid varsa) aynı veriyi Firebase'e
          // ("users/{uid}/tvStorage" altına) da yazıyoruz — bkz.
          // tvSyncStorageToCloud tanımı. Giriş yapılmamışsa (misafir/local
          // kullanım) hiçbir bulut çağrısı yapılmaz, davranış öncekiyle
          // birebir aynı kalır.
          if (typeof tvSyncStorageToCloud === 'function') tvSyncStorageToCloud(d.data);
        }
      });
      // [yeni özellik, bkz. yukarıdaki storage-sync handler'ındaki uzun not]
      // TV İzle'den gelen umittv_* anlık görüntüsünü, giriş yapmış
      // kullanıcının Firebase kaydına yazar. TÜM umittv_* anahtarları
      // (playlist listesi "umittv_pls" dahil — bkz. tvSyncStorageToCloud
      // içindeki not) "son yazan kazanır" ile, birleştirme yapılmadan
      // olduğu gibi Firebase'e yazılır. Bu, ekleme kadar SİLME işleminin de
      // doğru şekilde bulut ve diğer cihazlara yansımasını sağlar.
      let _tvCloudSyncTimer = null;
      // [fix: "telefondan listeyi silince TV'de silinmiyor / geri geliyor"]
      // Kök sebep: eskiden burada tvMergePlaylists() ile yerel liste HER ZAMAN
      // uzaktaki (Firebase) liste ile "birleştiriliyordu" — birleştirme
      // sadece EKLEME yönünde çalışıyordu (id eşleşmeyen her liste, hangi
      // taraftan gelirse gelsin sonuçta korunuyordu). Bu yüzden bir cihazda
      // bir liste silinip savePls() çağrılsa bile, buluttaki eski kayıt
      // henüz güncellenmeden başka bir cihaz (veya aynı cihaz bir sonraki
      // senkronizasyonda) o sildiğimiz listeyi "uzakta var, birleştirirken
      // koru" mantığıyla GERİ EKLİYORDU — silme işlemi asla buluta gerçek
      // anlamda yansımıyordu, sadece eklemeler yansıyordu.
      // Çözüm: artık birleştirme YOK. TV İzle'nin gönderdiği "umittv_pls"
      // anlık görüntüsü o cihazdaki GÜNCEL VE NİHAİ durumdur (kullanıcı orada
      // ekleyip sildiğinde pls dizisinin kendisi zaten doğru haldedir) — bunu
      // olduğu gibi (son yazan kazanır) buluta yazıyoruz. Böylece ekleme de
      // silme de birebir aynı şekilde, gecikmesiz ve tutarlı yansır.
      // Debounce süresi de 1.2sn'den 300ms'ye düşürüldü ki "anlık" hissi
      // güçlensin (yine de art arda gelen hızlı yazımlarda tek istek açılsın
      // diye küçük bir debounce bırakıldı).
      function tvSyncStorageToCloud(data) {
        if (typeof currentUser === 'undefined' || !currentUser || !currentUser.uid) return;
        if (typeof firebaseDB === 'undefined' || !firebaseDB) return;
        clearTimeout(_tvCloudSyncTimer);
        const uid = currentUser.uid;
        const snapshot = Object.assign({}, data);
        _tvCloudSyncTimer = setTimeout(async () => {
          try {
            const base = 'users/' + uid + '/tvStorage';
            const flat = {}, toMerge = {};
            for (const k in snapshot) {
              if (!Object.prototype.hasOwnProperty.call(snapshot, k)) continue;
              if (TV_MERGE_KEYS.indexOf(k) >= 0 && typeof snapshot[k] === 'string') toMerge[k] = snapshot[k];
              else flat[k] = snapshot[k];
            }
            await firebaseDB.ref(base).update(flat);
            // Listem/Favori/İzlendi vb.: buluttaki mevcut değerle BİRLEŞTİR (transaction) —
            // başka cihazın eklediği/sildiği kayıtlar bu cihazın eski kopyasıyla ezilmez.
            for (const k in toMerge) {
              await firebaseDB.ref(base + '/' + k).transaction(cur => {
                const curStr = (typeof cur === 'string') ? cur : '';
                const next = tvMergeFlagJson(curStr, toMerge[k]);
                if (next === '{}' && !curStr) return undefined;
                return next === cur ? undefined : next;
              });
            }
          } catch (e) { console.error('TV İzle bulut senkronizasyon hatası:', e); }
        }, 300);
      }
      // [yeni özellik: "telefondan m3u eklenince TV ekranı açıkken bile
      // anlık görünsün"] Önceden buluttaki tvStorage/umittv_pls kaydı
      // SADECE TV İzle her yeniden açıldığında (ensureTvLoaded →
      // tvPullCloudStorageIfLoggedIn) bir kereliğine okunuyordu — TV
      // ekranı açık kalırken başka bir cihazdan eklenen liste, kullanıcı
      // TV İzle'yi kapatıp tekrar açana kadar hiç görünmüyordu. Bu iki
      // fonksiyon, TV İzle iframe'i açıkken bu yola CANLI bir RTDB
      // dinleyicisi ekliyor: değişiklik geldiğinde iframe'e postMessage
      // ile haber veriyor (bkz. tv-izle dosyasındaki 'cloud-pls-update'
      // handler'ı). Giriş yapılmamışsa hiçbir şey yapmaz; TV İzle
      // kapatılınca (closeTv) dinleyici mutlaka kapatılır — aksi halde
      // kullanıcı çıkış yapıp başka bir hesapla girse bile eski uid'in
      // referansı sızıp yanlış hesabın verisini dinlemeye devam edebilirdi.
      let tvCloudPlsRef = null;
      let tvCloudFlagRefs = [];
      let tvNowRef = null;
      function tvWatchCloudPlsLive() {
        tvStopWatchingCloudPls(); // olası eski dinleyiciyi (varsa) önce kapat
        if (typeof currentUser === 'undefined' || !currentUser || !currentUser.uid) return;
        if (typeof firebaseDB === 'undefined' || !firebaseDB) return;
        tvCloudPlsRef = firebaseDB.ref('users/' + currentUser.uid + '/tvStorage/umittv_pls');
        tvCloudPlsRef.on('value', snap => {
          const val = snap.val();
          if (typeof val !== 'string') return;
          const iframe = document.getElementById('tvIframe');
          if (!iframe || !tvIframeReady || !iframe.contentWindow) return;
          try {
            iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'cloud-pls-update', data: val }, '*');
          } catch (e) {}
        });
        // [v5.3] Diğer cihazda oynatılan yayın: kendi yazdıklarımızı (dev eşleşmesi) atla, iframe'e ilet.
        try {
          tvNowRef = firebaseDB.ref('users/' + currentUser.uid + '/tvNow');
          tvNowRef.on('value', snap => {
            const v = snap.val();
            if (!v || typeof v !== 'object') return;
            if (v.dev && v.dev === localStorage.getItem('umitmod_devid')) return;
            if (!v.at || Date.now() - v.at > 6 * 3600 * 1000) return;
            const iframe = document.getElementById('tvIframe');
            if (!iframe || !tvIframeReady || !iframe.contentWindow) return;
            try { iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'cloud-now-playing', data: v }, '*'); } catch (e) {}
          });
        } catch (e) {}
        // [yeni özellik: Listem/Favori/İzlendi/yeni-bölüm 'gördüm' işaretleri canlı senkron]
        // Başka cihazda (telefon↔TV) bir değişiklik olunca burada birleştirip iframe'e iletir.
        TV_MERGE_KEYS.forEach(key => {
          const ref = firebaseDB.ref('users/' + currentUser.uid + '/tvStorage/' + key);
          ref.on('value', snap => {
            const val = snap.val();
            if (typeof val !== 'string') return;
            try { localStorage.setItem(key, tvMergeFlagJson(localStorage.getItem(key), val)); } catch (e) {}
            const iframe = document.getElementById('tvIframe');
            if (!iframe || !tvIframeReady || !iframe.contentWindow) return;
            try {
              iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'cloud-storage-update', key: key, data: val }, '*');
            } catch (e) {}
          });
          tvCloudFlagRefs.push(ref);
        });
      }
      function tvStopWatchingCloudPls() {
        if (tvCloudPlsRef) { try { tvCloudPlsRef.off(); } catch (e) {} tvCloudPlsRef = null; }
        tvCloudFlagRefs.forEach(r => { try { r.off(); } catch (e) {} });
        tvCloudFlagRefs = [];
        if (tvNowRef) { try { tvNowRef.off(); } catch (e) {} tvNowRef = null; }
      }
      function tvHideStoreChrome() {
        // [fix] header artık burada da gizleniyor — bkz. #tvView'in üstündeki
        // yorum. Header gizlenince #tvView (artık height:100vh flex-column)
        // ekranın TAMAMINI kaplıyor, tıpkı Forum/Sohbet'in kendi tam-ekran
        // görünümleri gibi.
        document.querySelectorAll('main, .search-container, .stats-section, .categories-nav, .filter-section, .hero, .pagination-container, #siteFooter, header').forEach(el => { el.style.display = 'none'; });
      }
      // [yeni özellik: "TV İzle ile Başla" otomatik açılışında #tvToolbar
      // gizliyken kullanıcının geri/durdur/yenile butonlarına erişebilmesi
      // için] #tvToolbarRevealZone'a (ekranın en üstündeki ince dokunma
      // şeridi, bkz. HTML tarafındaki yorum) dokununca toolbar'ı 3 saniye
      // görünür yapar, süre dolunca (yeniden dokunulmadıysa) otomatik
      // tekrar gizler. Kullanıcı normal açılışta (openTv() parametresiz)
      // zaten toolbar hep görünür olduğundan bu fonksiyon o durumda hiçbir
      // şeyi değiştirmez (toolbar zaten açık kalır, sadece "her zaman
      // görünür" haline geri döner, hiç kapanmaz — bkz. aşağıdaki
      // wasAutoHidden kontrolü).
      let tvToolbarRevealTimer = null;
      function tvRevealToolbarBriefly() {
        const tb = document.getElementById('tvToolbar');
        if (!tb) return;
        // Toolbar zaten kalıcı olarak açıksa (otomatik-gizleme modunda
        // değilsek) bu fonksiyonun yapacağı bir şey yok.
        if (!tb.dataset.tvAutoHide) return;
        tb.style.display = '';
        clearTimeout(tvToolbarRevealTimer);
        tvToolbarRevealTimer = setTimeout(() => {
          if (tb.dataset.tvAutoHide) tb.style.display = 'none';
        }, 3000);
      }
      window.tvRevealToolbarBriefly = tvRevealToolbarBriefly;
      document.getElementById('tvToolbarRevealZone')?.addEventListener('touchstart', tvRevealToolbarBriefly, { passive: true });
      document.getElementById('tvToolbarRevealZone')?.addEventListener('click', tvRevealToolbarBriefly);
      // [yeni özellik] "TV İzle ile Başla" işaretliyken açılışta (TV login/
      // uygulama başlangıcı) doğrudan yatay tam ekrana geçmeyi dener.
      // Tarayıcılar programatik requestFullscreen()'i genelde bir kullanıcı
      // jestine (tıklama/tuş basışı) bağlı ister; sayfa yükleniş anında bu
      // her zaman garanti değildir — bu yüzden hem Fullscreen hem Orientation
      // Lock çağrıları try/catch + .catch() ile sarılı, biri veya ikisi de
      // reddedilirse sessizce yutulur, uygulama akışını hiç etkilemez
      // (aynı desen dosyanın başka yerlerindeki screen.orientation.lock
      // çağrılarıyla tutarlı, bkz. satır ~35952).
      function tvTryEnterLandscapeFullscreen() {
        try {
          const el = document.documentElement;
          const fsReq = el.requestFullscreen ? el.requestFullscreen()
            : (el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null);
          if (fsReq && typeof fsReq.catch === 'function') {
            // [fix: "gerçek tam ekran izni reddedilse bile TV İzle'nin
            // kendi liste/jest düzeltmeleri devrede olsun"] requestFullscreen()
            // reddedilirse (bazı ortam/tarayıcılarda olabilir) fullscreenchange
            // event'i HİÇ tetiklenmeyeceğinden iframe'e normal yoldan asla
            // haber gitmeyecekti. Reddedilme anında da tvNotifyIframeFullscreenState
            // benzeri bir bildirimi elle gönderiyoruz — ama gerçek
            // document.fullscreenElement hâlâ boş olacağından doğrudan
            // tvNotifyIframeFullscreenState() çağırmak yine "isFs:false"
            // üretirdi; bunun yerine iframe'e AYRI ve AÇIK bir "yine de
            // tam-ekran-gibi-davran" sinyali gönderiyoruz.
            fsReq.catch(() => tvForceIframeFsFallback());
          }
        } catch (e) { tvForceIframeFsFallback(); }
        try {
          if (screen.orientation && typeof screen.orientation.lock === 'function') {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } catch (e) {}
      }
      window.tvTryEnterLandscapeFullscreen = tvTryEnterLandscapeFullscreen;
      // [yeni özellik: "Tam ekranda kanal listesinde isimler tam gözükmüyor"
      // ile birlikte ortaya çıkan kopukluk] Kök sebep: TV İzle'nin kendi
      // içindeki chViewEff()/isFs() gibi kontroller document.fullscreenElement'e
      // bakıyor — ama gerçek requestFullscreen() çağrısı BURADA, Store'un ÜST
      // sayfasında (document.documentElement üzerinde) yapılıyor, iframe'in
      // KENDİ document'ında değil. Tarayıcı standardına göre fullscreen üst
      // sayfada aktifken, alt çerçevenin (iframe) kendi document.fullscreenElement'i
      // hiçbir zaman set OLMUYOR — bu yüzden iframe içindeki tüm ":fullscreen"/
      // "document.fullscreenElement" kontrolleri (chViewEff dahil) TV İzle
      // Store içinde iframe olarak çalışırken asla doğru sonuç vermiyordu.
      // Çözüm: Store'un ÜST sayfasındaki gerçek fullscreenchange olayını
      // dinleyip, güncel durumu (open/kapalı) TV İzle iframe'ine postMessage
      // ile ayrıca bildiriyoruz — iframe da bunu görünce KENDİ <html>'ine
      // "fs-fallback" class'ını ekleyip (bkz. tv-izle.html: applyFsFallback),
      // Store gerçekten tam ekranda olsun ya da olmasın (fallback CSS'i zaten
      // görsel olarak aynı sonucu üretiyor) TÜM ":fullscreen"/isFs() kontrolleri
      // doğru çalışsın. Bu dinleyici hem otomatik açılışta (tvTryEnterLandscapeFullscreen)
      // hem kullanıcı elle "Tam Ekran" butonuna bastığında (TV İzle kendi içinde
      // Store'un requestFullscreen'ini TETİKLEYEN bir buton kullanıyorsa) devreye girer.
      function tvNotifyIframeFullscreenState() {
        const iframe = document.getElementById('tvIframe');
        console.log('%c[FS-DEBUG STORE]','background:#0af;color:#000;padding:2px 6px;','fullscreenchange tetiklendi', {
          hasIframe: !!iframe,
          hasContentWindow: !!(iframe && iframe.contentWindow),
          documentFullscreenElement: document.fullscreenElement ? document.fullscreenElement.tagName : null
        });
        if (!iframe || !iframe.contentWindow) return;
        const isFs = !!document.fullscreenElement;
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'store-fullscreen-state', isFs: isFs }, '*');
          console.log('%c[FS-DEBUG STORE]','background:#0af;color:#000;padding:2px 6px;','postMessage GÖNDERİLDİ, isFs=',isFs);
        } catch (e) { console.error('[FS-DEBUG STORE] postMessage hata:', e); }
      }
      window.tvNotifyIframeFullscreenState = tvNotifyIframeFullscreenState;
      document.addEventListener('fullscreenchange', tvNotifyIframeFullscreenState);
      document.addEventListener('webkitfullscreenchange', tvNotifyIframeFullscreenState);
      // [bkz. tvTryEnterLandscapeFullscreen'deki not] Gerçek Fullscreen API
      // tamamen reddedildiğinde/hata verdiğinde de iframe'e "tam ekran gibi
      // davran" bildirimi gönderir — document.fullscreenElement'e bakmadan,
      // doğrudan isFs:true olarak. Store'un kendi header/toolbar gizleme
      // mantığı zaten deferHeavyPart'a bağlı olduğundan bundan etkilenmez;
      // bu sadece iframe İÇİNDEKİ (chViewEff, isVoiceCornerVertical vb.)
      // kontrolleri etkiler.
      function tvForceIframeFsFallback() {
        const iframe = document.getElementById('tvIframe');
        if (!iframe || !iframe.contentWindow) return;
        try {
          iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'store-fullscreen-state', isFs: true }, '*');
        } catch (e) {}
      }
      window.tvForceIframeFsFallback = tvForceIframeFsFallback;
      // ═══ SES ODAĞI (Radyo / TV İzle / Canlı Yayın) ═══
      // [özellik: "biri açıkken diğeri duraklatılsın, 3'ü için de"] Üçü aynı anda
      // ses çıkarmasın: biri öne geçince (enter) çalan diğerleri duraklatılır ve
      // bir kümeye (paused) yazılır; o kaynak "sesini bırakınca" (release) kümedeki
      // kaynaklar — kullanıcı elle durdurmadıysa — otomatik devam ettirilir.
      //  • TV: sekmeden çıkınca zaten kendini durdurur → her zaman bırakır.
      //  • Radyo: sekme değişiminde arka planda çalmaya devam eder → sadece
      //    tam durdurulunca (✕) bırakır.
      //  • Canlı: mini oynatıcıya küçülünce çalmaya devam eder → sadece izleme
      //    tamamen kapanınca bırakır.
      // owner kontrolü: A'dan B'ye geçişte A'nın release'i, B öndeyken
      // diğerlerini yanlışlıkla devam ettirmesin diye yok sayılır.
      let audioFocusOwner = null;
      const audioFocusPaused = new Set();
      function afLiveVideo() { return document.getElementById('livePlayerVideo'); }
      function afLiveActive() {
        try {
          return !!((typeof liveIsWatchOpen !== 'undefined' && liveIsWatchOpen) ||
                    (typeof liveMiniActive !== 'undefined' && liveMiniActive) ||
                    (typeof sohbetEmbeddedActive !== 'undefined' && sohbetEmbeddedActive));
        } catch (e) { return false; }
      }
      function afTvVisible() {
        const v = document.getElementById('tvView');
        return !!(v && v.style.display !== 'none');
      }
      const AF_SRC = {
        radio: {
          playing: () => radioLoaded && radioCurrentlyPlaying,
          pause: () => {
            radioSendCommand('toggle');
            radioCurrentlyPlaying = false;
            if (typeof radioUpdateMiniPlayerUi === 'function') radioUpdateMiniPlayerUi();
          },
          resume: () => {
            if (!radioLoaded || radioManuallyStopped || radioCurrentlyPlaying) return;
            radioSendCommand('toggle');
            radioCurrentlyPlaying = true;
            if (typeof radioUpdateMiniPlayerUi === 'function') radioUpdateMiniPlayerUi();
          }
        },
        tv: {
          playing: () => tvLoaded && !tvManuallyStopped && !tvAutoPaused,
          pause: () => { tvPostToIframe('stream-pause'); tvAutoPaused = true; },
          // TV görünür değilse devam ettirme — openTv() kendi tvAutoPaused
          // mantığıyla zaten devam ettirir (çift komut gönderilmesin).
          resume: () => {
            if (!tvLoaded || tvManuallyStopped || !tvAutoPaused || !afTvVisible()) return;
            tvPostToIframe('stream-resume');
            tvAutoPaused = false;
          }
        },
        live: {
          playing: () => {
            const v = afLiveVideo();
            return afLiveActive() && !!v && !v.paused && !v.ended;
          },
          pause: () => { const v = afLiveVideo(); if (v) { try { v.pause(); } catch (e) {} } },
          resume: () => {
            const v = afLiveVideo();
            if (!v || !afLiveActive() || !v.paused) return;
            // Canlı yayında duraklatılan yerden değil canlı uca dön
            try {
              const h = (typeof liveHlsInstance !== 'undefined') ? liveHlsInstance : null;
              if (h && typeof h.liveSyncPosition === 'number' && isFinite(h.liveSyncPosition)) v.currentTime = h.liveSyncPosition;
            } catch (e) {}
            if (typeof liveSafePlay === 'function') liveSafePlay(v); else { try { v.play(); } catch (e) {} }
          }
        }
      };
      function audioFocusEnter(src) {
        if (!AF_SRC[src]) return;
        audioFocusOwner = src;
        // Odağı geri alan kaynak daha önce biz duraklattıysak devam ettir
        if (audioFocusPaused.has(src)) {
          audioFocusPaused.delete(src);
          try { AF_SRC[src].resume(); } catch (e) {}
        }
        Object.keys(AF_SRC).forEach(o => {
          if (o === src) return;
          try {
            if (AF_SRC[o].playing()) { AF_SRC[o].pause(); audioFocusPaused.add(o); }
          } catch (e) {}
        });
      }
      function audioFocusRelease(src) {
        if (audioFocusOwner !== src) return;
        audioFocusOwner = null;
        const list = Array.from(audioFocusPaused);
        audioFocusPaused.clear();
        list.forEach(o => { if (o !== src) { try { AF_SRC[o].resume(); } catch (e) {} } });
      }
      window.umitAudioFocus = { enter: audioFocusEnter, release: audioFocusRelease };
      // [fix: "Mini player radyo ile çakışıyor, TV İzle'de mini player gözükmüyor"]
      // Kök sebep: #radioMiniPlayer üst sayfada position:fixed, sağ-alt, z-index
      // 9500; TV İzle iframe'inin İÇİNDEKİ mini player (#main.pw-mini) de aynı
      // sağ-alt köşede olduğundan radyo kartı iframe'in üstünü örtüp TV mini
      // player'ı tamamen gizliyordu. Çözüm: TV İzle açıkken radyo mini-player
      // gizlenir (radyo sesi çalmaya devam eder), TV'den çıkılınca — radyo hâlâ
      // yüklü, manuel durdurulmamış ve tam ekran radyo açık değilse — geri gelir.
      function tvSyncRadioMini(tvOpen) {
        try {
          const mini = document.getElementById('radioMiniPlayer');
          if (!mini) return;
          if (tvOpen) { mini.style.display = 'none'; return; }
          const rv = document.getElementById('radioView');
          const radioOpen = rv && rv.style.display !== 'none';
          if (radioLoaded && !radioManuallyStopped && !radioOpen) mini.style.display = 'block';
        } catch (e) {}
      }
      function openTv(deferHeavyPart) {
        return; /* TV İzle kaldırıldı */
        audioFocusEnter('tv');
        if (typeof tvEnableMediaSession === 'function') tvEnableMediaSession();
        tvPipBack(); // PiP'teyse çık: yayın TV İzle'nin kendi oynatıcısında devam eder
        const forumViewEl = document.getElementById('forumView');
        if (forumViewEl && forumViewEl.style.display !== 'none' && typeof closeForum === 'function') closeForum();
        const sohbetViewEl = document.getElementById('sohbetView');
        if (sohbetViewEl && sohbetViewEl.style.display !== 'none' && typeof closeSohbet === 'function') closeSohbet();
        const studioViewEl = document.getElementById('studioView');
        if (studioViewEl && studioViewEl.style.display !== 'none' && typeof closeStudio === 'function') closeStudio();
        const m3uListViewElT = document.getElementById('m3uListView');
        if (m3uListViewElT && m3uListViewElT.style.display !== 'none' && typeof closeM3uList === 'function') closeM3uList();
        const futbolViewElT = document.getElementById('futbolView');
        if (futbolViewElT && futbolViewElT.style.display !== 'none' && typeof closeFutbol === 'function') closeFutbol();
        const csRepoViewElT = document.getElementById('csRepoView');
        if (csRepoViewElT && csRepoViewElT.style.display !== 'none' && typeof closeCsRepo === 'function') closeCsRepo();
        const radioViewElT = document.getElementById('radioView');
        if (radioViewElT && radioViewElT.style.display !== 'none' && typeof closeRadio === 'function') closeRadio();
        tvSyncRadioMini(true);
        // [fix: "Store içine gömülüyken TV İzle'de sarma çalışmıyor" — Canlı
        // Yayın tarafındaki player ile çakışma] KÖK NEDEN: Canlı Yayın izleme
        // ekranı küçültüldüğünde (PIP) ortaya çıkan #liveMiniPlayer,
        // position:fixed + z-index:100200 ile ekranın sağ-alt köşesine
        // sabitleniyor ve hangi sekme açık olursa olsun (Forum/Sohbet/TV
        // fark etmeksizin) ekranda asılı kalmaya devam ediyor — çünkü bu bir
        // "sekme" değil, sekmelerin ÜSTÜNDE duran bağımsız bir katman.
        // openTv() diğer tüm ekranları (Forum/Sohbet/Studio/M3U/Futbol)
        // kapatıyordu ama Canlı Yayın'ı hiç kontrol etmiyordu. Mini oynatıcı
        // kendi touch-action:none'ı ve yüksek z-index'i sayesinde, TV İzle
        // iframe'inin ÜZERİNE bindiği köşede başlayan dokunuşları (VOD
        // ileri/geri sarma jesti dahil) doğrudan kendi üzerinde yutuyor,
        // dokunuş hiçbir zaman altındaki iframe'e ulaşmıyordu — TV İzle'nin
        // kendi oynatıcı kodu (tv-izle dosyası) bu yüzden hiç suçlu değildi.
        // Çözüm: diğer ekranlarda zaten kullanılan aynı korumalı desenle
        // (bkz. liveIsWatchOpen kontrolleri), TV İzle açılırken aktif bir
        // Canlı Yayın varsa (tam ekran ya da mini/PIP) liveCloseWatch() ile
        // tamamen kapatıyoruz — hem görsel/işlevsel çakışma hem de aynı anda
        // iki HLS akışının (Canlı Yayın + TV İzle) birlikte GPU/ağ
        // kaynaklarını paylaşmasından doğabilecek performans sorunları
        // ortadan kalkıyor. liveCloseWatch() zaten açık değilse hiçbir şey
        // yapmıyor, bu yüzden çağrı her durumda güvenli.
        if (typeof liveIsWatchOpen !== 'undefined' && liveIsWatchOpen && typeof liveCloseWatch === 'function') {
          liveCloseWatch();
        }
        tvHideStoreChrome();
        document.getElementById('tvView').style.display = 'flex';
        // [fix: "Video player açıkken güncelleme geldiğinde 10sn onay modalı
        // yerine player kapanana kadar bekletmesi gereken güncelleme direkt
        // uygulanıyordu"] KÖK NEDEN: announceAppUpdate() içindeki
        // isWatchingLiveNow kontrolü document.body.classList.contains
        // ('tv-izle-watching')'e bakıyor, ama bu class sadece Canlı Yayın
        // izleme ekranı (liveIsWatchOpen) açılırken ekleniyordu — TV İzle
        // (bu iframe tabanlı player) hiç eklemiyordu. Sonuç: TV İzle
        // açıkken gelen güncelleme "canlı izlenmiyor" sanılıp doğrudan
        // applyAppUpdateNow ile uygulanıyor, showLiveUpdateConfirm/10sn
        // bekletme hiç devreye girmiyordu. closeTv() zaten bu class'ı
        // kaldırıyor (bkz. aşağıdaki satır).
        document.body.classList.add('tv-izle-watching');
        // [yeni özellik: "TV İzle ile Başla açıkken üst header'lar olmasın,
        // direkt tam ekranda başlasın"] Kök durum: tvHideStoreChrome() zaten
        // Store'un KENDİ header'ını (site üstü menü/logo şeridi) gizliyordu,
        // ama TV İzle ekranının (#tvView) KENDİ üst araç çubuğu (#tvToolbar —
        // "← TV İzle ⏸ ⟳" barı) bu kapsamda değildi ve otomatik başlatmada
        // da her zaman görünür kalıyordu. "TV İzle ile Başla" özelliğinin
        // amacı sayfa hiç açılmadan doğrudan videoya düşmek olduğundan, bu
        // toolbar'ın da otomatik açılışta (deferHeavyPart===true, bkz. bu
        // fonksiyonun tek "true" ile çağrıldığı yer: TV İzle ile Başla
        // bloğu) gizlenmesi gerekiyordu. Kullanıcı normal şekilde TV İzle
        // sekmesine TIKLADIĞINDA (openTv() parametresiz çağrılır) toolbar
        // eskisi gibi görünmeye devam eder — sadece otomatik/anlık tam ekran
        // başlangıcında gizleniyor. Kullanıcı ekrana dokununca (aşağıdaki
        // tvToolbar tekrar gösterme dinleyicisi) toolbar'a normal şekilde
        // geri ulaşabilir.
        const tvToolbarElAutoHide = document.getElementById('tvToolbar');
        if (tvToolbarElAutoHide) {
          if (deferHeavyPart) {
            tvToolbarElAutoHide.dataset.tvAutoHide = '1';
            tvToolbarElAutoHide.style.display = 'none';
          } else {
            delete tvToolbarElAutoHide.dataset.tvAutoHide;
            tvToolbarElAutoHide.style.display = '';
          }
        }
        if (typeof umitmodSetActiveNav === 'function') umitmodSetActiveNav('tv');
        if (typeof umitmodSaveLastTab === 'function') umitmodSaveLastTab('tv');
        const teaserBtn = document.getElementById('umitTeaserBtn');
        if (teaserBtn) teaserBtn.style.display = 'none';
        // [fix] Bildirim zili ve canlı yayın topu position:fixed oldukları için
        // tvHideStoreChrome()'un gizlediği header/main dışında kalıp TV İzle
        // ekranının üstünde görünmeye devam ediyorlardı. TV içinde ikisinin de
        // görünmesi istenmiyor, closeTv() geri getiriyor.
        const notifBellElT = document.getElementById('notificationBell');
        if (notifBellElT) notifBellElT.style.display = 'none';
        const liveBallElT = document.getElementById('liveBallBtnTop');
        if (liveBallElT) liveBallElT.style.display = 'none';
        // [fix: "otomatik TV İzle açılışında Store header'ı bir an/kalıcı
        // olarak görünüyordu"] KÖK NEDEN: otomatik açılış senaryosunda (bkz.
        // çağıran yerdeki not) UI donmasını önlemek için TÜM openTv() çağrısı
        // (chrome gizleme DAHİL) bir sonraki idle ana erteleniyordu. Ama
        // Store'un kendi appContent'i (header'ı da içeren üst kapsayıcı)
        // auth durumu netleşir netleşmez (initializeApp()'in ÇOK erken bir
        // noktasında, renderAuthUI üzerinden) zaten görünür kılınıyor —
        // bu, benim geciktirdiğim chrome-gizleme çağrısından ÖNCE
        // gerçekleştiğinde kullanıcı Store'u (header dahil) bir süre
        // görüyordu. Çözüm: chrome'u gizleyen/ekranı değiştiren SENKRON
        // (ağır olmayan) kısım artık HER ZAMAN hemen burada çalışır; sadece
        // gerçekten ağır olan ensureTvLoaded() (700KB+ srcdoc decode/atama)
        // ve tvTryEnterLandscapeFullscreen() (requestFullscreen), donmaya
        // asıl sebep olan kısımlar, deferHeavyPart true ise ayrı bir idle
        // callback'e bırakılır — böylece header hiçbir zaman görünür kalmaz,
        // UI donması da hâlâ önlenmiş olur.
        const startHeavyPart = () => {
          // [yeni özellik: "TV İzle ile Başla mobilde de tam ekran/headers'sız
          // başlasın"] window.umitTvWantAutoFullscreen bayrağını burada
          // (ensureTvLoaded'dan HEMEN ÖNCE) ayarlıyoruz — deferHeavyPart
          // true ise (yani SADECE "TV İzle ile Başla" otomatik açılış
          // senaryosu) true, kullanıcı normal tıklamasında false. iframe
          // İLK KEZ yükleniyorsa ensureTvLoaded() içindeki 'load' dinleyicisi
          // tvSendTvState()'i zaten bu bayrak ayarlandıktan SONRA çağıracak
          // (senkron akış: önce bayrak set edildi, sonra ensureTvLoaded
          // çağrılıyor). Ama iframe DAHA ÖNCEDEN yüklenmişse (wasLoaded true
          // — kullanıcı TV İzle'den çıkıp tekrar girdi, "TV İzle ile Başla"
          // sadece uygulamanın kendi İLK açılışında tetiklendiğinden bu satır
          // pratikte hep deferHeavyPart=false ile eşleşir ama garantiye
          // almak için) 'load' event'i tekrar ateşlenmeyeceğinden
          // tvSendTvState()'i burada elle tekrar çağırıyoruz ki iframe güncel
          // bayrağı görsün.
          window.umitTvWantAutoFullscreen = !!deferHeavyPart;
          // [fix: "TV İzle manuel ile başlatıldığında yatay olarak başlamasın,
          // dikey kullanımda başlasın"] Önceki fix ("TV İzle başlat yaptığımda
          // tam ekran modunda başlamıyor") bu çağrıyı deferHeavyPart'tan
          // BAĞIMSIZ, yani hem otomatik açılışta HEM DE kullanıcı normal
          // tıklamasında koşulsuz çalıştırıyordu. Artık SADECE otomatik "TV
          // İzle ile Başla" senaryosunda (deferHeavyPart===true) çağrılıyor —
          // kullanıcı TV İzle sekmesine elle tıkladığında (deferHeavyPart
          // false/undefined) sayfa artık yatay tam ekrana zorlanmıyor, normal
          // dikey görünümde açılıyor.
          if (deferHeavyPart && typeof tvTryEnterLandscapeFullscreen === 'function') tvTryEnterLandscapeFullscreen();
          const wasLoaded = tvLoaded;
          ensureTvLoaded();
          if (wasLoaded && typeof tvSendTvState === 'function') tvSendTvState();
          // İkinci ve sonraki açılışlarda 'load' tekrar tetiklenmediği için
          // (bkz. openStudio'daki aynı desen) burada da focus veriyoruz.
          if (wasLoaded) {
            const tvIframeEl = document.getElementById('tvIframe');
            if (tvIframeEl) tvIframeEl.focus();
          }
          // Sekme değişimi yüzünden otomatik durmuşsa (kullanıcı kendi durdurmadıysa)
          // TV sekmesine geri dönüldüğünde kaldığı kanaldan otomatik devam ettir.
          if (wasLoaded && tvAutoPaused && !tvManuallyStopped) {
            tvPostToIframe('stream-resume');
            tvAutoPaused = false;
          }
          tvUpdateStopBtn();
        };
        if (deferHeavyPart) {
          if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(startHeavyPart, { timeout: 20 });
          } else {
            setTimeout(startHeavyPart, 50);
          }
        } else {
          // [fix: "TV İzle manuel ile başlatıldığında yatay olarak başlamasın,
          // dikey kullanımda başlasın"] Önceki fix burada "tam ekran modunda
          // başlamıyor" şikayetiyle tvTryEnterLandscapeFullscreen()'i manuel
          // tıklamada da koşulsuz çağırır hale getirmişti (startHeavyPart()
          // içinde, deferHeavyPart'tan bağımsız). Bu geri alındı: manuel
          // tıklamada (bu dal) startHeavyPart() artık yatay/tam ekrana hiç
          // geçmiyor, TV İzle normal dikey görünümde açılıyor. Otomatik "TV
          // İzle ile Başla" akışı (yukarıdaki if dalı, deferHeavyPart=true)
          // davranışını KORUYOR — sadece o yolda tvTryEnterLandscapeFullscreen()
          // hâlâ çağrılıyor (bkz. startHeavyPart() içindeki güncellenmiş koşul).
          startHeavyPart();
        }
        // [fix: "sarma yapınca video başa dönüyor"] bkz. umitPauseBackgroundForTv
        // tanımındaki uzun açıklama — Store'un arka plan yükünü (güncelleme
        // polling'i, kayan yazı, TVBox'ta animasyon/backdrop-filter) TV İzle
        // açıkken geçici olarak durdurur, segment yüklemesine daha fazla
        // CPU/ağ payı bırakır.
        if (typeof umitPauseBackgroundForTv === 'function') umitPauseBackgroundForTv();
      }
      // [fix: "TV İzle açıkken geri tuşuna basınca çıkış yapılıyor ama
      // arkada hâlâ yayının sesi geliyor ve UI donuyor"] KÖK NEDEN: closeTv()
      // sadece tvView'i gizleyip iframe'e 'stream-pause' postMessage'ı
      // GÖNDERİYORDU — bu asenkron bir istek, iframe içindeki tv-izle
      // kodunun bunu YAKALAYIP video/HLS'i gerçekten durdurmasına bağlıydı.
      // İframe o an ağır iş yapıyorsa (segment indirme/decode) veya UI zaten
      // donmaya başlamışsa bu mesaj hiç işlenmeyebiliyor/gecikebiliyordu —
      // video/ses öğesi DOM'da (görünmez halde) canlı kalıp CPU/ağ/GPU
      // tüketmeye devam ediyor, bu da genel UI donmasını daha da
      // kötüleştiriyordu. Bu davranış BİLEREK böyleydi ama sadece "başka bir
      // sekmeye geçildi, TV'ye dönünce kaldığı yerden devam etsin" senaryosu
      // için doğruydu (bkz. openTv() içindeki tvAutoPaused/stream-resume).
      // Geri tuşuyla TV İzle'den GERÇEKTEN çıkışta ise devam ettirilecek bir
      // şey yok — bu yüzden closeTv artık iki moda ayrıldı:
      //   closeTv()      -> eskisi gibi: sekme değişimi, yayın canlı kalır,
      //                      sadece duraklatma istenir (kaldığı yerden devam).
      //   closeTv(true)  -> tam kapatma: postMessage istemekle YETİNMEZ,
      //                      iframe'in srcdoc'unu hemen boşaltıp (about:blank
      //                      davranışı) İÇİNDEKİ video/audio/HLS/worker'ı
      //                      tarayıcı seviyesinde KESİN olarak sonlandırır.
      //                      tvLoaded=false yapılır ki TV'ye tekrar girilince
      //                      ensureTvLoaded() sıfırdan yeniden yüklesin.
      // [özellik: "TV izlerken sekme/uygulama değişince yayın PiP olarak devam etsin,
      // geri dönünce kendi oynatıcısına dönsün"]
      // Store içinde başka sekmeye geçmek (nav'a tıklama) GERÇEK bir kullanıcı jestidir;
      // bu yüzden closeTv() içinden requestPictureInPicture() sorunsuz çalışır (aynı origin
      // srcdoc iframe jesti miras alır). Yayın durdurulmak yerine PiP'e alınır; PiP açılamazsa
      // eski davranışa (stream-pause) düşülür. TV sekmesine dönülünce openTv() PiP'ten çıkarır.
      let tvPipHeld = false;
      function tvPipSupported(v) {
        return !!(v && document.pictureInPictureEnabled !== false && typeof v.requestPictureInPicture === 'function' && !v.disablePictureInPicture);
      }
      function tvPipOnLeave() {
        try {
          if (localStorage.getItem('umitAutoPip') === '0') return false;
          const v = tvFindPlayingVideo();
          if (!v || v.paused || v.ended || v.readyState < 2) return false;
          if (!tvPipSupported(v)) {
            try { if (typeof showToast === 'function') showToast('Bu cihaz/tarayıcı PiP desteklemiyor (WebView olabilir)', 'error'); } catch (eS) {}
            return false;
          }
          const d = v.ownerDocument;
          if (d.pictureInPictureElement === v) { tvPipHeld = true; return true; }
          tvPipHeld = true;
          v.requestPictureInPicture().catch((err) => {
            // PiP reddedildi → eski davranış: yayını duraklat
            tvPipHeld = false;
            try {
              const msg = 'PiP açılamadı: ' + (err && err.name || 'Hata') + (err && err.message ? ' – ' + err.message : '');
              dlog('[TV PIP] ' + msg);
              if (typeof showToast === 'function') showToast(msg, 'error');
            } catch (eT) {}
            const tv = document.getElementById('tvView');
            if (tv && tv.style.display === 'none' && tvLoaded && !tvManuallyStopped) {
              tvPostToIframe('stream-pause');
              tvAutoPaused = true;
              tvUpdateStopBtn();
            }
          });
          return true;
        } catch (e) { tvPipHeld = false; return false; }
      }
      function tvPipBack() {
        if (!tvPipHeld) return;
        tvPipHeld = false;
        try {
          const v = tvFindPlayingVideo();
          const d = v && v.ownerDocument;
          const wasPlaying = !!(v && !v.paused);
          if (d && d.pictureInPictureElement) {
            Promise.resolve(d.exitPictureInPicture()).catch(() => {}).then(() => {
              try { if (v && wasPlaying && v.paused) v.play().catch(() => {}); } catch (e) {}
            });
          }
          try { if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {}); } catch (e) {}
        } catch (e) {}
      }
      // Kullanıcı PiP penceresini kapatırsa (X) ve TV sekmesi gizliyse yayını durdur — arkada boşuna çalmasın.
      (function () {
        document.addEventListener('leavepictureinpicture', function (ev) { onLeave(ev); }, true);
        function onLeave() {
          if (!tvPipHeld) return;
          setTimeout(function () {
            try {
              const tv = document.getElementById('tvView');
              const hidden = !tv || tv.style.display === 'none';
              const v = tvFindPlayingVideo();
              if (hidden && tvPipHeld && v && !(v.ownerDocument.pictureInPictureElement)) {
                // Sayfa görünürse (kullanıcı uygulamada) PiP'ten kapatıldı → durdur; gizliyse (uygulama dışı) bırak
                tvPipHeld = false;
                if (!document.hidden && tvLoaded && !tvManuallyStopped) {
                  tvPostToIframe('stream-pause'); tvAutoPaused = true; tvUpdateStopBtn();
                }
              }
            } catch (e) {}
          }, 120);
        }
        // iframe içindeki video 'leavepictureinpicture' olayı üst belgeye taşmaz; videoya doğrudan bağla
        setInterval(function () {
          try {
            const v = tvFindPlayingVideo();
            if (v && !v.__umitPipLeave) { v.__umitPipLeave = true; v.addEventListener('leavepictureinpicture', onLeave); }
          } catch (e) {}
        }, 2000);
      })();
      function closeTv(fullyStop) {
        const __tvKeepsFocus = (audioFocusOwner === 'tv' || audioFocusOwner == null); // radyo/canlı yayın odağı aldıysa PiP yok
        // [fix: "PiP hala olmuyor"] PiP isteği, kullanıcı jestinin (tıklama) AYNI senkron adımında ve
        // görünüm gizlenmeden / tam ekrandan çıkılmadan / medya oturumu kapanmadan ÖNCE yapılmalı.
        // Eskiden bu çağrı fonksiyonun sonunda (view display:none + exitFullscreen sonrası) yapıldığı için
        // tarayıcı isteği reddediyordu.
        let __tvPipTried = false;
        if (!fullyStop && __tvKeepsFocus && tvLoaded && !tvManuallyStopped) __tvPipTried = tvPipOnLeave();
        if (typeof tvDisableMediaSession === 'function') tvDisableMediaSession();
        tvSyncRadioMini(false);
        audioFocusRelease('tv');
        const tvViewEl = document.getElementById('tvView');
        if (tvViewEl) tvViewEl.style.display = 'none';
        // [fix: bkz. openTv() içindeki eşleşen not] TV İzle kapanınca
        // güncelleme-bekletme class'ı da kaldırılıyor.
        document.body.classList.remove('tv-izle-watching');
        document.getElementById('tvNavBadge')?.classList.remove('active');
        // [fix: "TV İzle tam ekran modunda başlamıyor" ile birlikte eklenen
        // openTv()'deki tvTryEnterLandscapeFullscreen() çağrısının doğal
        // tamamlayıcısı] TV İzle'den çıkarken (sekme değişimi ya da gerçek
        // kapatma fark etmeksizin) tarayıcı seviyesindeki tam ekrandan da
        // çıkılmazsa kullanıcı Store'un normal arayüzüne tam ekran modunda
        // "sıkışmış" kalır. document.fullscreenElement kontrolü sayesinde
        // tam ekranda DEĞİLSEK (ör. kullanıcı zaten Esc'e bastıysa ya da
        // tarayıcı fullscreen isteğini reddettiyse) gereksiz bir exit
        // çağrısı yapılmıyor.
        try {
          if (document.fullscreenElement || document.webkitFullscreenElement) {
            const exitReq = document.exitFullscreen ? document.exitFullscreen()
              : (document.webkitExitFullscreen ? document.webkitExitFullscreen() : null);
            if (exitReq && typeof exitReq.catch === 'function') exitReq.catch(() => {});
          }
        } catch (e) {}
        try {
          if (screen.orientation && typeof screen.orientation.unlock === 'function') screen.orientation.unlock();
        } catch (e) {}
        const teaserBtn = document.getElementById('umitTeaserBtn');
        if (teaserBtn) teaserBtn.style.display = '';
        document.querySelectorAll('main, .search-container, .stats-section, .categories-nav, .filter-section, .hero, #siteFooter').forEach(el => { el.style.display = ''; });
        const headerEl = document.querySelector('header');
        if (headerEl) headerEl.style.display = '';
        const pag = document.getElementById('paginationContainer');
        if (pag) pag.style.display = '';
        // openTv()'de gizlenen bildirim zili ve canlı yayın topu geri getiriliyor.
        const notifBellElC = document.getElementById('notificationBell');
        if (notifBellElC) notifBellElC.style.display = '';
        const liveBallElC = document.getElementById('liveBallBtnTop');
        if (liveBallElC) liveBallElC.style.display = '';
        if (fullyStop) {
          // [bkz. tvWatchCloudPlsLive'daki not] iframe tamamen yok edilmeden
          // önce bulut dinleyicisini kapatıyoruz — aksi halde RTDB
          // dinleyicisi arka planda açık kalıp artık var olmayan bir
          // iframe'e postMessage göndermeye çalışır (zararsız ama gereksiz)
          // ve kullanıcı çıkış yapıp başka hesapla girerse eski uid'i
          // dinlemeye devam edebilirdi.
          tvStopWatchingCloudPls();
          // Tam kapatma: postMessage'a GÜVENMEDEN iframe'i hemen sıfırlıyoruz.
          // Bu, içindeki her şeyi (video/audio element'leri, HLS.js worker'ları,
          // fetch/XHR istekleri) tarayıcının kendisinin anında sonlandırmasını
          // garantiler — iframe'in kendi JS'inin postMessage'ı işleyip
          // işlemediğine bağlı değildir.
          const iframe = document.getElementById('tvIframe');
          if (iframe) {
            try { iframe.srcdoc = ''; } catch (e) {}
            try { iframe.src = 'about:blank'; } catch (e) {}
          }
          tvLoaded = false;
          tvIframeReady = false;
          tvPendingLaunch = null;
          tvManuallyStopped = false;
          tvAutoPaused = false;
          const overlay = document.getElementById('tvLoadingOverlay');
          if (overlay) {
            overlay.style.display = 'flex';
            overlay.innerHTML = (window.umitTvLoaderHtml ? window.umitTvLoaderHtml() : 'TV İzle yükleniyor...');
          }
        } else if (tvLoaded && !tvManuallyStopped) {
          // Başka bir sekmeye geçilirken yayın hâlâ açıksa: önce PiP'e almayı dene
          // (yayın küçük pencerede devam eder, TV sekmesine dönünce kendi oynatıcısına döner).
          // PiP olmuyorsa/başka kaynak ses odağını aldıysa eski davranış: duraklat.
          if (!__tvPipTried) {
            tvPostToIframe('stream-pause');
            tvAutoPaused = true;
          }
        }
        // openTv()'de durdurulan Store arka plan işlerini (bkz.
        // umitPauseBackgroundForTv) normale döndür.
        if (typeof umitResumeBackgroundAfterTv === 'function') umitResumeBackgroundAfterTv();
        // [fix] TV İzle izlerken bekletilen bir güncelleme varsa (kullanıcı
        // "Sonra" dedi veya modal hâlâ soruyordu), TV İzle kapanır kapanmaz
        // hemen uygulanmayı dener — 1sn'lik watcher'ı beklemeye gerek yok.
        if (pendingAppUpdateVersion && typeof tryApplyPendingAppUpdate === 'function') {
          tryApplyPendingAppUpdate();
        }
      }
      window.openTv = openTv;
      window.closeTv = closeTv;
      document.getElementById('tvNavBadge')?.addEventListener('click', () => {
        const isOpen = document.getElementById('tvView').style.display !== 'none';
        if (isOpen) { if (typeof openStoreHome === 'function') openStoreHome(); } else openTv();
      });
      document.getElementById('tvBackToStoreBtn')?.addEventListener('click', () => { if (typeof openStoreHome === 'function') openStoreHome(); });
      document.getElementById('tvReloadBtn')?.addEventListener('click', () => {
        // [fix: "sağ üstteki Yenile'ye basınca ekran siyah kalıyor"] Aynı kök
        // neden M3U Studio'daki ile birebir aynıydı (bkz. studioReloadBtn'deki
        // not): iframe.srcdoc'u önce '' yapıp aynı event turunda hemen ardından
        // gerçek HTML ile tekrar yazıyorduk; tarayıcı bu iki atamayı race'e
        // sokup iframe'i about:blank'te (siyah) bırakabiliyordu. Ara boşaltma
        // adımı kaldırıldı — ensureTvLoaded() zaten iframe.srcdoc'u doğrudan
        // yeni içerikle yazıyor, bu tek atama iframe'i kendiliğinden yeniden
        // yüklemeye yetiyor.
        tvLoaded = false;
        tvManuallyStopped = false;
        tvAutoPaused = false;
        const overlay = document.getElementById('tvLoadingOverlay');
        if (overlay) { overlay.style.display = 'flex'; overlay.innerHTML = (window.umitTvLoaderHtml ? window.umitTvLoaderHtml() : 'TV İzle yükleniyor...'); }
        ensureTvLoaded();
        tvUpdateStopBtn();
      });
      // Manuel yayın durdur/başlat düğmesi — TV sekmesinden çıkmadan, kullanıcı
      // istediği an yayını tamamen durdurabilir veya kaldığı kanaldan devam
      // ettirebilir. Kullanıcı burayı kullanırsa, sekme değişimindeki otomatik
      // devam ettirme devre dışı kalır (tvManuallyStopped) — tekrar bu düğmeye
      // basana kadar TV sekmesine dönülse bile otomatik oynatmaz.
      document.getElementById('tvStopBtn')?.addEventListener('click', () => {
        if (!tvLoaded) return;
        const stopped = tvManuallyStopped || tvAutoPaused;
        if (stopped) {
          tvPostToIframe('stream-resume');
          tvManuallyStopped = false;
          tvAutoPaused = false;
        } else {
          tvPostToIframe('stream-pause');
          tvManuallyStopped = true;
        }
        tvUpdateStopBtn();
      });

      /* ==================== "TV İzle'de Aç" — M3U Listeleri / Ücretsiz
         Xtream Codes'tan tek dokunuşla TV İzle'ye geçiş ==================== */
      // TV iframe'e load-and-launch komutu gönderir. İçerik henüz hiç
      // yüklenmemişse (srcdoc atanmamışsa) iframe'in 'load' event'ini
      // bekler; zaten yüklüyse (tvLoaded true) doğrudan gönderir —
      // manuel yenilemede ensureTvLoaded() bu senaryoyu tekrar tetikler.
      function tvSendLoadAndLaunch(payload) {
        const iframe = document.getElementById('tvIframe');
        if (!iframe) return;
        const send = () => {
          try { iframe.contentWindow.postMessage({ source: 'umitmod-store', type: 'load-and-launch', payload: payload }, '*'); } catch (e) {}
        };
        if (tvIframeReady) {
          // iframe zaten fiilen yüklenmiş (load event'i ateşlenmiş) —
          // contentWindow ve içindeki message dinleyicisi hazır.
          send();
        } else {
          // Henüz hazır değil: srcdoc atanmamış olabilir (ilk açılış) YA
          // DA atanmış ama 'load' event'i henüz gelmemiş olabilir. İki
          // durumda da isteği kuyruğa alıp ensureTvLoaded()'ın load
          // handler'ının otomatik göndermesine bırakıyoruz — sabit bir
          // tek seferlik 'load' dinleyicisi eklemek, ensureTvLoaded()
          // zaten kendi 'load' dinleyicisini bağlamışsa (about:srcdoc
          // + { once:true }) burada ikinci bir dinleyici DOM'da iframe
          // henüz o an mevcut değilse bağlanamayabilir; bu yüzden merkezi
          // kuyruk (tvPendingLaunch) daha güvenilir.
          tvPendingLaunch = payload;
        }
      }
      // M3U Listeleri kartındaki "TV İzle'de Aç" butonu bunu çağırır.
      function openM3uInTv(url, name) {
        if (!url) { if (typeof showToast === 'function') showToast('Geçersiz liste linki', 'error'); return; }
        openTv();
        tvSendLoadAndLaunch({ kind: 'm3u', name: name || '', url: url });
      }
      window.openM3uInTv = openM3uInTv;
      // Ücretsiz Xtream Codes modalındaki "TV İzle'de Aç" butonu bunu çağırır.
      function openXtreamInTv(host, user, pass, name) {
        if (!host || !user || !pass) { if (typeof showToast === 'function') showToast('Geçersiz hesap bilgisi', 'error'); return; }
        openTv();
        tvSendLoadAndLaunch({ kind: 'xtream', name: name || '', host: host, user: user, pass: pass });
      }
      window.openXtreamInTv = openXtreamInTv;
    })();
  