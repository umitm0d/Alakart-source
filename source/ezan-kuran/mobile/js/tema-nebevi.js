/**
 * KBEM YaHU — NEBEVİ TEMA MOTORU
 * Mescid-i Nebevi & Yeşil Kubbe esintili turkuaz-lacivert ve altın sarısı canlı tema yönetimi.
 * v41.37 | KBEM Yazılım
 */

(function() {
  'use strict';

  var prayerKeyMap = {
    Fajr: 'fajr',
    Sunrise: 'sunrise',
    Dhuhr: 'dhuhr',
    Asr: 'asr',
    Maghrib: 'maghrib',
    Isha: 'isha'
  };

  var prayerNamesTr = {
    Fajr: 'İmsak',
    Sunrise: 'Güneş',
    Dhuhr: 'Öğle',
    Asr: 'İkindi',
    Maghrib: 'Akşam',
    Isha: 'Yatsı'
  };

  var prayerIcons = {
    Fajr: '☾',
    Sunrise: '☀',
    Dhuhr: '☀',
    Asr: '🌤',
    Maghrib: '☀',
    Isha: '☾'
  };

  // Tüm Özelleştirilebilir Nebevi Modülleri
  var ALL_NEBEVI_MODULES = [
    { id: 'kuran', name: "Kur'an", sub: 'Oku, Dinle, Anla', icon: '📖', cls: 'aqua', type: 'url', target: '../KuranV3/mushaf.html' },
    { id: 'hadis', name: 'Hadis', sub: 'Sahih Hadisler', icon: '📜', cls: 'cream', type: 'nav', target: 'hadis' },
    { id: 'dua', name: 'Dua', sub: 'Günlük Dualar', icon: '🤲', cls: 'cream', type: 'nav', target: 'dua' },
    { id: 'vakitler', name: 'Vakitler', sub: 'Namaz Vakitleri', icon: '🕌', cls: 'mint', type: 'nav', target: 'vakitler' },
    { id: 'kible', name: 'Kıble', sub: 'Kıble Pusulası', icon: '🧭', cls: 'sky', type: 'fn', target: 'openQibla' },
    { id: 'ilmihal', name: 'İlmihal', sub: 'İslami Bilgiler', icon: '📚', cls: 'lav', type: 'nav', target: 'ilmihal' },
    { id: 'elifba', name: 'Elifba', sub: "Kur'an Öğren", icon: 'ا', cls: 'sky', type: 'nav', target: 'elifba' },
    { id: 'hatim', name: 'Hatim', sub: 'Hatim Takibi', icon: '📗', cls: 'aqua', type: 'fn', target: 'openHatimModule' },
    { id: 'zikirmatik', name: 'Zikirmatik', sub: 'Günlük Zikirler', icon: '📿', cls: 'peach', type: 'nav', target: 'zikirmatik' },
    { id: 'gunler', name: 'Günler', sub: 'Özel Dini Günler', icon: '🗓️', cls: 'sky', type: 'nav', target: 'gunler' },
    { id: 'zekat', name: 'Zekat', sub: 'Hesapla ve Öğren', icon: '🪙', cls: 'gold', type: 'nav', target: 'zekat' },
    { id: 'ramazan', name: 'Ramazan', sub: 'Ramazan Rehberi', icon: '🌙', cls: 'lav', type: 'nav', target: 'ramazan' },
    { id: 'games', name: 'Oyunlar', sub: 'İslami Bilgi Oyunları', icon: '🎮', cls: 'sky', type: 'nav', target: 'games' },
    { id: 'kaza', name: 'Kaza Takibi', sub: 'Namaz ve Oruç', icon: '📊', cls: 'mint', type: 'nav', target: 'kaza' },
    { id: 'cuma', name: 'Cuma Mesajı', sub: 'Tebrik Kartları', icon: '✉️', cls: 'lav', type: 'nav', target: 'cuma' },
    { id: 'camiler', name: 'Camiler', sub: 'Yakındaki Camiler', icon: '🗺️', cls: 'mint', type: 'url', target: 'camiler.html' },
    { id: 'kutuphane', name: 'Kütüphane', sub: 'Risale ve Kitaplar', icon: '🗄️', cls: 'cream', type: 'url', target: 'kutuphane.html' }
  ];

  var DEFAULT_NEBEVI_MODULES = [
    'kuran', 'hadis', 'dua', 'vakitler', 'ilmihal', 'elifba',
    'hatim', 'zikirmatik', 'gunler', 'zekat', 'ramazan', 'games'
  ];

  var extrasData = [
    { icon: '✉️', name: 'Cuma Mesajı', target: 'cuma' },
    { icon: '📊', name: 'Kaza Takibi', target: 'kaza' },
    { icon: '👥', name: 'Hatim Zinciri', target: 'hatim_zinciri' },
    { icon: '⭐', name: 'Temalar', target: 'temalar' }
  ];

  // Aktif modül ID'lerini localStorage'dan al / kaydet
  function getActiveNebeviModuleIds() {
    try {
      var saved = localStorage.getItem('kbem_nebevi_modules');
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch(e) {}
    return DEFAULT_NEBEVI_MODULES;
  }

  function saveActiveNebeviModuleIds(ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      ids = DEFAULT_NEBEVI_MODULES;
    }
    localStorage.setItem('kbem_nebevi_modules', JSON.stringify(ids));
  }

  function getAllNebeviModuleOrder() {
    try {
      var saved = localStorage.getItem('kbem_nebevi_all_order');
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          ALL_NEBEVI_MODULES.forEach(function(m) {
            if (!parsed.includes(m.id)) parsed.push(m.id);
          });
          return parsed;
        }
      }
    } catch(e) {}
    var active = getActiveNebeviModuleIds();
    var list = active.slice();
    ALL_NEBEVI_MODULES.forEach(function(m) {
      if (!list.includes(m.id)) list.push(m.id);
    });
    return list;
  }

  function saveAllNebeviModuleOrder(orderIds) {
    if (Array.isArray(orderIds) && orderIds.length > 0) {
      localStorage.setItem('kbem_nebevi_all_order', JSON.stringify(orderIds));
    }
  }

  function getStoredCityName() {
    try {
      var c = localStorage.getItem('yahu_selected_city') || localStorage.getItem('kbemCity');
      var d = localStorage.getItem('yahu_selected_district') || localStorage.getItem('kbemDist');
      if (c && d && c !== d) return c + ', ' + d;
      if (c) return c;
      if (d) return d;
    } catch(e) {}
    return 'Mardin, Midyat';
  }

  function getFormattedHijriDate() {
    try {
      var hijriEl = document.getElementById('scHijriDate') || document.querySelector('.hijri-date');
      if (hijriEl && hijriEl.textContent && hijriEl.textContent.trim().length > 3) {
        return hijriEl.textContent.trim();
      }
    } catch(e) {}
    var months = ['Muharrem','Safer','Rebiülevvel','Rebiülahir','Cemaziyelevvel','Cemaziyelahir','Recep','Şaban','Ramazan','Şevval','Zilkade','Zilhicce'];
    var now = new Date();
    return now.getDate() + ' ' + (months[now.getMonth()] || 'Hicri') + ' 1448';
  }

  function getFormattedGregorianDate() {
    var now = new Date();
    var days = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
    var months = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
    return now.getDate() + ' ' + months[now.getMonth()] + ' ' + now.getFullYear() + ' ' + days[now.getDay()];
  }

  window.renderNebeviModulesGrid = function() {
    var modulesGrid = document.getElementById('nebeviModules');
    if (!modulesGrid) return;

    var activeIds = getActiveNebeviModuleIds();
    var activeMods = activeIds.map(function(id) {
      return ALL_NEBEVI_MODULES.find(function(m) { return m.id === id; });
    }).filter(Boolean);

    if (activeMods.length === 0) {
      activeMods = DEFAULT_NEBEVI_MODULES.map(function(id) {
        return ALL_NEBEVI_MODULES.find(function(m) { return m.id === id; });
      }).filter(Boolean);
    }

    modulesGrid.innerHTML = activeMods.map(function(m) {
      return '<button type="button" class="module ' + (m.cls || 'aqua') + '" onclick="onNebeviModuleClick(\'' + m.id + '\')">' +
             '<span class="ico">' + m.icon + '</span>' +
             '<span class="txt"><b>' + m.name + '</b><small>' + m.sub + '</small></span>' +
             '</button>';
    }).join('');
  };

  window.initNebeviTheme = function() {
    if (!document.body.classList.contains('tema-nebevi')) return;

    // Modülleri dinamik olarak çiz
    renderNebeviModulesGrid();

    var extrasGrid = document.getElementById('nebeviExtras');
    if (extrasGrid && extrasGrid.children.length === 0) {
      extrasGrid.innerHTML = extrasData.map(function(x) {
        return '<button type="button" class="extra" onclick="onNebeviExtraClick(\'' + x.target + '\')">' +
               '<span>' + x.icon + '</span><b>' + x.name + '</b>' +
               '</button>';
      }).join('');
    }

    // Lokasyon & Tarih Güncelle
    var locEl = document.getElementById('nebeviLocName');
    if (locEl) locEl.textContent = '📍 ' + getStoredCityName();

    var dateEl = document.getElementById('nebeviDate');
    if (dateEl) {
      dateEl.innerHTML = getFormattedHijriDate() + '<br>' + getFormattedGregorianDate();
    }

    // Günün Ayet, Hadis, Söz kartını başlat
    updateNebeviDailyContent();

    // Sayfa başında home görünür olsun
    switchNebeviScreen('home');

    // Eğer vakitler mevcutsa anında doldur
    if (window.todayTimes && Object.keys(window.todayTimes).length > 0) {
      updateNebeviTimes(window.todayTimes);
    }
  };

  function updateNebeviTimes(times) {
    if (!times) return;
    Object.keys(prayerKeyMap).forEach(function(k) {
      var idSuffix = prayerKeyMap[k];
      var el = document.getElementById('nebeviVal_' + idSuffix);
      if (el && times[k]) {
        el.textContent = String(times[k]).split(' ')[0];
      }
    });
  }

  window.updateNebeviDashboard = function(state) {
    if (!document.body.classList.contains('tema-nebevi')) return;
    if (!state) return;

    // Geri sayım sayacı
    var countdownEl = document.getElementById('nebeviCountdown');
    if (countdownEl && state.diff != null) {
      var diffSec = Math.max(0, Math.floor(state.diff / 1000));
      var h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
      var m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
      var s = String(diffSec % 60).padStart(2, '0');
      countdownEl.textContent = h + ':' + m + ':' + s;
    }

    // Sıradaki vakit bilgisi
    var nextKey = state.nextKey || 'Dhuhr';
    var nextTrName = prayerNamesTr[nextKey] || nextKey;
    var nextIcon = prayerIcons[nextKey] || '🌤';

    var remTitleEl = document.getElementById('nebeviRemainingTitle');
    if (remTitleEl) {
      remTitleEl.textContent = nextTrName + ' Vaktine Kalan Süre';
    }

    var nextNameEl = document.getElementById('nebeviNextName');
    if (nextNameEl) {
      nextNameEl.textContent = nextIcon + ' ' + nextTrName;
    }

    var nextTimeEl = document.getElementById('nebeviNextTime');
    if (nextTimeEl && state.times && state.times[nextKey]) {
      nextTimeEl.textContent = String(state.times[nextKey]).split(' ')[0];
    }

    var sunIconEl = document.getElementById('nebeviSunIcon');
    if (sunIconEl) {
      sunIconEl.textContent = nextIcon;
    }

    // İlerleme çubuğu
    var progressEl = document.getElementById('nebeviProgressBar');
    if (progressEl && state.currMs && state.nextMs) {
      var times = state.times || window.todayTimes;
      var lastMs = state.currMs - 3600000;
      if (state.activeKey && times && times[state.activeKey]) {
        var parts = times[state.activeKey].split(':');
        lastMs = parseInt(parts[0], 10) * 3600000 + parseInt(parts[1], 10) * 60000;
        if (state.activeKey === 'Isha' && lastMs > state.currMs) lastMs -= 24 * 3600000;
      }
      var totalSpan = state.nextMs - lastMs;
      if (totalSpan > 0) {
        var pct = Math.max(5, Math.min(100, Math.round(((state.currMs - lastMs) / totalSpan) * 100)));
        progressEl.style.width = pct + '%';
      }
    }

    // Vakit saatleri güncelle
    if (state.times) {
      updateNebeviTimes(state.times);
    }

    // Aktif vakit vurgusu
    var activeKey = state.activeKey || 'Fajr';
    var activeIdSuffix = prayerKeyMap[activeKey];
    document.querySelectorAll('#nebeviDashboard .time').forEach(function(t) {
      t.classList.remove('active');
    });
    if (activeIdSuffix) {
      var activeEl = document.getElementById('nebeviTime_' + activeIdSuffix);
      if (activeEl) activeEl.classList.add('active');
    }

    // Lokasyon bilgisi
    var locEl = document.getElementById('nebeviLocName');
    if (locEl) {
      locEl.textContent = '📍 ' + getStoredCityName();
    }

    // Günlük söz & ayetleri tazele
    updateNebeviDailyContent();
  };

  window.switchNebeviScreen = function(screenName) {
    var homeSec = document.getElementById('nebeviScreenHome');
    var detailSec = document.getElementById('nebeviScreenDetail');
    if (screenName === 'detail') {
      if (homeSec) homeSec.classList.remove('show');
      if (detailSec) detailSec.classList.add('show');
    } else {
      if (detailSec) detailSec.classList.remove('show');
      if (homeSec) homeSec.classList.add('show');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Modül Sıralama Yardımcısı (Yukarı / Aşağı Kaydırma)
  window.moveNebeviModuleItem = function(item, direction) {
    if (!item || !item.parentNode) return;
    var list = item.parentNode;
    if (direction === -1) {
      var prev = item.previousElementSibling;
      if (prev) {
        list.insertBefore(item, prev);
        if (typeof item.scrollIntoView === 'function') {
          item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    } else if (direction === 1) {
      var next = item.nextElementSibling;
      if (next) {
        list.insertBefore(next, item);
        if (typeof item.scrollIntoView === 'function') {
          item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }
    }
  };

  // Modül Seçim ve Sıralama Modalı
  window.openNebeviModulesModal = function() {
    var modal = document.getElementById('nebeviModulesModal');
    if (!modal) return;

    var listEl = document.getElementById('nebeviModulesList');
    if (listEl) {
      var activeIds = getActiveNebeviModuleIds();
      var orderedIds = getAllNebeviModuleOrder();
      var orderedModules = orderedIds.map(function(id) {
        return ALL_NEBEVI_MODULES.find(function(m) { return m.id === id; });
      }).filter(Boolean);

      listEl.innerHTML = '';

      orderedModules.forEach(function(mod) {
        var isChecked = activeIds.includes(mod.id);

        var item = document.createElement('div');
        item.className = 'nebevi-mod-item' + (isChecked ? ' is-selected' : '');
        item.setAttribute('data-id', mod.id);

        var chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.value = mod.id;
        chk.checked = isChecked;
        chk.style.display = 'none';
        chk.onchange = function() {
          item.classList.toggle('is-selected', chk.checked);
        };

        var left = document.createElement('div');
        left.className = 'nebevi-mod-left';
        left.style.cursor = 'pointer';
        left.style.flex = '1';
        left.onclick = function() {
          chk.checked = !chk.checked;
          item.classList.toggle('is-selected', chk.checked);
        };

        var icon = document.createElement('span');
        icon.className = 'nebevi-mod-icon';
        icon.textContent = mod.icon;

        var textWrap = document.createElement('div');
        var name = document.createElement('div');
        name.className = 'nebevi-mod-name';
        name.textContent = mod.name;

        var desc = document.createElement('div');
        desc.className = 'nebevi-mod-desc';
        desc.textContent = mod.sub;

        textWrap.appendChild(name);
        textWrap.appendChild(desc);

        left.appendChild(icon);
        left.appendChild(textWrap);

        // Sağ Araçlar: Sıralama Butonları + Seçim İkonu
        var right = document.createElement('div');
        right.className = 'nebevi-mod-right';

        var orderTools = document.createElement('div');
        orderTools.className = 'nebevi-mod-order-tools';

        var btnUp = document.createElement('button');
        btnUp.type = 'button';
        btnUp.className = 'nebevi-mod-order-btn';
        btnUp.title = 'Yukarı Taşı';
        btnUp.textContent = '▲';
        btnUp.onclick = function(e) {
          e.stopPropagation();
          e.preventDefault();
          window.moveNebeviModuleItem(item, -1);
        };

        var btnDown = document.createElement('button');
        btnDown.type = 'button';
        btnDown.className = 'nebevi-mod-order-btn';
        btnDown.title = 'Aşağı Taşı';
        btnDown.textContent = '▼';
        btnDown.onclick = function(e) {
          e.stopPropagation();
          e.preventDefault();
          window.moveNebeviModuleItem(item, 1);
        };

        orderTools.appendChild(btnUp);
        orderTools.appendChild(btnDown);

        var checkMark = document.createElement('span');
        checkMark.className = 'nebevi-mod-toggle';
        checkMark.style.cursor = 'pointer';
        checkMark.onclick = function(e) {
          e.stopPropagation();
          chk.checked = !chk.checked;
          item.classList.toggle('is-selected', chk.checked);
        };

        right.appendChild(orderTools);
        right.appendChild(checkMark);

        item.appendChild(chk);
        item.appendChild(left);
        item.appendChild(right);

        listEl.appendChild(item);
      });
    }

    modal.classList.add('active');
  };

  window.closeNebeviModulesModal = function() {
    var modal = document.getElementById('nebeviModulesModal');
    if (modal) modal.classList.remove('active');
  };

  window.saveNebeviModules = function() {
    var listEl = document.getElementById('nebeviModulesList');
    if (!listEl) return;

    var items = listEl.querySelectorAll('.nebevi-mod-item');
    var selectedIds = [];
    var allOrderIds = [];

    items.forEach(function(item) {
      var cb = item.querySelector('input[type="checkbox"]');
      if (cb) {
        allOrderIds.push(cb.value);
        if (cb.checked) {
          selectedIds.push(cb.value);
        }
      }
    });

    if (selectedIds.length === 0) {
      alert('Lütfen en az 1 modül seçin.');
      return;
    }

    saveAllNebeviModuleOrder(allOrderIds);
    saveActiveNebeviModuleIds(selectedIds);
    window.renderNebeviModulesGrid();
    window.closeNebeviModulesModal();
    window.showNebeviToast('✅ Modül düzeni kaydedildi');
  };

  window.resetNebeviModulesToDefault = function() {
    localStorage.removeItem('kbem_nebevi_all_order');
    saveActiveNebeviModuleIds(DEFAULT_NEBEVI_MODULES);
    window.renderNebeviModulesGrid();
    window.openNebeviModulesModal();
  };

  window.selectAllNebeviModules = function() {
    var allIds = getAllNebeviModuleOrder();
    saveActiveNebeviModuleIds(allIds);
    window.renderNebeviModulesGrid();
    window.openNebeviModulesModal();
  };

  // ================================================================
  // GÜNÜN ÂYETİ, HADİSİ, SÖZÜ (GÜNLÜK HİKMET KARTI)
  // ================================================================
  var currentDailyTab = 'ayet';

  window.switchNebeviDailyTab = function(tabKey, btn) {
    if (tabKey === 'soz') tabKey = 'risale';
    currentDailyTab = tabKey;
    document.querySelectorAll('#nebeviDailyCard .nebevi-daily-tab').forEach(function(b) {
      b.classList.remove('active', 'on');
    });
    if (btn) btn.classList.add('active', 'on');

    document.querySelectorAll('#nebeviDailyCard .nebevi-daily-pane').forEach(function(p) {
      p.classList.remove('active', 'on');
    });
    var pane = document.getElementById('nebeviPane_' + tabKey);
    if (pane) pane.classList.add('active', 'on');

    updateNebeviDailyContent();
  };

  window.updateNebeviDailyContent = function() {
    var ayetText = (document.getElementById('vakitAyetiText')?.textContent || '').trim();
    var ayetRef = (document.getElementById('vakitAyetiAuthor')?.textContent || '').trim();
    var hadisText = (document.getElementById('vakitHadisiText')?.textContent || document.getElementById('gunlukHadisText')?.textContent || '').trim();
    var hadisRef = (document.getElementById('vakitHadisiAuthor')?.textContent || '').trim();
    var sozText = (document.getElementById('vakitRisaleText')?.textContent || '').trim();
    var sozRef = (document.getElementById('vakitRisaleAuthor')?.textContent || '').trim();

    var elAyetText = document.getElementById('nebeviDailyAyetText');
    var elAyetRef = document.getElementById('nebeviDailyAyetRef');
    var elHadisText = document.getElementById('nebeviDailyHadisText');
    var elHadisRef = document.getElementById('nebeviDailyHadisRef');
    var elRisaleText = document.getElementById('nebeviDailyRisaleText');
    var elRisaleRef = document.getElementById('nebeviDailyRisaleRef');

    if (elAyetText && ayetText) elAyetText.textContent = ayetText;
    if (elAyetRef && ayetRef) elAyetRef.textContent = ayetRef.startsWith('—') || ayetRef.startsWith('-') ? ayetRef : ('— ' + ayetRef);

    if (elHadisText && hadisText) elHadisText.textContent = hadisText;
    if (elHadisRef && hadisRef) elHadisRef.textContent = hadisRef.startsWith('—') || hadisRef.startsWith('-') ? hadisRef : ('— ' + hadisRef);

    if (elRisaleText && sozText) elRisaleText.textContent = sozText;
    if (elRisaleRef && sozRef) elRisaleRef.textContent = sozRef.startsWith('—') || sozRef.startsWith('-') ? sozRef : ('— ' + sozRef);

    // Tekil element desteği (varsa)
    var singleText = document.getElementById('nebeviDailyText');
    var singleRef = document.getElementById('nebeviDailyRef');
    if (singleText && singleRef) {
      if (currentDailyTab === 'ayet') {
        singleText.textContent = ayetText || '“Bilesiniz ki kalpler ancak Allah’ı anmakla huzur bulur.”';
        singleRef.textContent = ayetRef || '— Ra’d Suresi, 28. Ayet';
      } else if (currentDailyTab === 'hadis') {
        singleText.textContent = hadisText || '“Sizden biri bir iş yapacağı zaman Allah’tan hayırlısını istesin.”';
        singleRef.textContent = hadisRef || '— Buhârî, Tevhîd, 45';
      } else {
        singleText.textContent = sozText || '“Sabredenlere mükâfatları hesapsız verilecektir.”';
        singleRef.textContent = sozRef || '— Zümer Suresi, 10. Ayet';
      }
    }
  };

  window.shareCurrentNebeviDailyCard = function() {
    var cat = currentDailyTab === 'ayet' ? 'Günün Ayeti' : (currentDailyTab === 'hadis' ? 'Günün Hadisi' : 'Günün Sözü');
    var text = '';
    var ref = '';

    if (currentDailyTab === 'ayet') {
      text = document.getElementById('nebeviDailyAyetText')?.textContent || document.getElementById('nebeviDailyText')?.textContent || '';
      ref = document.getElementById('nebeviDailyAyetRef')?.textContent || document.getElementById('nebeviDailyRef')?.textContent || '';
    } else if (currentDailyTab === 'hadis') {
      text = document.getElementById('nebeviDailyHadisText')?.textContent || document.getElementById('nebeviDailyText')?.textContent || '';
      ref = document.getElementById('nebeviDailyHadisRef')?.textContent || document.getElementById('nebeviDailyRef')?.textContent || '';
    } else {
      text = document.getElementById('nebeviDailyRisaleText')?.textContent || document.getElementById('nebeviDailyText')?.textContent || '';
      ref = document.getElementById('nebeviDailyRisaleRef')?.textContent || document.getElementById('nebeviDailyRef')?.textContent || '';
    }

    text = text.replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim();
    ref = ref.replace(/^[-–—\s]+/, '').trim();

    if (typeof showNebeviToast === 'function') {
      showNebeviToast('🎨 Görsel kart hazırlanıyor...');
    }

    if (typeof window.shareCardAsImage === 'function') {
      window.shareCardAsImage(cat, text, ref);
      return;
    } else if (typeof shareCardAsImage === 'function') {
      shareCardAsImage(cat, text, ref);
      return;
    } else if (typeof window.openCardGeneratorModal === 'function') {
      window.openCardGeneratorModal({
        category: cat,
        text: text,
        source: ref
      });
      return;
    }

    var fullText = cat + '\n\n“' + text + '”\n\n(' + ref + ')\n\n— KBEM YaHU Ezan ve İbadet Vakti';
    if (navigator.share) {
      navigator.share({ title: cat, text: fullText }).catch(function() {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(fullText).then(function() {
        showNebeviToast('📋 Kopyalandı!');
      });
    }
  };

  window.onNebeviModuleClick = function(modId) {
    var mod = ALL_NEBEVI_MODULES.find(function(m) { return m.id === modId; });
    if (!mod) {
      if (typeof window.navigateTo === 'function') window.navigateTo(modId);
      return;
    }

    if (mod.type === 'url') {
      window.location.href = mod.target;
    } else if (mod.type === 'fn') {
      if (mod.target === 'openHatimModule' && typeof window.openHatimModule === 'function') {
        window.openHatimModule();
      } else if (mod.target === 'openQibla' && typeof window.openQibla === 'function') {
        window.openQibla();
      } else if (typeof window[mod.target] === 'function') {
        window[mod.target]();
      } else if (typeof window.navigateTo === 'function') {
        window.navigateTo(mod.id);
      }
    } else if (typeof window.navigateTo === 'function') {
      window.navigateTo(mod.target);
    }
  };

  window.onNebeviExtraClick = function(target) {
    if (target === 'hatim_zinciri') {
      if (typeof window.openHatimPaylasimModal === 'function') {
        window.openHatimPaylasimModal();
      } else if (typeof window.navigateTo === 'function') {
        window.navigateTo('hatim');
      }
    } else if (target === 'temalar') {
      if (typeof window.openThemeSelector === 'function') {
        window.openThemeSelector();
      } else if (typeof window.navigateTo === 'function') {
        window.navigateTo('temalar');
      }
    } else if (typeof window.navigateTo === 'function') {
      window.navigateTo(target);
    }
  };

  var nebeviToastTimer = null;
  window.showNebeviToast = function(msg) {
    var n = document.getElementById('nebeviNotice');
    if (!n) return;
    n.textContent = msg;
    n.style.display = 'block';
    clearTimeout(nebeviToastTimer);
    nebeviToastTimer = setTimeout(function() {
      n.style.display = 'none';
    }, 2400);
  };

})();
