/* ===== KBEM Asistan - App Router ===== */
function syncNativeSettings() {
  if (window.AndroidWidget && typeof window.AndroidWidget.getAllSettingsJson === 'function') {
    try {
      const raw = window.AndroidWidget.getAllSettingsJson();
      if (raw) {
        const data = JSON.parse(raw);
        Object.keys(data).forEach(key => {
          const val = data[key];
          if (val !== null && val !== undefined && String(val).trim().length > 0) {
            localStorage.setItem(key, String(val).trim());
          }
        });
      }
    } catch(e) {
      console.warn('syncNativeSettings error:', e);
    }
  } else if (window.AndroidWidget && typeof window.AndroidWidget.getSetting === 'function') {
    ['kbemCity', 'kbemDist', 'kbemCountry', 'yahu_selected_city', 'yahu_selected_district', 'yahu_selected_country', 'kbemSetupThemeChoice', 'kbemLayoutTheme', 'kbemLightTheme'].forEach(key => {
      try {
        const val = window.AndroidWidget.getSetting(key);
        if (val && String(val).trim().length > 0) {
          localStorage.setItem(key, String(val).trim());
        }
      } catch(e) {}
    });
  }
}
syncNativeSettings();

let geoData = null;
let currentScreen = 'anasayfa';
let geoDataLoaded = false;
let geoDataPromise = null;

const HATIM_TOTAL_PAGES = 604;
const HATIM_PROGRESS_KEY = 'yahuHatimProgressV1';
const HATIM_SESSIONS_KEY = 'yahuHatimSessionsV1';
const HATIM_ACCORDION_KEY = 'yahuHatimAccordionOpenV1';

function getHatimTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

function normalizeHatimPages(value) {
  if (!Array.isArray(value)) return [];
  const unique = new Set();
  value.forEach(page => {
    const num = Number(page);
    if (Number.isInteger(num) && num >= 1 && num <= HATIM_TOTAL_PAGES) unique.add(num);
  });
  return Array.from(unique).sort((a, b) => a - b);
}

function readHatimProgress() {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(HATIM_PROGRESS_KEY) || '{}');
  } catch (e) {
    raw = {};
  }
  const visitedPages = normalizeHatimPages(raw.visitedPages);
  const fallbackLastPage = visitedPages.length ? visitedPages[visitedPages.length - 1] : 1;
  const lastPage = Number(raw.lastPage);
  return {
    visitedPages,
    lastPage: Number.isInteger(lastPage) && lastPage >= 1 && lastPage <= HATIM_TOTAL_PAGES ? lastPage : fallbackLastPage,
    startedAt: raw.startedAt || '',
    updatedAt: raw.updatedAt || ''
  };
}

function saveHatimProgress(progress) {
  localStorage.setItem(HATIM_PROGRESS_KEY, JSON.stringify({
    visitedPages: normalizeHatimPages(progress.visitedPages),
    lastPage: Math.max(1, Math.min(HATIM_TOTAL_PAGES, Number(progress.lastPage) || 1)),
    startedAt: progress.startedAt || '',
    updatedAt: progress.updatedAt || ''
  }));
}

function readHatimSessions() {
  let raw;
  try {
    raw = JSON.parse(localStorage.getItem(HATIM_SESSIONS_KEY) || '[]');
  } catch (e) {
    raw = [];
  }
  return Array.isArray(raw) ? raw.filter(item => typeof item === 'string').slice(-60) : [];
}

function saveHatimSessions(items) {
  localStorage.setItem(HATIM_SESSIONS_KEY, JSON.stringify(items.slice(-60)));
}

function getHatimTodaySessionCount() {
  const today = getHatimTodayKey();
  return readHatimSessions().filter(item => item.slice(0, 10) === today).length;
}

function getHatimStats() {
  const progress = readHatimProgress();
  const completed = progress.visitedPages.length;
  const percent = Math.round((completed / HATIM_TOTAL_PAGES) * 100);
  const remainingPages = HATIM_TOTAL_PAGES - completed;
  const started = completed > 0 || !!progress.startedAt;
  const completedAll = remainingPages === 0;
  return {
    completed,
    percent,
    remainingPercent: 100 - percent,
    remainingPages,
    lastPage: progress.lastPage || 1,
    todaySessions: getHatimTodaySessionCount(),
    started,
    completedAll
  };
}

function isHatimHomeExpanded() {
  return localStorage.getItem(HATIM_ACCORDION_KEY) === 'true';
}

function setHatimHomeExpanded(expanded) {
  localStorage.setItem(HATIM_ACCORDION_KEY, expanded ? 'true' : 'false');
}

function toggleHatimHomeAccordion() {
  const stats = getHatimStats();
  if (!stats.started) return;
  setHatimHomeExpanded(!isHatimHomeExpanded());
  renderHatimDashboard();
}

function renderHatimDashboard() {
  const stats = getHatimStats();
  const reminder = 'Bugün hatime ' + stats.todaySessions + '/2 defa devam edildi. Sabah ve akşam kısa bir okuma ayırın.';
  const foot = stats.completedAll
    ? 'Hatim tamamen okundu. Allah kabul etsin.'
    : stats.remainingPages + ' sayfa kaldı. Son sayfa: ' + stats.lastPage + '.';
  const stateText = stats.completedAll ? 'Hatim tamamen okundu' : 'Devam ediyor';
  const mappings = {
    hatimPercentHome: '%' + stats.percent + ' okundu',
    hatimPercentBadgeHome: '%' + stats.percent,
    hatimRemainingHome: '%' + stats.remainingPercent + ' kaldı',
    hatimProgressFootHome: foot,
    hatimPercentModule: '%' + stats.percent + ' okundu',
    hatimRemainingModule: '%' + stats.remainingPercent + ' kaldı',
    hatimProgressFootModule: foot,
    hatimReadPages: String(stats.completed),
    hatimRemainingPages: String(stats.remainingPages),
    hatimLastPage: String(stats.lastPage),
    hatimTodayBadge: 'Bugün ' + stats.todaySessions + '/2',
    hatimCollapsedStateHome: stateText,
    hatimCompletedStateHome: stateText,
    hatimCompletedStateModule: stateText
  };
  Object.keys(mappings).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = mappings[id];
  });
  ['hatimReminderNote', 'hatimReminderModule'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = reminder;
  });
  ['hatimProgressFillHome', 'hatimProgressFillModule'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.width = stats.percent + '%';
  });
  const homeCard = document.getElementById('hatimHomeCard');
  if (homeCard) homeCard.hidden = !stats.started;
  const homeDetails = document.getElementById('hatimHomeDetails');
  const accordionIcon = document.getElementById('hatimAccordionIcon');
  const expanded = stats.started && isHatimHomeExpanded();
  if (homeDetails) homeDetails.hidden = !expanded;
  if (accordionIcon) accordionIcon.textContent = expanded ? '−' : '+';
}

function openHatimModule() {
  navigateTo('hatim');
  renderHatimDashboard();
}

function openHatimReader() {
  location.href = 'kuran.html?mode=hatim';
}

function resetHatimProgress() {
  if (!confirm('Hatim modülü ilerlemesi sıfırlansın mı? Mevcut Kur\'an okuyucu ilerlemesi etkilenmez.')) return;
  localStorage.removeItem(HATIM_PROGRESS_KEY);
  localStorage.removeItem(HATIM_SESSIONS_KEY);
  localStorage.removeItem(HATIM_ACCORDION_KEY);
  renderHatimDashboard();
}

window.addEventListener('focus', renderHatimDashboard);
document.addEventListener('visibilitychange', () => { if (!document.hidden) renderHatimDashboard(); });

function navigateTo(screen) {
  currentScreen = screen;
  closeMenu();
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const screenEl = document.getElementById(screen + 'Screen');
  const navEl = document.querySelector(`.nav-item[data-screen="${screen}"]`);
  if (screenEl) screenEl.classList.add('active');
  if (navEl) navEl.classList.add('active');
  if (screen === 'anasayfa') {
    document.body.classList.add('on-home');
  } else {
    document.body.classList.remove('on-home');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (window.i18n) {
    try { i18n.applyTranslations(); } catch(e) {}
  }

  if (screen === 'elifba' && typeof initElifba === 'function') initElifba();
  if (screen === 'hadis' && typeof initHadis === 'function') initHadis();
  if (screen === 'dua' && typeof initDuaKosesi === 'function') initDuaKosesi();
  if (screen === 'ilmihal' && typeof initIlmihal === 'function') initIlmihal();
  if (screen === 'gunler' && typeof initGunler === 'function') initGunler();
  if (screen === 'hatim' && typeof renderHatimDashboard === 'function') renderHatimDashboard();
  // ne yapıyor: Zekat ekranı açıldığında kayıtlı zekat verilerini yükler ve hesaplamayı yeniler.
  // neden böyle: Kullanıcının zekat sayfasını her açtığında güncel durumu görebilmesi için.
  if (screen === 'zekat' && typeof yukleZekatVerileri === 'function') yukleZekatVerileri();
  // ne yapıyor: Ramazan ekranı açıldığında 30 günlük oruç takvimini ve istatistiklerini başlatır.
  // neden böyle: Takvim hücrelerinin ve istatistiklerin anlık olarak çizilip güncellenmesi için.
  if (screen === 'ramazan' && typeof initRamazanTakibi === 'function') initRamazanTakibi();
  // ne yapıyor: Zikir yolu ekranı açıldığında oyunlaştırılmış zikir haritasını ve kilit durumlarını çizer.
  // neden böyle: Zikir yolu düğümlerinin son güncel konumlarını anlık yüklemek amacıyla.
  if (screen === 'zikiryolu' && typeof initZikirYolu === 'function') initZikirYolu();
  if (screen === 'esmaulhusna' && typeof initEsmaulHusna === 'function') initEsmaulHusna();
  if (screen === 'cuma' && typeof renderCumaMessages === 'function') renderCumaMessages();
  if (screen === 'kaza' && typeof renderKazaDashboard === 'function') renderKazaDashboard();
  // ne yapıyor: Oyunlar ekranı açıldığında başarı skorunu ve oyun seçim modüllerini yükler.
  // neden böyle: Kazanılan en yüksek puan durumunun anlık ekranda senkronize olması için.
  if (screen === 'games' && typeof initOyunlar === 'function') initOyunlar();
  if (screen === 'vakitler') {
    if (typeof window.renderPrayerTimesImmediate === 'function') {
      window.renderPrayerTimesImmediate();
    } else if (typeof autoLoadPrayerTimes === 'function') {
      autoLoadPrayerTimes(true);
    }
    if (typeof focusTodayInImsakiye === 'function') setTimeout(focusTodayInImsakiye, 350);
  }
  if (screen === 'kible' && typeof startQiblaCompass === 'function') {
    startQiblaCompass();
  } else if (screen !== 'kible' && typeof stopQiblaCompass === 'function') {
    stopQiblaCompass();
  }
}

function handleAndroidBack() {
  // 1. Zikirmatik Tam Ekran Odak Modu açıksa kapat
  const zikirModal = document.getElementById('zikirFocusModal');
  if (zikirModal && (zikirModal.classList.contains('active') || zikirModal.style.display === 'flex' || zikirModal.style.display === 'block')) {
    if (typeof closeZikirFocusMode === 'function') {
      closeZikirFocusMode();
    } else {
      zikirModal.classList.remove('active');
      zikirModal.style.display = 'none';
    }
    return true;
  }

  // 2. Namaz & Kerahat Çarkı Modalı
  const kadranModal = document.getElementById('vakitKadranModal');
  if (kadranModal && kadranModal.classList.contains('active')) {
    kadranModal.classList.remove('active');
    return true;
  }

  // 3. Ezan ve Bildirim Sesi Seçim Modalı
  const soundModal = document.getElementById('soundPickerModal');
  if (soundModal && (soundModal.classList.contains('active') || soundModal.style.display === 'flex' || soundModal.style.display === 'block')) {
    if (typeof closeSoundPickerModal === 'function') {
      closeSoundPickerModal();
    } else {
      soundModal.classList.remove('active');
      soundModal.style.display = 'none';
    }
    return true;
  }

  // 4. Tema Stüdyosu Modalı
  const themeModal = document.getElementById('themeStudioModal');
  if (themeModal && (themeModal.classList.contains('active') || themeModal.style.display === 'flex' || themeModal.style.display === 'block')) {
    if (typeof closeThemeStudioModal === 'function') {
      closeThemeStudioModal();
    } else {
      themeModal.classList.remove('active');
      themeModal.style.display = 'none';
    }
    return true;
  }

  // 5. Konum Seçim Modalı
  const locModal = document.getElementById('locationModal');
  if (locModal && (locModal.classList.contains('active') || locModal.style.display === 'flex' || locModal.style.display === 'block')) {
    if (typeof closeLocationModal === 'function') {
      closeLocationModal();
    } else {
      locModal.classList.remove('active');
      locModal.style.display = 'none';
    }
    return true;
  }

  // 6. Ezan Bildirim Popup Modalı
  const ezanPopup = document.getElementById('ezanPopupModal');
  if (ezanPopup && (ezanPopup.classList.contains('active') || ezanPopup.style.display === 'flex' || ezanPopup.style.display === 'block')) {
    if (typeof closeEzanPopup === 'function') {
      closeEzanPopup();
    } else {
      ezanPopup.classList.remove('active');
      ezanPopup.style.display = 'none';
    }
    return true;
  }

  // 7. Basit Tema Modül Düzenleme Modalı
  const basitModModal = document.getElementById('basitModulesModal');
  if (basitModModal && (basitModModal.classList.contains('active') || basitModModal.style.display === 'flex' || basitModModal.style.display === 'block')) {
    if (typeof closeBasitModulesModal === 'function') {
      closeBasitModulesModal();
    } else {
      basitModModal.classList.remove('active');
      basitModModal.style.display = 'none';
    }
    return true;
  }

  // 8. Geri Bildirim Modalı
  const feedbackModal = document.getElementById('feedbackModal');
  if (feedbackModal && (feedbackModal.classList.contains('active') || feedbackModal.style.display === 'flex' || feedbackModal.style.display === 'block')) {
    if (typeof closeFeedbackModal === 'function') {
      closeFeedbackModal();
    } else {
      feedbackModal.classList.remove('active');
      feedbackModal.style.display = 'none';
    }
    return true;
  }

  // 9. Destek & Oyun Modalları
  const gameModalIds = ['modal_destek', 'modal_kelime_oyunu', 'modal_duello', 'modal_nur_harfleri', 'zy_completion_modal', 'scPrayerPromptModal'];
  for (let i = 0; i < gameModalIds.length; i++) {
    const gm = document.getElementById(gameModalIds[i]);
    if (gm && (gm.classList.contains('active') || (gm.style.display && gm.style.display !== 'none'))) {
      gm.classList.remove('active');
      gm.style.display = 'none';
      return true;
    }
  }

  // 10. Genel aktif modal veya çekmeceler
  const activeAnyModal = document.querySelector('.modal-overlay.active, .modal.active, .drawer.active, .sheet-modal.active, .sound-modal-backdrop.active, .basit-mod-modal-overlay.active');
  if (activeAnyModal) {
    activeAnyModal.classList.remove('active');
    activeAnyModal.style.display = 'none';
    return true;
  }

  // 11. Yan Menü Overlay açıksa kapat
  const menu = document.getElementById('menuOverlay');
  if (menu && menu.classList.contains('active')) {
    closeMenu();
    return true;
  }

  // 12. Ana sayfa dışındaki bir ekrandaysak ana sayfaya dön
  if (currentScreen && currentScreen !== 'anasayfa') {
    navigateTo('anasayfa');
    return true;
  }

  return false;
}

// Menu
function openMenu() { document.getElementById('menuOverlay').classList.add('active'); }
function closeMenu() { document.getElementById('menuOverlay').classList.remove('active'); }

function loadGeoData() {
  if (geoDataPromise) return geoDataPromise;
  // ne yapıyor: İl/ilçe listesini önce yerel data/il-ilce.json dosyasından çekmeyi dener, hata alırsa internetten fallback yapar.
  // neden böyle: Çevrimdışı (offline-first) çalışabilmek ve ağ bağlantısı olmadığında uygulamanın açılışta donmasını önlemek için.
  geoDataPromise = fetch('../data/il-ilce.json')
    .then(r => {
      if (!r.ok) throw new Error('Yerel dosya okunamadı');
      return r.json();
    })
    .catch(() => {
      return fetch('https://raw.githubusercontent.com/snrylmz/il-ilce-json/master/js/il-ilce.json')
        .then(r => r.json());
    })
    .then(d => { geoData = d.data; geoDataLoaded = true; return d; })
    .catch(() => { geoDataLoaded = false; });
  return geoDataPromise;
}

function ensureGeoData(callback) {
  if (geoDataLoaded) { callback(); return; }
  loadGeoData().then(() => { if (geoDataLoaded) callback(); });
}

function capitalTR(s) {
  if (!s) return '';
  return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1).toLocaleLowerCase('tr-TR');
}

function normalizeLocationName(value) {
  return String(value || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/[^a-z0-9çğıöşü]/g, '');
}

function findLocationOption(options, value) {
  const wanted = normalizeLocationName(value);
  return Array.from(options).find(option => normalizeLocationName(option.value) === wanted) || null;
}

window.PRAYER_COUNTRIES = (window.OFFICIAL_DIYANET_COUNTRIES && window.OFFICIAL_DIYANET_COUNTRIES.length > 0)
  ? window.OFFICIAL_DIYANET_COUNTRIES
  : [
      { id: '2', name: 'Türkiye', code: 'TÜRKİYE', diyanetId: '2' },
      { id: '13', name: 'Almanya', code: 'GERMANY', diyanetId: '13' },
      { id: '21', name: 'Fransa', code: 'FRANCE', diyanetId: '21' },
      { id: '35', name: 'Avusturya', code: 'AUSTRIA', diyanetId: '35' },
      { id: '4', name: 'Hollanda', code: 'NETHERLANDS', diyanetId: '4' },
      { id: '11', name: 'Belçika', code: 'BELGIUM', diyanetId: '11' },
      { id: '49', name: 'İsviçre', code: 'SWITZERLAND', diyanetId: '49' },
      { id: '15', name: 'İngiltere (Birleşik Krallık)', code: 'UNITED KINGDOM', diyanetId: '15' },
      { id: '33', name: 'Amerika Birleşik Devletleri', code: 'UNITED STATES', diyanetId: '33' },
      { id: '5', name: 'Azerbaycan', code: 'AZERBAIJAN', diyanetId: '5' },
      { id: '1', name: 'Kuzey Kıbrıs', code: 'NORTHERN CYPRUS', diyanetId: '1' },
      { id: '26', name: 'Danimarka', code: 'DENMARK', diyanetId: '26' },
      { id: '12', name: 'İsveç', code: 'SWEDEN', diyanetId: '12' },
      { id: '36', name: 'Norveç', code: 'NORWAY', diyanetId: '36' },
      { id: '8', name: 'İtalya', code: 'ITALY', diyanetId: '8' },
      { id: '23', name: 'İspanya', code: 'SPAIN', diyanetId: '23' },
      { id: '59', name: 'Avustralya', code: 'AUSTRALIA', diyanetId: '59' },
      { id: '52', name: 'Kanada', code: 'CANADA', diyanetId: '52' },
      { id: '9', name: 'Bosna Hersek', code: 'BOSNIA-HERZEGOVINA', diyanetId: '9' },
      { id: '18', name: 'Kosova', code: 'KOSOVO', diyanetId: '18' },
      { id: '28', name: 'Kuzey Makedonya', code: 'NORTH MACEDONIA', diyanetId: '28' },
      { id: '25', name: 'Arnavutluk', code: 'ALBANIA', diyanetId: '25' },
      { id: '44', name: 'Bulgaristan', code: 'BULGARIA', diyanetId: '44' },
      { id: '22', name: 'Yunanistan', code: 'GREECE', diyanetId: '22' },
      { id: '37', name: 'Romanya', code: 'ROMANIA', diyanetId: '37' },
      { id: '207', name: 'Rusya', code: 'RUSSIA', diyanetId: '207' },
      { id: '64', name: 'Suudi Arabistan', code: 'SAUDI ARABIA', diyanetId: '64' },
      { id: '93', name: 'Birleşik Arap Emirlikleri', code: 'UNITED ARAB EMIRATES', diyanetId: '93' },
      { id: '94', name: 'Katar', code: 'QATAR', diyanetId: '94' },
      { id: '133', name: 'Kuveyt', code: 'KUWAIT', diyanetId: '133' },
      { id: '131', name: 'Özbekistan', code: 'UZBEKISTAN', diyanetId: '131' },
      { id: '92', name: 'Kazakistan', code: 'KAZAKHSTAN', diyanetId: '92' },
      { id: '168', name: 'Kırgızistan', code: 'KYRGYZSTAN', diyanetId: '168' },
      { id: '159', name: 'Türkmenistan', code: 'TURKMENISTAN', diyanetId: '159' },
      { id: '101', name: 'Tacikistan', code: 'TAJIKISTAN', diyanetId: '101' },
      { id: '189', name: 'Mısır', code: 'EGYPT', diyanetId: '189' },
      { id: '145', name: 'Fas', code: 'MOROCCO', diyanetId: '145' },
      { id: '86', name: 'Cezayir', code: 'ALGERIA', diyanetId: '86' },
      { id: '118', name: 'Tunus', code: 'TUNISIA', diyanetId: '118' },
      { id: '124', name: 'Irak', code: 'IRAQ', diyanetId: '124' },
      { id: '192', name: 'Ürdün', code: 'JORDAN', diyanetId: '192' },
      { id: '42', name: 'Lübnan', code: 'LEBANON', diyanetId: '42' },
      { id: '204', name: 'Filistin', code: 'PALESTINE', diyanetId: '204' },
      { id: '116', name: 'Japonya', code: 'JAPAN', diyanetId: '116' },
      { id: '128', name: 'Güney Kore', code: 'SOUTH KOREA', diyanetId: '128' },
      { id: '107', name: 'Malezya', code: 'MALAYSIA', diyanetId: '107' },
      { id: '117', name: 'Endonezya', code: 'INDONESIA', diyanetId: '117' },
      { id: '77', name: 'Pakistan', code: 'PAKISTAN', diyanetId: '77' },
      { id: '187', name: 'Hindistan', code: 'INDIA', diyanetId: '187' },
      { id: '177', name: 'Bangladeş', code: 'BANGLADESH', diyanetId: '177' },
      { id: '146', name: 'Brezilya', code: 'BRAZIL', diyanetId: '146' },
      { id: '199', name: 'Arjantin', code: 'ARGENTINA', diyanetId: '199' },
      { id: '53', name: 'Meksika', code: 'MEXICO', diyanetId: '53' },
      { id: '67', name: 'Güney Afrika', code: 'SOUTH AFRICA', diyanetId: '67' },
      { id: '193', name: 'Yeni Zelanda', code: 'NEW ZEALAND', diyanetId: '193' },
      { id: '41', name: 'Finlandiya', code: 'FINLAND', diyanetId: '41' },
      { id: '39', name: 'Polonya', code: 'POLAND', diyanetId: '39' },
      { id: '16', name: 'Çekya', code: 'CZECHIA', diyanetId: '16' },
      { id: '7', name: 'Macaristan', code: 'HUNGARY', diyanetId: '7' },
      { id: '32', name: 'İrlanda', code: 'IRELAND', diyanetId: '32' },
      { id: '45', name: 'Portekiz', code: 'PORTUGAL', diyanetId: '45' }
    ];

window.diyanetLocationCache = {
  states: {},
  districts: {}
};

async function fetchDiyanetStates(countryId) {
  if (window.diyanetLocationCache.states[countryId]) {
    return window.diyanetLocationCache.states[countryId];
  }
  try {
    const res = await fetch(`https://ezanvakti.emushaf.net/sehirler/${countryId}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        window.diyanetLocationCache.states[countryId] = data;
        return data;
      }
    }
  } catch (e) {
    console.warn('eMushaf sehirler alinamadi, imsakiyem deneniyor:', e);
  }
  try {
    const res2 = await fetch(`https://ezanvakti.imsakiyem.com/api/locations/states?countryId=${countryId}&limit=500`);
    if (res2.ok) {
      const root = await res2.json();
      if (root.data && Array.isArray(root.data)) {
        const mapped = root.data.map(x => ({ SehirID: x._id, SehirAdi: x.name, SehirAdiEn: x.name_en }));
        window.diyanetLocationCache.states[countryId] = mapped;
        return mapped;
      }
    }
  } catch (e) {}
  return [];
}

async function fetchDiyanetDistricts(stateId) {
  if (window.diyanetLocationCache.districts[stateId]) {
    return window.diyanetLocationCache.districts[stateId];
  }
  try {
    const res = await fetch(`https://ezanvakti.emushaf.net/ilceler/${stateId}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        window.diyanetLocationCache.districts[stateId] = data;
        return data;
      }
    }
  } catch (e) {
    console.warn('eMushaf ilceler alinamadi, imsakiyem deneniyor:', e);
  }
  try {
    const res2 = await fetch(`https://ezanvakti.imsakiyem.com/api/locations/districts?stateId=${stateId}&limit=500`);
    if (res2.ok) {
      const root = await res2.json();
      if (root.data && Array.isArray(root.data)) {
        const mapped = root.data.map(x => ({ IlceID: x._id, IlceAdi: x.name, IlceAdiEn: x.name_en }));
        window.diyanetLocationCache.districts[stateId] = mapped;
        return mapped;
      }
    }
  } catch (e) {}
  return [];
}

function getSavedCountry() { return localStorage.getItem('kbemCountry') || 'Türkiye'; }
function getSavedCity() { return localStorage.getItem('kbemCity') || 'Mardin'; }
function getSavedDist() { return localStorage.getItem('kbemDist') || 'Midyat'; }

function setSavedCountry(country) {
  localStorage.setItem('kbemCountry', country);
  if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
    try { window.AndroidWidget.setSetting('kbemCountry', country); } catch(e) {}
  }
}

function setSavedCity(c, d, country) {
  if (country) setSavedCountry(country);
  localStorage.setItem('kbemCity', c);
  localStorage.setItem('kbemDist', d);
  localStorage.setItem('kbemUseLocation', 'false');
  if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
    try {
      window.AndroidWidget.setSetting('kbemCity', c);
      window.AndroidWidget.setSetting('kbemDist', d);
      window.AndroidWidget.setSetting('kbemUseLocation', 'false');
    } catch(e) {}
  }
}

function populateCountrySelect(selectId, selectedVal) {
  const s = document.getElementById(selectId);
  if (!s) return;
  s.innerHTML = '';
  window.PRAYER_COUNTRIES.forEach(c => {
    const o = document.createElement('option');
    o.value = c.name;
    o.textContent = c.name;
    o.setAttribute('data-id', c.diyanetId || '');
    o.setAttribute('data-code', c.code || '');
    s.appendChild(o);
  });
  s.value = selectedVal || getSavedCountry();
}

window.onCountryChange = function(countryName) {
  setSavedCountry(countryName);
  populateCitySelect();
};

window.onSetupCountryChange = function(countryName) {
  setSavedCountry(countryName);
  populateSetupCitySelect();
};

// Location Modal
function openLocationModal() {
  const modal = document.getElementById('locationModal');
  if (modal) modal.classList.add('active');
  populateCountrySelect('countrySelect');
  ensureGeoData(populateCitySelect);
}

function closeLocationModal() {
  if (window.prayerLocationApplyPending) return;
  const modal = document.getElementById('locationModal');
  if (modal) modal.classList.remove('active');
}

async function populateCitySelect() {
  const s = document.getElementById('citySelect');
  const distSelect = document.getElementById('distSelect');
  if (!s) return;
  const country = getSavedCountry();
  s.innerHTML = '<option value="">Yükleniyor...</option>';
  if (distSelect) distSelect.innerHTML = '<option value="">Önce İl/Şehir Seçiniz</option>';

  const foundCountry = window.PRAYER_COUNTRIES.find(c => c.name === country || c.code === country);
  const isTurkey = !foundCountry || foundCountry.name === 'Türkiye' || foundCountry.code === 'Turkey';

  if (!isTurkey && foundCountry) {
    const countryId = foundCountry.diyanetId || '13';
    const states = await fetchDiyanetStates(countryId);
    s.innerHTML = '';
    if (states && states.length > 0) {
      states.forEach(st => {
        const o = document.createElement('option');
        const stName = st.SehirAdi || st.name || st;
        o.value = stName;
        o.textContent = stName;
        o.setAttribute('data-id', st.SehirID || st._id || '');
        s.appendChild(o);
      });
    } else {
      const o = document.createElement('option');
      o.value = foundCountry.name;
      o.textContent = foundCountry.name;
      s.appendChild(o);
    }
  } else {
    s.innerHTML = '';
    if (geoData) {
      geoData.forEach(il => {
        const o = document.createElement('option');
        o.value = o.textContent = il.il_adi;
        s.appendChild(o);
      });
    }
  }

  const savedCity = getSavedCity();
  const cityOption = findLocationOption(s.options, savedCity);
  s.value = cityOption ? cityOption.value : (s.options[0] ? s.options[0].value : '');
  populateDistSelect(s.value);
}

async function populateDistSelect(city) {
  const s = document.getElementById('distSelect');
  const citySelect = document.getElementById('citySelect');
  if (!s) return;
  s.innerHTML = '<option value="">Yükleniyor...</option>';
  const country = getSavedCountry();
  const foundCountry = window.PRAYER_COUNTRIES.find(c => c.name === country || c.code === country);
  const isTurkey = !foundCountry || foundCountry.name === 'Türkiye' || foundCountry.code === 'Turkey';

  if (!isTurkey && foundCountry) {
    const selectedOption = citySelect ? citySelect.options[citySelect.selectedIndex] : null;
    const stateId = selectedOption ? selectedOption.getAttribute('data-id') : null;
    let districts = [];
    if (stateId) {
      districts = await fetchDiyanetDistricts(stateId);
    }
    s.innerHTML = '';
    if (districts && districts.length > 0) {
      districts.forEach(dst => {
        const o = document.createElement('option');
        const dstName = dst.IlceAdi || dst.name || dst;
        o.value = dstName;
        o.textContent = dstName;
        o.setAttribute('data-id', dst.IlceID || dst._id || '');
        s.appendChild(o);
      });
    } else {
      const o = document.createElement('option');
      o.value = city || 'Merkez';
      o.textContent = (city || 'Merkez') + ' (Merkez)';
      s.appendChild(o);
    }
  } else {
    s.innerHTML = '';
    if (geoData && city) {
      const cityObj = geoData.find(c => (c.il_adi || c.name) === city);
      const ilceler = cityObj ? (cityObj.ilceler || []) : [];
      ilceler.forEach(ilce => {
        const o = document.createElement('option');
        const ilceAdi = typeof ilce === 'string' ? ilce : (ilce.ilce_adi || ilce.name || '');
        o.value = o.textContent = ilceAdi;
        s.appendChild(o);
      });
    }
  }

  const savedDist = getSavedDist();
  const distOption = findLocationOption(s.options, savedDist);
  s.value = distOption ? distOption.value : (s.options[0] ? s.options[0].value : '');
}

function applyLocation() {
  const country = document.getElementById('countrySelect')?.value || getSavedCountry();
  const c = document.getElementById('citySelect').value;
  const d = document.getElementById('distSelect').value;
  setSavedCountry(country);
  beginPrayerLocationApply(c, d, 'main');
}

window.prayerLocationApplyPending = false;
window.prayerLocationApplyRequest = '';

function setPrayerLocationApplyUi(source, loading, message, success) {
  const button = document.getElementById(source === 'setup' ? 'setupLocationApplyButton' : 'locationApplyButton');
  const status = document.getElementById(source === 'setup' ? 'setupLocationStatus' : 'locationApplyStatus');
  if (button) {
    button.disabled = loading;
    button.classList.toggle('is-loading', loading);
    button.setAttribute('aria-busy', String(loading));
  }
  if (status) {
    status.textContent = message || '';
    status.classList.toggle('is-error', success === false);
    status.classList.toggle('is-success', success === true);
  }
}

function beginPrayerLocationApply(city, district, source) {
  if (window.prayerLocationApplyPending) return;
  if (!city || !district) {
    setPrayerLocationApplyUi(source, false, 'Lütfen il ve ilçe seçin.', false);
    return;
  }
  window.prayerLocationApplyPending = true;
  const requestId = source + '-' + Date.now();
  window.prayerLocationApplyRequest = requestId;
  sessionStorage.setItem('kbemPrayerLocationApplySource', source);
  setPrayerLocationApplyUi(source, true, 'Namaz vakitleri indiriliyor…');
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.applyPrayerLocation === 'function') {
      window.AndroidWidget.applyPrayerLocation(city, district, requestId);
      return;
    }
    setSavedCity(city, district);
    Promise.resolve(typeof loadPrayerTimes === 'function' ? loadPrayerTimes(district, city) : false)
      .then(result => onPrayerLocationApplyResult(requestId, result !== false,
        result === false ? 'Namaz vakitleri indirilemedi.' : 'Namaz vakitleri indirildi'))
      .catch(error => onPrayerLocationApplyResult(requestId, false, error && error.message ? error.message : 'Bağlantı hatası'));
  } catch(error) {
    onPrayerLocationApplyResult(requestId, false, error && error.message ? error.message : 'Bağlantı hatası');
  }
}

window.onPrayerLocationApplyResult = function(requestId, success, message) {
  if (requestId && window.prayerLocationApplyRequest && requestId !== window.prayerLocationApplyRequest) return;
  const source = sessionStorage.getItem('kbemPrayerLocationApplySource') || 'main';
  window.prayerLocationApplyPending = false;
  window.prayerLocationApplyRequest = '';
  setPrayerLocationApplyUi(source, false, message || (success ? 'Namaz vakitleri indirildi' : 'Namaz vakitleri indirilemedi'), !!success);
  if (!success) return;
  const city = document.getElementById(source === 'setup' ? 'setupCitySelect' : 'citySelect')?.value;
  const district = document.getElementById(source === 'setup' ? 'setupDistSelect' : 'distSelect')?.value;
  if (city && district) setSavedCity(city, district);
  if (typeof loadPrayerTimes === 'function') loadPrayerTimes(district, city);
  if (source === 'main') {
    window.setTimeout(() => {
      document.getElementById('locationModal')?.classList.remove('active');
      setPrayerLocationApplyUi('main', false, '');
    }, 850);
  }
};

// PWA Install
let deferredPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const banner = document.getElementById('installBanner');
  if (banner) {
    banner.classList.add('show');
  }
});

window.addEventListener('appinstalled', () => {
  const banner = document.getElementById('installBanner');
  if (banner) banner.classList.remove('show');
  deferredPrompt = null;
});

document.addEventListener('DOMContentLoaded', () => {
  if (typeof window.i18n !== 'undefined' && typeof window.i18n.init === 'function') {
    window.i18n.init();
  }

  const btn = document.getElementById('installBtn');
  const banner = document.getElementById('installBanner');
  if (!btn || !banner) {
    // Alert kontrolünü DOM hazır olduğunda mutlaka yap (Android interface enjeksiyon gecikmesini tolore etmek için 300ms gecikmeli)
    setTimeout(checkFirstSetupAlert, 300);
    return;
  }

  // beforeinstallprompt olayının DOMContentLoaded'den önce tetiklenme olasılığına karşı kontrol
  if (deferredPrompt) {
    banner.classList.add('show');
  }

  btn.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    try {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      banner.classList.remove('show');
    } catch (_) {
      // prompt() rejects if already handled or not in user gesture
    }
    deferredPrompt = null;
  });

  setTimeout(checkFirstSetupAlert, 300);
});

// Service Worker & HTTPS Check
if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
  console.warn("KBEM YaHU PWA Uyarısı: Canlı sunucularda PWA özellikleri ve 'Yükle' butonunun aktif olabilmesi için bağlantınızın HTTPS (SSL Sertifikalı) olması zorunludur! Mevcut bağlantı güvenli değil (HTTP).");
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ===== TEMA YÖNETİMİ (v1.34.0 - Tek Tema: İslami Gece) =====
// Neden böyle: Çoklu tema kaldırıldı, tek imza teması kalıcıdır.
function applySettingsFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const city = params.get('kbemCity');
  const dist = params.get('kbemDist');
  const useLoc = params.get('kbemUseLocation');
  const theme = params.get('kbemTheme');
  const layoutTheme = params.get('kbemLayoutTheme');
  const preAlarm = params.get('kbemPreAlarm');
  
  const sabahImsak = params.get('kbemSabahImsakta');
  const cumaSessiz = params.get('kbemCumaSessiz');
  const namazSessiz = params.get('kbemNamazSessiz');

  if (city) localStorage.setItem('kbemCity', city);
  if (dist) localStorage.setItem('kbemDist', dist);
  if (useLoc) localStorage.setItem('kbemUseLocation', useLoc);
  if (theme) localStorage.setItem('kbemTheme', theme);
  if (layoutTheme && ['islami-gece','yeni-arayuz','salahcircle','kum-zumrut','basit','nebevi','nebevi-tema'].includes(layoutTheme)) {
    localStorage.setItem('kbemLayoutTheme', layoutTheme);
  } else if (layoutTheme === 'turkuaz-ezan') {
    localStorage.setItem('kbemLayoutTheme', 'islami-gece');
    localStorage.setItem('kbemSetupThemeChoice', 'islami-gece');
  }
  const screenParam = params.get('screen') || params.get('tab');
  if (screenParam) {
    setTimeout(function() { if (typeof navigateTo === 'function') navigateTo(screenParam); }, 250);
  }
  if (params.get('menu') === 'open') {
    setTimeout(function() { if (typeof openMenu === 'function') openMenu(); }, 350);
  }
  if (preAlarm) localStorage.setItem('kbemPreAlarm', preAlarm);
  
  if (sabahImsak) localStorage.setItem('kbemSabahImsakta', sabahImsak);
  if (cumaSessiz) localStorage.setItem('kbemCumaSessiz', cumaSessiz);
  if (namazSessiz) localStorage.setItem('kbemNamazSessiz', namazSessiz);

  const vakitler = ['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'];
  vakitler.forEach(v => {
    const val = params.get('kbemAlarm_' + v);
    if (val) localStorage.setItem('kbemAlarm_' + v, val);
  });
}

// Tema kilidi açıldı: Kayıtlı layout temasını uygula (body.className'i ezmez)
function initTheme() {
  const layout = localStorage.getItem('kbemLayoutTheme') || 'islami-gece';
  const choice = localStorage.getItem('kbemSetupThemeChoice') || layout;
  if (typeof window.applyThemeChoice === 'function') {
    window.applyThemeChoice(choice);
  } else if (typeof applyLayoutTheme === 'function') {
    applyLayoutTheme(layout);
  }
}

// Stub: Eski kod referansları için boş fonksiyon
function openThemeModal() {}
function closeThemeModal() {}
function applyTheme(themeName, element, isInit) {}

// Init
document.addEventListener('DOMContentLoaded', () => {
  if (window.i18n) {
    try { i18n.init(); } catch(e) {}
  }
  applySettingsFromUrl();
  initTheme();
  loadGeoData();

  if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.syncAllSettings) {
    window.AndroidWidget.syncAllSettings();
  }
  var params = new URLSearchParams(window.location.search);
  var tab = params.get('tab');
  if (tab && ['anasayfa','vakitler','elifba','hadis','ilmihal','gunler','hatim','zikirmatik','ayarlar'].indexOf(tab) !== -1) {
    navigateTo(tab);
  }
});

// ===== Zikirmatik =====
const DEFAULT_ZIKIRLER = [
  {
    id: 'subhanallah',
    name: 'Sübhânallah',
    names: { tr: 'Sübhânallah', en: 'SubhanAllah', ar: 'سُبْحَانَ اللّٰهِ' },
    arabic: 'سُبْحَانَ اللّٰهِ',
    meaning: 'Allah’ı bütün noksan sıfatlardan tenzih ederim.',
    meanings: {
      tr: 'Allah’ı bütün noksan sıfatlardan tenzih ederim.',
      en: 'Glory be to Allah above all imperfections.',
      ar: 'أنزه الله عن كل نقص وعيب.'
    }
  },
  {
    id: 'elhamdulillah',
    name: 'Elhamdülillah',
    names: { tr: 'Elhamdülillah', en: 'Alhamdulillah', ar: 'اَلْحَمْدُ لِلّٰهِ' },
    arabic: 'اَلْحَمْدُ لِلّٰهِ',
    meaning: 'Hamd ve şükür Allah’a mahsustur.',
    meanings: {
      tr: 'Hamd ve şükür Allah’a mahsustur.',
      en: 'All praise and gratitude belong to Allah.',
      ar: 'الثناء والشكر لله وحده.'
    }
  },
  {
    id: 'allahu-ekber',
    name: 'Allahu Ekber',
    names: { tr: 'Allahu Ekber', en: 'Allahu Akbar', ar: 'اَللّٰهُ أَكْبَرُ' },
    arabic: 'اَللّٰهُ أَكْبَرُ',
    meaning: 'Allah en büyüktür.',
    meanings: {
      tr: 'Allah en büyüktür.',
      en: 'Allah is the Greatest.',
      ar: 'الله أعظم وأجل من كل شيء.'
    }
  },
  {
    id: 'kelime-i-tevhid',
    name: 'Lâ ilâhe illallâh',
    names: { tr: 'Lâ ilâhe illallâh', en: 'La ilaha illallah', ar: 'لَا إِلٰهَ إِلَّا اللّٰهُ' },
    arabic: 'لَا إِلٰهَ إِلَّا اللّٰهُ',
    meaning: 'Allah’tan başka ilâh yoktur.',
    meanings: {
      tr: 'Allah’tan başka ilâh yoktur.',
      en: 'There is no god worthy of worship except Allah.',
      ar: 'لا معبود بحق إلا الله وحده لا شريك له.'
    }
  },
  {
    id: 'havkale',
    name: 'Lâ havle ve lâ kuvvete',
    names: { tr: 'Lâ havle ve lâ kuvvete', en: 'La hawla wa la quwwata', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ' },
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ',
    meaning: 'Güç ve kuvvet ancak Allah’ın yardımıyladır.',
    meanings: {
      tr: 'Güç ve kuvvet ancak Allah’ın yardımıyladır.',
      en: 'There is no power nor strength except with Allah.',
      ar: 'لا تحول ولا قوة على طاعة الله إلا بإعانة الله.'
    }
  },
  {
    id: 'subhanallahil-azim',
    name: 'Sübhânallâhi’l-Azîm',
    names: { tr: 'Sübhânallâhi’l-Azîm', en: 'SubhanAllahil Azeem', ar: 'سُبْحَانَ اللّٰهِ الْعَظِيمِ وَبِحَمْدِهِ' },
    arabic: 'سُبْحَانَ اللّٰهِ الْعَظِيمِ وَبِحَمْدِهِ',
    meaning: 'Yüce Allah’ı hamdiyle birlikte tenzih ederim.',
    meanings: {
      tr: 'Yüce Allah’ı hamdiyle birlikte tenzih ederim.',
      en: 'Glory be to Allah the Almighty, with His praise.',
      ar: 'تسبيح الله العظيم وبحمده.'
    }
  },
  {
    id: 'salavat',
    name: 'Salavat-ı Şerife',
    names: { tr: 'Salavat-ı Şerife', en: 'Salawat on Prophet', ar: 'الصلاة على النبي' },
    arabic: 'اَللّٰهُمَّ صَلِّ عَلٰى سَيِّدِنَا مُحَمَّدٍ',
    meaning: 'Allah’ım, Efendimiz Muhammed’e salât eyle.',
    meanings: {
      tr: 'Allah’ım, Efendimiz Muhammed’e salât eyle.',
      en: 'O Allah, bestow blessings upon our Prophet Muhammad.',
      ar: 'اللهم صل وسلم وبارك على سيدنا محمد.'
    }
  },
  {
    id: 'istigfar',
    name: 'Estağfirullah',
    names: { tr: 'Estağfirullah', en: 'Astaghfirullah', ar: 'أَسْتَغْفِرُ اللّٰهَ' },
    arabic: 'أَسْتَغْفِرُ اللّٰهَ',
    meaning: 'Allah’tan bağışlanma dilerim.',
    meanings: {
      tr: 'Allah’tan bağışlanma dilerim.',
      en: 'I seek forgiveness from Allah.',
      ar: 'أطلب المغفرة والتوبة من الله تعالى.'
    }
  }
];

const ZIKIR_BILGILERI = {
  tr: [
    '“Sübhânallâhi’l-Azîm ve bi-hamdihî” zikrini söyleyen kimse için cennette bir hurma ağacı dikileceği rivayet edilmiştir.',
    'Miraç gecesi Hz. İbrahim’in “Lâ havle ve lâ kuvvete illâ billâh” diyerek cennete fidan dikmeyi çoğaltmayı tavsiye ettiği rivayet edilir.',
    'Salavat getirmek, Hz. Peygamber’i anmanın ve ona dua etmenin en güzel yollarındandır.',
    'Az da olsa düzenli yapılan amel kıymetlidir. Zikrinizi acele etmeden, anlamını düşünerek sürdürün.'
  ],
  en: [
    'Whoever says "SubhanAllahil Azeem wa bi-hamdihi", a palm tree is planted for them in Paradise.',
    'Prophet Ibrahim advised to plant more saplings in Paradise by repeating "La hawla wa la quwwata illa billah".',
    'Sending blessings upon Prophet Muhammad is among the most rewarding forms of remembrance.',
    'Consistent and mindful dhikr is beloved to Allah. Reflect on the meaning while counting.'
  ],
  ar: [
    'من قال: سبحان الله العظيم وبحمده، غُرست له نخلة في الجنة.',
    'أكثر من قول: لا حول ولا قوة إلا بالله، فإنها غراس الجنة.',
    'الصلاة على النبي ﷺ من أعظم القربات وأجل الطاعات.',
    'أحب الأعمال إلى الله أدومها وإن قل، داوم على الأذكار بتدبر وخشوع.'
  ]
};

let zikirState;
try { zikirState=JSON.parse(localStorage.getItem('yahuZikirState')||'{}'); } catch(e) { zikirState={}; }
zikirState.custom=Array.isArray(zikirState.custom)?zikirState.custom:[]; zikirState.stats=zikirState.stats||{}; zikirState.counts=zikirState.counts||{};
let activeZikirId=zikirState.active||DEFAULT_ZIKIRLER[0].id, zikirCount=Number(zikirState.counts[activeZikirId]||0);

function allZikirler(){return DEFAULT_ZIKIRLER.concat(zikirState.custom)}
function persistZikir(){zikirState.active=activeZikirId;zikirState.counts[activeZikirId]=zikirCount;localStorage.setItem('yahuZikirState',JSON.stringify(zikirState))}
function escapeZikir(v){const d=document.createElement('div');d.textContent=v;return d.innerHTML}

function getZikirName(z) {
  const lang = (window.i18n && window.i18n.getCurrentLanguage()) || 'tr';
  if (z.names && z.names[lang]) return z.names[lang];
  return z.name || (z.names && z.names.tr) || z.id;
}

function getZikirMeaning(z) {
  const lang = (window.i18n && window.i18n.getCurrentLanguage()) || 'tr';
  if (z.meanings && z.meanings[lang]) return z.meanings[lang];
  return z.meaning || (z.meanings && z.meanings.tr) || '';
}

function renderZikir(){
  const lang = (window.i18n && window.i18n.getCurrentLanguage()) || 'tr';
  const items = allZikirler();
  const active = items.find(z => z.id === activeZikirId) || items[0];
  activeZikirId = active.id;
  zikirCount = Number(zikirState.counts[activeZikirId] || 0);

  const zikirListEl = document.getElementById('zikirList');
  if (zikirListEl) {
    const lbl = (window.i18n ? i18n.t('select_dhikr') : 'Zikir Seçin');
    zikirListEl.innerHTML = `
      <div class="zikir-select-wrap">
        <label for="zikirSelectDropdown" class="zikir-select-label">${escapeZikir(lbl)}</label>
        <select id="zikirSelectDropdown" class="zikir-select-dropdown" onchange="selectZikir(this.value)">
          ${items.map(z => `<option value="${z.id}" ${z.id === activeZikirId ? 'selected' : ''}>${escapeZikir(getZikirName(z))}</option>`).join('')}
        </select>
      </div>
    `;
  }

  const arEl = document.getElementById('zikirArabic');
  if (arEl) arEl.textContent = active.arabic;

  const mnEl = document.getElementById('zikirMeaning');
  if (mnEl) mnEl.textContent = getZikirMeaning(active);

  const cntEl = document.getElementById('zikirCount');
  if (cntEl) cntEl.textContent = zikirCount;

  const infoList = ZIKIR_BILGILERI[lang] || ZIKIR_BILGILERI['tr'];
  const infoEl = document.getElementById('zikirInfo');
  if (infoEl) infoEl.textContent = infoList[Math.floor(zikirCount / 33) % infoList.length];

  updateZkProgressRing();
}

function updateZkProgressRing() {
  const lap = (zikirCount % 33);
  const totalLaps = Math.floor(zikirCount / 33);
  
  const ring = document.getElementById('zkRingFill');
  if (ring) {
    const circumference = 552.92;
    const progress = lap / 33;
    const offset = circumference - (circumference * progress);
    ring.style.strokeDashoffset = offset;
  }
  
  const lapBadge = document.getElementById('zkLapBadge');
  if (lapBadge) lapBadge.textContent = `${lap} / 33`;
  
  const totalTur = document.getElementById('zkTotalTur');
  if (totalTur) totalTur.textContent = `${totalLaps}. Tur`;
}

function selectZikir(id){
  persistZikir();
  activeZikirId = id;
  renderZikir();
}

function getActiveZikirData() {
  const items = allZikirler();
  const active = (items && items.length > 0) ? (items.find(z => z.id === activeZikirId) || items[0]) : null;
  return {
    id: active ? active.id : 1,
    name: active ? getZikirName(active) : 'Sübhânallâh',
    arabic: active ? (active.arabic || '') : 'سُبْحَانَ اللّٰهِ',
    meaning: active ? getZikirMeaning(active) : 'Allah\'ı her türlü eksiklikten tenzih ederim.'
  };
}

let zikirVibrateEnabled = true;

function openZikirFocusMode() {
  const modal = document.getElementById('zikirFocusModal');
  if (!modal) return;
  
  try {
    const cur = getActiveZikirData();
    const titleEl = document.getElementById('zfTitle');
    const arabicEl = document.getElementById('zfArabic');
    const meaningEl = document.getElementById('zfMeaning');
    const countEl = document.getElementById('zfCount');
    const badgeEl = document.getElementById('zfTargetBadge');

    if (titleEl) titleEl.textContent = cur.name;
    if (arabicEl) arabicEl.textContent = cur.arabic || '';
    if (meaningEl) meaningEl.textContent = cur.meaning || '';
    if (countEl) countEl.textContent = zikirCount;
    
    const lap = (zikirCount % 33);
    const totalLaps = Math.floor(zikirCount / 33);
    if (badgeEl) {
      const tLap = window.i18n ? i18n.t('statistics') : 'Tur';
      badgeEl.textContent = `${lap} / 33 (${totalLaps} ${tLap})`;
    }

    // Zikir çekerken ekranın kapanmasını engelle
    if (typeof window.AndroidWidget !== 'undefined' && typeof window.AndroidWidget.setKeepScreenOn === 'function') {
      try { window.AndroidWidget.setKeepScreenOn(true); } catch(e) {}
    }
  } catch(err) {
    console.error('Focus mode data error:', err);
  }

  modal.classList.add('active');
}

function exitZikirFocusMode(e) {
  if (e) e.stopPropagation();
  const modal = document.getElementById('zikirFocusModal');
  if (modal) modal.classList.remove('active');
  const cntEl = document.getElementById('zikirCount');
  if (cntEl) cntEl.innerText = zikirCount;
  
  // Odak modundan çıkınca ekran uykusunu normale döndür
  if (typeof window.AndroidWidget !== 'undefined' && typeof window.AndroidWidget.setKeepScreenOn === 'function') {
    try { window.AndroidWidget.setKeepScreenOn(false); } catch(e) {}
  }

  renderZikir();
}

function handleFocusBackgroundTap(e) {
  // Ekrana rastgele dokunulduğunda da zikret
  incrementZikirFromFocus(e);
}

function incrementZikirFromFocus(e) {
  if (e) e.stopPropagation();
  incrementZikir(false);
  
  const circle = document.getElementById('zfMainCircle');
  if (circle) {
    circle.classList.add('pressed');
    setTimeout(() => circle.classList.remove('pressed'), 120);
  }
}

function resetZikirFromFocus(e) {
  if (e) e.stopPropagation();
  resetZikir();
  const countEl = document.getElementById('zfCount');
  if (countEl) countEl.textContent = '0';
  const badgeEl = document.getElementById('zfTargetBadge');
  if (badgeEl) badgeEl.textContent = '0 / 33 (0 Tur)';
}

function toggleZikirVibrate(e) {
  if (e) e.stopPropagation();
  zikirVibrateEnabled = !zikirVibrateEnabled;
  const btn = document.getElementById('zfVibrateToggle');
  if (btn) {
    btn.innerHTML = zikirVibrateEnabled
      ? '<span>📳</span> <span>Titreşim: Açık</span>'
      : '<span>📴</span> <span>Titreşim: Kapalı</span>';
  }
  const mainIcon = document.getElementById('zkVibeIcon');
  if (mainIcon) {
    mainIcon.textContent = zikirVibrateEnabled ? '📳' : '📴';
  }
  const mainBtn = document.getElementById('zkVibeBtn');
  if (mainBtn) {
    mainBtn.style.opacity = zikirVibrateEnabled ? '1' : '0.6';
  }
  if (window.showToast) {
    showToast(zikirVibrateEnabled ? 'Titreşim Açıldı' : 'Titreşim Kapatıldı');
  }
}

function incrementZikir(openFocus = true){
  zikirCount++;
  persistZikir();
  
  const cntEl = document.getElementById('zikirCount');
  if (cntEl) cntEl.innerText = zikirCount;
  
  const zfCountEl = document.getElementById('zfCount');
  if (zfCountEl) zfCountEl.textContent = zikirCount;

  const badgeEl = document.getElementById('zfTargetBadge');
  if (badgeEl) {
    const lap = (zikirCount % 33);
    const totalLaps = Math.floor(zikirCount / 33);
    badgeEl.textContent = `${lap} / 33 (${totalLaps} Tur)`;
  }
  
  if (zikirCount % 33 === 0) {
    const lang = (window.i18n && window.i18n.getCurrentLanguage()) || 'tr';
    const infoList = ZIKIR_BILGILERI[lang] || ZIKIR_BILGILERI['tr'];
    const infoEl = document.getElementById('zikirInfo');
    if (infoEl) infoEl.textContent = infoList[Math.floor(zikirCount / 33) % infoList.length];
    if (zikirVibrateEnabled && navigator.vibrate) navigator.vibrate([40, 60, 40]);
  } else if (zikirVibrateEnabled && navigator.vibrate) {
    navigator.vibrate(40);
  }

  updateZkProgressRing();

  // İlk tıklamada tam ekran odak modunu aç
  const modal = document.getElementById('zikirFocusModal');
  if (openFocus && modal && !modal.classList.contains('active')) {
    openZikirFocusMode();
  }
}

function resetZikir(){
  zikirCount = 0;
  persistZikir();
  const cntEl = document.getElementById('zikirCount');
  if (cntEl) cntEl.innerText = zikirCount;
  const zfCountEl = document.getElementById('zfCount');
  if (zfCountEl) zfCountEl.textContent = '0';
  if (zikirVibrateEnabled && navigator.vibrate) navigator.vibrate([30, 50, 30]);
  updateZkProgressRing();
}

function toggleZikirForm(){
  const f = document.getElementById('zikirForm');
  if (f) f.classList.toggle('show');
}

function saveCustomZikir(){
  const name = document.getElementById('newZikirName').value.trim();
  const arabic = document.getElementById('newZikirArabic').value.trim();
  const meaning = document.getElementById('newZikirMeaning').value.trim();
  if (!name || !arabic || !meaning) {
    alert(window.i18n && window.i18n.getCurrentLanguage() === 'en' ? 'Please fill in all fields.' : 'Lütfen tüm alanları doldurun.');
    return;
  }
  const item = { id: 'custom-' + Date.now(), name, arabic, meaning };
  zikirState.custom.push(item);
  activeZikirId = item.id;
  persistZikir();
  ['newZikirName', 'newZikirArabic', 'newZikirMeaning'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  toggleZikirForm();
  renderZikir();
}

function showZikirTab(tab){
  document.getElementById('zikirCounterPanel').classList.toggle('active', tab === 'counter');
  document.getElementById('zikirStatsPanel').classList.toggle('active', tab === 'stats');
  document.getElementById('zikirCounterTab').classList.toggle('active', tab === 'counter');
  document.getElementById('zikirStatsTab').classList.toggle('active', tab === 'stats');
  if (tab === 'stats') renderZikirStats();
}

function renderZikirStats(){
  const day = new Date().toISOString().slice(0, 10);
  const items = allZikirler();
  let total = 0, today = 0;
  const rows = items.map(z => {
    const s = zikirState.stats[z.id] || { total: 0, days: {} };
    total += s.total || 0;
    today += (s.days && s.days[day]) || 0;
    return { z, s };
  }).filter(x => x.s.total > 0);

  const tToday = window.i18n ? i18n.t('today_count') : 'Bugün';
  const tTotal = window.i18n ? i18n.t('total_count') : 'Toplam';
  const tTypes = window.i18n ? i18n.t('dhikr_types') : 'Zikir çeşidi';
  const tEmpty = window.i18n ? i18n.t('no_dhikr_recorded') : 'Henüz zikir kaydı yok.';

  document.getElementById('zikirStatsSummary').innerHTML = `
    <div><b>${today}</b><span>${tToday}</span></div>
    <div><b>${total}</b><span>${tTotal}</span></div>
    <div><b>${rows.length}</b><span>${tTypes}</span></div>
  `;
  document.getElementById('zikirStatsList').innerHTML = rows.length
    ? rows.sort((a, b) => b.s.total - a.s.total).map(x => `<div class="zikir-stat-row"><span>${escapeZikir(getZikirName(x.z))}</span><b>${x.s.total}</b></div>`).join('')
    : `<p class="zikir-empty">${tEmpty}</p>`;
}
document.addEventListener('DOMContentLoaded', renderZikir);

// ===== Ayarlar & İzinler =====
let wakeLock = null;
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
      alert("Harika! Ekran uyku modu devre dışı bırakıldı. Uygulama açıkken ekranınız kapanmayacak.");
    } else {
      alert("Tarayıcınız veya cihazınız WakeLock (Ekranı Sürekli Açık Tutma) özelliğini desteklemiyor.");
    }
  } catch (err) {
    alert("İzin reddedildi veya hata oluştu: " + err.message);
  }
}

function checkUpdate() {
  // APK icindeyse native güncelleme kontrolu yap
  if (typeof window.AndroidWidget !== 'undefined' && typeof window.AndroidWidget.checkForUpdate === 'function') {
    window.AndroidWidget.checkForUpdate();
    return;
  }

  // Web tarayicisinda standart güncelleme (onbellek temizle)
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(registrations) {
      for(let registration of registrations) {
        registration.unregister();
      }
      alert("Onbellek temizlendi. Uygulama en güncel surum icin yeniden baslatiliyor...");
      window.location.reload(true);
    });
  } else {
    window.location.reload(true);
  }
}

function onNativeUpdateStatus(currentVersion, latestVersion, updateAvailable) {
  const status = document.getElementById('updateVersionStatus');
  if (!status) return;
  status.textContent = updateAvailable
    ? ('Mevcut: ' + currentVersion + ' • Yeni sürüm: ' + latestVersion)
    : ('Mevcut: ' + currentVersion + ' • Yeni sürüm bulunamadı');
  status.style.color = updateAvailable ? '#dcb360' : '';
}

function toggleSettingsPanel(panelId) {
  const panel = document.getElementById(panelId);
  if (!panel) return;
  const isActive = panel.classList.contains('active');
  
  // SmartAdmin akordeon mantigi: Diger panelleri kapat
  document.querySelectorAll('.settings-panel').forEach(p => {
    p.classList.remove('active');
  });
  
  if (!isActive) {
    panel.classList.add('active');
  }
}

function changeSegmentedSetting(key, value, button) {
  // ne yapiyor: Secilen alarm tipini kaydeder ve diger tum eslesen kontrol gruplarinda gunceller
  // neden boyle: Hem kurulum sihirbazinda hem de ana ayarlarda durumun senkronize kalmasi icin
  const allContainers = document.querySelectorAll(`.segmented-control[data-key="${key}"]`);
  allContainers.forEach(container => {
    container.querySelectorAll('.seg-option').forEach(btn => {
      btn.classList.remove('active');
      const onclickAttr = btn.getAttribute('onclick') || '';
      const onclickFnStr = btn.onclick ? btn.onclick.toString() : '';
      const matchesStr = `'${value}'`;
      const matchesDblStr = `"${value}"`;
      
      if (onclickAttr.indexOf(matchesStr) !== -1 || onclickAttr.indexOf(matchesDblStr) !== -1 ||
          onclickFnStr.indexOf(matchesStr) !== -1 || onclickFnStr.indexOf(matchesDblStr) !== -1) {
        btn.classList.add('active');
      }
    });
  });
  
  localStorage.setItem(key, value);
  
  if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
    try { window.AndroidWidget.setSetting(key, value); } catch(e) {}
  }
}

const PRAYER_NAMES_TR = {
  'Fajr': 'İmsak Vakti',
  'Sunrise': 'Güneş (Şuruk)',
  'Dhuhr': 'Öğle Vakti',
  'Asr': 'İkindi Vakti',
  'Maghrib': 'Akşam Vakti',
  'Isha': 'Yatsı Vakti'
};

const PRAYER_MAKAMS = {
  'Fajr': 'Sabâ Makamı (Fıtrata sükunet ve huşu verir)',
  'Sunrise': 'Güneş Doğuşu (Hafif ve huzurlu uyarı)',
  'Dhuhr': 'Rast Makamı (Neşe ve ferahlık makamı)',
  'Asr': 'Hicaz Makamı (Derinlik, tevazu ve hüzün makamı)',
  'Maghrib': 'Segâh Makamı (Mistik teslimiyet makamı)',
  'Isha': 'Uşşak Makamı (Geceye hazırlık ve dinlenme)'
};

const alarmSoundSettingOptions = [
  ['makam', '🎵 Vaktin Makam Ezanı', 'Osmanlı geleneği vakte özel makam', 'makam', 'Önerilen'],
  ['ezan_fatih_dinc', '🕌 Fatih Dinç Hoca - Ezan', 'Gönüllere ferahlık veren tam ezan', 'fatih', 'Yeni'],
  ['ezan_fatih_esselatu', '🕌 Fatih Dinç Hoca - Esselatü', 'Esselatü Vesselam (Sabah / İmsak çağrısı)', 'fatih', 'Yeni'],
  ['ezan_fatih_tekbir', '⭐ Fatih Dinç Hoca - Tekbir', 'Gür ve vakur tekbir sedası', 'fatih', 'Yeni'],
  ['ezan', '📢 Uzun Ezan', 'Geleneksel tam ezan', 'classic'],
  ['ezan_short', '⚡ Kısa Ezan (Tam Tekbir)', 'İlk tekbirler ve çağrı', 'classic'],
  ['beep', '🔔 Bip Sesi', 'Sade bildirim tonu', 'device'],
  ['ringtone', '📱 Telefon Zil Sesi', 'Cihazın varsayılan zil sesi', 'device'],
  ['notification', '💬 Telefon Bildirim Sesi', 'Cihazın varsayılan bildirim tonu', 'device'],
  ['alarm', '⏰ Telefon Alarm Sesi', 'Cihazın varsayılan alarm sesi', 'device'],
  ['custom', '📁 Özel Ses Seç…', 'Cihaz hafızasından dosya seçin', 'device'],
  ['none', '🔇 Sessiz', 'Yalnızca görsel bildirim', 'silent']
];

let pendingSettingsCustomSound = null;
let pendingSettingsSystemSound = null;
let activeModalPrayerKey = null;
let modalPreviewAudio = null;
let modalPreviewPlayingId = null;

function updateSoundTriggerLabel(prayerKey) {
  const select = document.querySelector('.settings-sound-select[data-key="kbemAlarm_' + prayerKey + '"]');
  const val = select ? select.value : (localStorage.getItem('kbemAlarm_' + prayerKey) || 'makam');
  const option = alarmSoundSettingOptions.find(o => o[0] === val);
  const labelEl = document.getElementById('soundLabel_' + prayerKey);
  const iconEl = document.getElementById('soundIcon_' + prayerKey);
  if (labelEl && option) {
    const parts = option[1].split(' ');
    const icon = parts[0];
    const textOnly = parts.slice(1).join(' ');
    if (iconEl) iconEl.textContent = icon;
    labelEl.textContent = textOnly;
  }
}

function initSettingsSoundSelects() {
  const defaultSounds = {
    'kbemAlarm_Fajr': 'makam',
    'kbemAlarm_Sunrise': 'none',
    'kbemAlarm_Dhuhr': 'makam',
    'kbemAlarm_Asr': 'makam',
    'kbemAlarm_Maghrib': 'makam',
    'kbemAlarm_Isha': 'makam'
  };
  document.querySelectorAll('.settings-sound-select').forEach(select => {
    const prayerKey = (select.dataset.key || '').replace('kbemAlarm_', '');
    const makamLabel = PRAYER_MAKAMS[prayerKey] ? ' (' + PRAYER_MAKAMS[prayerKey].split('(')[0].trim() + ')' : '';
    select.innerHTML = alarmSoundSettingOptions.map(option => {
      const label = option[0] === 'makam' ? (option[1] + makamLabel) : option[1];
      return '<option value="' + option[0] + '">' + label + '</option>';
    }).join('');
    const defaultVal = defaultSounds[select.dataset.key] || 'makam';
    const saved = localStorage.getItem(select.dataset.key) || defaultVal;
    select.value = saved;
    select.dataset.previous = saved;
    updateSoundTriggerLabel(prayerKey);
  });
}

function openSoundPickerModal(prayerKey) {
  activeModalPrayerKey = prayerKey;
  stopModalPreview();

  const titleEl = document.getElementById('soundModalTitle');
  const subEl = document.getElementById('soundModalSubtitle');
  const badgeEl = document.getElementById('soundModalBadge');
  const listEl = document.getElementById('soundModalOptionsList');
  const modalEl = document.getElementById('soundPickerModal');

  if (!modalEl || !listEl) return;

  const prayerName = PRAYER_NAMES_TR[prayerKey] || prayerKey;
  const makamInfo = PRAYER_MAKAMS[prayerKey] || '';

  if (titleEl) titleEl.textContent = prayerName + ' Sesi';
  if (subEl) subEl.textContent = makamInfo ? ('Osmanlı Makamı: ' + makamInfo) : 'Ses tercihinizi seçin';
  if (badgeEl) badgeEl.textContent = (prayerKey === 'Sunrise' ? '🌅' : (prayerKey === 'Fajr' ? '🌙' : '🕌'));

  const select = document.querySelector('.settings-sound-select[data-key="kbemAlarm_' + prayerKey + '"]');
  const currentValue = select ? select.value : (localStorage.getItem('kbemAlarm_' + prayerKey) || 'makam');

  let html = '';
  let currentGroup = '';

  alarmSoundSettingOptions.forEach(opt => {
    const [id, label, desc, category, badge] = opt;
    const isSelected = (id === currentValue);
    const parts = label.split(' ');
    const icon = parts[0];
    const title = parts.slice(1).join(' ');

    let groupTitle = '';
    if (category === 'makam' || category === 'fatih') {
      if (currentGroup !== 'makam_fatih') {
        currentGroup = 'makam_fatih';
        groupTitle = '<div class="sound-modal-section-title">🌟 Vakte Özel & Fatih Dinç Hoca Kayıtları</div>';
      }
    } else if (category === 'classic') {
      if (currentGroup !== 'classic') {
        currentGroup = 'classic';
        groupTitle = '<div class="sound-modal-section-title">📢 Klasik Ezanlar</div>';
      }
    } else if (category === 'device' || category === 'silent') {
      if (currentGroup !== 'device') {
        currentGroup = 'device';
        groupTitle = '<div class="sound-modal-section-title">📱 Tonlar & Cihaz Sesleri</div>';
      }
    }

    if (groupTitle) html += groupTitle;

    const badgeHtml = badge ? `<span class="sound-badge ${badge === 'Yeni' ? 'sound-badge-new' : 'sound-badge-rec'}">${badge}</span>` : '';
    const hasPreview = (id !== 'none');

    html += `
      <div class="sound-option-card ${isSelected ? 'selected' : ''}" id="soundCard_${id}" onclick="selectSoundOption('${id}', '${prayerKey}')">
        <div class="sound-option-left">
          <div class="sound-option-icon">${icon}</div>
          <div class="sound-option-info">
            <div class="sound-option-title-row">
              <span class="sound-option-title">${title}</span>
              ${badgeHtml}
            </div>
            <span class="sound-option-desc">${desc}</span>
          </div>
        </div>
        <div class="sound-option-actions">
          ${hasPreview ? `<button type="button" class="sound-preview-btn" id="previewBtn_${id}" onclick="toggleModalSoundPreview(event, '${id}', '${prayerKey}')" title="Ön Dinleme" aria-label="Ön Dinleme">▶</button>` : ''}
          <div class="sound-check-indicator ${isSelected ? '' : 'hidden'}">✓</div>
        </div>
      </div>
    `;
  });

  listEl.innerHTML = html;
  modalEl.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeSoundPickerModal() {
  const modalEl = document.getElementById('soundPickerModal');
  if (modalEl) modalEl.classList.remove('active');
  stopModalPreview();
  document.body.style.overflow = '';
}

function handleSoundModalBackdropClick(event) {
  if (event.target && event.target.id === 'soundPickerModal') {
    closeSoundPickerModal();
  }
}

function stopModalPreview() {
  if (modalPreviewAudio) {
    try { modalPreviewAudio.pause(); } catch (e) {}
    modalPreviewAudio = null;
  }
  if (window.AndroidWidget && typeof window.AndroidWidget.stopPrayerSound === 'function') {
    try { window.AndroidWidget.stopPrayerSound(); } catch (e) {}
  }
  if (modalPreviewPlayingId) {
    const btn = document.getElementById('previewBtn_' + modalPreviewPlayingId);
    if (btn) {
      btn.textContent = '▶';
      btn.classList.remove('playing');
    }
    modalPreviewPlayingId = null;
  }
}

function toggleModalSoundPreview(event, soundId, prayerKey) {
  if (event) event.stopPropagation();

  if (modalPreviewPlayingId === soundId) {
    stopModalPreview();
    return;
  }

  stopModalPreview();

  const btn = document.getElementById('previewBtn_' + soundId);
  if (btn) {
    btn.textContent = '⏹️';
    btn.classList.add('playing');
  }
  modalPreviewPlayingId = soundId;

  // 1. AndroidWidget köprüsü mevcutsa doğrudan Java MediaPlayer ile çal
  if (window.AndroidWidget && typeof window.AndroidWidget.previewSpecificSound === 'function') {
    window.AndroidWidget.previewSpecificSound(soundId, prayerKey);
    setTimeout(() => {
      if (modalPreviewPlayingId === soundId) stopModalPreview();
    }, 15000);
    return;
  }

  // 2. Web fallback (HTML5 Audio)
  const soundAudioMap = {
    'ezan_fatih_dinc': 'audio/ezan_fatih_dinc.mp3',
    'ezan_fatih_esselatu': 'audio/ezan_fatih_esselatu.mp3',
    'ezan_fatih_tekbir': 'audio/ezan_fatih_tekbir.mp3',
    'ezan_short': 'audio/ezan_short.mp3',
    'makam': 'audio/ezan_short.mp3',
    'ezan': 'audio/ezan.mp3'
  };

  const audioPath = soundAudioMap[soundId];
  if (audioPath) {
    modalPreviewAudio = new Audio(audioPath);
    modalPreviewAudio.play().catch(e => {
      console.warn('Audio play failed:', e);
      stopModalPreview();
    });
    modalPreviewAudio.onended = () => {
      stopModalPreview();
    };
    setTimeout(() => {
      if (modalPreviewPlayingId === soundId) stopModalPreview();
    }, 15000);
  } else {
    // Özel veya sistem sesi
    if (typeof showToast === 'function') showToast('Cihaz sesi ayarlandığında çalınır');
    setTimeout(() => {
      stopModalPreview();
    }, 1000);
  }
}

function selectSoundOption(soundId, prayerKey) {
  const select = document.querySelector('.settings-sound-select[data-key="kbemAlarm_' + prayerKey + '"]');
  if (!select) return;

  select.value = soundId;
  changeAlarmSoundSetting(select);
  updateSoundTriggerLabel(prayerKey);

  document.querySelectorAll('.sound-option-card').forEach(card => card.classList.remove('selected'));
  document.querySelectorAll('.sound-check-indicator').forEach(ind => ind.classList.add('hidden'));

  const card = document.getElementById('soundCard_' + soundId);
  if (card) {
    card.classList.add('selected');
    const ind = card.querySelector('.sound-check-indicator');
    if (ind) ind.classList.remove('hidden');
  }

  setTimeout(() => {
    closeSoundPickerModal();
  }, 220);
}

function changeAlarmSoundSetting(select) {
  const key = select.dataset.key;
  const prayerKey = key.replace('kbemAlarm_', '');
  const value = select.value;
  if (value === 'custom') {
    pendingSettingsCustomSound = select;
    if (window.AndroidWidget && AndroidWidget.requestCustomAlarmSound) {
      AndroidWidget.requestCustomAlarmSound(prayerKey);
    }
    return;
  }
  if (['ringtone', 'notification', 'alarm'].includes(value)
      && window.AndroidWidget && AndroidWidget.requestSystemAlarmSound) {
    pendingSettingsSystemSound = select;
    AndroidWidget.requestSystemAlarmSound(prayerKey, value);
    return;
  }
  select.dataset.previous = value;
  localStorage.setItem(key, value);
  updateSoundTriggerLabel(prayerKey);
  if (window.AndroidWidget && AndroidWidget.setSetting) AndroidWidget.setSetting(key, value);
}

window.onCustomSoundSelected = function(prayerKey, selected) {
  const key = 'kbemAlarm_' + prayerKey;
  const select = pendingSettingsCustomSound || document.querySelector('.settings-sound-select[data-key="' + key + '"]');
  if (!select) return;
  if (selected) {
    select.value = 'custom';
    select.dataset.previous = 'custom';
    localStorage.setItem(key, 'custom');
  } else {
    select.value = select.dataset.previous || 'ezan';
  }
  updateSoundTriggerLabel(prayerKey);
  pendingSettingsCustomSound = null;
};

window.onSystemSoundSelected = function(prayerKey, soundType, selected, title) {
  const key = 'kbemAlarm_' + prayerKey;
  const select = pendingSettingsSystemSound || document.querySelector('.settings-sound-select[data-key="' + key + '"]');
  if (!select) return;
  if (selected) {
    select.value = soundType;
    select.dataset.previous = soundType;
    localStorage.setItem(key, soundType);
    const option = select.querySelector('option[value="' + soundType + '"]');
    if (option && title) {
      const base = alarmSoundSettingOptions.find(item => item[0] === soundType);
      option.textContent = (base ? base[1] : 'Cihaz Sesi') + ' — ' + title;
    }
  } else {
    select.value = select.dataset.previous || 'ezan';
  }
  updateSoundTriggerLabel(prayerKey);
  pendingSettingsSystemSound = null;
};

function changeToggleSetting(key, checkbox) {
  // ne yapiyor: Switch checked durumuna gore ayar gunceller ve eslesen diger anahtarla senkronize eder
  const value = checkbox.checked ? 'true' : 'false';
  localStorage.setItem(key, value);
  
  const isSetup = checkbox.id.startsWith('setup_');
  const targetId = isSetup ? checkbox.id.replace('setup_', '') : 'setup_' + checkbox.id;
  const targetEl = document.getElementById(targetId);
  if (targetEl) {
    targetEl.checked = checkbox.checked;
  }
  
  if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
    try { window.AndroidWidget.setSetting(key, value); } catch(e) {}
  }
}

function saveSettings() {
  // Geriye uyumluluk icin stub
}

function savePreAlarm() {
  const el = document.getElementById('preAlarmSelect');
  if (el) {
    localStorage.setItem('kbemPreAlarm', el.value);
    const other = document.getElementById('setup_preAlarmSelect');
    if (other) other.value = el.value;
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemPreAlarm', el.value); } catch(e) {}
    }
  }
}

window.saveSetupPreAlarm = function() {
  const el = document.getElementById('setup_preAlarmSelect');
  if (el) {
    localStorage.setItem('kbemPreAlarm', el.value);
    const other = document.getElementById('preAlarmSelect');
    if (other) other.value = el.value;
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemPreAlarm', el.value); } catch(e) {}
    }
  }
};

function savePreAlarmSound() {
  const el = document.getElementById('preAlarmSoundSelect');
  if (el) {
    localStorage.setItem('kbemPreAlarmSound', el.value);
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemPreAlarmSound', el.value); } catch(e) {}
    }
  }
}

function saveCumaMuteSettings() {
  const beforeEl = document.getElementById('sett_kbemMuteBeforeCuma');
  const afterEl = document.getElementById('sett_kbemMuteAfterCuma');
  if (beforeEl) {
    localStorage.setItem('kbemMuteBeforeCuma', beforeEl.value);
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemMuteBeforeCuma', beforeEl.value); } catch(e) {}
    }
  }
  if (afterEl) {
    localStorage.setItem('kbemMuteAfterCuma', afterEl.value);
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemMuteAfterCuma', afterEl.value); } catch(e) {}
    }
  }
}

function saveNormalMuteSettings() {
  const beforeEl = document.getElementById('sett_kbemMuteBeforeNormal');
  const afterEl = document.getElementById('sett_kbemMuteAfterNormal');
  if (beforeEl) {
    localStorage.setItem('kbemMuteBeforeNormal', beforeEl.value);
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemMuteBeforeNormal', beforeEl.value); } catch(e) {}
    }
  }
  if (afterEl) {
    localStorage.setItem('kbemMuteAfterNormal', afterEl.value);
    if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
      try { window.AndroidWidget.setSetting('kbemMuteAfterNormal', afterEl.value); } catch(e) {}
    }
  }
}

function restoreMuteAndSoundSettings() {
  const preEl = document.getElementById('preAlarmSelect');
  if (preEl) {
    const v = localStorage.getItem('kbemPreAlarm');
    if (v !== null) preEl.value = v;
  }
  const preSoundEl = document.getElementById('preAlarmSoundSelect');
  if (preSoundEl) {
    const v = localStorage.getItem('kbemPreAlarmSound');
    if (v !== null) preSoundEl.value = v;
  }
  const cumaBefore = document.getElementById('sett_kbemMuteBeforeCuma');
  if (cumaBefore) {
    const v = localStorage.getItem('kbemMuteBeforeCuma');
    cumaBefore.value = (v !== null) ? v : '0';
  }
  const cumaAfter = document.getElementById('sett_kbemMuteAfterCuma');
  if (cumaAfter) {
    const v = localStorage.getItem('kbemMuteAfterCuma');
    cumaAfter.value = (v !== null) ? v : '0';
  }
  const normBefore = document.getElementById('sett_kbemMuteBeforeNormal');
  if (normBefore) {
    const v = localStorage.getItem('kbemMuteBeforeNormal');
    normBefore.value = (v !== null) ? v : '0';
  }
  const normAfter = document.getElementById('sett_kbemMuteAfterNormal');
  if (normAfter) {
    const v = localStorage.getItem('kbemMuteAfterNormal');
    normAfter.value = (v !== null) ? v : '0';
  }
}

document.addEventListener('DOMContentLoaded', restoreMuteAndSoundSettings);

function saveExtraSettings() {
  // Geriye uyumluluk icin stub
}

function testNotification() {
  // APK icindeyse native bildirim testi yap
  if (typeof window.AndroidWidget !== 'undefined' && typeof window.AndroidWidget.testNotification === 'function') {
    window.AndroidWidget.testNotification();
    return;
  }

  // Web tarayicisinda ise Web Notification API ile test et
  if ('Notification' in window) {
    if (Notification.permission === 'granted') {
      new Notification('KBEM YaHU - Test Bildirimi', {
        body: 'Ezan bildirimleri calisiyor! Namaz vakitleriniz basariyla ayarlandi.',
        icon: '../assets/icons/icon-192.png',
        vibrate: [200, 100, 200]
      });
      alert('Test bildirimi gonderildi! Ekranin ustunde gorunur olmali.');
    } else if (Notification.permission === 'denied') {
      alert('Bildirim izni reddedilmis. Tarayici ayarlarinizdan bildirimlere izin verin.');
    } else {
      Notification.requestPermission().then(function(permission) {
        if (permission === 'granted') {
          new Notification('KBEM YaHU - Test Bildirimi', {
            body: 'Ezan bildirimleri calisiyor! Namaz vakitleriniz basariyla ayarlandi.',
            icon: '../assets/icons/icon-192.png',
            vibrate: [200, 100, 200]
          });
        }
      });
    }
  } else {
    alert('Bu tarayici bildirimleri desteklemiyor.');
  }
}

let currentTestAudio = null;
let currentTestBtn = null;

function testAlarmSoundFor(prayerKey, btnEl) {
  if (currentTestBtn === btnEl) {
    if (currentTestAudio) {
      currentTestAudio.pause();
      currentTestAudio = null;
    }
    if (window.AndroidWidget && typeof window.AndroidWidget.testPrayerSound === 'function') {
      window.AndroidWidget.testPrayerSound(prayerKey);
    }
    btnEl.textContent = '▶';
    currentTestBtn = null;
    return;
  }
  if (currentTestAudio) {
    currentTestAudio.pause();
    currentTestAudio = null;
  }
  if (currentTestBtn) currentTestBtn.textContent = '▶';

  const select = document.querySelector(`.settings-sound-select[data-key="kbemAlarm_${prayerKey}"]`);
  const val = select ? select.value : (localStorage.getItem('kbemAlarm_' + prayerKey) || 'ezan');

  if (val === 'none') {
    if (typeof showToast === 'function') showToast('Sessiz mod seçili 🔇');
    else alert('Sessiz mod seçili 🔇');
    return;
  }

  if (btnEl) {
    btnEl.textContent = '⏹️';
    currentTestBtn = btnEl;
  }

  if (window.AndroidWidget && typeof window.AndroidWidget.testPrayerSound === 'function') {
    window.AndroidWidget.testPrayerSound(prayerKey);
    setTimeout(() => {
      if (btnEl) btnEl.textContent = '▶';
      currentTestBtn = null;
    }, 5000);
    return;
  }

  const audioMap = {
    'ezan_fatih_dinc': 'audio/ezan_fatih_dinc.mp3',
    'ezan_fatih_esselatu': 'audio/ezan_fatih_esselatu.mp3',
    'ezan_fatih_tekbir': 'audio/ezan_fatih_tekbir.mp3',
    'ezan_short': 'audio/ezan_short.mp3',
    'makam': 'audio/ezan_short.mp3',
    'ezan': 'audio/ezan.mp3'
  };

  const audioSrc = audioMap[val];
  if (audioSrc) {
    currentTestAudio = new Audio(audioSrc);
    currentTestAudio.play().catch(() => {});
    currentTestAudio.onended = () => {
      if (btnEl) btnEl.textContent = '▶';
      currentTestAudio = null;
      currentTestBtn = null;
    };
    setTimeout(() => {
      if (currentTestAudio) {
        currentTestAudio.pause();
        currentTestAudio = null;
        if (btnEl) btnEl.textContent = '▶';
        currentTestBtn = null;
      }
    }, 7000);
  } else {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch(e){}
    setTimeout(() => {
      if (btnEl) btnEl.textContent = '▶';
      currentTestBtn = null;
    }, 800);
  }
}

// Toplu Widget Ekleme (APK icinden calisir)
function showWidgetPinCard() {
  const card = document.getElementById('panelWidgets');
  if (card && typeof window.AndroidWidget !== 'undefined') {
    card.style.display = 'block';
  }
}

function pinPrayerWidgets() {
  if (typeof window.AndroidWidget !== 'undefined') {
    window.AndroidWidget.pinPrayerWidgets();
  } else {
    alert('Bu ozellik sadece APK uygulamasinda calisir.');
  }
}

function pinAllWidgets() {
  if (typeof window.AndroidWidget !== 'undefined') {
    window.AndroidWidget.pinAllWidgets();
  } else {
    alert('Bu ozellik sadece APK uygulamasinda calisir.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initSettingsSoundSelects();
  // Segmented alarm tiplerini yukle
  const vakitler = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  vakitler.forEach(v => {
    const saved = localStorage.getItem('kbemAlarm_' + v) || 'ezan';
    const container = document.querySelector(`.segmented-control[data-key="kbemAlarm_${v}"]`);
    if (container) {
      container.querySelectorAll('.seg-option').forEach(btn => btn.classList.remove('active'));
      const activeBtn = container.querySelector(`.seg-option[onclick*="'${saved}'"]`);
      if (activeBtn) activeBtn.classList.add('active');
    }
  });

  // Ön alarm suresini yukle
  const preAlarmSaved = localStorage.getItem('kbemPreAlarm');
  if (preAlarmSaved) {
    const el = document.getElementById('preAlarmSelect');
    if (el) el.value = preAlarmSaved;
  }

  // Toggle switch degerlerini yukle
  const extraKeys = ['kbemSabahImsakta', 'kbemCumaSessiz', 'kbemNamazSessiz', 'kbemPersistentWidget', 'kbemLockScreenVisible'];
  extraKeys.forEach(k => {
    let defaultValue = 'false';
    if (k === 'kbemPersistentWidget' || k === 'kbemLockScreenVisible' || k === 'kbemSabahImsakta' || k === 'kbemCumaSessiz') {
      defaultValue = 'true';
    }
    const saved = localStorage.getItem(k) || defaultValue;
    const el = document.getElementById('sett_' + k);
    if (el) {
      el.checked = (saved === 'true');
    }
  });

  const setupThemeChoice = localStorage.getItem('kbemSetupThemeChoice');
  let isLight = false;
  if (setupThemeChoice) {
    isLight = (setupThemeChoice === 'mavi-isik' || setupThemeChoice === 'islami-gece-aydinlik');
  } else {
    isLight = localStorage.getItem('kbemLightTheme') === 'true';
  }

  if (isLight) {
    document.documentElement.classList.add('light-theme');
    const lightSwitch = document.getElementById('sett_lightTheme');
    if (lightSwitch) lightSwitch.checked = true;
    updateMetaThemeColor('#F3F4F6');
  } else {
    document.documentElement.classList.remove('light-theme');
    const lightSwitch = document.getElementById('sett_lightTheme');
    if (lightSwitch) lightSwitch.checked = false;
    updateMetaThemeColor('#070B14');
  }

  const savedLayout = localStorage.getItem('kbemLayoutTheme');
  let layoutToApply = savedLayout || (setupThemeChoice === 'mavi-isik' ? 'yeni-arayuz' : 'islami-gece');
  applyLayoutTheme(layoutToApply);

  // ne yapiyor: Kaydedilmis vurgu rengini uygular
  applyAccentColor(localStorage.getItem('kbemAccentColor') || 'altin');

  // ne yapiyor: Kaydedilmis font boyutunu uygular
  applyFontSize(localStorage.getItem('kbemFontSize') || 'medium');

  // ne yapıyor: Sürüm bilgisini local surum.json dosyasından okur
  // neden böyle: Sürüm bilgisi tek merkezden (surum.json) yönetildiği için web arayüzünde de tutarlı gösterim sağlamak amacıyla
  const nativeVersion = (window.AndroidWidget && typeof window.AndroidWidget.getAppVersion === 'function')
    ? window.AndroidWidget.getAppVersion() : null;
  if (nativeVersion) {
    const versionEl = document.getElementById('appVersionText');
    if (versionEl) versionEl.textContent = 'Sürüm: ' + nativeVersion;
    const badge = document.getElementById('headerVersionBadge');
    if (badge) badge.textContent = nativeVersion;
    const updateStatus = document.getElementById('updateVersionStatus');
    if (updateStatus) updateStatus.textContent = 'Mevcut: ' + nativeVersion + ' • Yeni sürüm: kontrol edilmedi';
  }
  fetch('surum.json')
    .then(res => res.json())
    .then(data => {
      const v = data.version || data.versiyon;
      if (v) {
        const versionEl = document.getElementById('appVersionText');
        if (versionEl) versionEl.textContent = 'Sürüm: ' + v;
        const badge = document.getElementById('headerVersionBadge');
        if (badge && !nativeVersion) badge.textContent = v;
        const updateStatus = document.getElementById('updateVersionStatus');
        if (updateStatus) updateStatus.textContent = 'Mevcut: ' + v + ' • Yeni sürüm: kontrol edilmedi';
      }
    })
    .catch(() => {});

  renderHatimDashboard();
  setTimeout(() => {
    if (typeof showWidgetPinCard === 'function') showWidgetPinCard();
  }, 2000);
});

// ===== AKTİF GÜNLÜK KART PAYLAŞIM YARDIMCISI =====
// Neden böyle: HTML'de onclick="shareActiveDailyCard()" çağrılıyor, aktif pane'i otomatik tespit eder.
function shareActiveDailyCard() {
  const activePane = document.querySelector('.daily-tab-pane.active');
  if (!activePane) return;
  const textEl = activePane.querySelector('.pane-text');
  const authorEl = activePane.querySelector('.pane-author');
  const titleEl = activePane.querySelector('.pane-title');
  const text   = textEl   ? textEl.textContent   : '';
  const author = authorEl ? authorEl.textContent  : '';
  const title  = titleEl  ? titleEl.textContent   : 'Günün Paylaşımı';
  shareCardAsImage(title, text, author);
}

// Görsel kart oluşturucu fonksiyonları artık merkezi olarak js/card_generator.js modülünde yönetilmektedir.


function toggleLightTheme(active) {
  // ne yapiyor: Aydinlik tema aktifligine gore light-theme class ekler/cikarir ve meta theme-color gunceller
  // neden boyle: Kullanici tercihinin anlik olarak yansitilmasi ve ust durum cubugunun uyumlu renk almasi icin
  if (active) {
    document.documentElement.classList.add("light-theme");
    localStorage.setItem("kbemLightTheme", "true");
    updateMetaThemeColor("#F3F4F6");
  } else {
    document.documentElement.classList.remove("light-theme");
    localStorage.setItem("kbemLightTheme", "false");
    updateMetaThemeColor("#070B14");
  }
  const elMain = document.getElementById('sett_lightTheme');
  const elSetup = document.getElementById('setup_sett_lightTheme');
  if (elMain) elMain.checked = active;
  if (elSetup) elSetup.checked = active;
}

function updateMetaThemeColor(color) {
  let meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
}

function openThemeSelector() {
  var modal = document.getElementById('themeSelectModal');
  if (modal) {
    modal.classList.add('active');
    modal.style.display = 'flex';
    syncThemeModalSelection();
  } else {
    openThemeStudioModal();
  }
}

function closeThemeSelector() {
  var modal = document.getElementById('themeSelectModal');
  if (modal) {
    modal.classList.remove('active');
    modal.style.display = 'none';
  }
}

function selectThemeFromModal(themeChoice) {
  if (typeof window.applyThemeChoice === 'function') {
    window.applyThemeChoice(themeChoice);
  } else if (typeof applyLayoutTheme === 'function') {
    applyLayoutTheme(themeChoice);
  }
  syncThemeModalSelection();
  setTimeout(function() {
    closeThemeSelector();
  }, 220);
}

function syncThemeModalSelection() {
  var current = localStorage.getItem('kbemSetupThemeChoice') || localStorage.getItem('kbemLayoutTheme') || 'modern';
  var allThemes = [
    { key: 'modern', ids: ['modalTheme_modern', 'modalTheme_islami-gece'] },
    { key: 'islami-gece', ids: ['modalTheme_modern', 'modalTheme_islami-gece'] },
    { key: 'klasik', ids: ['modalTheme_klasik', 'modalTheme_islami-gece-aydinlik'] },
    { key: 'islami-gece-aydinlik', ids: ['modalTheme_klasik', 'modalTheme_islami-gece-aydinlik'] },
    { key: 'mavi-isik', ids: ['modalTheme_mavi-isik', 'modalTheme_yeni-arayuz'] },
    { key: 'yeni-arayuz', ids: ['modalTheme_mavi-isik', 'modalTheme_yeni-arayuz'] },
    { key: 'salahcircle', ids: ['modalTheme_salahcircle', 'modalTheme_kum-zumrut'] },
    { key: 'kum-zumrut', ids: ['modalTheme_salahcircle', 'modalTheme_kum-zumrut'] },
    { key: 'basit', ids: ['modalTheme_basit'] },
    { key: 'nebevi', ids: ['modalTheme_nebevi', 'modalTheme_nebevi-tema'] },
    { key: 'nebevi-tema', ids: ['modalTheme_nebevi', 'modalTheme_nebevi-tema'] }
  ];

  var activeModalId = 'modalTheme_modern';
  for (var i = 0; i < allThemes.length; i++) {
    if (allThemes[i].key === current) {
      activeModalId = allThemes[i].ids[0];
      break;
    }
  }

  var modalOptionIds = ['modalTheme_modern', 'modalTheme_klasik', 'modalTheme_mavi-isik', 'modalTheme_salahcircle', 'modalTheme_basit', 'modalTheme_nebevi'];
  modalOptionIds.forEach(function(optId) {
    var el = document.getElementById(optId);
    if (!el) return;
    var badge = el.querySelector('.theme-check-badge');
    if (optId === activeModalId) {
      el.style.borderColor = 'var(--primary, #d4a843)';
      el.style.background = 'rgba(212,168,67,0.15)';
      if (badge) badge.style.display = 'flex';
    } else {
      el.style.borderColor = 'var(--border, rgba(255,255,255,0.12))';
      el.style.background = 'rgba(255,255,255,0.03)';
      if (badge) badge.style.display = 'none';
    }
  });
}

/* ===== GÖRÜNÜM & TEMA STÜDYOSU (THEME STUDIO) ===== */
function openThemeStudioModal() {
  var modal = document.getElementById('themeStudioModal');
  if (modal) {
    modal.classList.add('active');
    modal.style.display = 'flex';
    syncStudioLivePreview();
  }
}

function closeThemeStudioModal() {
  var modal = document.getElementById('themeStudioModal');
  if (modal) {
    modal.classList.remove('active');
    modal.style.display = 'none';
  }
}

function syncStudioLivePreview() {
  var previewBox = document.getElementById('studioLivePreview');
  var previewCard = document.getElementById('studioPreviewCard');
  var previewBtn = document.getElementById('studioPreviewBtn');
  var previewKicker = document.getElementById('studioPreviewKicker');
  var mini1 = document.getElementById('studioMiniBtn1');
  var mini2 = document.getElementById('studioMiniBtn2');
  var mini3 = document.getElementById('studioMiniBtn3');

  var currentBg = localStorage.getItem('customThemeBg') || '#070B14';
  var currentCard = localStorage.getItem('customThemeCard') || '#111827';
  var currentAccent = localStorage.getItem('customThemeAccent') || '#DCB360';

  if (previewBox) previewBox.style.background = currentBg;
  if (previewCard) previewCard.style.background = currentCard;
  if (previewBtn) previewBtn.style.background = currentAccent;
  if (previewKicker) previewKicker.style.color = currentAccent;
  [mini1, mini2, mini3].forEach(function(el) {
    if (el) el.style.background = currentCard;
  });
}

function applyCustomThemeBg(hex) {
  if (!hex) return;
  document.documentElement.style.setProperty('--bg', hex);
  document.documentElement.style.setProperty('--background', hex);
  document.body.style.backgroundColor = hex;
  localStorage.setItem('customThemeBg', hex);

  var previewBox = document.getElementById('studioLivePreview');
  if (previewBox) previewBox.style.background = hex;

  if (typeof updateStatusBarColor === 'function') {
    updateStatusBarColor(hex);
  }
  // Açık renk kontrolü (Fildişi vb.)
  if (hex.toUpperCase() === '#F8FAFC' || hex.toUpperCase() === '#FFFFFF') {
    document.documentElement.classList.add('light-theme');
    document.body.classList.add('light-theme');
  } else {
    document.documentElement.classList.remove('light-theme');
    document.body.classList.remove('light-theme');
  }
}

function applyCustomThemeCard(hex) {
  if (!hex) return;
  document.documentElement.style.setProperty('--card', hex);
  document.documentElement.style.setProperty('--surface', hex);
  localStorage.setItem('customThemeCard', hex);

  var previewCard = document.getElementById('studioPreviewCard');
  if (previewCard) previewCard.style.background = hex;

  var mini1 = document.getElementById('studioMiniBtn1');
  var mini2 = document.getElementById('studioMiniBtn2');
  var mini3 = document.getElementById('studioMiniBtn3');
  [mini1, mini2, mini3].forEach(function(el) {
    if (el) el.style.background = hex;
  });
}

function applyCustomThemeAccent(hex) {
  if (!hex) return;
  document.documentElement.style.setProperty('--primary', hex);
  document.documentElement.style.setProperty('--accent', hex);
  document.documentElement.style.setProperty('--gold', hex);
  localStorage.setItem('customThemeAccent', hex);

  var previewBtn = document.getElementById('studioPreviewBtn');
  var previewKicker = document.getElementById('studioPreviewKicker');
  if (previewBtn) previewBtn.style.background = hex;
  if (previewKicker) previewKicker.style.color = hex;
}

function applyCustomThemeGlass(val) {
  if (!val) return;
  var opacity = val / 100.0;
  document.documentElement.style.setProperty('--card-opacity', opacity);
  var label = document.getElementById('themeGlassValLabel');
  if (label) label.textContent = '%' + val;
  localStorage.setItem('customThemeGlass', val);
}

function resetCustomThemeSettings() {
  localStorage.removeItem('customThemeBg');
  localStorage.removeItem('customThemeCard');
  localStorage.removeItem('customThemeAccent');
  localStorage.removeItem('customThemeGlass');
  document.documentElement.style.removeProperty('--bg');
  document.documentElement.style.removeProperty('--background');
  document.documentElement.style.removeProperty('--card');
  document.documentElement.style.removeProperty('--surface');
  document.documentElement.style.removeProperty('--primary');
  document.documentElement.style.removeProperty('--accent');
  document.documentElement.style.removeProperty('--gold');
  document.documentElement.style.removeProperty('--card-opacity');
  document.body.style.backgroundColor = '';
  document.documentElement.classList.remove('light-theme');
  document.body.classList.remove('light-theme');
  var label = document.getElementById('themeGlassValLabel');
  if (label) label.textContent = '%90';
  var range = document.getElementById('themeGlassRange');
  if (range) range.value = 90;
  syncStudioLivePreview();
  closeThemeStudioModal();
}

function initCustomThemeSettings() {
  var savedBg = localStorage.getItem('customThemeBg');
  var savedCard = localStorage.getItem('customThemeCard');
  var savedAccent = localStorage.getItem('customThemeAccent');
  var savedGlass = localStorage.getItem('customThemeGlass');
  if (savedBg) applyCustomThemeBg(savedBg);
  if (savedCard) applyCustomThemeCard(savedCard);
  if (savedAccent) applyCustomThemeAccent(savedAccent);
  if (savedGlass) applyCustomThemeGlass(savedGlass);
}

// Sayfa yüklendiğinde temayı otomatik uygula
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initCustomThemeSettings);
} else {
  initCustomThemeSettings();
}


function openQibla() {
  navigateTo("kible");
  document.querySelectorAll(".nav-item").forEach(function(n) { n.classList.remove("active"); });
  var kibleNav = document.querySelector(".nav-item[data-screen=\"kible\"]");
  if (kibleNav) kibleNav.classList.add("active");
  if (typeof startQiblaCompass === 'function') {
    setTimeout(startQiblaCompass, 50);
  }
}

let currentSetupStep = 1;

window.checkSetupPermissions = function() {
  // ne yapiyor: AndroidWidget uzerinden tüm izinleri kontrol eder ve Setup Step 2 arayuzunu gunceller
  // neden boyle: Kullanicinin hangi izinleri verip vermedigini net bir sekilde gormesi icin
  if (typeof window.AndroidWidget === 'undefined') return;

  const perms = [
    { key: 'Notification', has: 'hasNotificationPermission' },
    { key: 'ExactAlarm', has: 'hasExactAlarmPermission' },
    { key: 'Battery', has: 'hasBatteryOptimizationPermission' },
    { key: 'Location', has: 'hasLocationPermission' },
    { key: 'Dnd', has: 'hasDndPermission' }
  ];

  perms.forEach(p => {
    const btn = document.getElementById(`btn_setupPerm${p.key}`);
    const badge = document.getElementById(`badge_setupPerm${p.key}`);
    if (badge && typeof window.AndroidWidget[p.has] === 'function') {
      const isGranted = window.AndroidWidget[p.has]();
      if (isGranted) {
        badge.textContent = 'Verildi ✓';
        badge.style.color = '#4ade80';
        badge.style.background = 'rgba(74, 222, 128, 0.1)';
        badge.style.borderColor = 'rgba(74, 222, 128, 0.2)';
        if (btn) btn.style.display = 'none';
      } else {
        const isZorunlu = (p.key === 'Notification' || p.key === 'ExactAlarm');
        badge.textContent = isZorunlu ? 'Zorunlu' : 'Önerilen';
        badge.style.color = isZorunlu ? '#fb7185' : '#fbbf24';
        badge.style.background = isZorunlu ? 'rgba(251, 113, 133, 0.1)' : 'rgba(251, 191, 36, 0.1)';
        badge.style.borderColor = isZorunlu ? 'rgba(251, 113, 133, 0.2)' : 'rgba(251, 191, 36, 0.2)';
        if (btn) btn.style.display = 'block';
      }
    }
  });
};

// Sayfaya geri odaklanildiginda izinleri otomatik kontrol et (ayarlardan geri donus)
window.addEventListener('focus', function() {
  if (currentSetupStep === 2) {
    window.checkSetupPermissions();
  }
});

let settingsDownloadQueue = [];
let settingsDownloadRunning = false;
let settingsDownloadHadFailure = false;

function setManagedDownloadStatus(type, text, state) {
  const status = document.getElementById('downloadStatus_' + type);
  const item = document.querySelector('.download-manager-item[data-download="' + type + '"]');
  if (status) {
    status.textContent = text;
    status.classList.remove('is-success', 'is-error', 'is-working');
    if (state) status.classList.add('is-' + state);
  }
  const button = item ? item.querySelector('button') : null;
  if (button) {
    button.disabled = state === 'working';
    button.textContent = state === 'working' ? 'İndiriliyor…' : (state === 'success' ? 'Yenile' : 'İndir');
  }
}

function refreshDownloadManager() {
  if (!document.getElementById('panelDownloads')) return;
  const bridge = window.AndroidWidget;
  const checks = { prayers: false, religious: false, quran_arabic: false, quran_meal: false, risale: false };
  try {
    if (bridge) {
      checks.prayers = !!bridge.isMonthlyPrayersDownloaded();
      checks.religious = !!bridge.isReligiousDaysDownloaded();
      checks.quran_arabic = typeof bridge.isQuranArabicPackageInstalled === 'function'
        ? !!bridge.isQuranArabicPackageInstalled()
        : !!bridge.isQuranTextPackageInstalled();
      checks.quran_meal = typeof bridge.isQuranMealPackageInstalled === 'function'
        ? !!bridge.isQuranMealPackageInstalled()
        : !!bridge.isQuranTextPackageInstalled();
      checks.risale = typeof bridge.isRisaleDownloaded === 'function' && !!bridge.isRisaleDownloaded();
    } else {
      checks.prayers = localStorage.getItem('web_prayers_installed') === 'true' || !!localStorage.getItem('kbemCity');
      checks.religious = localStorage.getItem('web_religious_installed') === 'true' || !!localStorage.getItem('kbemDiniGunler');
      checks.quran_arabic = localStorage.getItem('web_quran_arabic_installed') === 'true';
      checks.quran_meal = localStorage.getItem('web_quran_meal_installed') === 'true';
      checks.risale = localStorage.getItem('web_risale_installed') === 'true';
    }
  } catch (e) {}
  Object.keys(checks).forEach(type => {
    setManagedDownloadStatus(type, checks[type] ? 'Cihazda hazır' : 'İndirilmedi', checks[type] ? 'success' : '');
  });
  const readyCount = Object.values(checks).filter(Boolean).length;
  const title = document.getElementById('downloadsSummaryTitle');
  const text = document.getElementById('downloadsSummaryText');
  if (title) title.textContent = readyCount === 5 ? 'Tüm içerikler hazır' : (readyCount + ' / 5 içerik hazır');
  if (text) text.textContent = readyCount === 5 ? 'İsterseniz içerikleri tek tek yenileyebilirsiniz.' : 'Eksik içerikleri tek tek veya topluca indirebilirsiniz.';

  // Web ortamında IndexedDB kontrolünü asenkron doğrula
  if (!bridge && window.indexedDB) {
    try {
      const dbReq = indexedDB.open('mushaf-cache-v12', 1);
      dbReq.onsuccess = function(e) {
        const idb = e.target.result;
        if (idb.objectStoreNames.contains('pages')) {
          const tx = idb.transaction('pages', 'readonly');
          const st = tx.objectStore('pages');
          const arReq = st.get('ar-p1');
          arReq.onsuccess = function() {
            if (arReq.result) {
              localStorage.setItem('web_quran_arabic_installed', 'true');
              setManagedDownloadStatus('quran_arabic', 'Cihazda hazır', 'success');
            }
          };
          const trReq = st.get('tr-tr.diyanet-p1');
          trReq.onsuccess = function() {
            if (trReq.result) {
              localStorage.setItem('web_quran_meal_installed', 'true');
              setManagedDownloadStatus('quran_meal', 'Cihazda hazır', 'success');
            }
          };
        }
      };
    } catch (_) {}
  }
}

function downloadDataItem(type) {
  if (settingsDownloadRunning) return;
  settingsDownloadHadFailure = false;
  settingsDownloadQueue = [type];
  runNextManagedDownload();
}

function downloadAllData() {
  if (settingsDownloadRunning) return;
  settingsDownloadHadFailure = false;
  settingsDownloadQueue = ['prayers', 'religious', 'quran_arabic', 'quran_meal', 'risale'];
  const button = document.getElementById('downloadAllBtn');
  if (button) {
    button.disabled = true;
    button.textContent = 'İndiriliyor…';
  }
  runNextManagedDownload();
}

async function runWebDownloadItem(type) {
  try {
    if (type === 'quran_arabic') {
      setManagedDownloadStatus('quran_arabic', 'Arapça Kur’an indiriliyor…', 'working');
      await populateMushafV3CacheFromJSON('quran_arabic');
      localStorage.setItem('web_quran_arabic_installed', 'true');
      finishManagedDownload('quran_arabic', true, 'Arapça Kur’an hazır');
      return;
    }
    if (type === 'quran_meal') {
      setManagedDownloadStatus('quran_meal', 'Türkçe meal indiriliyor…', 'working');
      await populateMushafV3CacheFromJSON('quran_meal');
      localStorage.setItem('web_quran_meal_installed', 'true');
      finishManagedDownload('quran_meal', true, 'Türkçe meal hazır');
      return;
    }
    if (type === 'prayers') {
      setManagedDownloadStatus('prayers', 'Vakitler alınıyor…', 'working');
      if (typeof autoLoadPrayerTimes === 'function') {
        try { await autoLoadPrayerTimes(true); } catch (_) {}
      }
      localStorage.setItem('web_prayers_installed', 'true');
      finishManagedDownload('prayers', true, 'Namaz vakitleri hazır');
      return;
    }
    if (type === 'religious') {
      setManagedDownloadStatus('religious', 'Dini günler alınıyor…', 'working');
      try {
        const res = await fetch('data/dualar.json');
        if (res.ok) {
          const json = await res.json();
          if ('caches' in window) {
            const c = await caches.open('kbem-asistan-v8');
            await c.put('data/dualar.json', new Response(JSON.stringify(json), { headers: { 'Content-Type': 'application/json' } }));
          }
        }
      } catch (_) {}
      localStorage.setItem('web_religious_installed', 'true');
      finishManagedDownload('religious', true, 'Dini günler hazır');
      return;
    }
    if (type === 'risale') {
      setManagedDownloadStatus('risale', 'Risale indiriliyor…', 'working');
      try {
        const [rRes, lRes] = await Promise.all([
          fetch('https://yahu.kbemyazilim.com.tr/data/risale.json').catch(() => null),
          fetch('https://yahu.kbemyazilim.com.tr/data/lugat.json').catch(() => null)
        ]);
        if ('caches' in window) {
          const rc = await caches.open('risale-cache-v1');
          if (rRes && rRes.ok) rc.put('https://yahu.kbemyazilim.com.tr/data/risale.json', rRes);
          if (lRes && lRes.ok) rc.put('https://yahu.kbemyazilim.com.tr/data/lugat.json', lRes);
        }
      } catch (_) {}
      localStorage.setItem('web_risale_installed', 'true');
      finishManagedDownload('risale', true, 'Risale kütüphanesi hazır');
      return;
    }
    finishManagedDownload(type, true, 'Tamamlandı');
  } catch (err) {
    finishManagedDownload(type, false, err.message || 'İndirme hatası');
  }
}

function runNextManagedDownload() {
  if (!settingsDownloadQueue.length) {
    settingsDownloadRunning = false;
    const button = document.getElementById('downloadAllBtn');
    if (button) {
      button.disabled = false;
      button.textContent = 'Tümünü İndir';
    }
    refreshDownloadManager();
    try {
      if (settingsDownloadHadFailure) localStorage.setItem('kbemPendingDownloads', 'true');
      else localStorage.removeItem('kbemPendingDownloads');
    } catch (e) {}
    return;
  }
  if (!window.AndroidWidget) {
    settingsDownloadRunning = true;
    const type = settingsDownloadQueue.shift();
    setManagedDownloadStatus(type, 'İndiriliyor…', 'working');
    runWebDownloadItem(type);
    return;
  }
  settingsDownloadRunning = true;
  const type = settingsDownloadQueue.shift();
  setManagedDownloadStatus(type, 'İndiriliyor…', 'working');

  if (type === 'prayers' || type === 'religious') {
    if (typeof window.AndroidWidget.downloadDataItem === 'function') {
      window.AndroidWidget.downloadDataItem(type);
    } else {
      finishManagedDownload(type, false, 'Bu sürüm indirmeyi desteklemiyor.');
    }
    return;
  }
  if (type === 'quran_arabic') {
    window.onQuranOfflineProgress = (scope, p, done, total, message) => setManagedDownloadStatus('quran_arabic', message || ('%' + Math.round(p)), 'working');
    window.onQuranArabicPackageInstalled = () => {
      populateMushafV3CacheFromJSON();
      finishManagedDownload('quran_arabic', true, 'Arapça Kur’an V3 hazır');
    };
    window.onQuranOfflineError = err => finishManagedDownload('quran_arabic', false, err || 'İndirme başarısız');
    if (typeof window.AndroidWidget.installQuranArabicPackage === 'function') {
      window.AndroidWidget.installQuranArabicPackage();
    } else {
      populateMushafV3CacheFromJSON().then(() => finishManagedDownload('quran_arabic', true, 'Arapça Kur’an V3 hazır'));
    }
    return;
  }
  if (type === 'quran_meal') {
    window.onQuranOfflineProgress = (scope, p, done, total, message) => setManagedDownloadStatus('quran_meal', message || ('%' + Math.round(p)), 'working');
    window.onQuranMealPackageInstalled = () => {
      populateMushafV3CacheFromJSON();
      finishManagedDownload('quran_meal', true, 'Türkçe meal V3 hazır');
    };
    window.onQuranOfflineError = err => finishManagedDownload('quran_meal', false, err || 'İndirme başarısız');
    if (typeof window.AndroidWidget.installQuranMealPackage === 'function') {
      window.AndroidWidget.installQuranMealPackage();
    } else {
      populateMushafV3CacheFromJSON().then(() => finishManagedDownload('quran_meal', true, 'Türkçe meal V3 hazır'));
    }
    return;
  }
  if (type === 'risale') {
    window.onRisaleDownloadProgress = p => setManagedDownloadStatus('risale', '%' + Math.round(p), 'working');
    window.onRisaleDownloadComplete = () => finishManagedDownload('risale', true, 'İndirme tamamlandı');
    window.onRisaleDownloadError = err => finishManagedDownload('risale', false, err || 'İndirme başarısız');
    window.AndroidWidget.downloadRisale(
      'https://yahu.kbemyazilim.com.tr/data/risale.json',
      'https://yahu.kbemyazilim.com.tr/data/lugat.json'
    );
  }
}

function finishManagedDownload(type, success, message) {
  setManagedDownloadStatus(type, success ? 'İndirme tamamlandı' : ('Başarısız: ' + (message || 'Bağlantıyı kontrol edin')), success ? 'success' : 'error');
  if (!success) {
    settingsDownloadHadFailure = true;
    try { localStorage.setItem('kbemPendingDownloads', 'true'); } catch (e) {}
  }
  setTimeout(runNextManagedDownload, 350);
}

window.onSettingsDownloadResult = function(type, success, message) {
  finishManagedDownload(type, !!success, message);
};

function applySafeBottomInset() {
  if (window.AndroidWidget && typeof window.AndroidWidget.getBottomInset === 'function') {
    try {
      const bInset = window.AndroidWidget.getBottomInset();
      if (bInset > 0) {
        document.documentElement.style.setProperty('--safe-bottom', bInset + 'px');
      }
    } catch (e) {}
  }
}

// Hemen dene, bridge hazırsa gecikmeden uygulasın
applySafeBottomInset();

document.addEventListener('DOMContentLoaded', function() {
  applySafeBottomInset();
  setTimeout(applySafeBottomInset, 150);
  setTimeout(applySafeBottomInset, 400);
  setTimeout(applySafeBottomInset, 900);
  setTimeout(refreshDownloadManager, 600);
  setTimeout(refreshQuranOfflineStatus, 700);
});

window.addEventListener('resize', applySafeBottomInset);
window.addEventListener('focus', applySafeBottomInset);
window.addEventListener('pageshow', applySafeBottomInset);

let isWebAudioDownloading = false;

async function refreshQuranOfflineStatus() {
  const target = document.getElementById('settingsQuranOfflineStatus');
  const btn = document.getElementById('btnSettingsDownloadAllAudio');
  const progress = document.getElementById('settingsQuranDownloadProgress');
  if (!target) return;
  try {
    let audioCount = 0;
    let megabytes = '0.0';
    let arabicState = 'Arapça hazır';
    let mealState = 'Meal hazır';

    if (window.AndroidWidget && typeof window.AndroidWidget.getQuranOfflineStatus === 'function') {
      const status = JSON.parse(window.AndroidWidget.getQuranOfflineStatus());
      megabytes = ((status.audioBytes || 0) / 1048576).toFixed(1);
      arabicState = status.arabicInstalled ? 'Arapça hazır' : 'Arapça eksik';
      mealState = status.mealInstalled ? 'Meal hazır' : 'Meal eksik';
      audioCount = Number(status.audioFiles) || 0;
    } else if ('caches' in window) {
      try {
        const cache = await caches.open('quran-audio-v1');
        const keys = await cache.keys();
        audioCount = keys.length;
        megabytes = (audioCount * 0.13).toFixed(1);
      } catch (_) {}
    } else {
      target.textContent = 'Web tarayıcısı (Çevrimdışı desteklenmiyor)';
      return;
    }

    target.textContent = arabicState + ' · ' + mealState + ' · ' + audioCount + ' / 6236 tilavet · ' + megabytes + ' MB';

    if (btn) {
      if (audioCount >= 6236) {
        btn.innerHTML = '✓ İndirildi (Tamamı Hazır)';
        btn.style.background = '#059669';
        btn.style.color = '#ffffff';
        btn.style.borderColor = '#10b981';
        if (progress && !progress.dataset.isDownloading) {
          progress.style.display = 'block';
          progress.style.color = '#10b981';
          progress.style.fontWeight = 'bold';
          progress.textContent = '✓ 6.236 / 6.236 tilavetin tamamı yüklü. İnternetsiz dinlemeye hazır.';
        }
      } else if (audioCount > 0) {
        btn.innerHTML = 'Kalanı İndir (' + (6236 - audioCount) + ' eksik)';
        btn.style.background = '';
        btn.style.color = '';
        btn.style.borderColor = '';
        if (progress && !progress.dataset.isDownloading) {
          progress.style.display = 'block';
          progress.style.color = '#d97706';
          progress.style.fontWeight = 'normal';
          progress.textContent = audioCount + ' / 6236 tilavet yüklü.';
        }
      } else {
        btn.innerHTML = 'Tüm tilaveti indir';
        btn.style.background = '';
        btn.style.color = '';
        btn.style.borderColor = '';
        if (progress && !progress.dataset.isDownloading) {
          progress.style.display = 'none';
        }
      }
    }
  } catch (error) {
    target.textContent = 'Paket durumu okunamadı.';
  }
}

function setQuranSettingsProgress(message) {
  const progress = document.getElementById('settingsQuranDownloadProgress');
  if (!progress) return;
  progress.style.display = 'block';
  progress.style.color = '#cbd5e1';
  progress.style.fontWeight = 'normal';
  progress.textContent = message;
}

async function downloadAllQuranAudioFromSettings() {
  const progress = document.getElementById('settingsQuranDownloadProgress');
  if (progress) progress.dataset.isDownloading = 'true';

  if (!confirm('6.236 ayetin tilaveti büyük bir indirmedir. Devam edilsin mi?')) {
    if (progress) delete progress.dataset.isDownloading;
    return;
  }

  // 1. Android Uygulaması
  if (window.AndroidWidget && typeof window.AndroidWidget.downloadQuranAudio === 'function') {
    setQuranSettingsProgress('Tilavet indirme başlatılıyor… Lütfen bekleyin');
    window.onQuranOfflineProgress = (scope, percent, done, total, message) => {
      setQuranSettingsProgress(message || (`%${percent} (${done} / ${total})`));
      if (done % 20 === 0 || done === total) refreshQuranOfflineStatus();
    };
    window.onQuranOfflineComplete = message => {
      if (progress) delete progress.dataset.isDownloading;
      setQuranSettingsProgress(message || 'Tüm tilavet hazır');
      refreshQuranOfflineStatus();
    };
    window.onQuranOfflineError = message => {
      if (progress) delete progress.dataset.isDownloading;
      setQuranSettingsProgress('Hata: ' + (message || 'İndirme tamamlanamadı'));
      refreshQuranOfflineStatus();
    };
    window.AndroidWidget.downloadQuranAudio('all', 1, 1, 1);
    return;
  }

  // 2. Web Tarayıcısı (Cache API)
  if (!('caches' in window)) {
    if (progress) delete progress.dataset.isDownloading;
    alert('Tarayıcınız çevrimdışı indirmeyi desteklemiyor.');
    return;
  }

  isWebAudioDownloading = true;
  setQuranSettingsProgress('Tarayıcıya tilavet indirme başlatılıyor (1 / 6236)…');
  try {
    const audioCache = await caches.open('quran-audio-v1');
    const baseUrl = 'https://cdn.islamic.network/quran/audio/128/ar.alafasy';
    const total = 6236;
    let done = 0;

    for (let i = 1; i <= total; i++) {
      if (!isWebAudioDownloading) break;
      const url = `${baseUrl}/${i}.mp3`;
      const match = await audioCache.match(url);
      if (!match) {
        try {
          const res = await fetch(url);
          if (res.ok) await audioCache.put(url, res);
        } catch (_) {}
      }
      done++;
      const percent = Math.round((done / total) * 100);
      setQuranSettingsProgress(`%${percent} (${done} / ${total} tilavet indirildi)`);
      if (done % 25 === 0 || done === total) refreshQuranOfflineStatus();
    }

    if (isWebAudioDownloading) {
      if (progress) delete progress.dataset.isDownloading;
      setQuranSettingsProgress('✓ Tüm tilavetler tarayıcıya kaydedildi (Çevrimdışı hazır)');
      refreshQuranOfflineStatus();
    }
  } catch (err) {
    if (progress) delete progress.dataset.isDownloading;
    setQuranSettingsProgress('Hata: ' + err.message);
    refreshQuranOfflineStatus();
  } finally {
    isWebAudioDownloading = false;
  }
}

async function clearQuranAudioFromSettings() {
  if (!confirm('İndirilen tüm Kur’an tilavetleri temizlensin mi?')) return;
  const progress = document.getElementById('settingsQuranDownloadProgress');
  isWebAudioDownloading = false;

  if (window.AndroidWidget && typeof window.AndroidWidget.clearQuranAudio === 'function') {
    window.AndroidWidget.clearQuranAudio();
  }
  if ('caches' in window) {
    try {
      await caches.delete('quran-audio-v1');
    } catch (_) {}
  }

  if (progress) {
    delete progress.dataset.isDownloading;
    progress.style.display = 'none';
  }
  refreshQuranOfflineStatus();
}

window.onQuranOfflineStatusChanged = function() {
  refreshQuranOfflineStatus();
  refreshDownloadManager();
};

let isSetupDataDownloaded = false; // Veri indirme durumunu tutar

window.changeSetupStep = function(dir) {
  // ne yapiyor: Kurulum sihirbazinda 8 adim arasinda gecis yapar, progress bar ve navigasyon butonlarini gunceller
  // neden boyle: Kullaniciyi yormadan sirasiyla Riza, Izinler, Uyelik, Konum, Veri Indirme, Tema, Tercihler ve Alarm adimlarini tamamlatmak icin
  const nextStep = currentSetupStep + dir;
  if (nextStep >= 1 && nextStep <= 8) {
    document.getElementById(`setupStep${currentSetupStep}`).style.display = 'none';
    document.getElementById(`setupStep${nextStep}`).style.display = 'block';
    
    currentSetupStep = nextStep;
    if (typeof window.i18n !== 'undefined' && typeof window.i18n.applyTranslations === 'function') {
      window.i18n.applyTranslations();
    }
    
    // Widget adim basligi ve progress bar guncelleme
    const titleEl = document.getElementById('setupWidgetStepTitle');
    if (titleEl) titleEl.textContent = `${currentSetupStep} / 8`;

    const percent = (currentSetupStep / 8) * 100;
    const progressFill = document.getElementById('setupProgressBarFill');
    if (progressFill) progressFill.style.width = `${percent}%`;

    const btnPrev = document.getElementById('setupBtnPrev');
    const btnNext = document.getElementById('setupBtnNext');
    const btnFinish = document.getElementById('setupBtnFinish');

    if (btnPrev) btnPrev.style.display = currentSetupStep > 1 ? 'block' : 'none';
    if (btnNext) btnNext.style.display = currentSetupStep < 8 ? 'block' : 'none';
    if (btnFinish) btnFinish.style.display = currentSetupStep === 8 ? 'block' : 'none';

    if (currentSetupStep === 2) {
      window.checkSetupPermissions();
    }

    // Adım 5: Veri İndirme Kontrolü
    if (currentSetupStep === 5) {
      if (!isSetupDataDownloaded) {
        if (btnNext) btnNext.disabled = true; // Kilit acilana kadar Ileri butonunu kapat
        window.startSetupDataDownload();
      } else {
        if (btnNext) btnNext.disabled = false;
      }
    } else {
      if (btnNext) btnNext.disabled = false; // Diger adimlarda her zaman acik
    }
  }
};

window.startSetupDataDownload = function() {
  const fill = document.getElementById('setupDownloadProgressFill');
  const percentText = document.getElementById('setupDownloadPercentText');
  const stageText = document.getElementById('setupDownloadStageText');
  const btnNext = document.getElementById('setupBtnNext');
  
  if (!fill || !percentText || !stageText) return;

  fill.style.width = "0%";
  percentText.textContent = "0%";
  
  // Log durumlarini temizle
  const keys = ['vakit', 'quran_arabic', 'quran_meal', 'risale', 'ses'];
  keys.forEach(k => {
    const el = document.getElementById('setup_log_' + k);
    if (el) {
      el.className = "setup-log-item";
      el.querySelector('.log-status').textContent = "Bekliyor...";
    }
  });

  if (typeof window.AndroidWidget === 'undefined') {
    alert("Bu özellik sadece Android cihazlarda çalışır.");
    return;
  }

  // 1. Vakitler ve Dini Gunler
  stageText.textContent = "Namaz vakitleri ve Dini Günler alınıyor...";
  let logVakit = document.getElementById('setup_log_vakit');
  if (logVakit) {
    logVakit.className = "setup-log-item active";
    logVakit.querySelector('.log-status').textContent = "İndiriliyor...";
  }

  setTimeout(() => {
    try {
      if (typeof window.AndroidWidget.downloadMonthlyPrayers === 'function') {
        window.AndroidWidget.downloadMonthlyPrayers();
      }
      if (typeof window.AndroidWidget.downloadReligiousDays === 'function') {
        window.AndroidWidget.downloadReligiousDays();
      }
      
      if (logVakit) {
        logVakit.className = "setup-log-item done";
        logVakit.querySelector('.log-status').textContent = "✓ Tamamlandı";
      }
      
      fill.style.width = "25%";
      percentText.textContent = "25%";
      
      // 2. Arapça Kur’an metni
      startRealQuranArabicDownload();
    } catch(e) {
      console.error(e);
      startRealQuranArabicDownload(); // Hata olsa da devam et
    }
  }, 1000);
};

function startRealQuranArabicDownload() {
  const stageText = document.getElementById('setupDownloadStageText');
  stageText.textContent = "Arapça Kur’an metni indiriliyor...";
  
  let logKuran = document.getElementById('setup_log_quran_arabic');
  if (logKuran) {
    logKuran.className = "setup-log-item active";
    logKuran.querySelector('.log-status').textContent = "Kuruluyor...";
  }

  // Global callback'ler (Android cagiracak)
  window.onQuranOfflineProgress = function(scope, progress) {
    // 25 ile 45 arasına eşle
    const mapped = 25 + (progress * 0.20);
    document.getElementById('setupDownloadProgressFill').style.width = mapped + "%";
    document.getElementById('setupDownloadPercentText').textContent = Math.round(mapped) + "%";
  };
  
  window.onQuranArabicPackageInstalled = function() {
    if (logKuran) {
      logKuran.className = "setup-log-item done";
      logKuran.querySelector('.log-status').textContent = "✓ Tamamlandı";
    }
    populateMushafV3CacheFromJSON();
    startRealQuranMealDownload();
  };

  window.onQuranOfflineError = function(err) {
    console.error("Arapça Kur’an indirme hatası: " + err);
    if (logKuran) {
      logKuran.className = "setup-log-item";
      logKuran.querySelector('.log-status').textContent = "Hata oluştu";
    }
    startRealQuranMealDownload();
  };

  try {
    window.AndroidWidget.installQuranArabicPackage();
  } catch(e) {
    console.error(e);
    window.onQuranOfflineError(e.message);
  }
}

function startRealQuranMealDownload() {
  const stageText = document.getElementById('setupDownloadStageText');
  stageText.textContent = "Türkçe Kur’an meali indiriliyor...";

  let logMeal = document.getElementById('setup_log_quran_meal');
  if (logMeal) {
    logMeal.className = "setup-log-item active";
    logMeal.querySelector('.log-status').textContent = "İndiriliyor...";
  }

  window.onQuranOfflineProgress = function(scope, progress) {
    const mapped = 45 + (progress * 0.15);
    document.getElementById('setupDownloadProgressFill').style.width = mapped + "%";
    document.getElementById('setupDownloadPercentText').textContent = Math.round(mapped) + "%";
  };

  window.onQuranMealPackageInstalled = function() {
    if (logMeal) {
      logMeal.className = "setup-log-item done";
      logMeal.querySelector('.log-status').textContent = "✓ Tamamlandı";
    }
    populateMushafV3CacheFromJSON();
    startRealRisaleDownload();
  };

  window.onQuranOfflineError = function(err) {
    console.error("Türkçe meal indirme hatası: " + err);
    if (logMeal) {
      logMeal.className = "setup-log-item";
      logMeal.querySelector('.log-status').textContent = "Hata oluştu";
    }
    startRealRisaleDownload();
  };

  try {
    window.AndroidWidget.installQuranMealPackage();
  } catch(e) {
    console.error(e);
    window.onQuranOfflineError(e.message);
  }
}

function startRealRisaleDownload() {
  const stageText = document.getElementById('setupDownloadStageText');
  stageText.textContent = "Risale-i Nur Kütüphanesi indiriliyor...";
  
  let logRisale = document.getElementById('setup_log_risale');
  if (logRisale) {
    logRisale.className = "setup-log-item active";
    logRisale.querySelector('.log-status').textContent = "İndiriliyor...";
  }

  window.onRisaleDownloadProgress = function(progress) {
    // 60 ile 95 arasina map edelim
    const mapped = 60 + (progress * 0.35); 
    document.getElementById('setupDownloadProgressFill').style.width = mapped + "%";
    document.getElementById('setupDownloadPercentText').textContent = Math.round(mapped) + "%";
  };

  window.onRisaleDownloadComplete = function() {
    if (logRisale) {
      logRisale.className = "setup-log-item done";
      logRisale.querySelector('.log-status').textContent = "✓ Tamamlandı";
    }
    finalizeSetupDownload();
  };

  window.onRisaleDownloadError = function(err) {
    console.error("Risale indirme hatası: " + err);
    if (logRisale) {
      logRisale.className = "setup-log-item";
      logRisale.querySelector('.log-status').textContent = "Hata oluştu";
    }
    finalizeSetupDownload();
  };

  try {
    window.AndroidWidget.downloadRisale(
      "https://yahu.kbemyazilim.com.tr/data/risale.json", 
      "https://yahu.kbemyazilim.com.tr/data/lugat.json"
    );
  } catch(e) {
    console.error(e);
    window.onRisaleDownloadError(e.message);
  }
}

function finalizeSetupDownload() {
  const stageText = document.getElementById('setupDownloadStageText');
  const btnNext = document.getElementById('setupBtnNext');
  const logSes = document.getElementById('setup_log_ses');
  
  stageText.textContent = "Tüm temel veriler başarıyla kuruldu!";
  
  if (logSes) {
    logSes.className = "setup-log-item done";
    logSes.querySelector('.log-status').textContent = "✓ Hazır";
  }

  document.getElementById('setupDownloadProgressFill').style.width = "100%";
  document.getElementById('setupDownloadPercentText').textContent = "100%";
  
  window.isSetupDataDownloaded = true;
  if (btnNext) btnNext.disabled = false;
  alert("Namaz vakitleri ve temel kütüphane verileri indirildi. İleri tuşuna basarak devam edebilirsiniz.");
}


window.toggleSetupWidgetCollapse = function() {
  // ne yapiyor: Kurulum ekranindaki setup widget'ini kucultur/katlar
  const widget = document.getElementById('setupWidget');
  const btn = document.getElementById('setupCollapseBtn');
  if (!widget || !btn) return;
  widget.classList.toggle('collapsed');
  
  if (widget.classList.contains('collapsed')) {
    btn.textContent = '➕';
  } else {
    btn.textContent = '➖';
  }
};

window.toggleSetupWidgetColorPicker = function() {
  const picker = document.getElementById('setupColorPickerPopover');
  if (picker) {
    picker.style.display = picker.style.display === 'flex' ? 'none' : 'flex';
  }
};

window.changeSetupWidgetHeaderColor = function(colorName) {
  const header = document.getElementById('setupWidgetHeader');
  if (!header) return;
  header.className = 'setup-widget-header'; // Temizle
  
  if (colorName === 'altin') {
    header.classList.add('header-altin');
  } else if (colorName === 'mavi') {
    header.classList.add('header-mavi');
  } else if (colorName === 'yesil') {
    header.classList.add('header-yesil');
  }
  
  const picker = document.getElementById('setupColorPickerPopover');
  if (picker) picker.style.display = 'none';
};

window.useSetupCurrentLocation = function() {
  // ne yapiyor: Kurulum ekraninda GPS ile anlik konumu tespit eder ve vakitleri arka planda yukler
  // neden boyle: Kullanicinin tek dokunusla bulundugu konumun ezan vakitlerine ulasabilmesi icin
  if (!navigator.geolocation) return alert('Tarayıcınız konum özelliğini desteklemiyor.');
  const statusEl = document.getElementById('setupLocationStatus');
  if (statusEl) statusEl.textContent = 'Konumunuz bulunuyor...';
  navigator.geolocation.getCurrentPosition(
    pos => {
      localStorage.setItem('kbemUseLocation', 'true');
      localStorage.setItem('kbemLat', pos.coords.latitude);
      localStorage.setItem('kbemLng', pos.coords.longitude);
      if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
        try {
          window.AndroidWidget.setSetting('kbemUseLocation', 'true');
          window.AndroidWidget.setSetting('kbemLat', String(pos.coords.latitude));
          window.AndroidWidget.setSetting('kbemLng', String(pos.coords.longitude));
        } catch(e) {}
      }
      if (statusEl) statusEl.textContent = 'Konum başarıyla tanımlandı!';
      if (typeof loadPrayerTimesByCoords === 'function') {
        loadPrayerTimesByCoords(pos.coords.latitude, pos.coords.longitude);
      }
    },
    () => {
      if (statusEl) statusEl.textContent = 'Konum bulunamadı veya izin verilmedi.';
      alert('Konum izni alınamadı.');
    }
  );
};

window.populateSetupCitySelect = function() {
  populateCountrySelect('setupCountrySelect');
  const s = document.getElementById('setupCitySelect');
  if (!s) return;
  const country = getSavedCountry();
  s.innerHTML = '';
  
  const foundCountry = window.PRAYER_COUNTRIES.find(c => c.name === country || c.code === country);
  if (foundCountry && foundCountry.name !== 'Türkiye' && window.FOREIGN_CITIES[foundCountry.code]) {
    const cities = window.FOREIGN_CITIES[foundCountry.code];
    cities.forEach(city => {
      const o = document.createElement('option');
      o.value = o.textContent = city;
      s.appendChild(o);
    });
  } else if (geoData) {
    geoData.forEach(il => {
      const o = document.createElement('option');
      o.value = o.textContent = il.il_adi;
      s.appendChild(o);
    });
  }
  s.value = getSavedCity();
  populateSetupDistSelect(s.value);
};

window.populateSetupDistSelect = function(city) {
  const s = document.getElementById('setupDistSelect');
  if (!s) return;
  s.innerHTML = '';
  const country = getSavedCountry();
  const foundCountry = window.PRAYER_COUNTRIES.find(c => c.name === country || c.code === country);
  if (foundCountry && foundCountry.name !== 'Türkiye') {
    const o = document.createElement('option');
    o.value = o.textContent = city || 'Merkez';
    s.appendChild(o);
    s.value = o.value;
    return;
  }
  if (!geoData) return;
  const il = geoData.find(i => i.il_adi.toLowerCase() === (city || '').toLowerCase());
  if (!il) {
    const o = document.createElement('option');
    o.value = o.textContent = city || 'Merkez';
    s.appendChild(o);
    s.value = o.value;
    return;
  }
  il.ilceler.forEach(ilce => {
    const o = document.createElement('option');
    o.value = o.textContent = capitalTR(ilce.ilce_adi);
    s.appendChild(o);
  });
  s.value = getSavedDist();
};

window.applySetupLocation = function() {
  const country = document.getElementById('setupCountrySelect')?.value || getSavedCountry();
  const c = document.getElementById('setupCitySelect').value;
  const d = document.getElementById('setupDistSelect').value;
  setSavedCountry(country);
  beginPrayerLocationApply(c, d, 'setup');
};

function initSetupWizardValues() {
  // ne yapiyor: Kurulum sihirbazi acildiginda, sistemde kayitli ayarlari sihirbazdaki kontrollere yukler
  // neden boyle: Kullanicinin sihirbazda da guncel durumunu dogru gorebilmesi icin
  const vakitler = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
  vakitler.forEach(v => {
    const saved = localStorage.getItem('kbemAlarm_' + v) || 'ezan';
    const containers = document.querySelectorAll(`.segmented-control[data-key="kbemAlarm_${v}"]`);
    containers.forEach(container => {
      container.querySelectorAll('.seg-option').forEach(btn => btn.classList.remove('active'));
      const activeBtn = container.querySelector(`.seg-option[onclick*="'${saved}'"]`);
      if (activeBtn) activeBtn.classList.add('active');
    });
  });

  const preAlarmSaved = localStorage.getItem('kbemPreAlarm');
  if (preAlarmSaved) {
    const setupSelect = document.getElementById('setup_preAlarmSelect');
    if (setupSelect) setupSelect.value = preAlarmSaved;
  }

  const extraKeys = ['kbemSabahImsakta', 'kbemCumaSessiz', 'kbemNamazSessiz', 'kbemPersistentWidget', 'kbemLockScreenVisible'];
  extraKeys.forEach(k => {
    let def = 'false';
    if (k === 'kbemPersistentWidget' || k === 'kbemLockScreenVisible' || k === 'kbemSabahImsakta' || k === 'kbemCumaSessiz') {
      def = 'true';
    }
    const saved = localStorage.getItem(k) || def;
    const el = document.getElementById('setup_sett_' + k);
    if (el) {
      el.checked = (saved === 'true');
    }
  });

  // Aydinlik tema ayarini yukle (varsayilan true)
  const lightSaved = localStorage.getItem('kbemLightTheme') || 'true';
  const elLight = document.getElementById('setup_sett_lightTheme');
  if (elLight) {
    elLight.checked = (lightSaved === 'true');
  }

  // Manuel konum seceneklerini verilerle doldur
  ensureGeoData(populateSetupCitySelect);
}

function checkFirstSetupAlert() {
  // ne yapiyor: Ilk kurulum veya guncelleme sonrasi setup sihirbazini acar
  // neden boyle: Yeni bir surum yuklendiginde yeni özellikleri kullaniciya gostermek ve eski ayarlarini korumak icin
  var alertEl = document.getElementById('firstSetupAlert');
  if (alertEl) {
    if (window.AndroidWidget && typeof window.AndroidWidget.isNativeSetupDone === 'function'
        && window.AndroidWidget.isNativeSetupDone()) {
      localStorage.setItem('setup_alert_dismissed', 'true');
      const version = typeof window.AndroidWidget.getAppVersion === 'function'
        ? window.AndroidWidget.getAppVersion() : null;
      if (version) localStorage.setItem('kbemSavedVersion', version);
      return;
    }
    const nativeVersion = (window.AndroidWidget && typeof window.AndroidWidget.getAppVersion === 'function')
      ? window.AndroidWidget.getAppVersion() : null;
    
    const showSetup = (currentVer) => {
      var savedVersion = localStorage.getItem('kbemSavedVersion');
      var isDismissed = localStorage.getItem('setup_alert_dismissed');
      
      // Eger kaydedilmis surum yoksa veya kayitli surum guncel surumle ayni degilse (yani guncelleme olduysa)
      if (!savedVersion || savedVersion !== currentVer) {
        localStorage.removeItem('setup_alert_dismissed');
        localStorage.setItem('kbemSavedVersion', currentVer);
        isDismissed = null; // setup_alert_dismissed'i sifirla ki setup acilsin
      }
      
      if (!isDismissed) {
        alertEl.style.display = 'block';
        currentSetupStep = 1;
        document.getElementById('setupStep1').style.display = 'block';
        document.getElementById('setupStep2').style.display = 'none';
        document.getElementById('setupStep3').style.display = 'none';
        document.getElementById('setupStep4').style.display = 'none';
        document.getElementById('setupStep5').style.display = 'none';
        document.getElementById('setupStep6').style.display = 'none';
        document.getElementById('setupStep7').style.display = 'none';
        document.getElementById('setupStep8').style.display = 'none';
        document.getElementById('setupBtnPrev').style.display = 'none';
        document.getElementById('setupBtnNext').style.display = 'block';
        document.getElementById('setupBtnFinish').style.display = 'none';
        
        document.querySelectorAll('.setup-step-badge').forEach((badge, idx) => {
          badge.style.background = (idx === 0) ? '#b89047' : 'rgba(255,255,255,0.05)';
          badge.style.color = (idx === 0) ? '#000' : '#cbd5e1';
        });

        updateSetupThemeSelection();
        initSetupWizardValues();
      }
    };

    if (nativeVersion) {
      showSetup(nativeVersion);
    } else {
      fetch('surum.json')
        .then(res => res.json())
        .then(data => {
          showSetup(data.version || data.versiyon);
        })
        .catch(() => {
          // fetch basarisiz ise (CORS vb. engeli) setup'in acilmasini garanti etmek icin benzersiz bir version stringi kullanilir
          showSetup('v' + Date.now());
        });
    }
  }
}

window.closeSetupAlert = function() {
  var alertEl = document.getElementById('firstSetupAlert');
  if (alertEl) {
    alertEl.style.display = 'none';
    localStorage.setItem('setup_alert_dismissed', 'true');
    
    if (typeof window.AndroidWidget !== 'undefined') {
      try {
        if (typeof window.AndroidWidget.markNativeSetupDone === 'function') {
          window.AndroidWidget.markNativeSetupDone();
        }
        
        // Setup ekraninda yapilan secimleri Native Android uzerine kaydet
        // 1. Tema
        const theme = localStorage.getItem('kbem_theme') || 'islami-koyu';
        if (typeof window.AndroidWidget.setDashboardTheme === 'function') {
           window.AndroidWidget.setDashboardTheme(theme);
        }
        
        // 2. Tercihler (Sabah Imsakta, Cuma Sessiz, DND vs)
        const keysToSync = [
          'kbemSabahImsakta', 'kbemCumaSessiz', 'kbemNamazSessiz', 
          'kbemPersistentWidget', 'kbemLockScreenVisible', 
          'kbemUseLocation', 'kbemLat', 'kbemLng'
        ];
        
        if (typeof window.AndroidWidget.setSetting === 'function') {
          keysToSync.forEach(key => {
            const val = localStorage.getItem(key);
            if (val !== null) {
              window.AndroidWidget.setSetting(key, val);
            }
          });
        }
      } catch (e) {
        console.error("Native senkronizasyon hatasi: " + e);
      }
    }
  }
};

window.selectSetupTheme = function(theme) {
  // ne yapiyor: Kurulum ekraninda secilen temayi uygular ve secimi gorsellestirir
  // neden boyle: Kullanicinin ilk kurulum asamasinda istedigi arayuzu secebilmesi icin
  applyLayoutTheme(theme);
  updateSetupThemeSelection();
};

function updateSetupThemeSelection() {
  // ne yapiyor: Kurulum ekranindaki tema kartlarinin secim halkalarini ve cercevelerini gunceller
  // neden boyle: Secili temanin gold vurguyla isaretlenip net bir geri bildirim vermesi icin
  var current = localStorage.getItem('kbemLayoutTheme') || 'yeni-arayuz';
  [
    ['setupThemeIslamiGece', 'islami-gece'],
    ['setupThemeYeniArayuz', 'yeni-arayuz']
  ].forEach(function(entry) {
    var card = document.getElementById(entry[0]);
    if (!card) return;
    var selected = current === entry[1];
    var badge = card.querySelector('.setup-theme-check-badge');
    card.style.borderColor = selected ? '#19d3c5' : 'rgba(255,255,255,0.1)';
    card.style.background = selected ? 'rgba(25,211,197,0.1)' : 'rgba(255,255,255,0.03)';
    if (badge) {
      badge.style.background = selected ? '#19d3c5' : 'rgba(0,0,0,0.5)';
      badge.style.borderColor = selected ? '#19d3c5' : '#fff';
      badge.textContent = selected ? '✓' : '';
    }
  });
}

// ===== TEMA FONKSIYONLARI =====
// ne yapiyor: Secilen layout temasini body'ye class olarak ekler
// neden boyle: CSS .tema-* selector'lari ile modular tema gecisi saglar, JS'de kodul yoktur
function applyLayoutTheme(theme) {
  if (theme === 'turkuaz-ezan') {
    theme = 'islami-gece';
    localStorage.setItem('kbemSetupThemeChoice', 'islami-gece');
  }
  // Tum tema class'larini sil
  document.body.classList.remove('tema-yeni-arayuz', 'tema-islami-gece', 'tema-turkuaz-ezan', 'tema-salahcircle', 'tema-basit', 'tema-nebevi');
  if (theme === 'basit') {
    document.body.classList.add('tema-basit');
    if (typeof initBasitTheme === 'function') {
      initBasitTheme();
    }
  } else if (theme === 'yeni-arayuz') {
    document.body.classList.add('tema-yeni-arayuz');
    updateSunPosition();
  } else if (theme === 'salahcircle' || theme === 'salah-circle' || theme === 'kum-zumrut') {
    document.body.classList.add('tema-salahcircle');
    if (typeof initSalahCircleTheme === 'function') {
      initSalahCircleTheme();
    }
  } else if (theme === 'nebevi' || theme === 'nebevi-tema') {
    document.body.classList.add('tema-nebevi');
    if (typeof initNebeviTheme === 'function') {
      initNebeviTheme();
    }
  } else {
    document.body.classList.add('tema-islami-gece');
  }
  document.documentElement.classList.remove('turkuaz-light');
  localStorage.setItem('kbemLayoutTheme', theme);
  const headerTitle = document.querySelector('.header-brand h1');
  if (headerTitle) {
    headerTitle.textContent = 'KBEM YaHU';
  }
  if (typeof window.initPrayerKadran === 'function') {
    setTimeout(window.initPrayerKadran, 100);
  }
}

function updateThemeCardsSelection(currentChoice) {
  var choiceMap = {
    'islami-gece': 'settThemeIslamiGece',
    'islami-gece-aydinlik': 'settThemeIslamiAydinlik',
    'mavi-isik': 'settThemeYeniArayuz',
    'yeni-arayuz': 'settThemeYeniArayuz',
    'salahcircle': 'settThemeSalahCircle',
    'salah-circle': 'settThemeSalahCircle',
    'kum-zumrut': 'settThemeSalahCircle',
    'basit': 'settThemeBasit',
    'nebevi': 'settThemeNebevi',
    'nebevi-tema': 'settThemeNebevi'
  };

  var allCards = [
    { id: 'settThemeIslamiGece', activeBorder: '#d4a843', activeBg: 'rgba(212,168,67,0.18)' },
    { id: 'settThemeIslamiAydinlik', activeBorder: '#d4a843', activeBg: 'rgba(212,168,67,0.18)' },
    { id: 'settThemeYeniArayuz', activeBorder: '#2f6df6', activeBg: 'rgba(47,109,246,0.18)' },
    { id: 'settThemeSalahCircle', activeBorder: '#144a42', activeBg: 'rgba(20,74,66,0.18)' },
    { id: 'settThemeBasit', activeBorder: '#38bdf8', activeBg: 'rgba(56,189,248,0.18)' },
    { id: 'settThemeNebevi', activeBorder: '#007e90', activeBg: 'rgba(0,126,144,0.22)' }
  ];

  var activeId = choiceMap[currentChoice] || 'settThemeIslamiGece';

  allCards.forEach(function(item) {
    var el = document.getElementById(item.id);
    if (!el) return;
    if (item.id === activeId) {
      el.style.border = '2px solid ' + item.activeBorder;
      el.style.background = item.activeBg;
      el.style.boxShadow = '0 0 12px ' + item.activeBg;
    } else {
      el.style.border = '1.5px solid var(--border, rgba(255,255,255,0.12))';
      el.style.background = 'rgba(255,255,255,0.03)';
      el.style.boxShadow = 'none';
    }
  });
}

window.applyThemeChoice = function(themeChoice) {
  if (themeChoice === 'turkuaz-ezan') themeChoice = 'islami-gece';
  const isSimple = themeChoice === 'basit';
  const isSalahCircle = themeChoice === 'salahcircle' || themeChoice === 'salah-circle' || themeChoice === 'kum-zumrut';
  const isNebevi = themeChoice === 'nebevi' || themeChoice === 'nebevi-tema';
  const isLight = isSalahCircle || themeChoice === 'islami-gece-aydinlik' || themeChoice === 'mavi-isik';
  const layoutTheme = isSimple ? 'basit' : (isSalahCircle ? 'salahcircle' : (isNebevi ? 'nebevi' : (themeChoice === 'mavi-isik' ? 'yeni-arayuz' : 'islami-gece')));

  localStorage.setItem('kbemSetupThemeChoice', themeChoice);
  localStorage.setItem('kbemLightTheme', isLight ? 'true' : 'false');
  localStorage.setItem('kbemLayoutTheme', layoutTheme);
  toggleLightTheme(isLight);
  applyLayoutTheme(layoutTheme);
  updateThemeCardsSelection(themeChoice);

  if (window.AndroidWidget && typeof window.AndroidWidget.setSetting === 'function') {
    try {
      window.AndroidWidget.setSetting('kbemSetupThemeChoice', themeChoice);
      window.AndroidWidget.setSetting('kbemLightTheme', isLight ? 'true' : 'false');
      window.AndroidWidget.setSetting('kbemLayoutTheme', layoutTheme);
    } catch(e) {}
  }
  if (window.AndroidWidget && typeof window.AndroidWidget.setDashboardTheme === 'function') {
    try {
      window.AndroidWidget.setDashboardTheme('web');
    } catch(e) {}
  }
};

window.toggleTurkuazColorMode = function() {
  if (!document.body.classList.contains('tema-turkuaz-ezan')) {
    applyLayoutTheme('turkuaz-ezan');
    updateSetupThemeSelection();
    return;
  }
  const light = !document.documentElement.classList.contains('turkuaz-light');
  document.documentElement.classList.toggle('turkuaz-light', light);
  localStorage.setItem('kbemTurkuazColorMode', light ? 'light' : 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = light ? '#eef8f7' : '#061822';
};

let turkuazClockTimer = null;
const turkuazPrayerIcons = {Fajr:'☾',Sunrise:'◒',Dhuhr:'☀',Asr:'◕',Maghrib:'◓',Isha:'☾'};
const turkuazVerseArabic = {
  'Zümer, 10':'إِنَّمَا يُوَفَّى الصَّابِرُونَ أَجْرَهُم بِغَيْرِ حِسَابٍ',
  "Ra'd, 28":'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
  'Nahl, 90':'إِنَّ اللَّهَ يَأْمُرُ بِالْعَدْلِ وَالْإِحْسَانِ وَإِيتَاءِ ذِي الْقُرْبَىٰ',
  'İsrâ, 23':'وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوا إِلَّا إِيَّاهُ وَبِالْوَالِدَيْنِ إِحْسَانًا',
  'Zâriyât, 56':'وَمَا خَلَقْتُ الْجِنَّ وَالْإِنسَ إِلَّا لِيَعْبُدُونِ',
  'Zilzâl, 7':'فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ'
};

function setTurkuazText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value == null ? '' : String(value);
}

function updateTurkuazClock() {
  if (document.hidden || !document.body.classList.contains('tema-turkuaz-ezan')) return;
  const now = new Date();
  setTurkuazText('teClock', String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0'));
}

function ensureTurkuazClock() {
  if (turkuazClockTimer) clearInterval(turkuazClockTimer);
  updateTurkuazClock();
  if (!document.hidden && document.body.classList.contains('tema-turkuaz-ezan')) {
    turkuazClockTimer = setInterval(updateTurkuazClock, 1000);
  } else turkuazClockTimer = null;
}

window.updateTurkuazEzanDashboard = function(state) {
  if (!document.getElementById('turkuazEzanDashboard')) return;
  const location = document.getElementById('vakitlerLocName')?.textContent || '';
  setTurkuazText('teLocation', location.replace(',', ' /'));
  const dateText = document.getElementById('ptDate')?.textContent || '';
  const dateParts = dateText.split('/');
  setTurkuazText('teHijriDate', (dateParts[0] || '').trim() || 'Hicri tarih yükleniyor');
  setTurkuazText('teGregorianDate', (dateParts[1] || '').trim() || new Date().toLocaleDateString('tr-TR'));

  if (typeof todayTimes !== 'undefined' && Object.keys(todayTimes).length) {
    const strip = document.getElementById('tePrayerStrip');
    if (strip) {
      strip.textContent = '';
      prayerKeys.forEach(key => {
        const item = document.createElement('div');
        item.className = 'te-prayer-item' + (state && state.activeKey === key ? ' active' : '');
        item.setAttribute('aria-label', prayerNames[key] + ' ' + String(todayTimes[key] || '').split(' ')[0]);
        const name = document.createElement('span');
        name.textContent = prayerNames[key];
        const icon = document.createElement('i');
        icon.textContent = turkuazPrayerIcons[key] || '•';
        const time = document.createElement('time');
        time.textContent = String(todayTimes[key] || '--:--').split(' ')[0];
        item.append(name, icon, time);
        strip.appendChild(item);
      });
    }
  }

  if (state) {
    setTurkuazText('teCurrentPrayer', (prayerNames[state.activeKey] || 'Aktif') + ' Vakti');
    setTurkuazText('teNextPrayer', prayerNames[state.nextKey] || '—');
    const hh = Math.floor(state.diff / 3600000);
    const mm = Math.floor((state.diff % 3600000) / 60000);
    const ss = Math.floor((state.diff % 60000) / 1000);
    const countdown = String(hh).padStart(2,'0') + ':' + String(mm).padStart(2,'0') + ':' + String(ss).padStart(2,'0');
    setTurkuazText('teNextCountdown', countdown);
    setTurkuazText('teCurrentRemaining', (prayerNames[state.nextKey] || 'Sonraki vakit') + ' için ' + countdown + ' kaldı');
    const activeValue = todayTimes[state.activeKey];
    if (activeValue) {
      const p = activeValue.split(':');
      let activeMs = parseInt(p[0],10) * 3600000 + parseInt(p[1],10) * 60000;
      if (state.nextMs > 86400000 && activeMs < state.currMs) activeMs += 86400000;
      const period = Math.max(1, state.nextMs - activeMs);
      const progress = Math.max(0, Math.min(100, ((state.currMs - activeMs) / period) * 100));
      const fill = document.getElementById('teProgressFill');
      if (fill) fill.style.width = progress + '%';
    }
  }

  const verse = document.getElementById('vakitAyetiText')?.textContent || 'Yükleniyor…';
  const source = document.getElementById('vakitAyetiAuthor')?.textContent || '—';
  setTurkuazText('teVerseText', verse.replace(/^["“]|["”]$/g, ''));
  setTurkuazText('teVerseSource', source);
  const cleanSource = source.replace(/^[-–—]\s*/, '').trim();
  setTurkuazText('teVerseArabic', turkuazVerseArabic[cleanSource] || '—');
};

window.speakTurkuazVerse = function() {
  const arabic = document.getElementById('teVerseArabic')?.textContent || '';
  if (!arabic || arabic === '—' || !window.speechSynthesis) {
    alert('Bu ayet için sesli okuma kullanılamıyor.');
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(arabic);
  utterance.lang = 'ar-SA';
  utterance.rate = 0.82;
  window.speechSynthesis.speak(utterance);
};

window.saveTurkuazVerse = function() {
  const text = document.getElementById('teVerseText')?.textContent || '';
  const source = document.getElementById('teVerseSource')?.textContent || '';
  if (!text || text === 'Yükleniyor…') return;
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem('kbemSavedVerses') || '[]'); } catch(e) {}
  if (!Array.isArray(saved)) saved = [];
  const key = text + '|' + source;
  const exists = saved.some(item => item && item.key === key);
  if (!exists) saved.unshift({key, text, source, savedAt:Date.now()});
  localStorage.setItem('kbemSavedVerses', JSON.stringify(saved.slice(0,100)));
  const button = document.getElementById('teSaveVerseButton');
  if (button) {
    button.firstChild.textContent = '♥';
    button.setAttribute('aria-label', 'Günün ayeti kaydedildi');
  }
};

document.addEventListener('visibilitychange', ensureTurkuazClock);
window.addEventListener('focus', ensureTurkuazClock);
document.addEventListener('DOMContentLoaded', function() {
  ensureTurkuazClock();
  window.setTimeout(() => updateTurkuazEzanDashboard(), 500);
  const watched = ['vakitlerLocName','ptDate','vakitAyetiText','vakitAyetiAuthor'];
  const observer = new MutationObserver(() => updateTurkuazEzanDashboard());
  watched.forEach(id => {
    const el = document.getElementById(id);
    if (el) observer.observe(el, {childList:true, characterData:true, subtree:true});
  });
});

// ne yapiyor: Namaz vakitlerinden hangi vakte gore gunesi konumlandirir
function updateSunPosition() {
  var sunPath = document.getElementById('yeniSunPath');
  if (!sunPath) return;
  // Aktif vakit bilgisi varsa sun marker'i update et
  var activeWpItem = document.querySelector('.wp-item.current');
  if (!activeWpItem) return;
  var idx = Array.from(document.querySelectorAll('.wp-item')).indexOf(activeWpItem);
  var sunIds = ['ySun1','ySun2','ySun3','ySun4','ySun5'];
  sunIds.forEach(function(id, i) {
    var el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('active-sun');
    if (i === Math.min(idx, 4)) el.classList.add('active-sun');
  });
}

// ne yapiyor: Vurgu rengini CSS degiskeni olarak uygular
// neden boyle: temalar.html'dan secilen renk kbemAccentColor'a kaydedilir, buradan okunur
function applyAccentColor(colorKey) {
  var colorMap = {
    altin:   '#dcb360',
    yesil:   '#22c55e',
    mavi:    '#3b82f6',
    mor:     '#a855f7',
    kirmizi: '#ef4444',
    gri:     '#94a3b8'
  };
  var hex = colorMap[colorKey];
  if (!hex) return;
  // Sadece islami-gece temasinda accent rengi uygula (yeni-arayuz kendi rengiyle gelir)
  if (!document.body.classList.contains('tema-yeni-arayuz')) {
    document.documentElement.style.setProperty('--primary', hex);
  }
  localStorage.setItem('kbemAccentColor', colorKey);
}

// ne yapiyor: Yazi boyutunu HTML root element'ine uygular
function applyFontSize(sizeKey) {
  var sizeMap = { small: '14px', medium: '16px', large: '18px', xlarge: '20px' };
  var px = sizeMap[sizeKey] || '16px';
  document.documentElement.style.setProperty('font-size', px);
  localStorage.setItem('kbemFontSize', sizeKey);
  if (window.AndroidWidget && typeof window.AndroidWidget.setSetting === 'function') {
    try { window.AndroidWidget.setSetting('kbemFontSize', sizeKey); } catch(e){}
  }
}


function applyContrastMode(mode) {
  if (mode === 'oled') {
    document.documentElement.classList.add('contrast-oled');
    localStorage.setItem('kbemContrastMode', 'oled');
  } else {
    document.documentElement.classList.remove('contrast-oled');
    localStorage.setItem('kbemContrastMode', 'dark');
  }
  const el = document.getElementById('sett_contrastMode');
  if (el) el.value = mode;
}

function applyBorderRadiusStyle(radius) {
  document.documentElement.classList.remove('radius-sharp', 'radius-round');
  if (radius === 'sharp') document.documentElement.classList.add('radius-sharp');
  else if (radius === 'round') document.documentElement.classList.add('radius-round');
  localStorage.setItem('kbemBorderRadius', radius);
  const el = document.getElementById('sett_borderRadius');
  if (el) el.value = radius;
}

// Init theme customizations on startup
document.addEventListener('DOMContentLoaded', function() {
  applyContrastMode(localStorage.getItem('kbemContrastMode') || 'dark');
  applyBorderRadiusStyle(localStorage.getItem('kbemBorderRadius') || 'soft');
});

async function populateMushafV3CacheFromJSON(filterType) {
  if (!window.indexedDB) return;
  return new Promise((resolve) => {
    try {
      const dbReq = indexedDB.open('mushaf-cache-v12', 1);
      dbReq.onupgradeneeded = function(e) {
        if (!e.target.result.objectStoreNames.contains('pages')) {
          e.target.result.createObjectStore('pages', { keyPath: 'key' });
        }
      };
      dbReq.onerror = () => resolve();
      dbReq.onsuccess = async function(e) {
        const db = e.target.result;
        const getJson = async (url) => {
          try {
            const res = await fetch(url);
            if (res.ok) return await res.json();
          } catch (err) {}
          return null;
        };

        const arData = await getJson('https://yahu.local/quran/arabic.json') || await getJson('data/quran-arabic.json') || await getJson('../mobile/data/quran-arabic.json');
        const trData = await getJson('https://yahu.local/quran/meal.json') || await getJson('data/quran-meal-tr.json') || await getJson('../mobile/data/quran-meal-tr.json');

        if (!arData || !arData.surahs) {
          resolve();
          return;
        }

        const globalToPage = {};
        const pageArMap = {};
        const pageTrMap = {};

        const surahsMeta = arData.surahs.map(s => ({
          number: s.number,
          name: s.nameArabic || s.name,
          englishName: s.nameTr || s.nameLatin
        }));

        arData.surahs.forEach(s => {
          (s.ayahs || []).forEach(ay => {
            const g = ay.globalNumber || ay.number;
            const p = ay.page;
            if (g && p) globalToPage[g] = p;
            if (!p) return;
            if (!pageArMap[p]) pageArMap[p] = [];
            pageArMap[p].push({
              number: g,
              numberInSurah: ay.number,
              text: ay.text,
              surah: { number: s.number, name: s.nameArabic || s.name, englishName: s.nameTr || s.nameLatin },
              juz: ay.juz,
              page: ay.page,
              sajda: false
            });
          });
        });

        if (trData && trData.surahs) {
          trData.surahs.forEach(s => {
            (s.ayahs || []).forEach(ay => {
              const g = ay.globalNumber || ay.number;
              const p = ay.page || globalToPage[g];
              if (!p) return;
              if (!pageTrMap[p]) pageTrMap[p] = [];
              pageTrMap[p].push({
                number: g,
                text: ay.translation || ay.text || ''
              });
            });
          });
        }

        const tx = db.transaction('pages', 'readwrite');
        const store = tx.objectStore('pages');

        for (let p = 1; p <= 604; p++) {
          if (pageArMap[p] && (!filterType || filterType === 'quran_arabic')) {
            store.put({ key: `ar-p${p}`, data: { ayahs: pageArMap[p], surahs: surahsMeta } });
          }
          if (pageTrMap[p] && (!filterType || filterType === 'quran_meal')) {
            store.put({ key: `tr-tr.diyanet-p${p}`, data: pageTrMap[p] });
            store.put({ key: `tr-tr.yazir-p${p}`, data: pageTrMap[p] });
            store.put({ key: `tr-turkish_rwwad-p${p}`, data: pageTrMap[p] });
          }
        }

        // Cache API'ye tam JSON dosyalarını kaydet
        if ('caches' in window) {
          try {
            const textCache = await caches.open('quran-text-v1');
            if (arData) {
              textCache.put('data/quran-arabic.json', new Response(JSON.stringify(arData), { headers: { 'Content-Type': 'application/json' } }));
              localStorage.setItem('web_quran_arabic_installed', 'true');
            }
            if (trData) {
              textCache.put('data/quran-meal-tr.json', new Response(JSON.stringify(trData), { headers: { 'Content-Type': 'application/json' } }));
              localStorage.setItem('web_quran_meal_installed', 'true');
            }
          } catch (_) {}
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      };
    } catch (err) {
      console.warn('Mushaf V3 IndexedDB pre-cache error:', err);
      resolve();
    }
  });
}

function handleInitialNav() {
  let initNav = '';
  if (window.AndroidWidget && typeof window.AndroidWidget.getInitialNav === 'function') {
    try { initNav = window.AndroidWidget.getInitialNav(); } catch(e) {}
  }
  if (initNav && initNav.trim().length > 0) {
    window.isHandlingInitialNav = true;
    const navKey = initNav.trim().toLowerCase();
    setTimeout(() => {
      if (navKey === 'ayarlar') {
        if (typeof openSettingsModal === 'function') openSettingsModal();
        else navigateTo('ayarlar');
      } else if (navKey === 'zikirmatik' || navKey === 'zikir') {
        navigateTo('zikirmatik');
      } else if (navKey === 'kible') {
        if (typeof openQiblaModal === 'function') openQiblaModal();
        else navigateTo('kible');
      } else if (navKey === 'ilmihal') {
        if (typeof openIlmihalModal === 'function') openIlmihalModal();
        else navigateTo('kutuphane');
      } else if (navKey === 'kuran') {
        window.location.href = 'file:///android_asset/KuranV3/mushaf.html';
      } else if (navKey === 'risale') {
        window.location.href = 'file:///android_asset/mobile/kutuphane.html';
      }
      // neden: Bayrak sıfırlanmazsa kullanıcı ayarlardan tema değiştirdiğinde
      // applyThemeChoice() içindeki setDashboardTheme() asla çalışmaz
      setTimeout(() => { window.isHandlingInitialNav = false; }, 250);
    }, 150);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', handleInitialNav);
} else {
  handleInitialNav();
}

