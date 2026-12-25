/* ================================================================
   KBEM YaHU – BASİT TEMA YÖNETİCİSİ (SIMPLE DASHBOARD MANAGER)
   Dinamik Modül Özelleştirme Desteği ile
   v40.85 | KBEM Yazılım - Bilal Uslu
   ================================================================ */

(function() {
  'use strict';

  var ALL_BASIT_MODULES = [
    // 1. Kur'an & Kütüphane & İlim
    { id: 'kuran', title: "Kur'an-ı Kerim", icon: "📖", type: 'url', target: '../KuranV3/mushaf.html', desc: "Mushaf ve sayfa takibi" },
    { id: 'kutuphane', title: "Kütüphane", icon: "🗄️", type: 'url', target: 'kutuphane.html', desc: "Risale-i Nur Külliyatı ve kitaplar" },
    { id: 'hatim', title: "Hatim Takibi", icon: "📖", type: 'fn', target: 'openHatimModule', desc: "Cüz ve hatim planlayıcı" },
    { id: 'ilmihal', title: "Temel İlmihal", icon: "📚", type: 'nav', target: 'ilmihal', desc: "İbadet, abdest ve fıkıh rehberi" },
    { id: 'elifba', title: "Elifba Öğren", icon: "🎓", type: 'nav', target: 'elifba', desc: "Sesli ve interaktif Kur'an harfleri" },
    { id: 'hadis', title: "Hadis Köşesi", icon: "📜", type: 'nav', target: 'hadis', desc: "Kütüb-i Sitte hadisleri" },
    { id: 'dua', title: "Dua Köşesi", icon: "🤲", type: 'nav', target: 'dua', desc: "Kur'an ve hadislerden dualar" },

    // 2. Namaz & İbadetler
    { id: 'vakitler', title: "Namaz Vakitleri", icon: "🕌", type: 'nav', target: 'vakitler', desc: "Günlük ve aylık ezan vakitleri" },
    { id: 'kible', title: "Kıble Pusulası", icon: "🧭", type: 'fn', target: 'openQibla', desc: "Canlı manyetik pusula" },
    { id: 'camiler', title: "Yakındaki Camiler", icon: "🗺️", type: 'url', target: 'camiler.html', desc: "Haritada en yakın camiler" },
    { id: 'kaza', title: "Kaza Takibi", icon: "📊", type: 'nav', target: 'kaza', desc: "Kaza namazı ve oruç takibi" },
    { id: 'cuma', title: "Cuma Mesajları", icon: "✉️", type: 'nav', target: 'cuma', desc: "Paylaşılabilir cuma kartları" },
    { id: 'gunler', title: "Dini Günler", icon: "🗓️", type: 'nav', target: 'gunler', desc: "Kandiller ve Hicri takvim" },
    { id: 'zekat', title: "Zekat Hesapla", icon: "🪙", type: 'nav', target: 'zekat', desc: "Nisap ve varlık hesaplama" },
    { id: 'ramazan', title: "Ramazan & İmsakiye", icon: "🌙", type: 'nav', target: 'ramazan', desc: "Oruç takibi ve imsakiye" },

    // 3. Zikir & Maneviyat
    { id: 'zikirmatik', title: "Zikirmatik", icon: "📿", type: 'nav', target: 'zikirmatik', desc: "Sayaç ve hedefli zikirler" },
    { id: 'zikiryolu', title: "Zikir Yolu", icon: "✨", type: 'nav', target: 'zikiryolu', desc: "Kademeli manevi yolculuk" },
    { id: 'esmaulhusna', title: "Esmaül Hüsna", icon: "🌸", type: 'nav', target: 'esmaulhusna', desc: "Allah'ın 99 ismi ve fazileti" },

    // 4. Araçlar & Temalar & Ayarlar
    { id: 'games', title: "Dini Oyunlar", icon: "🎮", type: 'nav', target: 'games', desc: "Bilgi yarışması ve eşleştirme" },
    { id: 'uykumodu', title: "Gece Uyku Modu", icon: "🔋", type: 'nav', target: 'uykumodu', desc: "Ekran açık tutma modu" },
    { id: 'temalar', title: "Temalar", icon: "🎨", type: 'fn', target: 'openThemeSelector', desc: "Arayüz ve renk temaları" },
    { id: 'konum', title: "Konum İşlemleri", icon: "📍", type: 'fn', target: 'openLocationModal', desc: "İl, ilçe ve ülke ayarları" },
    { id: 'bildirimler', title: "Bildirimlerim", icon: "🔔", type: 'fn', target: 'openNotificationInbox', desc: "Ezan ve bildirim kutusu" },
    { id: 'geribildirim', title: "Geri Bildirim", icon: "💬", type: 'fn', target: 'openCommunityFeedback', desc: "Fikir ve hata iletme" },
    { id: 'ayarlar', title: "Ayarlar & Hakkında", icon: "⚙️", type: 'nav', target: 'ayarlar', desc: "Ses, tema ve genel ayarlar" }
  ];

  var DEFAULT_MODULES = ['kuran', 'kutuphane', 'ilmihal', 'kible', 'zikirmatik', 'ayarlar'];

  function getActiveModuleIds() {
    try {
      var saved = localStorage.getItem('kbem_basit_modules');
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Eski 'risale' id'sini 'kutuphane'ye dönüştür (Geriye dönük uyumluluk)
          return parsed.map(function(id) { return id === 'risale' ? 'kutuphane' : id; });
        }
      }
    } catch(e) {}
    return DEFAULT_MODULES;
  }

  function saveActiveModuleIds(ids) {
    if (!Array.isArray(ids) || ids.length === 0) {
      ids = DEFAULT_MODULES;
    }
    localStorage.setItem('kbem_basit_modules', JSON.stringify(ids));
  }

  function getAllModuleOrder() {
    try {
      var saved = localStorage.getItem('kbem_basit_all_order');
      if (saved) {
        var parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          var clean = parsed.map(function(id) { return id === 'risale' ? 'kutuphane' : id; });
          ALL_BASIT_MODULES.forEach(function(m) {
            if (!clean.includes(m.id)) clean.push(m.id);
          });
          return clean;
        }
      }
    } catch(e) {}
    var active = getActiveModuleIds();
    var list = active.slice();
    ALL_BASIT_MODULES.forEach(function(m) {
      if (!list.includes(m.id)) list.push(m.id);
    });
    return list;
  }

  function saveAllModuleOrder(orderIds) {
    if (Array.isArray(orderIds) && orderIds.length > 0) {
      localStorage.setItem('kbem_basit_all_order', JSON.stringify(orderIds));
    }
  }

  window.handleBasitModuleClick = function(moduleId) {
    if (moduleId === 'risale') moduleId = 'kutuphane';
    var mod = ALL_BASIT_MODULES.find(function(m) { return m.id === moduleId; });
    if (!mod) return;

    if (mod.type === 'url') {
      window.location.href = mod.target;
    } else if (mod.type === 'nav') {
      if (typeof window.navigateTo === 'function') {
        window.navigateTo(mod.target);
      }
    } else if (mod.type === 'fn') {
      if (mod.target === 'openHatimModule' && typeof window.openHatimModule === 'function') {
        window.openHatimModule();
      } else if (mod.target === 'openQibla' && typeof window.openQibla === 'function') {
        window.openQibla();
      } else if (mod.target === 'openThemeSelector' && typeof window.openThemeSelector === 'function') {
        window.openThemeSelector();
      } else if (mod.target === 'openLocationModal' && typeof window.openLocationModal === 'function') {
        window.openLocationModal();
      } else if (mod.target === 'openNotificationInbox' && typeof window.openNotificationInbox === 'function') {
        window.openNotificationInbox();
      } else if (mod.target === 'openCommunityFeedback' && typeof window.openCommunityFeedback === 'function') {
        window.openCommunityFeedback();
      } else if (typeof window[mod.target] === 'function') {
        window[mod.target]();
      }
    }
  };

  window.renderBasitGrid = function() {
    var gridEl = document.getElementById('basitMenuGrid');
    if (!gridEl) return;

    var activeIds = getActiveModuleIds();
    // Sıralamayı kullanıcının belirlediği activeIds sırasına göre koru
    var activeModules = activeIds.map(function(id) {
      return ALL_BASIT_MODULES.find(function(m) { return m.id === id; });
    }).filter(Boolean);

    // Eğer hiçbiri seçilmediyse varsayılanları getir
    if (activeModules.length === 0) {
      activeModules = DEFAULT_MODULES.map(function(id) {
        return ALL_BASIT_MODULES.find(function(m) { return m.id === id; });
      }).filter(Boolean);
    }

    gridEl.innerHTML = '';
    activeModules.forEach(function(mod) {
      var card = document.createElement('div');
      card.className = 'basit-menu-card';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('title', mod.title);
      card.onclick = function() {
        window.handleBasitModuleClick(mod.id);
      };

      var iconWrap = document.createElement('div');
      iconWrap.className = 'basit-card-icon-wrap';
      iconWrap.textContent = mod.icon;

      var title = document.createElement('div');
      title.className = 'basit-card-title';
      title.textContent = mod.title;

      card.appendChild(iconWrap);
      card.appendChild(title);
      gridEl.appendChild(card);
    });
  };

  // Modül Sıralama Yardımcısı (Yukarı / Aşağı Kaydırma)
  window.moveBasitModuleItem = function(item, direction) {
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
  window.openBasitModulesModal = function() {
    var modal = document.getElementById('basitModulesModal');
    if (!modal) return;

    var listEl = document.getElementById('basitModulesList');
    if (listEl) {
      var activeIds = getActiveModuleIds();
      var orderedIds = getAllModuleOrder();
      var orderedModules = orderedIds.map(function(id) {
        return ALL_BASIT_MODULES.find(function(m) { return m.id === id; });
      }).filter(Boolean);

      listEl.innerHTML = '';

      orderedModules.forEach(function(mod) {
        var isChecked = activeIds.includes(mod.id);

        var item = document.createElement('div');
        item.className = 'basit-mod-item' + (isChecked ? ' is-selected' : '');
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
        left.className = 'basit-mod-left';
        left.style.cursor = 'pointer';
        left.style.flex = '1';
        left.onclick = function() {
          chk.checked = !chk.checked;
          item.classList.toggle('is-selected', chk.checked);
        };

        var icon = document.createElement('span');
        icon.className = 'basit-mod-icon';
        icon.textContent = mod.icon;

        var textWrap = document.createElement('div');
        var name = document.createElement('div');
        name.className = 'basit-mod-name';
        name.textContent = mod.title;

        var desc = document.createElement('div');
        desc.className = 'basit-mod-desc';
        desc.textContent = mod.desc;

        textWrap.appendChild(name);
        textWrap.appendChild(desc);

        left.appendChild(icon);
        left.appendChild(textWrap);

        // Sağ Araçlar: Sıralama Butonları + Seçim İkonu
        var right = document.createElement('div');
        right.className = 'basit-mod-right';

        var orderTools = document.createElement('div');
        orderTools.className = 'basit-mod-order-tools';

        var btnUp = document.createElement('button');
        btnUp.type = 'button';
        btnUp.className = 'basit-mod-order-btn';
        btnUp.title = 'Yukarı Taşı';
        btnUp.textContent = '▲';
        btnUp.onclick = function(e) {
          e.stopPropagation();
          e.preventDefault();
          window.moveBasitModuleItem(item, -1);
        };

        var btnDown = document.createElement('button');
        btnDown.type = 'button';
        btnDown.className = 'basit-mod-order-btn';
        btnDown.title = 'Aşağı Taşı';
        btnDown.textContent = '▼';
        btnDown.onclick = function(e) {
          e.stopPropagation();
          e.preventDefault();
          window.moveBasitModuleItem(item, 1);
        };

        orderTools.appendChild(btnUp);
        orderTools.appendChild(btnDown);

        var checkMark = document.createElement('span');
        checkMark.className = 'basit-mod-toggle';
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

  window.closeBasitModulesModal = function() {
    var modal = document.getElementById('basitModulesModal');
    if (modal) modal.classList.remove('active');
  };

  window.saveBasitModules = function() {
    var listEl = document.getElementById('basitModulesList');
    if (!listEl) return;

    var items = listEl.querySelectorAll('.basit-mod-item');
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

    saveAllModuleOrder(allOrderIds);
    saveActiveModuleIds(selectedIds);
    window.renderBasitGrid();
    window.closeBasitModulesModal();
  };

  window.resetBasitModulesToDefault = function() {
    localStorage.removeItem('kbem_basit_all_order');
    saveActiveModuleIds(DEFAULT_MODULES);
    window.renderBasitGrid();
    window.openBasitModulesModal(); // Modalı yeniden çiz
  };

  window.selectAllBasitModules = function() {
    var allIds = getAllModuleOrder();
    saveActiveModuleIds(allIds);
    window.renderBasitGrid();
    window.openBasitModulesModal(); // Modalı yeniden çiz
  };

  var PRAYER_KEY_MAP = {
    imsak: 'Fajr',
    gunes: 'Sunrise',
    ogle: 'Dhuhr',
    ikindi: 'Asr',
    aksam: 'Maghrib',
    yatsi: 'Isha'
  };

  var KEY_TO_PRAYER_MAP = {
    Fajr: 'imsak',
    Sunrise: 'gunes',
    Dhuhr: 'ogle',
    Asr: 'ikindi',
    Maghrib: 'aksam',
    Isha: 'yatsi'
  };

  var PRAYER_DISPLAY_NAMES = {
    Fajr: 'İmsak',
    Sunrise: 'Güneş',
    Dhuhr: 'Öğle',
    Asr: 'İkindi',
    Maghrib: 'Akşam',
    Isha: 'Yatsı'
  };

  function getFormattedTime(diff) {
    if (diff === null || diff === undefined || isNaN(diff) || diff < 0) {
      return '--:--:--';
    }
    var totalSec = Math.floor(diff / 1000);
    var h = Math.floor(totalSec / 3600);
    var m = Math.floor((totalSec % 3600) / 60);
    var s = totalSec % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  window.updateBasitDashboard = function(state) {
    if (!document.body.classList.contains('tema-basit')) return;

    var now = new Date();

    // 1. Lokasyon Bilgisi
    var locEl = document.getElementById('basitLocName');
    if (locEl) {
      var city = '';
      var dist = '';
      if (window.AndroidWidget && typeof window.AndroidWidget.getSetting === 'function') {
        try {
          city = window.AndroidWidget.getSetting('kbemCity') || window.AndroidWidget.getSetting('yahu_selected_city') || '';
          dist = window.AndroidWidget.getSetting('kbemDist') || window.AndroidWidget.getSetting('yahu_selected_district') || '';
        } catch(e) {}
      }
      if (!city) city = localStorage.getItem('kbemCity') || localStorage.getItem('yahu_selected_city') || '';
      if (!dist) dist = localStorage.getItem('kbemDist') || localStorage.getItem('yahu_selected_district') || '';

      if (city && dist && city !== dist) {
        locEl.textContent = city + ', ' + dist;
      } else if (city) {
        locEl.textContent = city;
      } else if (dist) {
        locEl.textContent = dist;
      } else {
        var vakitLocEl = document.getElementById('vakitlerLocName');
        if (vakitLocEl && vakitLocEl.textContent.trim() && vakitLocEl.textContent.trim() !== 'Konum bulunuyor...') {
          locEl.textContent = vakitLocEl.textContent.trim();
        } else {
          locEl.textContent = 'Mardin, Midyat';
        }
      }
    }

    // 2. Geri Sayım Sayacı & Başlık
    var countdownEl = document.getElementById('basitCountdown');
    var labelEl = document.querySelector('#basitDashboard .basit-hero-label');
    
    if (state && typeof state.diff === 'number') {
      if (countdownEl) countdownEl.textContent = getFormattedTime(state.diff);
      if (labelEl && state.nextKey) {
        var nextName = PRAYER_DISPLAY_NAMES[state.nextKey] || state.nextKey;
        labelEl.textContent = (nextName + ' Vaktine Kalan').toUpperCase();
      }
    } else {
      var cdVal = document.getElementById('countdownValue')?.textContent?.trim();
      if (cdVal && cdVal !== '--:--:--' && cdVal.includes(':') && countdownEl) {
        countdownEl.textContent = cdVal;
      }
      var cdNext = document.getElementById('countdownNext')?.textContent?.trim();
      if (cdNext && cdNext !== 'Yükleniyor...' && labelEl) {
        labelEl.textContent = cdNext.toUpperCase();
      }
    }

    // 3. Tarih (Miladi + Hicri)
    var dateEl = document.getElementById('basitDate');
    if (dateEl) {
      var currentLang = window.i18n ? i18n.getCurrentLanguage() : 'tr';
      var locale = currentLang === 'ar' ? 'ar-SA' : (currentLang === 'en' ? 'en-US' : 'tr-TR');
      var gregText = now.toLocaleDateString(locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        weekday: 'long'
      });
      
      var ptDateText = document.getElementById('ptDate')?.textContent || '';
      var hijriPart = '';
      if (ptDateText.includes('/') && !ptDateText.includes('Yükleniyor')) {
        hijriPart = ptDateText.split('/')[0].trim();
      } else {
        var scHijri = document.getElementById('scHijriDate')?.textContent;
        if (scHijri) hijriPart = scHijri.trim();
      }

      if (hijriPart) {
        dateEl.textContent = gregText + ' — ' + hijriPart;
      } else {
        dateEl.textContent = gregText;
      }
    }

    // 4. 6 Vakit Çizelgesi
    var prayers = ['imsak', 'gunes', 'ogle', 'ikindi', 'aksam', 'yatsi'];
    var targetNext = (state && state.nextKey) ? (KEY_TO_PRAYER_MAP[state.nextKey] || state.nextKey.toLowerCase()) : '';

    prayers.forEach(function(vakit) {
      var timeEl = document.getElementById('basitTime_' + vakit);
      var itemEl = document.getElementById('basitItem_' + vakit);
      var prayerKey = PRAYER_KEY_MAP[vakit];

      // Vakit saatini birden fazla kaynaktan güvenle çek
      var timeVal = '';
      if (window.todayTimes && window.todayTimes[prayerKey]) {
        timeVal = String(window.todayTimes[prayerKey]).split(' ')[0].trim();
      } else if (window.todayData && window.todayData.timings && window.todayData.timings[prayerKey]) {
        timeVal = String(window.todayData.timings[prayerKey]).split(' ')[0].trim();
      } else {
        var wpgEl = document.querySelector('#wpg-' + prayerKey + ' .wpg-time');
        var cardEl = document.querySelector('#card-' + prayerKey + ' .prayer-time');
        var scEl = document.getElementById('scTime_' + vakit);
        var ptEl = document.getElementById('pt_' + vakit);
        var sourceEl = wpgEl || cardEl || scEl || ptEl;
        if (sourceEl && sourceEl.textContent.trim()) {
          timeVal = sourceEl.textContent.trim();
        }
      }

      if (timeEl && timeVal && timeVal !== '--:--') {
        timeEl.textContent = timeVal;
      }

      // Sıradaki / Aktif vakit vurgusu
      if (itemEl) {
        if (targetNext && targetNext === vakit) {
          itemEl.classList.add('is-active');
        } else {
          itemEl.classList.remove('is-active');
        }
      }
    });
  };

  // Renk Paleti ve Aydınlık Mod Fonksiyonları
  window.applyBasitColor = function(color) {
    var validColors = ['turkuaz', 'zumrut', 'safir', 'kehribar', 'murdum'];
    validColors.forEach(function(c) {
      document.body.classList.remove('basit-color-' + c);
    });
    if (color && validColors.includes(color)) {
      document.body.classList.add('basit-color-' + color);
      localStorage.setItem('kbem_basit_color', color);
    } else {
      localStorage.removeItem('kbem_basit_color');
    }

    // Aktif çip vurgusu
    document.querySelectorAll('.basit-cp-chip').forEach(function(chip) {
      if (color && chip.classList.contains('chip-' + color)) {
        chip.style.borderColor = '#ffffff';
        chip.style.transform = 'scale(1.15)';
      } else {
        chip.style.borderColor = 'transparent';
        chip.style.transform = 'scale(1)';
      }
    });
  };

  window.applyBasitLightMode = function(isLight) {
    var iconEl = document.getElementById('basitThemeIcon');
    if (isLight) {
      document.body.classList.add('basit-light');
      localStorage.setItem('kbem_basit_light', 'true');
      if (iconEl) iconEl.textContent = '🌙';
    } else {
      document.body.classList.remove('basit-light');
      localStorage.setItem('kbem_basit_light', 'false');
      if (iconEl) iconEl.textContent = '☀️';
    }
  };

  window.toggleBasitLightMode = function() {
    var currentlyLight = document.body.classList.contains('basit-light');
    window.applyBasitLightMode(!currentlyLight);
  };

  window.toggleBasitColorBar = function() {
    var bar = document.getElementById('basitColorPaletteBar');
    if (bar) {
      bar.style.display = (bar.style.display === 'none' || !bar.style.display) ? 'flex' : 'none';
    }
  };

  window.initBasitTheme = function() {
    // Kayıtlı renk ve aydınlık modunu yükle
    var savedColor = localStorage.getItem('kbem_basit_color');
    if (savedColor) window.applyBasitColor(savedColor);

    var savedLight = localStorage.getItem('kbem_basit_light') === 'true';
    if (savedLight) window.applyBasitLightMode(true);

    window.renderBasitGrid();
    
    // Eğer bugün vakitleri hafızada yoksa otomatik yüklemeyi tetikle
    if (typeof window.autoLoadPrayerTimes === 'function' && (!window.todayTimes || Object.keys(window.todayTimes).length === 0)) {
      window.autoLoadPrayerTimes();
    }

    updateBasitDashboard();
    setTimeout(updateBasitDashboard, 150);
    setTimeout(updateBasitDashboard, 500);
    setTimeout(updateBasitDashboard, 1200);
  };

  document.addEventListener('DOMContentLoaded', function() {
    if (document.body.classList.contains('tema-basit')) {
      window.initBasitTheme();
    }
  });

})();

