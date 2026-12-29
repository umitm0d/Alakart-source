
    (function () {
      'use strict';
      // M3U kaynağı: Süperlig maç özetleri. Her hafta admin bu linke yeni bir
      // dosya yükleyip günceller — biz her canlı yayın açılışında tazeden
      // çekiyoruz (agresif cache'lemiyoruz), böylece hafta değişince kart
      // listesi otomatik güncel gelir.
      const SUMMARY_M3U_URL_GET = function () { return (window.__UMIT_SRV && window.__UMIT_SRV.summaryM3u) || ''; };
      const SUMMARY_HINT_SEEN_KEY = 'umitmodLiveSummaryHintSeen';
      const SUMMARY_CACHE_KEY = 'umitmodLiveSummaryCache';
      const SUMMARY_CACHE_TTL_MS = 30 * 60 * 1000; // 30 dk — aynı oturumda tekrar tekrar çekmesin

      let liveSummaryPanelOpen = false;
      let liveSummaryItems = null; // parse edilmiş { teams, score, weekLabel, logo, url }[]
      let liveSummaryLoadPromise = null;
      let liveSummaryInitedForStream = null; // hangi yayın için zaten kurulduğunu takip eder

      // ---- M3U ayrıştırma ----
      // #EXTINF satırındaki tvg-logo ve group-title alanlarını, ve ardından
      // gelen takım/skor metnini + bir sonraki satırdaki linki okur.
      function parseSummaryM3u(text) {
        const lines = text.split(/\r?\n/);
        const items = [];
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          if (!line.startsWith('#EXTINF')) continue;
          const logoMatch = line.match(/tvg-logo="([^"]*)"/);
          const groupMatch = line.match(/group-title="([^"]*)"/);
          const titleMatch = line.match(/,(.*)$/);
          // Link, bu #EXTINF satırından sonra gelen ilk boş-olmayan ve
          // '#' ile başlamayan satırdır.
          let url = '';
          for (let j = i + 1; j < lines.length; j++) {
            const next = lines[j].trim();
            if (!next) continue;
            if (next.startsWith('#')) continue;
            url = next;
            i = j;
            break;
          }
          if (!url || !titleMatch) continue;
          const fullTitle = titleMatch[1].trim();
          // "Takım A 2-1 Takım B" biçimini takım/skor olarak ayır.
          const scoreMatch = fullTitle.match(/^(.*?)\s+(\d+\s*-\s*\d+)\s+(.*)$/);
          items.push({
            teamHome: scoreMatch ? scoreMatch[1].trim() : fullTitle,
            score: scoreMatch ? scoreMatch[2].replace(/\s+/g, '') : '',
            teamAway: scoreMatch ? scoreMatch[3].trim() : '',
            title: fullTitle,
            logo: logoMatch ? logoMatch[1] : '',
            weekLabel: groupMatch ? groupMatch[1] : '',
            url: url
          });
        }
        return items;
      }

      function loadSummaryCacheFromStorage() {
        try {
          const raw = localStorage.getItem(SUMMARY_CACHE_KEY);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          if (!parsed || !Array.isArray(parsed.items)) return null;
          if (Date.now() - (parsed.ts || 0) > SUMMARY_CACHE_TTL_MS) return null;
          return parsed.items;
        } catch (e) { return null; }
      }
      function saveSummaryCacheToStorage(items) {
        try {
          localStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify({ ts: Date.now(), items: items }));
        } catch (e) {}
      }

      function fetchSummaryItems() {
        if (liveSummaryLoadPromise) return liveSummaryLoadPromise;
        const cached = loadSummaryCacheFromStorage();
        if (cached) {
          liveSummaryItems = cached;
          liveSummaryLoadPromise = Promise.resolve(cached);
          return liveSummaryLoadPromise;
        }
        liveSummaryLoadPromise = Promise.resolve(umitLoadServers()).then(function () { var u = SUMMARY_M3U_URL_GET(); if (!u) throw new Error('m3u adresi alınamadı'); return fetch(u, { cache: 'no-store' }); })
          .then(function (res) {
            if (!res.ok) throw new Error('m3u fetch failed: ' + res.status);
            return res.text();
          })
          .then(function (text) {
            const items = parseSummaryM3u(text);
            liveSummaryItems = items;
            saveSummaryCacheToStorage(items);
            return items;
          })
          .catch(function (err) {
            liveSummaryLoadPromise = null; // hata sonrası tekrar denenebilsin
            throw err;
          });
        return liveSummaryLoadPromise;
      }

      // ---- Kart listesi render ----
      function renderSummaryList(items) {
        const list = document.getElementById('liveSummaryPanelList');
        const weekEl = document.getElementById('liveSummaryPanelWeek');
        if (!list) return;
        if (!items || !items.length) {
          list.innerHTML = '<div class="live-summary-empty"><i class="fas fa-circle-info"></i> Bu hafta için özet bulunamadı.</div>';
          if (weekEl) weekEl.textContent = '';
          return;
        }
        if (weekEl) weekEl.textContent = items[0].weekLabel || '';
        const frag = document.createDocumentFragment();
        items.forEach(function (item, idx) {
          const card = document.createElement('div');
          card.className = 'live-summary-card';
          card.setAttribute('role', 'button');
          card.setAttribute('tabindex', '0');
          card.dataset.idx = String(idx);
          const thumb = document.createElement('div');
          thumb.className = 'live-summary-card-thumb';
          if (item.logo) {
            thumb.style.backgroundImage = 'url(' + JSON.stringify(item.logo).slice(1, -1) + ')';
            try { if (window.umitImgCache) window.umitImgCache.url(item.logo).then(function (u) { if (u && u !== item.logo) thumb.style.backgroundImage = 'url(' + JSON.stringify(u).slice(1, -1) + ')'; }); } catch (e) {}
          }
          const body = document.createElement('div');
          body.className = 'live-summary-card-body';
          const teamsEl = document.createElement('div');
          teamsEl.className = 'live-summary-card-teams';
          if (item.score) {
            teamsEl.textContent = item.teamHome + ' ';
            const scoreSpan = document.createElement('span');
            scoreSpan.className = 'live-summary-card-score';
            scoreSpan.textContent = item.score;
            teamsEl.appendChild(scoreSpan);
            teamsEl.appendChild(document.createTextNode(item.teamAway));
          } else {
            teamsEl.textContent = item.title;
          }
          const weekSmall = document.createElement('div');
          weekSmall.className = 'live-summary-card-week';
          weekSmall.textContent = item.weekLabel || '';
          body.appendChild(teamsEl);
          body.appendChild(weekSmall);
          card.appendChild(thumb);
          card.appendChild(body);
          card.addEventListener('click', function () { openSummaryClip(item); });
          frag.appendChild(card);
        });
        list.innerHTML = '';
        list.appendChild(frag);
      }

      // Özet klibi açılmadan hemen önce canlı yayın gerçekten oynuyor muydu?
      // Klip kapanınca SADECE bu true ise otomatik play() çağırıyoruz —
      // kullanıcı klibi açmadan önce canlıyı zaten kendi isteğiyle durdurmuşsa
      // (örn. duraklat butonuyla) o tercihini bozmuyoruz.
      let liveWasPlayingBeforeSummaryClip = false;

      // ---- Özet listesi panelini klip içine taşı/geri getir ----
      // liveSummaryPanel normalde canlı yayın katmanının (liveWatchOverlay,
      // z-index:100050) İÇİNDE, z-index:19 ile duruyor. Klip overlay'i ise
      // ondan TAMAMEN AYRI bir katman, z-index:100055 — yani panel kendi
      // z-index'i ne olursa olsun klibin ÜSTÜNE asla çıkamaz (ayrı stacking
      // context). Kullanıcı klip oynarken "Kanal Listesi" (aslında Maç
      // Özetleri) butonuna basınca panel'i görünür ve tıklanabilir kılmak
      // için DOM'da geçici olarak klip overlay'inin içine taşıyoruz; panel
      // kapanınca veya klip kapanınca eski yerine (canlı yayın katmanına)
      // geri koyuyoruz. Panel'in kendi CSS'i (position:absolute; inset
      // dolayında sabit köşeler) her iki ana-katman da tam ekran (inset:0)
      // olduğu için değişmeden aynı görünümü verir.
      const __summaryPanelHome = { parent: null, next: null };
      function __liveSummaryPanelMoveIntoClip() {
        const panel = document.getElementById('liveSummaryPanel');
        const clipOverlay = document.getElementById('liveSummaryClipOverlay');
        if (!panel || !clipOverlay || panel.parentElement === clipOverlay) return;
        __summaryPanelHome.parent = panel.parentElement;
        __summaryPanelHome.next = panel.nextSibling;
        clipOverlay.appendChild(panel);
      }
      function __liveSummaryPanelMoveHome() {
        const panel = document.getElementById('liveSummaryPanel');
        if (!panel || !__summaryPanelHome.parent || panel.parentElement === __summaryPanelHome.parent) return;
        if (__summaryPanelHome.next && __summaryPanelHome.next.parentNode === __summaryPanelHome.parent) {
          __summaryPanelHome.parent.insertBefore(panel, __summaryPanelHome.next);
        } else {
          __summaryPanelHome.parent.appendChild(panel);
        }
      }
      // Özet klibi kendi <video> elementinde oynuyor; ama kaynak linki de
      // canlı yayın gibi .m3u8 (HLS) formatında geliyor. Chrome/Android gibi
      // tarayıcılar HLS'i native oynatamaz (sadece Safari/iOS oynatabilir),
      // bu yüzden video.src = item.url tek başına yetmiyordu — ana canlı
      // player'da olduğu gibi burada da hls.js kullanmamız gerekiyor.
      let summaryClipHls = null;
      function destroySummaryClipHls() {
        if (summaryClipHls) {
          try { summaryClipHls.destroy(); } catch (e) {}
          summaryClipHls = null;
        }
      }
      function playSummaryClipUrl(video, url) {
        destroySummaryClipHls();
        const isHlsUrl = /\.m3u8?(\?|$)/i.test(url);
        if (isHlsUrl && window.Hls && window.Hls.isSupported()) {
          const hls = new Hls({ maxBufferLength: 30, maxMaxBufferLength: 60 });
          summaryClipHls = hls;
          hls.loadSource(url);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, function () {
            video.play().catch(function () {});
          });
          hls.on(Hls.Events.ERROR, function (event, data) {
            if (data && data.fatal) {
              // Kalıcı hata: hls.js'in kurtaramadığı bir hata olursa native
              // oynatmayı dene (ör. bazı cihazlarda son çare).
              destroySummaryClipHls();
              video.src = url;
              video.play().catch(function () {});
            }
          });
        } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
          // Safari/iOS: native HLS desteği var, doğrudan src ata yeterli.
          video.src = url;
          video.play().catch(function () {});
        } else {
          // .m3u8 değil (ör. doğrudan .mp4 klip) ya da hls.js hiç yüklenememiş.
          video.src = url;
          video.play().catch(function () {});
        }
      }
      // ---- Klip kontrolleri: üst bar + alt play/pause butonu + ilerleme
      // çubuğu + imza, hepsi birlikte, ana canlı player'daki
      // liveShowControls/liveHideControls ile aynı desende, dokununca
      // göster / 5 sn hareketsizlikte otomatik gizle. ----
      let summaryClipControlsHideTimeoutId = null;
      function summaryClipControlEls() {
        return [
          document.getElementById('liveSummaryClipTopbar'),
          document.getElementById('liveSummaryClipControls'),
          document.getElementById('liveSummaryClipProgressWrap'),
          document.getElementById('liveSummaryClipBtnRowWrap'),
          document.getElementById('liveSummaryClipSignature')
        ].filter(Boolean);
      }
      function summaryClipShowControls() {
        const els = summaryClipControlEls();
        if (!els.length) return;
        els.forEach(function (el) { el.style.opacity = '1'; el.style.pointerEvents = 'auto'; });
        if (summaryClipControlsHideTimeoutId) clearTimeout(summaryClipControlsHideTimeoutId);
        summaryClipControlsHideTimeoutId = setTimeout(function () {
          // Sürüklenerek sarma yapılıyorsa gizlemeyi erteliyoruz, kullanıcı
          // parmağını kaldırınca (dragend) tekrar 5 sn'lik süre başlıyor.
          if (summaryClipSeeking) return;
          els.forEach(function (el) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; });
        }, 5000);
      }
      function summaryClipHideControlsNow() {
        if (summaryClipControlsHideTimeoutId) clearTimeout(summaryClipControlsHideTimeoutId);
        summaryClipControlEls().forEach(function (el) { el.style.opacity = '0'; el.style.pointerEvents = 'none'; });
      }
      function updateSummaryClipPlayPauseIcon() {
        const video = document.getElementById('liveSummaryClipVideo');
        const btn = document.getElementById('liveSummaryClipPlayPauseBtn');
        if (!video || !btn) return;
        const icon = btn.querySelector('i');
        if (!icon) return;
        icon.className = video.paused ? 'fas fa-play' : 'fas fa-pause';
      }
      document.getElementById('liveSummaryClipOverlay')?.addEventListener('click', function (e) {
        // Kontrol butonlarına/ilerleme çubuğuna tıklanmışsa burada tekrar
        // toggle etme, o elementin kendi handler'ı zaten çalışır.
        if (e.target.closest('#liveSummaryClipCloseBtn') || e.target.closest('#liveSummaryClipPlayPauseBtn') || e.target.closest('#liveSummaryClipProgressTrack') || e.target.closest('#liveSummaryClipBtnRowWrap')) return;
        // [fix] Panel, klip player'ın "Kanal Listesi" butonuyla (bkz.
        // liveSummaryClipChannelListBtn) DOM'da geçici olarak klip
        // overlay'inin içine taşınmış olabilir — bu durumda alttaki
        // liveWatchOverlay dinleyicisi artık panel'i içermediği için hiç
        // tetiklenmiyor ve boşluğa (klip videosunun üstüne) dokununca panel
        // kapanmıyordu. Aynı dışına-tıkla-kapat davranışını burada da
        // uyguluyoruz; panel açıksa sadece onu kapat, kontrol barını
        // gizleme/gösterme mantığına dokunma.
        if (liveSummaryPanelOpen && e.target.closest('#liveSummaryPanel') === null) {
          liveCloseSummaryPanel();
          return;
        }
        if (e.target.closest('#liveSummaryPanel')) return;
        const topbar = document.getElementById('liveSummaryClipTopbar');
        if (topbar && topbar.style.opacity === '0') {
          summaryClipShowControls();
        } else {
          summaryClipHideControlsNow();
        }
      });
      document.getElementById('liveSummaryClipPlayPauseBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        const video = document.getElementById('liveSummaryClipVideo');
        if (!video) return;
        if (video.paused) { video.play().catch(function () {}); } else { video.pause(); }
        summaryClipShowControls();
      });
      document.getElementById('liveSummaryClipVideo')?.addEventListener('play', updateSummaryClipPlayPauseIcon);
      document.getElementById('liveSummaryClipVideo')?.addEventListener('pause', updateSummaryClipPlayPauseIcon);

      // ---- İlerleme çubuğu: tıkla/sürükle ile ileri-geri sarma ----
      function summaryClipFormatTime(sec) {
        if (!isFinite(sec) || sec < 0) sec = 0;
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return m + ':' + (s < 10 ? '0' : '') + s;
      }
      // Sağ taraftaki etiket "kalan süre"yi eksi işaretiyle gösterir (ör. -6:46),
      // video ilerledikçe/sarıldıkça 0:00'a doğru azalır — soldaki (geçen süre)
      // ile ters yönde hareket ederek sarmayla uyumlu, standart player davranışı.
      function summaryClipFormatRemaining(remainingSec) {
        if (!isFinite(remainingSec) || remainingSec < 0) remainingSec = 0;
        return '-' + summaryClipFormatTime(remainingSec);
      }
      let summaryClipSeeking = false;
      function summaryClipUpdateProgressUI(ratio) {
        const filled = document.getElementById('liveSummaryClipProgressFilled');
        const thumb = document.getElementById('liveSummaryClipProgressThumb');
        const pct = Math.max(0, Math.min(1, ratio)) * 100;
        if (filled) filled.style.width = pct + '%';
        if (thumb) thumb.style.left = pct + '%';
      }
      function summaryClipRatioFromEvent(e, track) {
        const rect = track.getBoundingClientRect();
        const clientX = (e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX);
        return rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
      }
      (function initSummaryClipProgress() {
        const video = document.getElementById('liveSummaryClipVideo');
        const track = document.getElementById('liveSummaryClipProgressTrack');
        const bufferedEl = document.getElementById('liveSummaryClipProgressBuffered');
        const curEl = document.getElementById('liveSummaryClipTimeCurrent');
        const durEl = document.getElementById('liveSummaryClipTimeDuration');
        if (!video || !track) return;

        video.addEventListener('loadedmetadata', function () {
          if (durEl) durEl.textContent = summaryClipFormatRemaining(video.duration);
        });
        video.addEventListener('timeupdate', function () {
          if (summaryClipSeeking) return;
          if (video.duration > 0) summaryClipUpdateProgressUI(video.currentTime / video.duration);
          if (curEl) curEl.textContent = summaryClipFormatTime(video.currentTime);
          if (durEl && video.duration) durEl.textContent = summaryClipFormatRemaining(video.duration - video.currentTime);
        });
        video.addEventListener('progress', function () {
          if (!bufferedEl || !video.duration) return;
          try {
            if (video.buffered.length) {
              const end = video.buffered.end(video.buffered.length - 1);
              bufferedEl.style.width = Math.min(100, (end / video.duration) * 100) + '%';
            }
          } catch (e) {}
        });

        function seekToEvent(e) {
          const ratio = Math.max(0, Math.min(1, summaryClipRatioFromEvent(e, track)));
          summaryClipUpdateProgressUI(ratio);
          // Sarma sırasında da aynı kural: sol = hedef geçen süre (ileri gider),
          // sağ = hedef kalan süre (geri gider) — ikisi de sarma konumuyla
          // birebir uyumlu, sadece yönleri ters.
          if (curEl && video.duration) curEl.textContent = summaryClipFormatTime(ratio * video.duration);
          if (durEl && video.duration) durEl.textContent = summaryClipFormatRemaining(video.duration - (ratio * video.duration));
          return ratio;
        }
        track.addEventListener('pointerdown', function (e) {
          e.stopPropagation();
          summaryClipSeeking = true;
          summaryClipShowControls();
          try { track.setPointerCapture(e.pointerId); } catch (err) {}
          seekToEvent(e);
        });
        track.addEventListener('pointermove', function (e) {
          if (!summaryClipSeeking) return;
          seekToEvent(e);
        });
        function endSeek(e) {
          if (!summaryClipSeeking) return;
          const ratio = seekToEvent(e);
          if (video.duration) video.currentTime = ratio * video.duration;
          summaryClipSeeking = false;
          summaryClipShowControls(); // seek bitince 5 sn'lik gizlenme süresini yeniden başlat
          // Sarma bitti: bir sonraki timeupdate zaten günceller, ama video henüz
          // currentTime'a atlamamışken bir kare boyunca eski değer görünmesin
          // diye burada da anında (sarılan hedefe göre) düzeltiyoruz.
          if (durEl && video.duration) durEl.textContent = summaryClipFormatRemaining(video.duration - (ratio * video.duration));
        }
        track.addEventListener('pointerup', endSeek);
        track.addEventListener('pointercancel', function () { summaryClipSeeking = false; });
        // Basit tıklama (sürüklemeden) ile de sarma yapılabilsin.
        track.addEventListener('click', function (e) { e.stopPropagation(); });
      })();

      // ---- Buton dock'u: ana canlı player'daki Fit / Tam ekran / Kalite /
      // Kanal Listesi / Kapat butonlarının klip player'daki karşılıkları.
      // Sync/TVBox/cast/bildirim/sohbet gibi canlı-yayına-özgü butonlar
      // bilerek eklenmedi (klipte karşılığı yok). ----

      // -- Fit (ekran modu): contain -> cover -> none döngüsü, ana player'daki
      // liveObjectFits ile aynı üçlü döngü, ayrı bir index ile klibe özel. --
      const summaryClipObjectFits = ['contain', 'cover', 'none'];
      let summaryClipObjectFitIdx = 0;
      function summaryClipUpdateFitIcon() {
        const iconEl = document.getElementById('liveSummaryClipFitIcon');
        const btn = document.getElementById('liveSummaryClipFitBtn');
        if (!iconEl || !btn) return;
        const mode = summaryClipObjectFits[summaryClipObjectFitIdx];
        if (mode === 'contain') { iconEl.textContent = 'fit_screen'; btn.title = 'Ekranı Doldur'; }
        else if (mode === 'cover') { iconEl.textContent = 'fullscreen'; btn.title = 'Orjinal Boyut'; }
        else { iconEl.textContent = 'width_normal'; btn.title = 'Ekrana Sığdır'; }
      }
      document.getElementById('liveSummaryClipFitBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        const video = document.getElementById('liveSummaryClipVideo');
        if (!video) return;
        summaryClipObjectFitIdx = (summaryClipObjectFitIdx + 1) % summaryClipObjectFits.length;
        const mode = summaryClipObjectFits[summaryClipObjectFitIdx];
        video.style.objectFit = mode === 'none' ? 'fill' : mode;
        summaryClipUpdateFitIcon();
        if (typeof showToast === 'function') showToast(`Ekran: ${mode}`, 'info');
        summaryClipShowControls();
      });

      // -- Tam ekran: overlay katmanının kendisini fullscreen'e alır, ana
      // player'daki liveToggleFullscreen ile aynı mantık. --
      async function summaryClipToggleFullscreen() {
        const wrap = document.getElementById('liveSummaryClipOverlay');
        const btn = document.getElementById('liveSummaryClipFullscreenBtn');
        if (!wrap) return;
        try {
          if (!document.fullscreenElement && !document.webkitFullscreenElement) {
            await (wrap.requestFullscreen ? wrap.requestFullscreen() : wrap.webkitRequestFullscreen && wrap.webkitRequestFullscreen());
            btn?.classList.add('active');
            // [fix: "tam ekranda yatay çeviremiyorum"] bkz. liveToggleFullscreen'deki
            // aynı düzeltme — tam ekranda artık yön kilidi uygulanmıyor.
          } else {
            await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen && document.webkitExitFullscreen());
            btn?.classList.remove('active');
            try {
              if (screen.orientation && typeof screen.orientation.unlock === 'function') screen.orientation.unlock();
            } catch (unlockErr) {}
          }
        } catch (e) {
          if (typeof showToast === 'function') showToast('Tam ekran desteklenmiyor', 'error');
        }
        summaryClipShowControls();
      }
      document.getElementById('liveSummaryClipFullscreenBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        summaryClipToggleFullscreen();
      });

      // -- Kalite menüsü: klibin kendi hls.js instance'ından (summaryClipHls)
      // seviye listesini okuyup ana player'daki liveQualityMenu ile aynı
      // konumlandırma tekniğiyle (menüyü body'e taşı, position:fixed) açar. --
      function summaryClipBuildQualityMenu() {
        const menu = document.getElementById('liveSummaryClipQualityMenu');
        const labelEl = document.getElementById('liveSummaryClipQualityLabel');
        if (!menu) return;
        if (!summaryClipHls || !summaryClipHls.levels || !summaryClipHls.levels.length) {
          menu.innerHTML = '<div style="padding:9px 12px; font-size:12px; color:rgba(255,255,255,0.6); white-space:nowrap;">Kalite seçeneği yok</div>';
          if (labelEl) labelEl.textContent = 'Oto';
          return;
        }
        const hls = summaryClipHls;
        let html = '<div class="live-channel-opt" data-level="-1" style="padding:9px 12px; border-radius:8px; cursor:pointer; font-size:12.5px; white-space:nowrap;">Otomatik</div>';
        hls.levels.forEach(function (level, idx) {
          const label = (level.height ? level.height + 'p' : (Math.round(level.bitrate / 1000) + ' kbps'));
          html += `<div class="live-channel-opt" data-level="${idx}" style="padding:9px 12px; border-radius:8px; cursor:pointer; font-size:12.5px; white-space:nowrap;">${label}</div>`;
        });
        menu.innerHTML = html;
        menu.querySelectorAll('.live-channel-opt').forEach(function (opt) {
          const lvl = parseInt(opt.getAttribute('data-level'), 10);
          const isActive = lvl === hls.currentLevel;
          opt.style.background = isActive ? 'rgba(0,255,136,0.12)' : 'transparent';
          opt.style.color = isActive ? 'var(--primary)' : '#fff';
          opt.style.fontWeight = isActive ? '700' : '400';
          opt.addEventListener('click', function (e) {
            e.stopPropagation();
            hls.currentLevel = lvl;
            menu.style.display = 'none';
            const res = lvl === -1 ? 'Oto' : ((hls.levels[lvl] && hls.levels[lvl].height) ? hls.levels[lvl].height + 'p' : '');
            if (labelEl) labelEl.textContent = res;
          });
        });
        if (labelEl) {
          if (hls.currentLevel === -1) labelEl.textContent = 'Oto';
          else {
            const cur = hls.levels[hls.currentLevel];
            labelEl.textContent = cur && cur.height ? cur.height + 'p' : 'Oto';
          }
        }
      }
      document.getElementById('liveSummaryClipQualityBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        const btn = document.getElementById('liveSummaryClipQualityBtn');
        const menu = document.getElementById('liveSummaryClipQualityMenu');
        if (!menu || !btn) return;
        if (menu.parentElement !== document.body) document.body.appendChild(menu);
        const willOpen = (menu.style.display === 'none' || !menu.style.display);
        if (willOpen) {
          summaryClipBuildQualityMenu();
          const r = btn.getBoundingClientRect();
          menu.style.display = 'block';
          const menuRect = menu.getBoundingClientRect();
          let left = r.right - menuRect.width;
          if (left < 6) left = 6;
          const maxLeft = window.innerWidth - menuRect.width - 6;
          if (left > maxLeft) left = maxLeft;
          menu.style.left = left + 'px';
          menu.style.top = (r.top - menuRect.height - 8) + 'px';
        } else {
          menu.style.display = 'none';
        }
      });
      document.addEventListener('click', function () {
        const menu = document.getElementById('liveSummaryClipQualityMenu');
        if (menu) menu.style.display = 'none';
      });

      // -- Kanal Listesi butonu: ana player'da yedek linkler arasında geçiş
      // yapar, klip player'da İSE TEK FARK OLARAK maç özetleri panelini açar.
      // [fix] Eskiden önce klibi kapatıp canlıya dönüyordu, sonra panel
      // açılıyordu — kullanıcı özet izlerken listeye bakmak istediğinde
      // istemeden canlı yayına geçilmiş oluyordu. Artık klip KAPANMIYOR,
      // oynamaya devam ediyor; panel'i (normalde liveWatchOverlay altında,
      // klibin ALTINDA kalan z-index:19) geçici olarak klip katmanının
      // İÇİNE taşıyoruz (bkz. __liveSummaryPanelMoveIntoClip) ki üstünde
      // görünüp tıklanabilsin. --
      document.getElementById('liveSummaryClipChannelListBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        __liveSummaryPanelMoveIntoClip();
        if (typeof window.liveOpenSummaryPanel === 'function') window.liveOpenSummaryPanel();
      });

      // -- Kapat butonu (dock içindeki): üst bardaki geri okuyla aynı işi
      // yapar, klibi kapatıp canlı yayına döner. --
      document.getElementById('liveSummaryClipDockCloseBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        closeSummaryClip();
      });

      // Store sayfa geçişiyle aynı süre (0.4s, bkz. yukarıdaki
      // liveSummaryClipSlideIn/Out keyframes). Düşük performans/TVBox'ta
      // CSS animasyonu zaten anlık hale getiriyor, bekleme süresini de
      // buna göre sıfıra indiriyoruz ki overlay gereksiz yere "kapanıyor"
      // sayılan bir ara durumda takılı kalmasın.
      const SUMMARY_CLIP_TRANSITION_MS = 400;
      function summaryClipGetTransitionMs() {
        const lp = document.body.classList.contains('low-perf') || document.documentElement.classList.contains('tv-device');
        return lp ? 0 : SUMMARY_CLIP_TRANSITION_MS;
      }
      // ---- Özet klip modalını sohbetin gömülü player kutusuna taşı/geri getir ----
      // liveSummaryClipOverlay normalde position:fixed+inset:0 ile tüm ekranı
      // kaplar. Sohbete gömülü oynatıcıdan (sohbetEmbeddedActive) açıldığında
      // bunun yerine SADECE #sohbetEmbeddedPlayerSlot kutusunu (16:9, ~200px)
      // doldurmasını istiyoruz — bu yüzden overlay'i DOM'da geçici olarak o
      // kutunun içine taşıyoruz; ilgili CSS kuralı (.sohbet-embedded-player-
      // video-slot .live-summary-clip-overlay) onu fixed'ten absolute'e
      // çevirip kutu sınırlarına hapsediyor. Tam ekrana çıkılınca veya klip
      // kapanınca overlay eski yerine (body köküne) geri taşınır.
      const __summaryClipHome = { parent: null, next: null };
      function __summaryClipMoveIntoEmbedded() {
        const overlay = document.getElementById('liveSummaryClipOverlay');
        const slot = document.getElementById('sohbetEmbeddedPlayerSlot');
        if (!overlay || !slot || overlay.parentElement === slot) return;
        __summaryClipHome.parent = overlay.parentElement;
        __summaryClipHome.next = overlay.nextSibling;
        slot.appendChild(overlay);
      }
      function __summaryClipMoveHome() {
        const overlay = document.getElementById('liveSummaryClipOverlay');
        if (!overlay || !__summaryClipHome.parent || overlay.parentElement === __summaryClipHome.parent) return;
        if (__summaryClipHome.next && __summaryClipHome.next.parentNode === __summaryClipHome.parent) {
          __summaryClipHome.parent.insertBefore(overlay, __summaryClipHome.next);
        } else {
          __summaryClipHome.parent.appendChild(overlay);
        }
      }
      // sohbetExitEmbeddedPlayer (başka bir script bloğunda tanımlı) tam
      // ekrana geçerken klip modalı hâlâ embedded kutunun içindeyse eve
      // geri taşıyabilsin diye global erişim veriyoruz.
      window.__summaryClipMoveHome = __summaryClipMoveHome;
      let summaryClipCloseTimeoutId = null;
      function openSummaryClip(item) {
        const overlay = document.getElementById('liveSummaryClipOverlay');
        const video = document.getElementById('liveSummaryClipVideo');
        const titleEl = document.getElementById('liveSummaryClipTitle');
        if (!overlay || !video) return;

        // Sohbetin gömülü player kutusundan açılıyorsa, overlay'i kutunun
        // İÇİNE taşı ki tam ekran yerine sadece o küçük kutuyu doldursun.
        // Tam ekran izlemeden (liveWatchOverlay) açılıyorsa dokunmuyoruz.
        if (typeof sohbetEmbeddedActive !== 'undefined' && sohbetEmbeddedActive) {
          __summaryClipMoveIntoEmbedded();
        }

        // Panel üzerinden (Kanal Listesi ile) klip AÇIKKEN başka bir özete
        // geçiliyor olabilir — bu durumda overlay zaten görünür, tekrar
        // slide-in oynatıp canlının duraklatma bayrağını (liveWasPlaying...)
        // bozmuyoruz, sadece video kaynağını değiştiriyoruz.
        const wasAlreadyOpen = overlay.style.display === 'flex';
        if (summaryClipCloseTimeoutId) { clearTimeout(summaryClipCloseTimeoutId); summaryClipCloseTimeoutId = null; }

        if (!wasAlreadyOpen) {
          // Canlı yayını kes: özet klibi oynarken canlının sesi/görüntüsü
          // arkada karışmasın diye duraklatıyoruz.
          const liveVideo = document.getElementById('livePlayerVideo');
          liveWasPlayingBeforeSummaryClip = !!(liveVideo && !liveVideo.paused && !liveVideo.ended);
          if (liveVideo) { try { liveVideo.pause(); } catch (e) {} }
        }

        // [fix] Canlı yayından bir özet klibine geçilirken kart listesi
        // panelini (liveSummaryPanel) kapat — açık bırakılırsa klip
        // kapanıp canlıya dönüldüğünde kullanıcı beklenmedik şekilde kart
        // listesiyle karşılaşıyordu. Panel zaten kapalıysa (liveCloseSummaryPanel
        // içindeki kontroller sayesinde) bu çağrı sessizce hiçbir şey yapmaz.
        if (typeof window.liveCloseSummaryPanel === 'function') window.liveCloseSummaryPanel();

        titleEl && (titleEl.textContent = item.title);
        if (wasAlreadyOpen) {
          overlay.classList.remove('clip-page-exit');
          overlay.style.display = 'flex';
        } else {
          // Store sayfa geçişiyle aynı slide+fade+scale dili: bir sonraki
          // frame'e erteleyerek class ekleme + animasyon başlangıcının aynı
          // frame'e denk gelip "atlanmasını" önlüyoruz (bkz. sohbetFlipIn).
          overlay.classList.remove('clip-page-exit');
          overlay.style.display = 'flex';
          requestAnimationFrame(function () {
            overlay.classList.add('clip-page-enter');
          });
        }
        summaryClipUpdateProgressUI(0);
        const curEl = document.getElementById('liveSummaryClipTimeCurrent');
        const durEl = document.getElementById('liveSummaryClipTimeDuration');
        if (curEl) curEl.textContent = '0:00';
        if (durEl) durEl.textContent = '-0:00'; // süre henüz bilinmiyor; loadedmetadata gerçek kalan süreyle günceller
        playSummaryClipUrl(video, item.url);
        summaryClipShowControls(); // açılışta göster, 5 sn sonra kendini gizlesin
        // Geri tuşu zincirini (sohbet -> canlı yayın -> özet) senkronize et.
        if (typeof window.pwaNotifySohbetNavChanged === 'function') window.pwaNotifySohbetNavChanged();
      }
      function closeSummaryClip() {
        const overlay = document.getElementById('liveSummaryClipOverlay');
        const video = document.getElementById('liveSummaryClipVideo');
        if (!overlay || !video) return;
        if (summaryClipControlsHideTimeoutId) { clearTimeout(summaryClipControlsHideTimeoutId); summaryClipControlsHideTimeoutId = null; }
        summaryClipSeeking = false;

        // Panel, "Kanal Listesi" ile klip içine taşınmış olabilir (bkz.
        // __liveSummaryPanelMoveIntoClip) — klip kapanmadan önce onu eski
        // yerine (canlı yayın katmanına) geri koy, aksi halde görünmez bir
        // şekilde kapanan klibin içinde kilitli kalır.
        __liveSummaryPanelMoveHome();

        // Store sayfa geçişiyle aynı dil: önce sola kayarak+solarak kapan,
        // video/HLS temizliğini VE display:none'ı animasyon bittikten SONRA
        // yap — aksi halde video anında siyaha döner ve geçişi bozar.
        overlay.classList.remove('clip-page-enter');
        overlay.classList.add('clip-page-exit');

        function finishClose() {
          destroySummaryClipHls();
          video.pause();
          video.removeAttribute('src');
          video.load();
          overlay.style.display = 'none';
          overlay.classList.remove('clip-page-exit');
          // Sohbet embedded kutusuna taşınmışsa (bkz. __summaryClipMoveIntoEmbedded)
          // eski (body köküne yakın) yerine geri koy, aksi halde bir sonraki
          // tam ekran açılışında overlay yanlış/küçük kutunun içinde kilitli kalır.
          __summaryClipMoveHome();

          // Özet modalı kapanınca otomatik olarak canlı yayına (kaldığı yerden) dön.
          if (liveWasPlayingBeforeSummaryClip) {
            const liveVideo = document.getElementById('livePlayerVideo');
            if (liveVideo) { liveVideo.play().catch(function () {}); }
          }
          liveWasPlayingBeforeSummaryClip = false;
          // Geri tuşu zincirini (sohbet -> canlı yayın -> özet) senkronize et.
          if (typeof window.pwaNotifySohbetNavChanged === 'function') window.pwaNotifySohbetNavChanged();
        }
        const ms = summaryClipGetTransitionMs();
        if (summaryClipCloseTimeoutId) clearTimeout(summaryClipCloseTimeoutId);
        if (ms > 0) { summaryClipCloseTimeoutId = setTimeout(finishClose, ms); } else { finishClose(); }
      }
      // Sayfa genelindeki popstate/geri-tuşu handler'ı (initPwaBackButtonHandler)
      // bu fonksiyonu dışarıdan çağırabilsin diye global'e açıyoruz.
      window.closeSummaryClip = closeSummaryClip;
      document.getElementById('liveSummaryClipCloseBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        closeSummaryClip();
      });

      // ----------------------------------------------------------------------
      // Düşük performans modu bilgi modalı ("Maç Özetleri" panel/kulpu
      // body.low-perf'te CSS ile komple gizli — kullanıcı bunun neden
      // görünmediğini anlasın diye canlı yayın her açıldığında bir kerelik
      // gösteriliyor). liveOpenWatch() bu IIFE'den ÖNCE tanımlı olduğu için
      // window üzerinden global açılıyor (closeSummaryClip ile aynı desen).
      // ----------------------------------------------------------------------
      const SUMMARY_LOW_PERF_MODAL_DISMISS_KEY = 'summaryLowPerfModalDismissed';
      window.maybeShowSummaryLowPerfModal = async function maybeShowSummaryLowPerfModal() {
        try {
          // TV'de ayrı bir kısıtlama/arayüz zaten var (kumandayla kapatılamayan
          // bir bilgi modalı TV'de anlamsız/rahatsız edici olur) — göstermiyoruz.
          if (document.documentElement.classList.contains('tv-device')) return;
          if (!document.body.classList.contains('low-perf')) return;
          const dismissed = await dbGet(SUMMARY_LOW_PERF_MODAL_DISMISS_KEY, false);
          if (dismissed) return;
          // Yayın ekranı henüz tam açılma animasyonunu bitirmeden üstüne
          // modal binmesin diye kısa bir gecikme (installPromptModal'daki
          // 2200ms mantığıyla aynı fikir, burada çok daha kısa yeterli).
          setTimeout(() => {
            // Bu arada low-perf kapatılmış olabilir (ör. ayarlardan) — tekrar kontrol et.
            if (!document.body.classList.contains('low-perf')) return;
            if (!liveIsWatchOpen) return; // bu arada yayın kapatılmış olabilir
            const modal = document.getElementById('liveSummaryLowPerfModal');
            if (modal) modal.style.display = 'flex';
          }, 400);
        } catch (e) {
          dlog('maybeShowSummaryLowPerfModal hata:', e);
        }
      };
      window.closeSummaryLowPerfModal = async function closeSummaryLowPerfModal() {
        const modal = document.getElementById('liveSummaryLowPerfModal');
        if (modal) modal.style.display = 'none';
        const dontShowAgain = document.getElementById('dontShowSummaryLowPerfModalAgain')?.checked;
        if (dontShowAgain) await dbSet(SUMMARY_LOW_PERF_MODAL_DISMISS_KEY, true);
      };

      // ---- Panel aç/kapat ----
      window.liveOpenSummaryPanel = function liveOpenSummaryPanel() {
        const panel = document.getElementById('liveSummaryPanel');
        const tab = document.getElementById('liveSummaryTab');
        if (!panel) return;
        // [fix] Maç Özetleri hem low-perf hem TV modunda kapalı. Kulp zaten
        // CSS ile gizli olduğu için normalde buraya hiç tıklanamaz; bu
        // kontrol yalnızca programatik çağrılara (ör. başka bir buton bu
        // fonksiyonu doğrudan çağırırsa) karşı savunma amaçlı.
        const isTv = document.documentElement.classList.contains('tv-device');
        const isLowPerf = document.body.classList.contains('low-perf');
        if (isTv || isLowPerf) {
          if (typeof showToast === 'function') showToast(isTv ? 'Maç özetleri TV modunda kapalı' : 'Maç özetleri düşük performans modunda kapalı', 'info');
          return;
        }
        panel.classList.add('show');
        liveSummaryPanelOpen = true;
        window.liveSummaryPanelOpen = true; // canlı yayın swipe/kanal-değiştirme dinleyicisi bunu kontrol eder
        tab?.classList.add('hidden-controls'); // kulp panel açıkken kendini gizler, panel tam görünsün
        hideSummaryHint(false);
        if (liveSummaryItems) {
          renderSummaryList(liveSummaryItems);
        } else {
          fetchSummaryItems().then(renderSummaryList).catch(function () {
            const list = document.getElementById('liveSummaryPanelList');
            if (list) list.innerHTML = '<div class="live-summary-empty"><i class="fas fa-triangle-exclamation"></i> Özetler yüklenemedi.</div>';
          });
        }
        // Geri tuşu zincirini (sohbet -> canlı yayın -> özet) senkronize et.
        if (typeof window.pwaNotifySohbetNavChanged === 'function') window.pwaNotifySohbetNavChanged();
      };
      window.liveCloseSummaryPanel = function liveCloseSummaryPanel() {
        const panel = document.getElementById('liveSummaryPanel');
        const tab = document.getElementById('liveSummaryTab');
        if (!panel) return;
        panel.classList.remove('show');
        liveSummaryPanelOpen = false;
        window.liveSummaryPanelOpen = false;
        // Panel klip içine taşınmışsa (Kanal Listesi ile açılmışsa), eski
        // yerine (canlı yayın katmanına) geri koy — klip oynamaya devam
        // ediyor, sadece panel kapanıyor.
        __liveSummaryPanelMoveHome();
        if (typeof liveShowControls === 'function') liveShowControls();
        else tab?.classList.remove('hidden-controls');
        // Geri tuşu zincirini (sohbet -> canlı yayın -> özet) senkronize et.
        if (typeof window.pwaNotifySohbetNavChanged === 'function') window.pwaNotifySohbetNavChanged();
      };

      document.getElementById('liveSummaryTab')?.addEventListener('click', function (e) {
        e.stopPropagation();
        if (typeof liveShowControls === 'function') liveShowControls();
        liveOpenSummaryPanel();
      });
      document.getElementById('liveSummaryPanelCloseBtn')?.addEventListener('click', function (e) {
        e.stopPropagation();
        liveCloseSummaryPanel();
      });
      document.getElementById('liveSummaryPanel')?.addEventListener('click', function (e) { e.stopPropagation(); });
      // Panel dışına (video alanına) dokununca kapat — chat panelinin
      // dışına-tıkla-kapat davranışıyla aynı desen.
      document.getElementById('liveWatchOverlay')?.addEventListener('click', function (e) {
        if (!liveSummaryPanelOpen) return;
        if (e.target.closest('#liveSummaryPanel') || e.target.closest('#liveSummaryTab')) return;
        liveCloseSummaryPanel();
      });
      // [fix: "özet modali boşluğa dokununca kapanmıyor"] Panel sohbete gömülü
      // oynatıcı içinden açıldığında (sohbetEnterEmbeddedPlayer) #liveWatchOverlay
      // hiçbir zaman gösterilmiyor — yukarıdaki dinleyici o katmanda kayıtlı
      // olduğu için sohbet ekranındaki boşluğa dokunuş ona hiç ulaşmıyordu,
      // panel açık kalıyordu. Aynı dışına-tıkla-kapat mantığını, embedded
      // kutunun kendisine (#sohbetEmbeddedPlayer) de bağlıyoruz.
      document.getElementById('sohbetEmbeddedPlayer')?.addEventListener('click', function (e) {
        if (!liveSummaryPanelOpen) return;
        if (e.target.closest('#liveSummaryPanel') || e.target.closest('#liveSummaryTab')) return;
        liveCloseSummaryPanel();
      });
      document.addEventListener('keydown', function (e) {
        if (!liveSummaryPanelOpen) return;
        if (e.key === 'Escape' || e.key === 'GoBack') {
          e.preventDefault();
          liveCloseSummaryPanel();
        }
      });

      // ---- Sürükleyerek aç/kapat ----
      // Kulptan (kapalıyken) SAĞA doğru sürükleyince panel açılır; panelin
      // başlığından (açıkken) dikey modda AŞAĞI, yatay modda SOLA sürükleyince
      // kapanır — chat panelindeki initLiveChatSwipeToClose ile aynı, kanıtlanmış
      // Pointer Events tekniği kullanılıyor.
      (function initLiveSummarySwipe() {
        const tab = document.getElementById('liveSummaryTab');
        const panel = document.getElementById('liveSummaryPanel');
        const head = document.getElementById('liveSummaryPanelHead');
        if (!tab || !panel || !head) return;
        const landscapeQuery = window.matchMedia ? window.matchMedia('(orientation: landscape)') : null;
        function isLandscapeMode() { return !!(landscapeQuery && landscapeQuery.matches); }

        // -- Kapalıyken kulptan sürükleyip açma --
        let openDragging = false, openMoved = false, openStartX = 0, openStartY = 0;
        const OPEN_THRESHOLD = 26;
        tab.addEventListener('pointerdown', function (e) {
          openDragging = true; openMoved = false;
          openStartX = e.clientX; openStartY = e.clientY;
        });
        tab.addEventListener('pointermove', function (e) {
          if (!openDragging) return;
          const dx = e.clientX - openStartX;
          const dy = Math.abs(e.clientY - openStartY);
          if (dy > 40) { openDragging = false; return; } // dikey kaymışsa iptal
          if (dx > OPEN_THRESHOLD) {
            openMoved = true;
            openDragging = false;
            if (typeof liveShowControls === 'function') liveShowControls();
            liveOpenSummaryPanel();
          }
        });
        ['pointerup', 'pointercancel'].forEach(function (evt) {
          tab.addEventListener(evt, function () { openDragging = false; });
        });

        // -- Açıkken başlıktan sürükleyip kapama --
        let dragging = false, movedEnough = false, axis = 'y';
        let startX = 0, startY = 0, currentX = 0, currentY = 0, panelSize = 0;
        let activePointerId = null, captureEl = null;
        const DRAG_START_THRESHOLD = 6;

        function onStart(e) {
          if (!liveSummaryPanelOpen) return;
          activePointerId = e.pointerId;
          captureEl = head;
          dragging = true; movedEnough = false;
          axis = isLandscapeMode() ? 'x' : 'y';
          startX = e.clientX; startY = e.clientY;
          currentX = e.clientX; currentY = e.clientY;
          const rect = panel.getBoundingClientRect();
          panelSize = (axis === 'x' ? rect.width : rect.height) || 1;
        }
        function onMove(e) {
          if (!dragging || e.pointerId !== activePointerId) return;
          currentX = e.clientX; currentY = e.clientY;
          // Dikey modda alttan açıldığı için AŞAĞI (+delta) kapatır; yatay
          // modda SOLDAN açıldığı için SOLA (-delta) kapatır — bu yüzden x
          // ekseninde işareti ters çeviriyoruz ki "clamped" mantığı ortak kalsın.
          const rawDelta = axis === 'x' ? (currentX - startX) : (currentY - startY);
          const delta = axis === 'x' ? -rawDelta : rawDelta;
          if (!movedEnough) {
            if (Math.abs(delta) < DRAG_START_THRESHOLD) return;
            movedEnough = true;
            panel.style.transition = 'none';
            if (captureEl && captureEl.setPointerCapture) {
              try { captureEl.setPointerCapture(e.pointerId); } catch (err) {}
            }
          }
          e.preventDefault && e.preventDefault();
          const clamped = Math.max(0, delta);
          panel.style.transform = axis === 'x' ? 'translateX(' + (-clamped) + 'px)' : 'translateY(' + clamped + 'px)';
        }
        function onEnd(e) {
          if (!dragging || e.pointerId !== activePointerId) return;
          dragging = false;
          panel.style.transition = '';
          panel.style.transform = '';
          if (captureEl && captureEl.releasePointerCapture) {
            try { captureEl.releasePointerCapture(e.pointerId); } catch (err) {}
          }
          if (movedEnough) {
            const rawDelta = axis === 'x' ? (currentX - startX) : (currentY - startY);
            const delta = axis === 'x' ? -rawDelta : rawDelta;
            if (delta > panelSize * 0.28) {
              liveCloseSummaryPanel();
            }
          }
          movedEnough = false;
        }
        head.addEventListener('pointerdown', onStart);
        document.addEventListener('pointermove', onMove);
        document.addEventListener('pointerup', onEnd);
        document.addEventListener('pointercancel', onEnd);
      })();

      // ---- İlk açılış bilgi balonu ----
      function hintAlreadyDismissed() {
        try { return localStorage.getItem(SUMMARY_HINT_SEEN_KEY) === '1'; } catch (e) { return false; }
      }
      function markHintDismissed() {
        try { localStorage.setItem(SUMMARY_HINT_SEEN_KEY, '1'); } catch (e) {}
      }
      let hintAutoHideTimeoutId = null;
      function showSummaryHint() {
        if (hintAlreadyDismissed()) return;
        const hint = document.getElementById('liveSummaryHint');
        if (!hint) return;
        hint.classList.add('show');
        if (hintAutoHideTimeoutId) clearTimeout(hintAutoHideTimeoutId);
        hintAutoHideTimeoutId = setTimeout(function () { hideSummaryHint(false); }, 5000);
      }
      function hideSummaryHint(persistDontShowChoice) {
        const hint = document.getElementById('liveSummaryHint');
        if (hintAutoHideTimeoutId) { clearTimeout(hintAutoHideTimeoutId); hintAutoHideTimeoutId = null; }
        if (hint) hint.classList.remove('show');
        if (persistDontShowChoice) markHintDismissed();
      }
      document.getElementById('liveSummaryHintCheckRow')?.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      document.getElementById('liveSummaryHintDontShow')?.addEventListener('change', function (e) {
        if (e.target.checked) markHintDismissed();
      });

      // ---- Yayın izleme ekranı açıldığında kurulum ----
      // liveResetChatPanelOnOpen içinden çağrılır (bkz. liveOpenWatch). Aynı
      // yayın için tekrar tekrar çağrılırsa (örn. sohbet panel resetleri)
      // gereksiz yeniden fetch/hint göstermeyi engellemek için basit bir
      // "bu oturumda zaten kuruldu" bayrağı kullanılıyor.
      window.liveInitSummaryPanel = function liveInitSummaryPanel() {
        const tab = document.getElementById('liveSummaryTab');
        if (!tab) return;
        const isLowPerfOrTv = document.documentElement.classList.contains('tv-device')
          || document.body.classList.contains('low-perf');
        if (isLowPerfOrTv) {
          tab.classList.remove('show');
          return;
        }
        tab.classList.add('show');
        const alreadyInited = liveSummaryInitedForStream === (typeof liveCurrentStream !== 'undefined' ? liveCurrentStream : null);
        fetchSummaryItems().then(function (items) {
          const countEl = document.getElementById('liveSummaryTabCount');
          if (countEl) {
            if (items && items.length) {
              countEl.textContent = String(items.length);
              countEl.style.display = 'flex';
            } else {
              countEl.style.display = 'none';
            }
          }
          if (!alreadyInited && items && items.length) {
            liveSummaryInitedForStream = (typeof liveCurrentStream !== 'undefined' ? liveCurrentStream : null);
            setTimeout(showSummaryHint, 700); // izleme ekranı animasyonu otursun diye kısa gecikme
          }
        }).catch(function () {
          const countEl = document.getElementById('liveSummaryTabCount');
          if (countEl) countEl.style.display = 'none';
        });
      };
    })();
  