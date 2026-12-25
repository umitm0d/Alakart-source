/* ================================================================
   KBEM YaHU – KUM ZÜMRÜTÜ TEMA MANTIĞI
   v40.72 | KBEM Yazılım
   ================================================================ */

(function() {
  'use strict';

  var SC_TRACKER_KEY_PREFIX = 'sc_namaz_tracker_';
  var SC_STREAK_KEY = 'sc_namaz_streak';
  var lastKnownDayKey = '';

  // Namaz anahtarları
  var salahList = ['sabah', 'ogle', 'ikindi', 'aksam', 'yatsi'];

  // Bugünün tarih dizesi (YYYY-MM-DD)
  function getTodayKey() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  // Namaz takip verisini yükle
  window.getSalahTrackerState = function() {
    var key = SC_TRACKER_KEY_PREFIX + getTodayKey();
    try {
      var data = JSON.parse(localStorage.getItem(key));
      if (data && typeof data === 'object') return data;
    } catch(e) {}
    // Varsayılan: Yeni günde kesinlikle tüm vakitler işaretlenmemiş başlar
    return { sabah: false, ogle: false, ikindi: false, aksam: false, yatsi: false };
  };

  // Namaz takip durumunu kaydet
  window.saveSalahTrackerState = function(state) {
    var key = SC_TRACKER_KEY_PREFIX + getTodayKey();
    localStorage.setItem(key, JSON.stringify(state));
    updateStreak();
    renderSalahTrackerUI();
  };

  // Vakit butonuna basıldığında toggle yap
  window.toggleSalahCheck = function(vakit) {
    var state = getSalahTrackerState();
    state[vakit] = !state[vakit];
    saveSalahTrackerState(state);
    if (navigator.vibrate) {
      try { navigator.vibrate(state[vakit] ? 40 : 20); } catch(e) {}
    }
  };

  // Seri (Streak) Gerçek Tarihsel Hesaplama
  function updateStreak() {
    var streak = 0;
    
    // Bugünün durumunu kontrol et (5/5 ise bugünü de seriye dahil et)
    var todayState = getSalahTrackerState();
    var todayFull = salahList.every(function(k) { return !!todayState[k]; });
    if (todayFull) {
      streak++;
    }

    // Dünden başlayarak geriye doğru kesintisiz 5/5 kılınan günleri say
    var checkDate = new Date();
    checkDate.setDate(checkDate.getDate() - 1);

    for (var i = 0; i < 365; i++) {
      var y = checkDate.getFullYear();
      var m = String(checkDate.getMonth() + 1).padStart(2, '0');
      var day = String(checkDate.getDate()).padStart(2, '0');
      var key = SC_TRACKER_KEY_PREFIX + y + '-' + m + '-' + day;
      var dayData = null;
      try {
        dayData = JSON.parse(localStorage.getItem(key));
      } catch(e) {}

      if (dayData && typeof dayData === 'object') {
        var isAllChecked = salahList.every(function(k) { return !!dayData[k]; });
        if (isAllChecked) {
          streak++;
          checkDate.setDate(checkDate.getDate() - 1);
        } else {
          break;
        }
      } else {
        break;
      }
    }

    localStorage.setItem(SC_STREAK_KEY, String(streak));
    return streak;
  }

  // Namaz takip UI güncelle
  function renderSalahTrackerUI() {
    var today = getTodayKey();
    lastKnownDayKey = today;
    var state = getSalahTrackerState();
    var count = 0;
    salahList.forEach(function(vakit) {
      var isChecked = !!state[vakit];
      if (isChecked) count++;
      var btn = document.querySelector('.sc-pill-btn[data-vakit="' + vakit + '"]');
      if (btn) {
        if (isChecked) {
          btn.classList.add('is-checked');
          var chk = btn.querySelector('.sc-pill-check');
          if (chk) chk.textContent = '✓';
        } else {
          btn.classList.remove('is-checked');
          var chk = btn.querySelector('.sc-pill-check');
          if (chk) chk.textContent = '○';
        }
      }
    });

    var countEl = document.getElementById('scTrackerCount');
    if (countEl) countEl.textContent = count + '/5';

    var streakCount = updateStreak();
    var streakEl = document.getElementById('scStreakBadge');
    if (streakEl) {
      streakEl.textContent = window.i18n ? i18n.t('sc_tracker_streak', {count: streakCount}) : ('🔥 ' + streakCount + ' gün seri');
    }
  }

  // Kum Zümrütü Kadran, Tarih ve Vakit Bilgilerini Güncelle
  window.updateSalahCircleDashboard = function(state) {
    if (!document.body.classList.contains('tema-salahcircle')) return;

    // Gün değişimi kontrolü (gece yarısı veya ertesi gün açılışında anında sıfırla)
    var currentDay = getTodayKey();
    if (lastKnownDayKey && currentDay !== lastKnownDayKey) {
      lastKnownDayKey = currentDay;
      renderSalahTrackerUI();
    }

    var now = new Date();
    var hours = String(now.getHours()).padStart(2, '0');
    var minutes = String(now.getMinutes()).padStart(2, '0');
    var currentLang = window.i18n ? i18n.getCurrentLanguage() : 'tr';
    var dateLocale = currentLang === 'ar' ? 'ar-SA' : (currentLang === 'en' ? 'en-US' : 'tr-TR');

    // 1. Üst Bilgi Barı: Lokasyon & Tarihler
    var locEl = document.getElementById('scLocName');
    if (locEl) {
      var city = '';
      var district = '';
      if (window.AndroidWidget && typeof window.AndroidWidget.getSetting === 'function') {
        try {
          city = window.AndroidWidget.getSetting('kbemCity') || window.AndroidWidget.getSetting('yahu_selected_city') || '';
          district = window.AndroidWidget.getSetting('kbemDist') || window.AndroidWidget.getSetting('yahu_selected_district') || '';
        } catch(e) {}
      }
      if (!city) city = localStorage.getItem('kbemCity') || localStorage.getItem('yahu_selected_city') || '';
      if (!district) district = localStorage.getItem('kbemDist') || localStorage.getItem('yahu_selected_district') || '';

      if (district && city && district !== city) {
        locEl.textContent = district + ', ' + city;
      } else if (city) {
        locEl.textContent = city;
      } else if (district) {
        locEl.textContent = district;
      } else {
        var ptCityEl = document.getElementById('ptCity');
        if (ptCityEl && ptCityEl.textContent.trim()) {
          locEl.textContent = ptCityEl.textContent.trim();
        } else {
          locEl.textContent = 'Midyat, Mardin';
        }
      }
    }

    var gregEl = document.getElementById('scGregorianDate');
    if (gregEl) {
      try {
        gregEl.textContent = now.toLocaleDateString(dateLocale, {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          weekday: 'long'
        });
      } catch(e) {
        gregEl.textContent = now.toDateString();
      }
    }

    var hijriEl = document.getElementById('scHijriDate');
    if (hijriEl) {
      var ptDate = document.getElementById('ptDate')?.textContent || '';
      var dateParts = ptDate.split('/');
      var hijriText = (dateParts[0] || '').trim();
      if (hijriText) {
        hijriEl.textContent = hijriText;
      }
    }

    // 2. Merkez Saat & Başlık
    var centerClock = document.getElementById('scCenterClock');
    if (centerClock) centerClock.textContent = hours + ':' + minutes;

    var brandH1 = document.querySelector('.header-brand h1');
    if (brandH1) brandH1.textContent = 'KBEM YaHU';

    // 3. Vakit Saatlerini ve İsimlerini Doldur
    var prayerNameMap = {
      imsak: window.i18n ? i18n.t('fajr') : 'İmsak',
      gunes: window.i18n ? i18n.t('sunrise') : 'Güneş',
      ogle: window.i18n ? i18n.t('dhuhr') : 'Öğle',
      ikindi: window.i18n ? i18n.t('asr') : 'İkindi',
      aksam: window.i18n ? i18n.t('maghrib') : 'Akşam',
      yatsi: window.i18n ? i18n.t('isha') : 'Yatsı'
    };

    document.querySelectorAll('.sc-prayer-row').forEach(function(row) {
      var v = row.getAttribute('data-vakit');
      var nameEl = row.querySelector('.sc-row-name');
      if (nameEl && prayerNameMap[v]) {
        nameEl.textContent = prayerNameMap[v];
      }
    });

    if (typeof todayTimes !== 'undefined' && todayTimes) {
      var keys = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      var idMap = { Fajr: 'imsak', Sunrise: 'gunes', Dhuhr: 'ogle', Asr: 'ikindi', Maghrib: 'aksam', Isha: 'yatsi' };

      keys.forEach(function(k) {
        var el = document.getElementById('scTime_' + idMap[k]);
        if (el && todayTimes[k]) {
          el.textContent = String(todayTimes[k]).split(' ')[0];
        }
      });
    }

    // 4. Aktif Satır Vurgusu & Çember Yay İlerlemesi
    if (state && state.activeKey) {
      var idMap = { Fajr: 'imsak', Sunrise: 'gunes', Dhuhr: 'ogle', Asr: 'ikindi', Maghrib: 'aksam', Isha: 'yatsi' };
      var activeId = idMap[state.activeKey] || 'ogle';

      document.querySelectorAll('.sc-prayer-row').forEach(function(row) {
        row.classList.remove('is-active');
      });
      var activeRow = document.querySelector('.sc-prayer-row[data-vakit="' + activeId + '"]');
      if (activeRow) activeRow.classList.add('is-active');

      // Vakit adı & Kalan dk
      var periodNames = {
        Fajr: window.i18n ? i18n.t('sc_period_fajr') : 'İMSAK',
        Sunrise: window.i18n ? i18n.t('sc_period_sunrise') : 'KUŞLUK',
        Dhuhr: window.i18n ? i18n.t('sc_period_dhuhr') : 'ÖĞLE',
        Asr: window.i18n ? i18n.t('sc_period_asr') : 'İKİNDİ',
        Maghrib: window.i18n ? i18n.t('sc_period_maghrib') : 'AKŞAM',
        Isha: window.i18n ? i18n.t('sc_period_isha') : 'YATSI'
      };
      var periodEl = document.getElementById('scCenterPeriod');
      if (periodEl) periodEl.textContent = periodNames[state.activeKey] || (window.i18n ? i18n.t('prayer_entered') : 'VAKİT');

      var totalMin = Math.max(0, Math.floor(state.diff / 60000));
      var countEl = document.getElementById('scCenterCountdown');
      var unitMin = currentLang === 'ar' ? 'د' : (currentLang === 'en' ? 'min' : 'dk');
      if (countEl) countEl.textContent = '→ ' + totalMin + ' ' + unitMin;

      // Ana Vakit Yayı (SVG Dashoffset, r=86 -> 2*PI*86 = ~540.35)
      var arc = document.getElementById('scProgressArc');
      if (arc) {
        var radius = 86;
        var circumference = 2 * Math.PI * radius;
        var activeValue = todayTimes ? todayTimes[state.activeKey] : null;
        if (activeValue) {
          var p = activeValue.split(':');
          var activeMs = parseInt(p[0], 10) * 3600000 + parseInt(p[1], 10) * 60000;
          if (state.nextMs > 86400000 && activeMs < state.currMs) activeMs += 86400000;
          var period = Math.max(1, state.nextMs - activeMs);
          var progress = Math.max(0, Math.min(1, (state.currMs - activeMs) / period));
          var offset = circumference * (1 - progress);
          arc.style.strokeDasharray = circumference;
          arc.style.strokeDashoffset = offset;
        }
      }
    }

    // 5. Canlı Kerahet Vakti Kontrolü & İç Halka (SVG r=70 -> 2*PI*70 = ~439.82)
    if (typeof todayTimes !== 'undefined' && todayTimes) {
      var nowK = new Date();
      var currMsK = nowK.getHours() * 3600000 + nowK.getMinutes() * 60000 + nowK.getSeconds() * 1000;

      function parseMsK(s) {
        if (!s) return 0;
        var p = s.split(':');
        return parseInt(p[0], 10) * 3600000 + parseInt(p[1], 10) * 60000;
      }

      var sunMs = parseMsK(todayTimes.Sunrise);
      var dhuMs = parseMsK(todayTimes.Dhuhr);
      var magMs = parseMsK(todayTimes.Maghrib);

      var isSunKerahat = (currMsK >= sunMs && currMsK <= sunMs + 45 * 60000);
      var isZevKerahat = (currMsK >= dhuMs - 45 * 60000 && currMsK <= dhuMs);
      var isBatKerahat = (currMsK >= magMs - 45 * 60000 && currMsK <= magMs);

      var isAnyKerahat = (isSunKerahat || isZevKerahat || isBatKerahat);

      var kerahatRing = document.getElementById('scKerahatRing');
      var kerahatCenterPill = document.getElementById('scCenterKerahatPill');
      var kerahatBanner = document.getElementById('scKerahatBanner');
      var kerahatBadge = document.getElementById('scKerahatBadge');
      var kerahatDesc = document.getElementById('scKerahatDesc');

      if (isAnyKerahat) {
        var remMin = 0;
        var descText = '';
        var kerahatDuration = 45 * 60000;
        var kerahatElapsed = 0;

        if (isSunKerahat) {
          remMin = Math.ceil((sunMs + 45 * 60000 - currMsK) / 60000);
          descText = window.i18n ? i18n.t('sc_kerahat_sun') : 'Güneş doğuşu kerahatidir. Namaz kılmak mekruhtur.';
          kerahatElapsed = currMsK - sunMs;
        } else if (isZevKerahat) {
          remMin = Math.ceil((dhuMs - currMsK) / 60000);
          descText = window.i18n ? i18n.t('sc_kerahat_mid') : 'Öğleye 45 dk kala (İstivâ). Namaz kılmak mekruhtur.';
          kerahatElapsed = currMsK - (dhuMs - 45 * 60000);
        } else if (isBatKerahat) {
          remMin = Math.ceil((magMs - currMsK) / 60000);
          descText = window.i18n ? i18n.t('sc_kerahat_sunset') : 'Akşama 45 dk kala. Yalnızca günün ikindi farzı kılınabilir.';
          kerahatElapsed = currMsK - (magMs - 45 * 60000);
        }

        // Kerahet İç Halkası Animasyonu
        if (kerahatRing) {
          kerahatRing.classList.add('is-active');
          var kRadius = 70;
          var kCircumference = 2 * Math.PI * kRadius;
          var kProgress = Math.max(0, Math.min(1, kerahatElapsed / kerahatDuration));
          var kOffset = kCircumference * (1 - kProgress);
          kerahatRing.style.strokeDasharray = kCircumference;
          kerahatRing.style.strokeDashoffset = kOffset;
        }

        if (kerahatCenterPill) {
          kerahatCenterPill.style.display = 'inline-flex';
          var pillLabel = window.i18n ? i18n.t('sc_kerahat_pill') : 'KERAHET';
          kerahatCenterPill.innerHTML = '<span class="sc-ck-dot"></span> ' + pillLabel + ' (' + remMin + ' dk)';
        }
        if (kerahatBanner) kerahatBanner.style.display = 'flex';
        if (kerahatBadge) kerahatBadge.textContent = window.i18n ? i18n.t('sc_kerahat_remaining', {min: remMin}) : ('Kalan: ' + remMin + ' dk');
        if (kerahatDesc) kerahatDesc.textContent = descText;
      } else {
        if (kerahatRing) {
          kerahatRing.classList.remove('is-active');
          kerahatRing.style.strokeDasharray = '0';
        }
        if (kerahatCenterPill) kerahatCenterPill.style.display = 'none';
        if (kerahatBanner) kerahatBanner.style.display = 'none';
      }
    }

    // 6. Günün Âyeti, Hadisi ve Hikmeti Tablo Aktarımı
    var ayetTextEl = document.getElementById('vakitAyetiText');
    var ayetAuthorEl = document.getElementById('vakitAyetiAuthor');
    var scAyetText = document.getElementById('scDailyAyetText');
    var scAyetSrc = document.getElementById('scDailyAyetSource');
    if (ayetTextEl && ayetTextEl.textContent && scAyetText) scAyetText.textContent = ayetTextEl.textContent;
    if (ayetAuthorEl && ayetAuthorEl.textContent && scAyetSrc) scAyetSrc.textContent = ayetAuthorEl.textContent;

    var hadisTextEl = document.getElementById('vakitHadisiText') || document.getElementById('gunlukHadisText');
    var hadisAuthorEl = document.getElementById('vakitHadisiAuthor');
    var scHadisText = document.getElementById('scDailyHadisText');
    var scHadisSrc = document.getElementById('scDailyHadisSource');
    if (hadisTextEl && hadisTextEl.textContent && scHadisText) scHadisText.textContent = hadisTextEl.textContent;
    if (hadisAuthorEl && hadisAuthorEl.textContent && scHadisSrc) scHadisSrc.textContent = hadisAuthorEl.textContent;

    var sozTextEl = document.getElementById('vakitRisaleText');
    var sozAuthorEl = document.getElementById('vakitRisaleAuthor');
    var scSozText = document.getElementById('scDailySozText');
    var scSozSrc = document.getElementById('scDailySozSource');
    if (sozTextEl && sozTextEl.textContent && scSozText) scSozText.textContent = sozTextEl.textContent;
    if (sozAuthorEl && sozAuthorEl.textContent && scSozSrc) scSozSrc.textContent = sozAuthorEl.textContent;

    // 7. Namaz Vakti Geçti mi Kontrolü
    checkPrayerCompletionPrompt();
  };

  // ================================================================
  // AKILLI NAMAZ KONTROLÜ & KAZA TAKİBİ POPUP MANTIĞI
  // ================================================================
  var vakitDisplayNames = {
    sabah: 'Sabah',
    ogle: 'Öğle',
    ikindi: 'İkindi',
    aksam: 'Akşam',
    yatsi: 'Yatsı'
  };

  function checkPrayerCompletionPrompt() {
    if (!document.body.classList.contains('tema-salahcircle')) return;
    if (typeof todayTimes === 'undefined' || !todayTimes) return;

    var now = new Date();
    var currMs = now.getHours() * 3600000 + now.getMinutes() * 60000 + now.getSeconds() * 1000;
    var today = getTodayKey();

    function parseTimeMs(tStr) {
      if (!tStr) return 0;
      var p = tStr.split(':');
      return parseInt(p[0], 10) * 3600000 + parseInt(p[1], 10) * 60000;
    }

    var fajrMs = parseTimeMs(todayTimes.Fajr);
    var sunriseMs = parseTimeMs(todayTimes.Sunrise);
    var dhuhrMs = parseTimeMs(todayTimes.Dhuhr);
    var asrMs = parseTimeMs(todayTimes.Asr);
    var maghribMs = parseTimeMs(todayTimes.Maghrib);
    var ishaMs = parseTimeMs(todayTimes.Isha);

    // Hangi vakitlerin süresi geçti?
    var passedPrayers = [];
    if (currMs >= sunriseMs) passedPrayers.push('sabah');
    if (currMs >= asrMs) passedPrayers.push('ogle');
    if (currMs >= maghribMs) passedPrayers.push('ikindi');
    if (currMs >= ishaMs) passedPrayers.push('aksam');
    if (currMs >= ishaMs + 90 * 60000 || currMs < fajrMs) passedPrayers.push('yatsi');

    var state = getSalahTrackerState();

    // En son geçen ve henüz kılınmamış olarak işaretli vakti bul
    for (var i = passedPrayers.length - 1; i >= 0; i--) {
      var vId = passedPrayers[i];
      var promptKey = 'sc_prompted_' + today + '_' + vId;
      var isPrompted = localStorage.getItem(promptKey) === 'true';
      var isPrayed = !!state[vId];

      if (!isPrayed && !isPrompted) {
        // Kullanıcıya sor
        localStorage.setItem(promptKey, 'true');
        showPrayerPromptModal(vId);
        break;
      }
    }
  }

  function showPrayerPromptModal(vakitId) {
    var modal = document.getElementById('scPrayerPromptModal');
    if (!modal) return;

    var vName = vakitDisplayNames[vakitId] || vakitId;
    var titleEl = document.getElementById('scPromptTitle');
    var textEl = document.getElementById('scPromptText');
    var actionsEl = document.getElementById('scPromptActions');
    var iconEl = document.getElementById('scPromptIcon');

    if (iconEl) iconEl.textContent = '🕌';
    if (titleEl) titleEl.textContent = 'Namaz Vakti Kontrolü';
    if (textEl) textEl.innerHTML = 'Bugünkü <strong>' + vName + '</strong> namazınızı kıldınız mı?';

    if (actionsEl) {
      actionsEl.innerHTML = `
        <button type="button" class="sc-btn-yes" id="scBtnPromptYes">✓ Evet, Kıldım</button>
        <button type="button" class="sc-btn-no" id="scBtnPromptNo">✕ Hayır</button>
      `;

      var btnYes = document.getElementById('scBtnPromptYes');
      var btnNo = document.getElementById('scBtnPromptNo');

      if (btnYes) {
        btnYes.onclick = function() {
          var state = getSalahTrackerState();
          state[vakitId] = true;
          saveSalahTrackerState(state);
          closePrayerPromptModal();
          showSalahToast(vName + ' namazınız işaretlendi. Allah kabul etsin! 🤲', 'success');
        };
      }

      if (btnNo) {
        btnNo.onclick = function() {
          // İkinci adım: Kaza borcuna ekleme sorusu
          askKazaAddition(vakitId, vName);
        };
      }
    }

    modal.classList.add('is-open');
  }

  function askKazaAddition(vakitId, vName) {
    var titleEl = document.getElementById('scPromptTitle');
    var textEl = document.getElementById('scPromptText');
    var actionsEl = document.getElementById('scPromptActions');
    var iconEl = document.getElementById('scPromptIcon');

    if (iconEl) iconEl.textContent = '📋';
    if (titleEl) titleEl.textContent = 'Kaza Takibine Ekle';
    if (textEl) textEl.innerHTML = '<strong>' + vName + '</strong> namazı kaza takibinize <strong>+1 vakit</strong> borç olarak eklensin mi?';

    if (actionsEl) {
      actionsEl.innerHTML = `
        <button type="button" class="sc-btn-yes" id="scBtnKazaYes" style="background:#0284c7;">✓ Evet, Kazaya Ekle</button>
        <button type="button" class="sc-btn-no" id="scBtnKazaNo">Şimdi Değil</button>
      `;

      var btnKazaYes = document.getElementById('scBtnKazaYes');
      var btnKazaNo = document.getElementById('scBtnKazaNo');

      if (btnKazaYes) {
        btnKazaYes.onclick = function() {
          // Kaza borcunu artır
          if (typeof setPrayerDebt === 'function' && typeof getPrayerDebt === 'function') {
            setPrayerDebt(vakitId, getPrayerDebt(vakitId) + 1);
          } else {
            var currentDebt = parseInt(localStorage.getItem('kbem_kaza_v2_debt_' + vakitId) || '0', 10);
            localStorage.setItem('kbem_kaza_v2_debt_' + vakitId, String(currentDebt + 1));
          }
          if (typeof renderKazaDashboard === 'function') renderKazaDashboard();

          closePrayerPromptModal();
          showSalahToast('1 vakit ' + vName + ' namazı kaza takibinize eklendi 📋', 'success');
        };
      }

      if (btnKazaNo) {
        btnKazaNo.onclick = function() {
          closePrayerPromptModal();
        };
      }
    }
  }

  function closePrayerPromptModal() {
    var modal = document.getElementById('scPrayerPromptModal');
    if (modal) modal.classList.remove('is-open');
  }

  function showSalahToast(msg, type) {
    if (typeof showToast === 'function') {
      showToast(msg);
      return;
    }
    if (typeof showKazaToast === 'function') {
      showKazaToast(msg, type);
      return;
    }
    var t = document.createElement('div');
    t.style.cssText = 'position:fixed;bottom:85px;left:50%;transform:translateX(-50%);background:#144a42;color:#fff;padding:10px 18px;border-radius:20px;font-size:12.5px;font-weight:700;z-index:11000;box-shadow:0 6px 20px rgba(0,0,0,0.3);text-align:center;max-width:85%;';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function() { if (t.parentNode) t.parentNode.removeChild(t); }, 3500);
  }

  // ================================================================
  // GÜNLÜK MANEVİ HİKMETLER METİN VE GÖRSEL PAYLAŞIM MOTORU
  // ================================================================
  window.shareDailyContentText = function(type) {
    var text = '', source = '', title = '';
    if (type === 'ayet') {
      title = '📖 Günün Âyeti-i Kerîmesi';
      text = (document.getElementById('scDailyAyetText')?.textContent || '').trim();
      source = (document.getElementById('scDailyAyetSource')?.textContent || '').trim();
    } else if (type === 'hadis') {
      title = '📜 Günün Hadîs-i Şerîfi';
      text = (document.getElementById('scDailyHadisText')?.textContent || '').trim();
      source = (document.getElementById('scDailyHadisSource')?.textContent || '').trim();
    } else {
      title = '💡 Günün Hikmetli Sözü';
      text = (document.getElementById('scDailySozText')?.textContent || '').trim();
      source = (document.getElementById('scDailySozSource')?.textContent || '').trim();
    }

    var shareText = `${title}\n\n${text}\n\n— ${source}\n\n✨ KBEM YaHU · Ezan ve Kur'an-ı Kerîm Asistanı\nhttps://kbemyazilim.com.tr`;

    if (window.Android && typeof window.Android.shareText === 'function') {
      window.Android.shareText(shareText, title);
      return;
    }
    if (window.AndroidWidget && typeof window.AndroidWidget.shareText === 'function') {
      window.AndroidWidget.shareText(shareText, title);
      return;
    }

    if (navigator.share) {
      navigator.share({
        title: title,
        text: shareText
      }).catch(function() {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).then(function() {
        showSalahToast('Metin panoya kopyalandı 📋', 'success');
      });
    } else {
      showSalahToast('Paylaşım hazırlandı: ' + text.substring(0, 30) + '...', 'info');
    }
  };

  window.shareDailyContentImage = function(type) {
    var text = '', source = '', categoryTitle = '', badgeName = '';
    if (type === 'ayet') {
      categoryTitle = 'GÜNÜN ÂYET-İ KERÎMESİ';
      badgeName = '📖 ÂYET';
      text = (document.getElementById('scDailyAyetText')?.textContent || '').trim();
      source = (document.getElementById('scDailyAyetSource')?.textContent || '').trim();
    } else if (type === 'hadis') {
      categoryTitle = 'GÜNÜN HADÎS-İ ŞERÎFİ';
      badgeName = '📜 HADÎS';
      text = (document.getElementById('scDailyHadisText')?.textContent || '').trim();
      source = (document.getElementById('scDailyHadisSource')?.textContent || '').trim();
    } else {
      categoryTitle = 'GÜNÜN HİKMETLİ SÖZÜ';
      badgeName = '💡 HİKMET';
      text = (document.getElementById('scDailySozText')?.textContent || '').trim();
      source = (document.getElementById('scDailySozSource')?.textContent || '').trim();
    }

    showSalahToast('Görsel kart hazırlanıyor...', 'info');

    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d');
    var img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = function() {
      renderParchmentCard(img);
    };
    img.onerror = function() {
      renderParchmentCard(null);
    };
    img.src = 'images/mackup.jpeg';

    function renderParchmentCard(bgImg) {
      var w = bgImg ? (bgImg.naturalWidth || 1080) : 1080;
      var h = bgImg ? (bgImg.naturalHeight || 1620) : 1620;
      canvas.width = w;
      canvas.height = h;

      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, w, h);
      } else {
        // Arka plan degrade parşömen
        var grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#fdfbf7');
        grad.addColorStop(1, '#f5ecd9');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Kenarlıklar
        ctx.strokeStyle = '#c49a45';
        ctx.lineWidth = 6;
        ctx.strokeRect(36, 36, w - 72, h - 72);
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.4)';
        ctx.lineWidth = 2;
        ctx.strokeRect(48, 48, w - 96, h - 96);
      }

      // Parşömen Yazı Alanı
      var boxTop = bgImg ? (h * 0.31) : (h * 0.20);
      var boxBottom = bgImg ? (h * 0.72) : (h * 0.85);
      var availableHeight = boxBottom - boxTop;
      var centerX = w / 2;
      var maxTextWidth = w * 0.74;

      // Dinamik Font Boyutu Hesaplama
      var fontSize = 42;
      var lines = [];
      var lineHeight = 0;

      function wrapText(txt, fSize) {
        ctx.font = 'italic 600 ' + fSize + 'px "Playfair Display", "Caveat", "Georgia", serif';
        var words = txt.split(/\s+/);
        var result = [];
        var cur = '';
        for (var i = 0; i < words.length; i++) {
          var test = cur ? cur + ' ' + words[i] : words[i];
          if (ctx.measureText(test).width > maxTextWidth && cur !== '') {
            result.push(cur);
            cur = words[i];
          } else {
            cur = test;
          }
        }
        if (cur) result.push(cur);
        return result;
      }

      for (var s = 0; s < 15; s++) {
        lines = wrapText(text, fontSize);
        lineHeight = Math.round(fontSize * 1.55);
        var totalNeeded = 70 + (lines.length * lineHeight) + 60;
        if (totalNeeded <= availableHeight || fontSize <= 24) break;
        fontSize -= 2;
      }

      var totalTextH = lines.length * lineHeight;
      var totalBlockH = 70 + totalTextH + 60;
      var startY = boxTop + Math.max(10, (availableHeight - totalBlockH) / 2);

      // 1. Kategori Başlığı
      ctx.fillStyle = '#8b5a2b';
      ctx.font = 'bold 30px "Inter", "Georgia", serif';
      ctx.textAlign = 'center';
      ctx.fillText('— ' + categoryTitle + ' —', centerX, startY);
      startY += 55;

      // 2. Ana Metin
      ctx.fillStyle = '#1e293b';
      ctx.font = 'italic 600 ' + fontSize + 'px "Playfair Display", "Caveat", "Georgia", serif';
      ctx.textAlign = 'center';
      for (var l = 0; l < lines.length; l++) {
        ctx.fillText(lines[l], centerX, startY);
        startY += lineHeight;
      }

      // 3. Dekoratif Çizgi
      startY += 10;
      ctx.strokeStyle = '#c49a45';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(centerX - 90, startY);
      ctx.lineTo(centerX + 90, startY);
      ctx.stroke();

      // 4. Kaynak Bilgisi
      startY += 35;
      ctx.fillStyle = '#065f46';
      ctx.font = 'bold 26px "Inter", "Georgia", serif';
      ctx.fillText(source, centerX, startY);

      // Doğrudan Android Native Paylaşım Menüsü veya Web Share / İndirme
      var fullShareText = `${categoryTitle}\n\n${text}\n\n— ${source}\n\n✨ KBEM YaHU · Ezan ve Kur'an-ı Kerîm Asistanı`;

      try {
        var dataUrl = canvas.toDataURL('image/png');
        if (window.Android && typeof window.Android.shareImage === 'function') {
          window.Android.shareImage(dataUrl, fullShareText, categoryTitle);
          return;
        }
        if (window.AndroidWidget && typeof window.AndroidWidget.shareImage === 'function') {
          window.AndroidWidget.shareImage(dataUrl, fullShareText, categoryTitle);
          return;
        }
      } catch (e) {
        console.warn('Native share image failed, fallback to blob', e);
      }

      canvas.toBlob(function(blob) {
        if (!blob) {
          showSalahToast('Görsel oluşturulamadı.', 'error');
          return;
        }
        var file = new File([blob], 'KBEM-Hikmet-' + type + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({
            files: [file],
            title: categoryTitle,
            text: text + ' — ' + source
          }).catch(function() {});
        } else {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'KBEM-Hikmet-' + type + '.png';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          showSalahToast('Görsel kart indirildi 🖼️', 'success');
        }
      }, 'image/png');
    }
  };

  // Zamanlayıcı ve başlatma
  document.addEventListener('DOMContentLoaded', function() {
    renderSalahTrackerUI();
    setInterval(function() {
      if (document.body.classList.contains('tema-salahcircle')) {
        updateSalahCircleDashboard();
      }
    }, 1000);
  });

  // Tema ilk yüklendiğinde çalıştır
  window.initSalahCircleTheme = function() {
    renderSalahTrackerUI();
    updateSalahCircleDashboard();
  };

})();

