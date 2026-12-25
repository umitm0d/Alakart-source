/* ================================================================
   KBEM YaHU – 360° DAİRESEL NAMAZ & KERAHAT ÇARKI (KART + TAM EKRAN)
   v41.08 | KBEM Yazılım — Bilal USLU
   ================================================================ */

(function() {
  'use strict';

  var currentSlide = 0;
  var touchStartX = 0;
  var touchEndX = 0;
  var touchStartY = 0;
  var touchEndY = 0;

  var PRAYER_TR_NAMES = {
    Fajr: 'İmsak',
    Sunrise: 'Güneş',
    Dhuhr: 'Öğle',
    Asr: 'İkindi',
    Maghrib: 'Akşam',
    Isha: 'Yatsı'
  };

  function getSvgWheelTemplate(isFs) {
    var prefix = isFs ? 'fs_' : '';
    return `
      <svg class="${isFs ? 'kadran-fs-svg' : 'kadran-360-svg'}" viewBox="0 0 400 400" id="${prefix}kadran360Svg">
        <defs>
          <linearGradient id="${prefix}goldBezelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#EAB308" />
            <stop offset="35%" stop-color="#CA8A04" />
            <stop offset="70%" stop-color="#FDE047" />
            <stop offset="100%" stop-color="#A16207" />
          </linearGradient>

          <linearGradient id="${prefix}cadranTealGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0E5A4C" />
            <stop offset="100%" stop-color="#06322A" />
          </linearGradient>

          <linearGradient id="${prefix}cadranTealActiveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#10B981" />
            <stop offset="100%" stop-color="#047857" />
          </linearGradient>

          <linearGradient id="${prefix}cadranCrimsonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#B91C1C" />
            <stop offset="50%" stop-color="#991B1B" />
            <stop offset="100%" stop-color="#7F1D1D" />
          </linearGradient>

          <linearGradient id="${prefix}cadranCrimsonActiveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#EF4444" />
            <stop offset="50%" stop-color="#DC2626" />
            <stop offset="100%" stop-color="#991B1B" />
          </linearGradient>

          <linearGradient id="${prefix}cadranNightGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#0F353C" />
            <stop offset="100%" stop-color="#071B20" />
          </linearGradient>

          <linearGradient id="${prefix}goldPointerGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#FEF08A" />
            <stop offset="50%" stop-color="#EAB308" />
            <stop offset="100%" stop-color="#A16207" />
          </linearGradient>

          <filter id="${prefix}goldGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
          <filter id="${prefix}redGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="4" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <!-- Dış Altın Bezel Çerçeve -->
        <circle cx="200" cy="200" r="196" fill="#04120F" stroke="url(#${prefix}goldBezelGrad)" stroke-width="3.5" />
        <circle cx="200" cy="200" r="192" fill="none" stroke="rgba(212, 168, 67, 0.4)" stroke-width="1" stroke-dasharray="2 3" />

        <!-- Dinamik 360 Dairesel Sektör Dilimleri -->
        <g id="${prefix}kadran360Sectors" class="kadran-sectors-layer"></g>

        <!-- Merkez Göbek Diski -->
        <circle cx="200" cy="200" r="124" fill="#031511" stroke="url(#${prefix}goldBezelGrad)" stroke-width="2.5" />
        <circle cx="200" cy="200" r="118" fill="none" stroke="rgba(212, 168, 67, 0.35)" stroke-width="1" />
        <circle cx="200" cy="200" r="114" fill="none" stroke="rgba(212, 168, 67, 0.2)" stroke-width="1" stroke-dasharray="3 3" />

        <!-- Merkez Bilgi Metinleri -->
        <g class="kadran-hub-content">
          <text x="200" y="125" text-anchor="middle" class="hub-next-title" id="${prefix}k360NextTitle">VAKTİN ÇIKMASINA</text>
          <text x="200" y="162" text-anchor="middle" class="hub-countdown-digits" id="${prefix}k360Countdown">--:--:--</text>

          <g id="${prefix}k360ActiveCapsuleGroup">
            <rect x="108" y="184" width="184" height="92" rx="46" class="hub-capsule-bg" id="${prefix}k360CapsuleBg" />
            <text x="200" y="206" text-anchor="middle" class="hub-capsule-sub" id="${prefix}k360SubText">Şu An</text>
            <text x="200" y="232" text-anchor="middle" class="hub-capsule-name" id="${prefix}k360ActiveName">YÜKLENİYOR</text>
            <text x="200" y="250" text-anchor="middle" class="hub-capsule-loc" id="${prefix}k360LocText">Namaz Vakti</text>
            <text x="200" y="265" text-anchor="middle" class="hub-capsule-range" id="${prefix}k360RangeText">--:-- - --:--</text>
          </g>
        </g>

        <!-- Dinamik Altın Gösterge İbresi (Aktif Sektörü Çift Taraflı Taçlandıran Lüks Bezel Nişangahı) -->
        <g id="${prefix}kadran360Pointer" class="kadran-pointer-layer" pointer-events="none">
          <!-- Dış Bezel Nişangahı: Dış altın çerçeveden aktif sektöre içeri doğru bakar (yazıyı örtmez) -->
          <polygon points="190,2 210,2 200,16" fill="url(#${prefix}goldPointerGrad)" stroke="#FFFDE7" stroke-width="1.4" filter="url(#${prefix}goldGlow)" />
          <circle cx="200" cy="5" r="2.8" fill="#FEF08A" filter="url(#${prefix}goldGlow)" />
          
          <!-- İç Göbek Nişangahı: Göbek halkasından aktif sektöre dışarı doğru bakar -->
          <polygon points="193,79 207,79 200,68" fill="url(#${prefix}goldPointerGrad)" stroke="#FFFDE7" stroke-width="1.2" filter="url(#${prefix}goldGlow)" />
          <circle cx="200" cy="76" r="2" fill="#FEF08A" />
        </g>
      </svg>
    `;
  }

  var KADRAN_SLIDE_HTML = `
    <div class="kadran-container-card" id="yahuKadranCard" onclick="openKadranFullscreen()" title="Tam ekran büyütmek için dokunun">
      <div class="kadran-wheel-wrapper">
        ${getSvgWheelTemplate(false)}
      </div>
      <div class="kadran-zoom-hint">
        <span>🔍</span> <span>Tam Ekran Büyüt</span>
      </div>
    </div>
  `;

  // Tam Ekran Modal HTML'i
  function ensureFullscreenModalInDom() {
    if (document.getElementById('kadranFullscreenOverlay')) return;

    var overlay = document.createElement('div');
    overlay.id = 'kadranFullscreenOverlay';
    overlay.className = 'kadran-fullscreen-overlay';
    overlay.innerHTML = `
      <div class="kadran-fs-topbar">
        <div class="kadran-fs-title">
          <span>🕌</span> <span>Namaz &amp; Kerahat Çarkı</span>
        </div>
        <button type="button" class="kadran-fs-close-btn" onclick="closeKadranFullscreen()" title="Kapat">✕</button>
      </div>

      <div class="kadran-fs-body">
        ${getSvgWheelTemplate(true)}
      </div>

      <div class="kadran-fs-footer">
        <span>KBEM YaHU • Namaz &amp; Kerahat Döngüsü</span>
      </div>
    `;

    document.body.appendChild(overlay);

    overlay.addEventListener('click', function(e) {
      if (e.target === overlay || e.target.classList.contains('kadran-fs-body')) {
        closeKadranFullscreen();
      }
    });
  }

  var fsHistoryPushed = false;

  window.openKadranFullscreen = function() {
    ensureFullscreenModalInDom();
    var overlay = document.getElementById('kadranFullscreenOverlay');
    if (overlay) {
      overlay.classList.add('active');
      if (!fsHistoryPushed) {
        try {
          history.pushState({ modal: 'kadranFs' }, '');
          fsHistoryPushed = true;
        } catch(e) {}
      }
      updateKadranLive();
    }
  };

  window.closeKadranFullscreen = function(isPopState) {
    var overlay = document.getElementById('kadranFullscreenOverlay');
    if (overlay) {
      overlay.classList.remove('active');
    }
    if (!isPopState && fsHistoryPushed) {
      try {
        fsHistoryPushed = false;
        if (history.state && history.state.modal === 'kadranFs') {
          history.back();
        }
      } catch(e) {}
    }
    fsHistoryPushed = false;
  };

  window.addEventListener('popstate', function(e) {
    var overlay = document.getElementById('kadranFullscreenOverlay');
    if (overlay && overlay.classList.contains('active')) {
      closeKadranFullscreen(true);
    }
  });

  function timeToMinutes(tStr) {
    if (!tStr) return 0;
    var clean = String(tStr).replace(/[^0-9:]/g, '').trim();
    var parts = clean.split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1] || 0, 10);
  }

  function minutesToTime(mins) {
    mins = (Math.floor(mins) + 1440) % 1440;
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  function polarToCartesian(cx, cy, r, angleInDegrees) {
    var angleInRadians = (angleInDegrees - 90) * Math.PI / 180.0;
    return {
      x: cx + (r * Math.cos(angleInRadians)),
      y: cy + (r * Math.sin(angleInRadians))
    };
  }

  // Dairesel Halka Dilimi (Donut Wedge) Üretici
  function describeDonutSegment(cx, cy, rIn, rOut, startAngle, endAngle, gapDegrees) {
    if (gapDegrees) {
      startAngle += gapDegrees / 2;
      endAngle -= gapDegrees / 2;
    }
    if (endAngle <= startAngle) endAngle = startAngle + 0.1;

    var pOutStart = polarToCartesian(cx, cy, rOut, startAngle);
    var pOutEnd = polarToCartesian(cx, cy, rOut, endAngle);
    var pInEnd = polarToCartesian(cx, cy, rIn, endAngle);
    var pInStart = polarToCartesian(cx, cy, rIn, startAngle);

    var largeArcFlag = (endAngle - startAngle) > 180 ? 1 : 0;

    return [
      "M", pOutStart.x, pOutStart.y,
      "A", rOut, rOut, 0, largeArcFlag, 1, pOutEnd.x, pOutEnd.y,
      "L", pInEnd.x, pInEnd.y,
      "A", rIn, rIn, 0, largeArcFlag, 0, pInStart.x, pInStart.y,
      "Z"
    ].join(" ");
  }

  // Prayer Widget içine Carousel Entegrasyonu
  window.initPrayerKadran = function() {
    ensureFullscreenModalInDom();

    var targets = [
      document.getElementById('prayerWidget'),
      document.querySelector('.premium-prayer-widget'),
      document.querySelector('#basitDashboard .basit-hero-card'),
      document.querySelector('#salahcircleDashboard .sc-hero-card')
    ];

    targets.forEach(function(cardElement) {
      if (cardElement && !cardElement.querySelector('.pw-carousel-track')) {
        buildCarouselInside(cardElement);
      }
    });

    updateKadranLive();
  };

  function buildCarouselInside(cardElement) {
    var children = Array.from(cardElement.childNodes);

    var wrapper = document.createElement('div');
    wrapper.className = 'pw-carousel-wrapper';

    var track = document.createElement('div');
    track.className = 'pw-carousel-track';

    var slide1 = document.createElement('div');
    slide1.className = 'pw-carousel-slide';

    children.forEach(function(ch) {
      slide1.appendChild(ch);
    });

    var slide2 = document.createElement('div');
    slide2.className = 'pw-carousel-slide';
    slide2.innerHTML = KADRAN_SLIDE_HTML;

    track.appendChild(slide1);
    track.appendChild(slide2);
    wrapper.appendChild(track);
    cardElement.appendChild(wrapper);

    // Alt Sayfalama Noktaları (Dots)
    var dots = document.createElement('div');
    dots.className = 'pw-carousel-dots';
    dots.innerHTML = `
      <div class="pw-carousel-dot active" onclick="switchVakitSlide(0)"></div>
      <div class="pw-carousel-dot" onclick="switchVakitSlide(1)"></div>
    `;
    cardElement.appendChild(dots);

    // Dokunmatik Swipe Olayları
    cardElement.addEventListener('touchstart', function(e) {
      touchStartX = e.changedTouches[0].screenX;
      touchStartY = e.changedTouches[0].screenY;
    }, { passive: true });

    cardElement.addEventListener('touchend', function(e) {
      touchEndX = e.changedTouches[0].screenX;
      touchEndY = e.changedTouches[0].screenY;
      var diffX = touchStartX - touchEndX;
      var diffY = touchStartY - touchEndY;
      
      if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY)) {
        if (diffX > 0) {
          switchVakitSlide(1);
        } else {
          switchVakitSlide(0);
        }
      }
    }, { passive: true });
  }

  window.switchVakitSlide = function(index) {
    currentSlide = index;
    var tracks = document.querySelectorAll('.pw-carousel-track');
    var dotContainers = document.querySelectorAll('.pw-carousel-dots');

    tracks.forEach(function(tr) {
      tr.style.transform = 'translateX(-' + (index * 50) + '%)';
    });

    dotContainers.forEach(function(dc) {
      var dots = dc.querySelectorAll('.pw-carousel-dot');
      dots.forEach(function(dot, i) {
        if (i === index) dot.classList.add('active');
        else dot.classList.remove('active');
      });
    });

    if (index === 1) {
      updateKadranLive();
    }
  };

  // Vakitleri Çözümleme Yardımcısı
  function resolvePrayerTimes(state) {
    if (state && state.times && state.times.Fajr) {
      return state.times;
    }
    if (typeof todayTimes !== 'undefined' && todayTimes && todayTimes.Fajr) {
      return todayTimes;
    }
    if (window.todayTimes && window.todayTimes.Fajr) {
      return window.todayTimes;
    }
    if (window.dailyPrayerTimes && window.dailyPrayerTimes.Fajr) {
      return window.dailyPrayerTimes;
    }

    try {
      var cached = localStorage.getItem('kbem_today_times') || localStorage.getItem('cachedPrayerTimes');
      if (cached) {
        var parsed = JSON.parse(cached);
        if (parsed && (parsed.Fajr || parsed.imsak)) {
          return {
            Fajr: parsed.Fajr || parsed.imsak,
            Sunrise: parsed.Sunrise || parsed.gunes,
            Dhuhr: parsed.Dhuhr || parsed.ogle,
            Asr: parsed.Asr || parsed.ikindi,
            Maghrib: parsed.Maghrib || parsed.aksam,
            Isha: parsed.Isha || parsed.yatsi
          };
        }
      }
    } catch(e) {}

    // DOM'dan oku
    var times = {};
    var domIds = {
      Fajr: ['#basitTime_imsak', '#scTime_imsak', '#pt_imsak', '#wpg-Fajr .wpg-time', '#card-Fajr .prayer-time', '.pt-time-fajr', '#todayFajr'],
      Sunrise: ['#basitTime_gunes', '#scTime_gunes', '#pt_gunes', '#wpg-Sunrise .wpg-time', '#card-Sunrise .prayer-time', '.pt-time-sunrise', '#todaySunrise'],
      Dhuhr: ['#basitTime_ogle', '#scTime_ogle', '#pt_ogle', '#wpg-Dhuhr .wpg-time', '#card-Dhuhr .prayer-time', '.pt-time-dhuhr', '#todayDhuhr'],
      Asr: ['#basitTime_ikindi', '#scTime_ikindi', '#pt_ikindi', '#wpg-Asr .wpg-time', '#card-Asr .prayer-time', '.pt-time-asr', '#todayAsr'],
      Maghrib: ['#basitTime_aksam', '#scTime_aksam', '#pt_aksam', '#wpg-Maghrib .wpg-time', '#card-Maghrib .prayer-time', '.pt-time-maghrib', '#todayMaghrib'],
      Isha: ['#basitTime_yatsi', '#scTime_yatsi', '#pt_yatsi', '#wpg-Isha .wpg-time', '#card-Isha .prayer-time', '.pt-time-isha', '#todayIsha']
    };

    var foundCount = 0;
    Object.keys(domIds).forEach(function(k) {
      var selectors = domIds[k];
      for (var i = 0; i < selectors.length; i++) {
        var el = document.querySelector(selectors[i]);
        if (el && el.textContent.trim() && el.textContent.trim() !== '--:--') {
          times[k] = el.textContent.trim();
          foundCount++;
          break;
        }
      }
    });

    return foundCount >= 4 ? times : null;
  }

  function getCityName() {
    var locEl = document.querySelector('.dh-name') || document.getElementById('locationCity') || document.getElementById('currentLocationTitle') || document.getElementById('scLocName') || document.getElementById('basitLocName');
    if (locEl && locEl.textContent.trim()) {
      return locEl.textContent.trim().replace(/^📍\s*/, '').replace(/\s*▾$/, '');
    }
    return 'Mardin, Midyat';
  }

  // 360 Dairesel Çarkı Canlı Güncelleme & Çizim (Hem kart hem tam ekran modal)
  window.updateKadranLive = function(state) {
    var pTimes = resolvePrayerTimes(state);
    if (!pTimes || !pTimes.Fajr) return;

    var fajrM = timeToMinutes(pTimes.Fajr);
    var sunM = timeToMinutes(pTimes.Sunrise);
    var dhuM = timeToMinutes(pTimes.Dhuhr);
    var asrM = timeToMinutes(pTimes.Asr);
    var magM = timeToMinutes(pTimes.Maghrib);
    var ishaM = timeToMinutes(pTimes.Isha);

    var now = new Date();
    var nowM = now.getHours() * 60 + now.getMinutes() + (now.getSeconds() / 60);

    // 3 Kerahat Dilimi
    var k1Start = sunM;
    var k1End = sunM + 45;

    var k2Start = dhuM - 45;
    var k2End = dhuM;

    var k3Start = magM - 45;
    var k3End = magM;

    // 9 Sektör Tanımı
    var sectors = [
      {
        id: 'imsak',
        name: 'İMSAK',
        sub: '',
        type: 'prayer',
        startM: fajrM,
        endM: sunM,
        timeText: minutesToTime(fajrM) + '-' + minutesToTime(sunM),
        active: (nowM >= fajrM && nowM < sunM)
      },
      {
        id: 'k1',
        name: 'KERAHAT',
        sub: '(Gündoğumu)',
        type: 'kerahat',
        startM: k1Start,
        endM: k1End,
        timeText: minutesToTime(k1Start) + '-' + minutesToTime(k1End),
        active: (nowM >= k1Start && nowM <= k1End)
      },
      {
        id: 'gunes',
        name: 'GÜNEŞ',
        sub: '(Kuşluk)',
        type: 'prayer',
        startM: k1End,
        endM: k2Start,
        timeText: minutesToTime(k1End) + '-' + minutesToTime(k2Start),
        active: (nowM > k1End && nowM < k2Start)
      },
      {
        id: 'k2',
        name: 'KERAHAT',
        sub: '(Zeval/İstivâ)',
        type: 'kerahat',
        startM: k2Start,
        endM: k2End,
        timeText: minutesToTime(k2Start) + '-' + minutesToTime(k2End),
        active: (nowM >= k2Start && nowM <= k2End)
      },
      {
        id: 'dhuhr',
        name: 'ÖĞLE',
        sub: '',
        type: 'prayer',
        startM: dhuM,
        endM: asrM,
        timeText: minutesToTime(dhuM) + '-' + minutesToTime(asrM),
        active: (nowM > dhuM && nowM < asrM)
      },
      {
        id: 'asr',
        name: 'İKİNDİ',
        sub: '',
        type: 'prayer',
        startM: asrM,
        endM: k3Start,
        timeText: minutesToTime(asrM) + '-' + minutesToTime(k3Start),
        active: (nowM >= asrM && nowM < k3Start)
      },
      {
        id: 'k3',
        name: 'KERAHAT',
        sub: '(Batış/Gurub)',
        type: 'kerahat',
        startM: k3Start,
        endM: k3End,
        timeText: minutesToTime(k3Start) + '-' + minutesToTime(k3End),
        active: (nowM >= k3Start && nowM <= k3End)
      },
      {
        id: 'maghrib',
        name: 'AKŞAM',
        sub: '',
        type: 'prayer',
        startM: magM,
        endM: ishaM,
        timeText: minutesToTime(magM) + '-' + minutesToTime(ishaM),
        active: (nowM > magM && nowM < ishaM)
      },
      {
        id: 'isha',
        name: 'YATSI',
        sub: '',
        type: 'night',
        startM: ishaM,
        endM: fajrM,
        timeText: minutesToTime(ishaM) + '-' + minutesToTime(fajrM),
        active: (nowM >= ishaM || nowM < fajrM)
      }
    ];

    var numSectors = sectors.length;
    var sectorAngleSpan = 360 / numSectors;
    var baseStartAngle = -90 - (sectorAngleSpan / 2);

    var isKerahatActive = false;
    var activeSector = sectors[0];
    var activeSectorIndex = 0;

    sectors.forEach(function(sec, idx) {
      if (sec.active) {
        activeSector = sec;
        activeSectorIndex = idx;
        if (sec.type === 'kerahat') isKerahatActive = true;
      }
    });

    function generateSectorsHtml(prefix) {
      var sectorsHtml = '';
      var rIn = 126;
      var rOut = 192;
      var rMid = 159;

      sectors.forEach(function(sec, idx) {
        var a1 = (baseStartAngle + idx * sectorAngleSpan + 360) % 360;
        var a2 = a1 + sectorAngleSpan;
        var midA = a1 + (sectorAngleSpan / 2);

        var pathD = describeDonutSegment(200, 200, rIn, rOut, a1, a2, 2.2);

        var fillGrad = `url(#${prefix}cadranTealGrad)`;
        var strokeColor = '#CA8A04';
        var strokeW = 1.5;
        var filterStyle = '';

        if (sec.type === 'kerahat') {
          fillGrad = sec.active ? `url(#${prefix}cadranCrimsonActiveGrad)` : `url(#${prefix}cadranCrimsonGrad)`;
          strokeColor = sec.active ? '#FDE047' : '#EAB308';
          strokeW = sec.active ? 2.5 : 1.8;
          if (sec.active) filterStyle = `filter="url(#${prefix}redGlow)"`;
        } else if (sec.type === 'night') {
          fillGrad = sec.active ? `url(#${prefix}cadranTealActiveGrad)` : `url(#${prefix}cadranNightGrad)`;
          strokeColor = sec.active ? '#FDE047' : '#CA8A04';
          if (sec.active) filterStyle = `filter="url(#${prefix}goldGlow)"`;
        } else {
          fillGrad = sec.active ? `url(#${prefix}cadranTealActiveGrad)` : `url(#${prefix}cadranTealGrad)`;
          strokeColor = sec.active ? '#FDE047' : '#CA8A04';
          if (sec.active) filterStyle = `filter="url(#${prefix}goldGlow)"`;
        }

        var midPt = polarToCartesian(200, 200, rMid, midA);
        var textAngle = midA;
        if (midA > 90 && midA < 270) {
          textAngle += 180;
        }

        var nameColor = sec.active ? '#FFFFFF' : (sec.type === 'kerahat' ? '#FEF08A' : '#FFFFFF');
        var subColor = sec.type === 'kerahat' ? '#FDE047' : '#A7F3D0';
        var timeColor = '#CBD5E1';

        var subTspan = sec.sub ? `<tspan x="0" dy="10.5" font-size="8.5" font-weight="700" fill="${subColor}">${sec.sub}</tspan>` : '';
        var timeDy = sec.sub ? '10.5' : '11.5';

        sectorsHtml += `
          <g class="cadran-sector-group ${sec.active ? 'is-active-sector' : ''}">
            <path d="${pathD}" fill="${fillGrad}" stroke="${strokeColor}" stroke-width="${strokeW}" ${filterStyle} class="cadran-sector-path" />
            <g transform="translate(${midPt.x}, ${midPt.y}) rotate(${textAngle - 90})">
              <text text-anchor="middle" dominant-baseline="central">
                <tspan x="0" dy="${sec.sub ? '-10' : '-5'}" font-size="10.5" font-weight="900" fill="${nameColor}" letter-spacing="0.4">${sec.name}</tspan>
                ${subTspan}
                <tspan x="0" dy="${timeDy}" font-size="8" font-weight="700" fill="${timeColor}">${sec.timeText}</tspan>
              </text>
            </g>
          </g>
        `;
      });
      return sectorsHtml;
    }

    // Merkez Sayaç ve Geri Sayım Hesaplaması
    var cdVal = '';
    var nextTitle = 'VAKTİN ÇIKMASINA';

    if (isKerahatActive) {
      var kEndM = (nowM >= k1Start && nowM <= k1End) ? k1End : ((nowM >= k2Start && nowM <= k2End) ? k2End : k3End);
      var remSec = Math.max(0, Math.floor((kEndM - nowM) * 60));
      var kh = Math.floor(remSec / 3600);
      var km = Math.floor((remSec % 3600) / 60);
      var ks = remSec % 60;
      cdVal = (kh > 0 ? (String(kh).padStart(2, '0') + ':') : '') + String(km).padStart(2, '0') + ':' + String(ks).padStart(2, '0');
      nextTitle = 'KERAHAT BİTİŞİNE KALAN';
    } else {
      if (state && typeof state.diff === 'number') {
        var totalSec = Math.floor(state.diff / 1000);
        var h = Math.floor(totalSec / 3600);
        var m = Math.floor((totalSec % 3600) / 60);
        var s = totalSec % 60;
        cdVal = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
      } else {
        cdVal = document.getElementById('countdownValue')?.textContent?.trim() || 
                document.getElementById('basitCountdown')?.textContent?.trim() ||
                document.getElementById('scCenterCountdown')?.textContent?.trim();
      }
      nextTitle = 'VAKTİN ÇIKMASINA';
    }

    if (!cdVal || cdVal === '--:--:--') cdVal = '00:00:00';

    var cityName = getCityName();
    var curDisplayName = activeSector.name + (activeSector.sub ? ' ' + activeSector.sub : '');

    // Sayfadaki TÜM Kadran SVG elementlerini güncelle
    var allSvgs = document.querySelectorAll('.kadran-360-svg, .kadran-fs-svg');
    allSvgs.forEach(function(svg) {
      var isFs = svg.classList.contains('kadran-fs-svg');
      var prefix = isFs ? 'fs_' : '';

      var sectorsLayer = svg.querySelector('.kadran-sectors-layer') || svg.querySelector('#' + prefix + 'kadran360Sectors');
      if (sectorsLayer) {
        sectorsLayer.innerHTML = generateSectorsHtml(prefix);
      }

      var pointerLayer = svg.querySelector('.kadran-pointer-layer') || svg.querySelector('#' + prefix + 'kadran360Pointer');
      if (pointerLayer) {
        var pointerMidA = ((baseStartAngle + activeSectorIndex * sectorAngleSpan + (sectorAngleSpan / 2)) % 360 + 360) % 360;
        pointerLayer.setAttribute('transform', 'rotate(' + pointerMidA + ' 200 200)');
      }

      var elNextTitle = svg.querySelector('.hub-next-title') || svg.querySelector('#' + prefix + 'k360NextTitle');
      if (elNextTitle) {
        elNextTitle.textContent = nextTitle;
        elNextTitle.style.fill = isKerahatActive ? '#EF4444' : '#D4A843';
      }

      var elCd = svg.querySelector('.hub-countdown-digits') || svg.querySelector('#' + prefix + 'k360Countdown');
      if (elCd) {
        elCd.textContent = cdVal;
        elCd.style.fill = isKerahatActive ? '#F87171' : '#FFFDF7';
      }

      var elName = svg.querySelector('.hub-capsule-name') || svg.querySelector('#' + prefix + 'k360ActiveName');
      if (elName) {
        elName.textContent = curDisplayName;
        elName.style.fill = isKerahatActive ? '#FCA5A5' : '#FDE047';
      }

      var elSub = svg.querySelector('.hub-capsule-sub') || svg.querySelector('#' + prefix + 'k360SubText');
      if (elSub) {
        elSub.textContent = isKerahatActive ? '⚠️ DİKKAT' : 'Şu An';
        elSub.style.fill = isKerahatActive ? '#F87171' : '#A7F3D0';
      }

      var elLoc = svg.querySelector('.hub-capsule-loc') || svg.querySelector('#' + prefix + 'k360LocText');
      if (elLoc) {
        elLoc.textContent = (isKerahatActive ? 'Kerahat Vakti • ' : 'Namaz Vakti • ') + cityName;
      }

      var elRange = svg.querySelector('.hub-capsule-range') || svg.querySelector('#' + prefix + 'k360RangeText');
      if (elRange) {
        elRange.textContent = activeSector.timeText;
      }

      var elBg = svg.querySelector('.hub-capsule-bg') || svg.querySelector('#' + prefix + 'k360CapsuleBg');
      if (elBg) {
        if (isKerahatActive) {
          elBg.style.fill = 'rgba(185, 28, 28, 0.85)';
          elBg.style.stroke = '#EF4444';
        } else {
          elBg.style.fill = 'rgba(6, 50, 42, 0.85)';
          elBg.style.stroke = '#10B981';
        }
      }
    });
  };

  // Canlı Saniyelik Saat Döngüsü
  setInterval(function() {
    updateKadranLive();
  }, 1000);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.initPrayerKadran);
  } else {
    setTimeout(window.initPrayerKadran, 350);
  }

})();
