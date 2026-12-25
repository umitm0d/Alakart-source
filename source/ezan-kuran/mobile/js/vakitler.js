/* ===== Namaz Vakitleri Module ===== */
const defaultPrayerNames = { 'Fajr': 'İmsak', 'Sunrise': 'Güneş', 'Dhuhr': 'Öğle', 'Asr': 'İkindi', 'Maghrib': 'Akşam', 'Isha': 'Yatsı' };
const prayerNames = new Proxy(defaultPrayerNames, {
  get: function(target, prop) {
    if (typeof prop === 'string') {
      var k = prop.toLowerCase();
      if (typeof i18n !== 'undefined' && typeof i18n.t === 'function') {
        var translated = i18n.t(k);
        if (translated && translated !== k) return translated;
      }
      return target[prop] || prop;
    }
    return target[prop];
  }
});
const prayerKeys = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const prayerIcons = { 'Fajr': '🌙', 'Sunrise': '🌅', 'Dhuhr': '☀️', 'Asr': '🌤', 'Maghrib': '🌇', 'Isha': '🌃' };
const hijriMonths = { 1: 'Muharrem', 2: 'Safer', 3: 'Rebiülevvel', 4: 'Rebiülahir', 5: 'Cemaziyelevvel', 6: 'Cemaziyelahir', 7: 'Recep', 8: 'Şaban', 9: 'Ramazan', 10: 'Şevval', 11: 'Zilkade', 12: 'Zilhicce' };

let todayTimes = {};
let countdownTimer = null;
let lastLoadedDate = '';
let isPrayerLoading = false;  // Önce tanımla - showPrayerError kullanıyor
let lastPrayerLoadTime = 0;
let monthlyRefreshAttemptedForDay = '';

const MONTHLY_AUTO_REFRESH_THRESHOLD_DAYS = 7;

function fixCase(s) {
  if (!s) return '';
  if (typeof s !== 'string') return s;
  return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1).toLocaleLowerCase('tr-TR');
}

function setPrayerLoading(loading) {
  // Mini grid: loading spinner
  const miniGrid = document.getElementById('prayerGridMini');
  if (loading && miniGrid) {
    miniGrid.innerHTML = '<div class="loading" style="grid-column:span 3;padding:20px"><div class="spinner"></div><span style="font-size:11px;margin-top:6px">Yükleniyor...</span></div>';
  }
  // Full grid: loading spinner
  const fullGrid = document.getElementById('prayerGrid');
  if (loading && fullGrid) {
    fullGrid.innerHTML = '<div class="loading" style="grid-column:span 3"><div class="spinner"></div><span style="font-size:12px;margin-top:6px">Detaylı vakitler yükleniyor...</span></div>';
  }
  const ptDate = document.getElementById('ptDate');
  if (ptDate && loading) ptDate.innerHTML = 'Yükleniyor...';
}

function showPrayerError() {
  isPrayerLoading = false;
  // Mini widget için wpg-item yapısında hata
  const miniGrid = document.getElementById('prayerGridMini');
  if (miniGrid) {
    miniGrid.innerHTML = '<div style="grid-column:span 3;padding:16px;text-align:center;color:var(--text-muted);font-size:12px;">'
      + '&#9888;&#65039; Bağlantı hatası. '
      + '<span style="color:var(--primary);cursor:pointer;font-weight:700" onclick="autoLoadPrayerTimes()">Tekrar dene</span></div>';
  }
  // Full grid hata
  const fullGrid = document.getElementById('prayerGrid');
  if (fullGrid) {
    fullGrid.innerHTML = '<div style="grid-column:span 3;padding:32px 16px;text-align:center;">'
      + '<div style="font-size:36px;margin-bottom:12px">&#9888;&#65039;</div>'
      + '<h4 style="color:var(--text);margin-bottom:6px">Vakitler Yüklenemedi</h4>'
      + '<p style="color:var(--text-muted);font-size:13px">Bağlantınızı kontrol edin veya konum değiştirin.</p></div>';
  }
  const ptDate = document.getElementById('ptDate');
  if (ptDate) ptDate.innerHTML = 'Bağlantı hatası';
  todayTimes = {};
  if (countdownTimer) clearInterval(countdownTimer);
  const cv = document.getElementById('countdownValue');
  if (cv) cv.textContent = '--:--:--';
  const cn = document.getElementById('countdownNext');
  if (cn) cn.textContent = 'Bağlantı bekleniyor';
}

let prayerRetryCount = 0;
const MAX_PRAYER_RETRIES = 2;

function getTodayFromMonthlyCache(daysData) {
  const now = new Date(); const td_dd = String(now.getDate()).padStart(2, '0'); const td_mm = String(now.getMonth() + 1).padStart(2, '0'); const td_yyyy = now.getFullYear(); const todayStr = `${td_dd}-${td_mm}-${td_yyyy}`; // "DD-MM-YYYY"
  const dayData = daysData.find(d => d.date.gregorian.date === todayStr);
  return dayData || null;
}

function processMonthlyData(data, mcEl, isCoords = false) {
  prayerRetryCount = 0;
  window._lastMonthlyData = data;
  const dayData = getTodayFromMonthlyCache(data);
  if (!dayData) {
    showPrayerError();
    return;
  }
  renderPrayerTimes(dayData);
  renderMonthlyCalendar(data);
  // ne yapiyor: Yukleme kilidi kaldirilir - bir sonraki cagri bloklanmasin
  isPrayerLoading = false;
}

function getNativeMonthlyPrayerData() {
  if (typeof window.AndroidWidget === 'undefined'
      || typeof window.AndroidWidget.getDownloadedMonthlyPrayers !== 'function') {
    return null;
  }
  try {
    let ready = typeof window.AndroidWidget.isMonthlyPrayersDownloaded === 'function'
      && window.AndroidWidget.isMonthlyPrayersDownloaded();
    if (!ready && typeof window.AndroidWidget.downloadMonthlyPrayers === 'function') {
      ready = window.AndroidWidget.downloadMonthlyPrayers();
    }
    if (!ready) return null;
    const raw = window.AndroidWidget.getDownloadedMonthlyPrayers();
    const root = raw ? JSON.parse(raw) : null;
    return root && Array.isArray(root.data) && root.data.length ? root.data : null;
  } catch (e) {
    return null;
  }
}

function loadPrayerTimes(dist, city) {
  const locEl = document.getElementById('vakitlerLocName');
  if (locEl) locEl.textContent = dist + ', ' + city;
  
  const m = new Date().getMonth() + 1;
  const y = new Date().getFullYear();
  const cacheKey = `kbemPrayerCache_${city}_${dist}_${y}_${m}`;
  const nativeData = getNativeMonthlyPrayerData();
  if (nativeData) {
    localStorage.setItem(cacheKey, JSON.stringify(nativeData));
    processMonthlyData(nativeData, document.getElementById('monthlyContent'), false);
    return;
  }
  const cached = localStorage.getItem(cacheKey);

  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      isPrayerLoading = false; // Kilidi kaldir
      setPrayerLoading(false); // Remove "Yükleniyor..." immediately
      processMonthlyData(parsed, document.getElementById('monthlyContent'), false);
      return;
    } catch(e) { }
  }

  // Android uygulamasında ağ kaynağını yerel köprü yönetir:
  // İmsakiyem başarısızsa eMushaf denenir. Tarayıcı/PWA ise eski web yedeğini kullanabilir.
  if (typeof window.AndroidWidget !== 'undefined') {
    isPrayerLoading = false;
    setPrayerLoading(false);
    showPrayerError();
    const nativeErrorEl = document.getElementById('monthlyContent');
    if (nativeErrorEl) nativeErrorEl.innerHTML = '<div class="empty-state"><h4>İmsakiye Yüklenemedi</h4><p>İmsakiyem ve eMushaf kaynaklarına ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.</p></div>';
    return;
  }

  setPrayerLoading(true);
  const query = encodeURIComponent(dist + ',' + city);
  const mcEl = document.getElementById('monthlyContent');
  if (mcEl) mcEl.innerHTML = '<div class="loading"><div class="spinner"></div><span style="font-size:12px;margin-top:6px">İmsakiye yükleniyor...</span></div>';

  fetch(`https://api.aladhan.com/v1/calendarByCity?city=${query}&country=Turkey&method=13&month=${m}&year=${y}`)
    .then(r => r.json())
    .then(d => {
      if (d.code !== 200) throw new Error('API error');
      localStorage.setItem(cacheKey, JSON.stringify(d.data));
      processMonthlyData(d.data, mcEl, false);
    })
    .catch(() => {
      if (prayerRetryCount < MAX_PRAYER_RETRIES) {
        prayerRetryCount++;
        setTimeout(() => loadPrayerTimes(dist, city), 1500);
      } else {
        prayerRetryCount = 0;
        isPrayerLoading = false; // Kilidi kaldir - hata durumunda da kilit acikmali
        showPrayerError();
        if (mcEl) mcEl.innerHTML = '<div class="empty-state"><div class="es-icon">📆</div><h4>İmsakiye Yüklenemedi</h4><p>Takvim verisi alınamadı.</p></div>';
      }
    });
}

function loadPrayerTimesByCoords(lat, lng) {
  if (typeof window.AndroidWidget !== 'undefined') {
    setPrayerLoading(true);
    fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=tr`)
      .then(r => {
        if (!r.ok) throw new Error('Konum adresi alınamadı');
        return r.json();
      })
      .then(g => {
        const address = g.address || {};
        const resolvedDist = fixCase(address.town || address.city_district || address.county || address.village || address.city || '');
        const resolvedCity = fixCase(address.province || address.state || address.city || resolvedDist);
        if (!resolvedCity || !resolvedDist) throw new Error('İl/ilçe belirlenemedi');
        localStorage.setItem('kbemCity', resolvedCity);
        localStorage.setItem('kbemDist', resolvedDist);
        localStorage.setItem('kbemLat', String(lat));
        localStorage.setItem('kbemLng', String(lng));
        localStorage.setItem('kbemUseLocation', 'true');
        if (window.AndroidWidget.setSetting) {
          window.AndroidWidget.setSetting('kbemCity', resolvedCity);
          window.AndroidWidget.setSetting('kbemDist', resolvedDist);
          window.AndroidWidget.setSetting('kbemLat', String(lat));
          window.AndroidWidget.setSetting('kbemLng', String(lng));
          window.AndroidWidget.setSetting('kbemUseLocation', 'true');
        }
        loadPrayerTimes(resolvedDist, resolvedCity);
      })
      .catch(() => loadPrayerTimes(getStoredDist(), getStoredCity()));
    return;
  }

  const m = new Date().getMonth() + 1;
  const y = new Date().getFullYear();
  const cacheKey = `kbemPrayerCache_${lat.toFixed(2)}_${lng.toFixed(2)}_${y}_${m}`;
  const cached = localStorage.getItem(cacheKey);

  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      setPrayerLoading(false);
      processMonthlyData(parsed, document.getElementById('monthlyContent'), true);
      // Still reverse geocode if needed
      fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=tr`)
        .then(r => r.json())
        .then(g => {
          const address = g.address || {};
          const resolvedDist = fixCase(address.town || address.city_district || address.county || address.village || address.city || 'Konumunuz');
          const resolvedCity = fixCase(address.province || address.state || address.city || resolvedDist);
          const locEl = document.getElementById('vakitlerLocName');
          if (locEl) locEl.textContent = resolvedDist + (resolvedCity !== resolvedDist ? ', ' + resolvedCity : '');
          localStorage.setItem('kbemCity', resolvedCity);
          localStorage.setItem('kbemDist', resolvedDist);
          if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
            try {
              window.AndroidWidget.setSetting('kbemCity', resolvedCity);
              window.AndroidWidget.setSetting('kbemDist', resolvedDist);
            } catch(e) {}
          }
        }).catch(()=>{});
      return;
    } catch(e) { }
  }

  setPrayerLoading(true);
  const mcEl = document.getElementById('monthlyContent');
  if (mcEl) mcEl.innerHTML = '<div class="loading"><div class="spinner"></div><span style="font-size:12px;margin-top:6px">İmsakiye yükleniyor...</span></div>';

  fetch(`https://api.aladhan.com/v1/calendar?latitude=${lat}&longitude=${lng}&method=13&month=${m}&year=${y}`)
    .then(r => r.json())
    .then(d => {
      if (d.code !== 200) throw new Error('API error');
      localStorage.setItem(cacheKey, JSON.stringify(d.data));
      processMonthlyData(d.data, mcEl, true);

      fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=tr`)
        .then(r => r.json())
        .then(g => {
          const address = g.address || {};
          const resolvedDist = fixCase(address.town || address.city_district || address.county || address.village || address.city || 'Konumunuz');
          const resolvedCity = fixCase(address.province || address.state || address.city || resolvedDist);
          const locEl = document.getElementById('vakitlerLocName');
          if (locEl) locEl.textContent = resolvedDist + (resolvedCity !== resolvedDist ? ', ' + resolvedCity : '');
          localStorage.setItem('kbemCity', resolvedCity);
          localStorage.setItem('kbemDist', resolvedDist);
          if (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget.setSetting) {
            try {
              window.AndroidWidget.setSetting('kbemCity', resolvedCity);
              window.AndroidWidget.setSetting('kbemDist', resolvedDist);
            } catch(e) {}
          }
        }).catch(()=>{});
    })
    .catch(() => {
      if (prayerRetryCount < MAX_PRAYER_RETRIES) {
        prayerRetryCount++;
        setTimeout(() => loadPrayerTimesByCoords(lat, lng), 1500);
      } else {
        prayerRetryCount = 0;
        showPrayerError();
      }
    });
}

function renderPrayerTimes(data) {
  if (!data || !data.timings || !data.date) {
    showPrayerError();
    return;
  }
  isPrayerLoading = false;
  window._lastPrayerDayData = data;
  lastLoadedDate = new Date().toLocaleDateString('en-GB');
  const t = data.timings;
  const h = data.date.hijri;
  const g = data.date.gregorian;
  const dateStr = `${h.day} ${hijriMonths[h.month.number] || h.month.en} ${h.year} / ${g.date}`;
  const ptDate = document.getElementById('ptDate');
  if (ptDate) ptDate.innerHTML = dateStr;

  todayTimes = {};
  prayerKeys.forEach(k => { todayTimes[k] = t[k]; });
  window.todayTimes = todayTimes;
  window.dailyPrayerTimes = todayTimes;

  // Android yerel veritabanını, kilit ekranını ve bildirim çubuğunu anında besle
  try {
    const todayYmd = new Date().toISOString().slice(0, 10);
    const curCity = (typeof getStoredCity === 'function' ? getStoredCity() : '') || localStorage.getItem('kbemCity') || 'Mardin';
    const curDist = (typeof getStoredDist === 'function' ? getStoredDist() : '') || localStorage.getItem('kbemDist') || 'Midyat';
    const timesArray = [
      (t.Fajr || '').split(' ')[0],
      (t.Sunrise || '').split(' ')[0],
      (t.Dhuhr || '').split(' ')[0],
      (t.Asr || '').split(' ')[0],
      (t.Maghrib || '').split(' ')[0],
      (t.Isha || '').split(' ')[0]
    ];
    if (typeof window.AndroidWidget !== 'undefined' && typeof window.AndroidWidget.saveDailyPrayerTimes === 'function') {
      window.AndroidWidget.saveDailyPrayerTimes(todayYmd, curCity, curDist, JSON.stringify(timesArray));
    }
  } catch (e) {}

  // === Widget mini grid (yeni wpg-* yapısı) ===
  let miniHtml = '';
  prayerKeys.forEach(k => {
    miniHtml += `<div class="wpg-item" id="wpg-${k}">
      <div class="wpg-name">${prayerNames[k]}</div>
      <div class="wpg-time">${t[k].split(' ')[0]}</div>
    </div>`;
  });
  const miniGrid = document.getElementById('prayerGridMini');
  if (miniGrid) miniGrid.innerHTML = miniHtml;

  // === Detaylı namaz grid (vakitlerScreen) ===
  let fullHtml = '';
  prayerKeys.forEach(k => {
    fullHtml += `<div class="prayer-card" id="card-${k}">
      <div class="prayer-icon">${prayerIcons[k]}</div>
      <div class="prayer-name">${prayerNames[k]}</div>
      <div class="prayer-time">${t[k].split(' ')[0]}</div>
    </div>`;
  });
  const fullGrid = document.getElementById('prayerGrid');
  if (fullGrid) fullGrid.innerHTML = fullHtml;

  startCountdown();
}

window.renderPrayerTimesImmediate = function() {
  const fullGrid = document.getElementById('prayerGrid');
  const hasCards = fullGrid && fullGrid.querySelector('.prayer-card');
  const monthlyContent = document.getElementById('monthlyContent');
  const hasMonthly = monthlyContent && monthlyContent.querySelector('table');

  if (window._lastPrayerDayData && window._lastMonthlyData) {
    if (!hasCards) renderPrayerTimes(window._lastPrayerDayData);
    if (!hasMonthly) renderMonthlyCalendar(window._lastMonthlyData);
    return;
  }

  // Native veri veya yerel cache varsa hemen bas
  const nativeData = getNativeMonthlyPrayerData() || getLastAvailablePrayerCache();
  if (nativeData) {
    processMonthlyData(nativeData, document.getElementById('monthlyContent'), false);
    return;
  }

  // Hafızada todayTimes varsa grid'i hemen doldur
  if (window.todayTimes && Object.keys(window.todayTimes).length > 0) {
    let fullHtml = '';
    prayerKeys.forEach(k => {
      fullHtml += `<div class="prayer-card" id="card-${k}">
        <div class="prayer-icon">${prayerIcons[k]}</div>
        <div class="prayer-name">${prayerNames[k]}</div>
        <div class="prayer-time">${(window.todayTimes[k] || '').split(' ')[0]}</div>
      </div>`;
    });
    if (fullGrid) fullGrid.innerHTML = fullHtml;
  }

  // Veriyi force=true ile derhal yükle (30sn throttle'a takılmadan)
  autoLoadPrayerTimes(true);
};

let religiousDaysData = null;
const monthNamesTr = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

function loadReligiousDaysOnce() {
  if (religiousDaysData) return Promise.resolve(religiousDaysData);
  return fetch('../data/dini_gunler.json')
    .then(r => r.json())
    .then(data => {
      religiousDaysData = data;
      return data;
    })
    .catch(() => {
      religiousDaysData = {};
      return {};
    });
}

function translateDateToTurkish(readableDate) {
  const monthsTr = {
    'Jan': 'Oca', 'Feb': 'Şub', 'Mar': 'Mar', 'Apr': 'Nis', 'May': 'May', 'Jun': 'Haz',
    'Jul': 'Tem', 'Aug': 'Ağu', 'Sep': 'Eyl', 'Oct': 'Eki', 'Nov': 'Kas', 'Dec': 'Ara',
    'January': 'Ocak', 'February': 'Şubat', 'March': 'Mart', 'April': 'Nisan', 'May': 'Mayıs',
    'June': 'Haziran', 'July': 'Temmuz', 'August': 'Ağustos', 'September': 'Eylül', 'October': 'Ekim',
    'November': 'Kasım', 'December': 'Aralık'
  };
  let trDate = readableDate;
  Object.keys(monthsTr).forEach(eng => {
    trDate = trDate.replace(eng, monthsTr[eng]);
  });
  return trDate;
}

function renderMonthlyCalendar(days) {
  loadReligiousDaysOnce().then(relData => {
    const container = document.getElementById('monthlyContent');
    if (!container) return;
    const now = new Date();
    const td_dd = String(now.getDate()).padStart(2, '0');
    const td_mm = String(now.getMonth() + 1).padStart(2, '0');
    const td_yyyy = now.getFullYear();
    const todayStr = `${td_dd}-${td_mm}-${td_yyyy}`;
    
    let html = `<div class="table-wrap"><table class="monthly-table">
      <thead><tr><th>Tarih</th><th>İmsak</th><th>Güneş</th><th>Öğle</th><th>İkindi</th><th>Akşam</th><th>Yatsı</th></tr></thead><tbody>`;
      
    const today = new Date();
    today.setHours(0,0,0,0);

    days.forEach(day => {
      const isToday = day.date.gregorian.date === todayStr ? 'today' : '';
      
      const [dVal, mVal, yVal] = day.date.gregorian.date.split('-').map(Number);
      const rowDate = new Date(yVal, mVal - 1, dVal);
      const isPast = rowDate < today ? 'past-day' : '';
      
      const t = day.timings;
      const translatedDate = `${String(dVal).padStart(2,'0')}. ${String(mVal).padStart(2,'0')}. ${yVal}`;
      
      // Find if there is a religious day on this date
      let relDayText = '';
      const yearStr = String(yVal);
      if (relData && relData[yearStr]) {
        const queryStr = `${dVal} ${monthNamesTr[mVal - 1]}`; // e.g. "25 Haziran"
        const foundRel = relData[yearStr].find(x => x.dateStr && x.dateStr.startsWith(queryStr));
        if (foundRel) {
          relDayText = `<div class="rel-day-badge" title="${foundRel.tit}">${foundRel.tit}</div>`;
        }
      }

      const isRelDay = relDayText ? 'rel-day-row' : '';
      html += `<tr class="${isToday} ${isPast} ${isRelDay}">
        <td>
          <div class="date-cell">
            <strong>${translatedDate}</strong>
            ${relDayText}
          </div>
        </td>
        <td>${t.Fajr.split(' ')[0]}</td>
        <td>${t.Sunrise.split(' ')[0]}</td>
        <td>${t.Dhuhr.split(' ')[0]}</td>
        <td>${t.Asr.split(' ')[0]}</td>
        <td style="color:var(--primary);font-weight:700">${t.Maghrib.split(' ')[0]}</td>
        <td>${t.Isha.split(' ')[0]}</td>
      </tr>`;
    });
    html += '</tbody></table></div>';
    container.innerHTML = html;

    // Auto-scroll to today row
    setTimeout(() => {
      const todayRow = container.querySelector('.monthly-table tr.today');
      if (todayRow) {
        todayRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 300);
  });
}

function startCountdown() {
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(tickCountdown, 1000);
  tickCountdown();
}

let lastAlarmVakit = null;

function tickCountdown() {
  if (Object.keys(todayTimes).length === 0) return;

  const todayStr = new Date().toLocaleDateString('en-GB');
  if (lastLoadedDate && lastLoadedDate !== todayStr) {
    autoLoadPrayerTimes();
    return;
  }

  const now = new Date();
  const currMs = now.getHours() * 3600000 + now.getMinutes() * 60000 + now.getSeconds() * 1000;
  let nextK = null, nextMs = 0;
  for (let i = 0; i < prayerKeys.length; i++) {
    const k = prayerKeys[i];
    const p = todayTimes[k].split(':');
    const ms = parseInt(p[0]) * 3600000 + parseInt(p[1]) * 60000;
    if (ms > currMs) { nextK = k; nextMs = ms; break; }
  }
  if (!nextK) {
    nextK = 'Fajr';
    const p = todayTimes.Fajr.split(':');
    nextMs = (parseInt(p[0]) + 24) * 3600000 + parseInt(p[1]) * 60000;
  }

  // Aktif vakiti vurgula - hem full grid hem de mini grid
  document.querySelectorAll('#prayerGrid .prayer-card').forEach(el => el.classList.remove('active'));
  const aIdx = (prayerKeys.indexOf(nextK) - 1 + 6) % 6;
  const activeKey = prayerKeys[aIdx];
  const activeCard = document.getElementById('card-' + activeKey);
  if (activeCard) activeCard.classList.add('active');

  // Mini widget: wpg-active sınıfı
  document.querySelectorAll('.wpg-item').forEach(el => el.classList.remove('wpg-active'));
  const activeWpg = document.getElementById('wpg-' + activeKey);
  if (activeWpg) activeWpg.classList.add('wpg-active');

  // Sıradaki vakit badge güncelle
  const badge = document.getElementById('wc-next-badge');
  if (badge) badge.textContent = prayerIcons[nextK] + ' ' + prayerNames[nextK];

  if (typeof updateVakitCards === 'function') {
    updateVakitCards(aIdx);
  }

  const diff = nextMs - currMs;
  if (diff < 0) {
    autoLoadPrayerTimes();
    return;
  }

  // Kerahat vakti kontrolü (Güneş sonrası 45 dk, Öğle öncesi 45 dk, Akşam öncesi 45 dk)
  let kerahatInfo = { isKerahat: false, type: '', remMin: 0, text: '' };
  if (todayTimes.Sunrise && todayTimes.Dhuhr && todayTimes.Maghrib) {
    function parseMsHelper(s) {
      if (!s) return 0;
      const p = s.split(':');
      return parseInt(p[0], 10) * 3600000 + parseInt(p[1], 10) * 60000;
    }
    const sunMs = parseMsHelper(todayTimes.Sunrise);
    const dhuMs = parseMsHelper(todayTimes.Dhuhr);
    const magMs = parseMsHelper(todayTimes.Maghrib);

    if (currMs >= sunMs && currMs <= sunMs + 45 * 60000) {
      const rem = Math.ceil((sunMs + 45 * 60000 - currMs) / 60000);
      kerahatInfo = { isKerahat: true, type: 'sun', remMin: rem, text: `Kerahat Vakti (${rem} dk kaldı)` };
    } else if (currMs >= dhuMs - 45 * 60000 && currMs <= dhuMs) {
      const rem = Math.ceil((dhuMs - currMs) / 60000);
      kerahatInfo = { isKerahat: true, type: 'mid', remMin: rem, text: `İstivâ Kerahati (${rem} dk kaldı)` };
    } else if (currMs >= magMs - 45 * 60000 && currMs <= magMs) {
      const rem = Math.ceil((magMs - currMs) / 60000);
      kerahatInfo = { isKerahat: true, type: 'sunset', remMin: rem, text: `Gurub Kerahati (${rem} dk kaldı)` };
    }
  }

  const nextNameEl = document.getElementById('countdownNext');
  if (nextNameEl) {
    var pName = (typeof window.i18n !== 'undefined') ? i18n.t(nextK.toLowerCase()) : prayerNames[nextK];
    if (kerahatInfo.isKerahat) {
      nextNameEl.innerHTML = `<span class="kerahat-hero-badge"><span class="khb-alert">⚠️</span> <span class="khb-text">${kerahatInfo.text}</span> <span class="khb-sep">•</span> <span class="khb-pname">${pName}</span></span>`;
    } else if (typeof window.i18n !== 'undefined') {
      nextNameEl.textContent = i18n.t('time_until', { prayer: pName });
    } else {
      nextNameEl.textContent = prayerNames[nextK] + ' Vaktine Kalan';
    }
  }

  const hh = Math.floor(diff / 3600000);
  const mm = Math.floor((diff % 3600000) / 60000);
  const ss = Math.floor((diff % 60000) / 1000);
  const valEl = document.getElementById('countdownValue');
  if (valEl) valEl.textContent = String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
  if (typeof updateTurkuazEzanDashboard === 'function') {
    updateTurkuazEzanDashboard({nextKey: nextK, activeKey, diff, nextMs, currMs, kerahatInfo});
  }
  if (typeof updateSalahCircleDashboard === 'function') {
    updateSalahCircleDashboard({nextKey: nextK, activeKey, diff, nextMs, currMs, kerahatInfo});
  }
  if (typeof updateBasitDashboard === 'function') {
    updateBasitDashboard({nextKey: nextK, activeKey, diff, nextMs, currMs, kerahatInfo});
  }
  if (typeof updateNebeviDashboard === 'function') {
    updateNebeviDashboard({nextKey: nextK, activeKey, diff, nextMs, currMs, kerahatInfo, times: todayTimes});
  }
  if (typeof updateKadranLive === 'function') {
    updateKadranLive({nextKey: nextK, activeKey, diff, nextMs, currMs, kerahatInfo, times: todayTimes});
  }

  // Alarm ve Ezan Bildirim Modalı Tetikleyici
  if (diff <= 1000 && diff >= 0 && lastAlarmVakit !== nextK) {
    lastAlarmVakit = nextK;
    playAlarm(nextK);
    const today = (typeof getTodayLocalDate === 'function') ? getTodayLocalDate() : new Date().toISOString().slice(0, 10);
    sessionStorage.setItem('ezan_popup_auto_' + today + '_' + nextK, 'true');
    if (!window.Android && !window.AndroidWidget) {
      openEzanPopup(nextK);
    }
  } else if (activeKey && activeKey !== 'Sunrise' && todayTimes && todayTimes[activeKey]) {
    try {
      const pAct = todayTimes[activeKey].split(':');
      let actMs = parseInt(pAct[0], 10) * 3600000 + parseInt(pAct[1], 10) * 60000;
      if (activeKey === 'Isha' && actMs > currMs) actMs -= 24 * 3600000;
      const elapsed = currMs - actMs;
      // Vakit başlangıcından itibaren ilk 25 dakika içinde ve henüz onaylanmamış/kapatılmamışsa
      if (elapsed >= 0 && elapsed <= 25 * 60000) {
        const today = (typeof getTodayLocalDate === 'function') ? getTodayLocalDate() : new Date().toISOString().slice(0, 10);
        const stdActKey = (typeof normalizePrayerKey === 'function') ? normalizePrayerKey(activeKey) : activeKey;
        const trActName = (prayerNames && prayerNames[stdActKey]) ? prayerNames[stdActKey] : activeKey;
        const doneKey = 'kbem_prayers_done_' + today;
        const doneObj = JSON.parse(localStorage.getItem(doneKey) || '{}');
        const dismissKeyStd = 'ezan_popup_dismissed_' + today + '_' + stdActKey;
        const dismissKeyTr = 'ezan_popup_dismissed_' + today + '_' + trActName;
        const isDone = doneObj[stdActKey] || doneObj[trActName] || doneObj[activeKey];
        const isDismissed = (localStorage.getItem(dismissKeyStd) === 'true') || 
                            (localStorage.getItem(dismissKeyTr) === 'true') ||
                            (localStorage.getItem('ezan_popup_last_dismissed_prayer') === (today + '_' + stdActKey));

        if (!window.Android && !window.AndroidWidget && !isDone && !isDismissed && !sessionStorage.getItem('ezan_popup_auto_' + today + '_' + stdActKey)) {
          sessionStorage.setItem('ezan_popup_auto_' + today + '_' + stdActKey, 'true');
          setTimeout(() => {
            openEzanPopup(stdActKey);
          }, 1200);
        }
      }
    } catch(e) {}
  }
}

function playAlarm(vakit) {
  if (window.Android || window.AndroidWidget) return; // Android katmanı yerel AlarmManager ve MediaPlayer ile çalar
  const alarmType = localStorage.getItem('kbemAlarm_' + vakit) || 'none';
  if (navigator.vibrate) navigator.vibrate([500, 200, 500]);
  
  if (alarmType === 'none') return;
  
  if (alarmType === 'beep') {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.5, ctx.currentTime);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + 1.5);
      osc.stop(ctx.currentTime + 1.5);
    } catch(e) {}
  } else if (alarmType === 'ezan') {
    const audio = new Audio('https://download.quranicaudio.com/adhan/makkah.mp3');
    audio.play().catch(e => console.log('Otomatik ses çalma engellendi:', e));
  }
}

function useCurrentLocation() {
  if (!navigator.geolocation) return alert('Tarayıcınız konum özelliğini desteklemiyor.');
  const locEl = document.getElementById('vakitlerLocName');
  if (locEl) locEl.textContent = 'Konum bulunuyor...';
  setPrayerLoading(true);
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
      loadPrayerTimesByCoords(pos.coords.latitude, pos.coords.longitude);
    },
    () => alert('Konum izni reddedildi.')
  );
}

function getStoredCity() {
  if (window.AndroidWidget && typeof window.AndroidWidget.getSetting === 'function') {
    try {
      const c = window.AndroidWidget.getSetting('kbemCity') || window.AndroidWidget.getSetting('yahu_selected_city');
      if (c && c.trim()) {
        localStorage.setItem('kbemCity', c.trim());
        localStorage.setItem('yahu_selected_city', c.trim());
        return c.trim();
      }
    } catch(e) {}
  }
  return localStorage.getItem('kbemCity') || localStorage.getItem('yahu_selected_city') || 'Mardin';
}

function getStoredDist() {
  if (window.AndroidWidget && typeof window.AndroidWidget.getSetting === 'function') {
    try {
      const d = window.AndroidWidget.getSetting('kbemDist') || window.AndroidWidget.getSetting('yahu_selected_district');
      if (d && d.trim()) {
        localStorage.setItem('kbemDist', d.trim());
        localStorage.setItem('yahu_selected_district', d.trim());
        return d.trim();
      }
    } catch(e) {}
  }
  return localStorage.getItem('kbemDist') || localStorage.getItem('yahu_selected_district') || 'Midyat';
}

let prayerLoopProtect = 0;

function getLastAvailablePrayerCache() {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('kbemPrayerCache_')) {
      try {
        const val = localStorage.getItem(key);
        if (val) return JSON.parse(val);
      } catch(e) {}
    }
  }
  return null;
}

function autoLoadPrayerTimes(force = false) {
  const now = Date.now();
  if (force) {
    isPrayerLoading = false;
  } else {
    if (isPrayerLoading && (now - lastPrayerLoadTime) > 30000) {
      isPrayerLoading = false;
    }
    if (isPrayerLoading) return;
    if (Object.keys(todayTimes).length > 0 && (now - lastPrayerLoadTime) < 30000) return;
  }
  isPrayerLoading = true;
  lastPrayerLoadTime = now;

  if (!force) {
    const nativeData = getNativeMonthlyPrayerData();
    if (nativeData) {
      const city = getStoredCity();
      const dist = getStoredDist();
      const locEl = document.getElementById('vakitlerLocName');
      if (locEl) locEl.textContent = (dist && dist !== city) ? (city + ', ' + dist) : city;
      const m = new Date().getMonth() + 1;
      const y = new Date().getFullYear();
      localStorage.setItem(`kbemPrayerCache_${city}_${dist}_${y}_${m}`, JSON.stringify(nativeData));
      processMonthlyData(nativeData, document.getElementById('monthlyContent'), false);
      setPrayerLoading(false);
      return;
    }
  }

  // Hizli yukleme: Internet veya GPS beklenirken son cache verisini ekranda goster
  const lastCache = getLastAvailablePrayerCache();
  if (lastCache && !force) {
    processMonthlyData(lastCache, document.getElementById('monthlyContent'), false);
    setPrayerLoading(false);
    return;
  }

  const useLoc = localStorage.getItem('kbemUseLocation');
  if (useLoc === 'true' && navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      pos => {
        loadPrayerTimesByCoords(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        loadPrayerTimes(getStoredDist(), getStoredCity());
      }
    );
  } else {
    loadPrayerTimes(getStoredDist(), getStoredCity());
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.AndroidWidget && typeof window.AndroidWidget.getAllSettingsJson === 'function') {
    try {
      const raw = window.AndroidWidget.getAllSettingsJson();
      if (raw) {
        const data = JSON.parse(raw);
        Object.keys(data).forEach(key => {
          const val = data[key];
          if (val !== null && val !== undefined && String(val).trim()) {
            localStorage.setItem(key, String(val).trim());
          }
        });
      }
    } catch(e) {}
  }
  autoLoadPrayerTimes();
  setTimeout(checkAutomaticLocationChange, 3000);
});

const vakitIcerikleri = {
  ayetler: [
    { text: "Sabredenlere mükafatları hesapsız verilecektir.", author: "Zümer, 10" },
    { text: "Bilesiniz ki kalpler ancak Allah'ı anmakla huzur bulur.", author: "Ra'd, 28" },
    { text: "Şüphesiz Allah, adaleti, iyilik yapmayı, yakınlara yardım etmeyi emreder.", author: "Nahl, 90" },
    { text: "Rabbin, yalnız kendisine ibadet etmenizi ve anne babaya iyilikte bulunmayı emretmiştir.", author: "İsrâ, 23" },
    { text: "Ben cinleri ve insanları, ancak bana kulluk etsinler diye yarattım.", author: "Zâriyât, 56" },
    { text: "Kim zerre miktarı hayır yapmışsa onu görür.", author: "Zilzâl, 7" }
  ],
  hadisler: [
    { text: "Ameller niyetlere göredir.", author: "Buhârî" },
    { text: "Sizin en hayırlınız, Kur'an'ı öğrenen ve öğreteninizdir.", author: "Buhârî" },
    { text: "İşçiye ücretini teri kurumadan veriniz.", author: "İbn Mâce" },
    { text: "Müslüman, elinden ve dilinden diğer Müslümanların güvende olduğu kimsedir.", author: "Buhârî" },
    { text: "Kolaylaştırınız, zorlaştırmayınız; müjdeleyiniz, nefret ettirmeyiniz.", author: "Buhârî" },
    { text: "Gülümsemeniz sadakadır.", author: "Tirmizî" }
  ],
  esmalar: [
    { text: "Er-Rahmân: Dünyada bütün mahlukata merhamet eden.", author: "Esma-ül Hüsna" },
    { text: "Er-Rahîm: Ahirette yalnız müminlere merhamet eden.", author: "Esma-ül Hüsna" },
    { text: "El-Gaffâr: Günahları çokça bağışlayan, örten.", author: "Esma-ül Hüsna" },
    { text: "Er-Rezzâk: Bütün mahlukatın rızkını veren.", author: "Esma-ül Hüsna" },
    { text: "El-Latîf: İşlerin bütün inceliklerini bilen, lütuf sahibi.", author: "Esma-ül Hüsna" },
    { text: "El-Vedûd: İyiliğe layık olanları seven ve sevilmeye layık olan.", author: "Esma-ül Hüsna" }
  ],
  risaleler: [
    { text: "Kâinatta en yüksek hakikat imandır, imandan sonra namazdır.", author: "Sözler" },
    { text: "Güzel gören güzel düşünür, güzel düşünen hayatından lezzet alır.", author: "Mektubat" },
    { text: "Bismillah her hayrın başıdır.", author: "Sözler" },
    { text: "İman tevhidi, tevhid teslimi, teslim tevekkülü, tevekkül saadet-i dareyni iktiza eder.", author: "Sözler" },
    { text: "Sivrisineğin gözünü halk eden, güneşi dahi o halk etmiştir.", author: "Lem'alar" },
    { text: "Zaman gösterdi ki, cennet ucuz değil; cehennem dahi lüzumsuz değil.", author: "Mektubat" }
  ]
};

let lastRenderedPrayerContentSlot = '';
let currentPrayerPeriodContent = null;

function takePrayerContentFromBag(state, type, list) {
  let bag = Array.isArray(state.bags[type])
    ? state.bags[type].filter(i => Number.isInteger(i) && i >= 0 && i < list.length)
    : [];
  const last = state.current[type];
  if (!bag.length) {
    bag = list.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[bag.length - 1] === last) {
      [bag[bag.length - 1], bag[bag.length - 2]] = [bag[bag.length - 2], bag[bag.length - 1]];
    }
  }
  const index = bag.pop();
  state.bags[type] = bag;
  state.current[type] = index;
  return list[index];
}

function getBrowserPrayerPeriodContent(slot) {
  let state = { slot: '', bags: {}, current: {} };
  try {
    const saved = JSON.parse(localStorage.getItem('kbemPrayerContentRotationV2') || 'null');
    if (saved && saved.bags && saved.current) state = saved;
  } catch(e) {}
  if (state.slot !== slot) {
    const selected = {
      ayet: takePrayerContentFromBag(state, 'ayet', vakitIcerikleri.ayetler),
      hadis: takePrayerContentFromBag(state, 'hadis', vakitIcerikleri.hadisler),
      soz: takePrayerContentFromBag(state, 'soz', vakitIcerikleri.risaleler)
    };
    state.slot = slot;
    state.selected = selected;
    try { localStorage.setItem('kbemPrayerContentRotationV2', JSON.stringify(state)); } catch(e) {}
    return selected;
  }
  if (state.selected) return state.selected;
  state.slot = '';
  try { localStorage.setItem('kbemPrayerContentRotationV2', JSON.stringify(state)); } catch(e) {}
  return getBrowserPrayerPeriodContent(slot);
}

function getPrayerPeriodContent(slot) {
  if (window.AndroidWidget && typeof window.AndroidWidget.getPrayerPeriodContent === 'function') {
    try {
      const nativeContent = JSON.parse(window.AndroidWidget.getPrayerPeriodContent());
      if (nativeContent && nativeContent.ayet && nativeContent.hadis && nativeContent.soz) {
        return nativeContent;
      }
    } catch(e) {}
  }
  return getBrowserPrayerPeriodContent(slot);
}

function getPrayerContentSlot(vakitIndex) {
  const activeDate = new Date();
  const fajr = (todayTimes.Fajr || '').split(':');
  const beforeFajr = fajr.length >= 2 &&
    (activeDate.getHours() * 60 + activeDate.getMinutes()) <
    (parseInt(fajr[0], 10) * 60 + parseInt(fajr[1], 10));
  if (prayerKeys[vakitIndex] === 'Isha' && beforeFajr) {
    activeDate.setDate(activeDate.getDate() - 1);
  }
  const year = activeDate.getFullYear();
  const month = String(activeDate.getMonth() + 1).padStart(2, '0');
  const day = String(activeDate.getDate()).padStart(2, '0');
  return year + '-' + month + '-' + day + '|' + (prayerKeys[vakitIndex] || 'daily');
}

function updateVakitCards(vakitIndex) {
  const ayetEl = document.getElementById('vakitAyetiText');
  if (!ayetEl) return;
  const slot = getPrayerContentSlot(vakitIndex);
  if (lastRenderedPrayerContentSlot === slot && currentPrayerPeriodContent) return;

  const content = getPrayerPeriodContent(slot);
  currentPrayerPeriodContent = content;
  lastRenderedPrayerContentSlot = slot;
  document.getElementById('vakitAyetiText').textContent = '"' + content.ayet.text + '"';
  document.getElementById('vakitAyetiAuthor').textContent = '- ' + content.ayet.author;
  document.getElementById('vakitHadisiText').textContent = '"' + content.hadis.text + '"';
  document.getElementById('vakitHadisiAuthor').textContent = '- ' + content.hadis.author;
  document.getElementById('vakitRisaleText').textContent = '"' + content.soz.text + '"';
  document.getElementById('vakitRisaleAuthor').textContent = '- ' + content.soz.author;
}

// ===== EZAN POPUP FONKSİYONLARI =====
window._activeEzanPopupKey = 'Dhuhr';

function getTodayLocalDate() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function normalizePrayerKey(val) {
  if (!val) return 'Dhuhr';
  const s = String(val).trim().toLowerCase();
  if (s.includes('imsak') || s.includes('fajr')) return 'Fajr';
  if (s.includes('güneş') || s.includes('gunes') || s.includes('sunrise')) return 'Sunrise';
  if (s.includes('öğle') || s.includes('ogle') || s.includes('dhuhr')) return 'Dhuhr';
  if (s.includes('ikindi') || s.includes('asr')) return 'Asr';
  if (s.includes('akşam') || s.includes('aksam') || s.includes('maghrib')) return 'Maghrib';
  if (s.includes('yatsı') || s.includes('yatsi') || s.includes('isha')) return 'Isha';
  return val;
}

function confirmNamazKildim() {
  const rawKey = window._activeEzanPopupKey || 'Dhuhr';
  const stdKey = normalizePrayerKey(rawKey);
  const trName = (prayerNames && prayerNames[stdKey]) ? prayerNames[stdKey] : rawKey;
  const today = getTodayLocalDate();

  try {
    const key = 'kbem_prayers_done_' + today;
    const done = JSON.parse(localStorage.getItem(key) || '{}');
    done[stdKey] = true;
    done[trName] = true;
    done[rawKey] = true;
    localStorage.setItem(key, JSON.stringify(done));

    localStorage.setItem('ezan_popup_dismissed_' + today + '_' + stdKey, 'true');
    localStorage.setItem('ezan_popup_dismissed_' + today + '_' + trName, 'true');
    localStorage.setItem('ezan_popup_dismissed_' + today + '_' + rawKey, 'true');
    localStorage.setItem('ezan_popup_last_dismissed_prayer', today + '_' + stdKey);
    localStorage.setItem('ezan_popup_last_dismissed_time', Date.now().toString());

    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  } catch(e) {}

  if (typeof showToast === 'function') {
    showToast('Namazınız kabul, dualarınız makbul olsun 🤲');
  } else {
    alert('Namazınız kabul, dualarınız makbul olsun 🤲');
  }
  closeEzanPopup();
}

function openEzanPopup(vakitKey, isManual) {
  const modal = document.getElementById('ezanPopupModal');
  if (!modal) return;
  
  const stdKey = normalizePrayerKey(vakitKey);
  const trName = (prayerNames && prayerNames[stdKey]) ? prayerNames[stdKey] : vakitKey;
  const today = getTodayLocalDate();
  const doneKey = 'kbem_prayers_done_' + today;
  const doneObj = JSON.parse(localStorage.getItem(doneKey) || '{}');
  const dismissKeyStd = 'ezan_popup_dismissed_' + today + '_' + stdKey;
  const dismissKeyTr = 'ezan_popup_dismissed_' + today + '_' + trName;
  const lastDismissedPrayer = localStorage.getItem('ezan_popup_last_dismissed_prayer');
  const lastDismissedTime = parseInt(localStorage.getItem('ezan_popup_last_dismissed_time') || '0', 10);
  const timeSinceDismiss = Date.now() - lastDismissedTime;

  // Manuel tıklanmadıysa ve zaten kılındı/kapatıldıysa açma!
  if (!isManual) {
    if (doneObj[stdKey] || doneObj[trName] || doneObj[vakitKey]) {
      return;
    }
    if (localStorage.getItem(dismissKeyStd) === 'true' || localStorage.getItem(dismissKeyTr) === 'true') {
      return;
    }
    if (lastDismissedPrayer === (today + '_' + stdKey)) {
      return;
    }
    if (timeSinceDismiss > 0 && timeSinceDismiss < 30 * 60 * 1000) {
      return;
    }
  }
  
  window._activeEzanPopupKey = stdKey;
  const vakitName = trName;
  const titleEl = document.getElementById('ezanPopupTitle');
  if (titleEl) titleEl.textContent = vakitName + ' Vakti Girdi';
  
  const idx = prayerKeys.indexOf(stdKey) !== -1 ? prayerKeys.indexOf(stdKey) : 0;
  
  updateVakitCards(idx);
  const content = currentPrayerPeriodContent || getPrayerPeriodContent('popup|' + idx);
  if(document.getElementById('epAyetText')) document.getElementById('epAyetText').textContent = '"' + content.ayet.text + '"';
  if(document.getElementById('epAyetAuthor')) document.getElementById('epAyetAuthor').textContent = '- ' + content.ayet.author;
  if(document.getElementById('epHadisText')) document.getElementById('epHadisText').textContent = '"' + content.hadis.text + '"';
  if(document.getElementById('epHadisAuthor')) document.getElementById('epHadisAuthor').textContent = '- ' + content.hadis.author;
  if(document.getElementById('epRisaleText')) document.getElementById('epRisaleText').textContent = '"' + content.soz.text + '"';
  if(document.getElementById('epRisaleAuthor')) document.getElementById('epRisaleAuthor').textContent = '- ' + content.soz.author;
  
  modal.classList.add('active');
}

function openEzanPopupByName(vakitName, isManual) {
  const k = normalizePrayerKey(vakitName);
  openEzanPopup(k, isManual);
}

function closeEzanPopup() {
  const modal = document.getElementById('ezanPopupModal');
  if (modal) modal.classList.remove('active');
  try {
    const rawKey = window._activeEzanPopupKey || 'Dhuhr';
    const stdKey = normalizePrayerKey(rawKey);
    const trName = (prayerNames && prayerNames[stdKey]) ? prayerNames[stdKey] : rawKey;
    const today = getTodayLocalDate();

    localStorage.setItem('ezan_popup_dismissed_' + today + '_' + stdKey, 'true');
    localStorage.setItem('ezan_popup_dismissed_' + today + '_' + trName, 'true');
    localStorage.setItem('ezan_popup_dismissed_' + today + '_' + rawKey, 'true');
    localStorage.setItem('ezan_popup_last_dismissed_prayer', today + '_' + stdKey);
    localStorage.setItem('ezan_popup_last_dismissed_time', Date.now().toString());

    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  } catch(e) {}
  if (window.AndroidWidget && typeof window.AndroidWidget.stopPrayerSound === 'function') {
    try { window.AndroidWidget.stopPrayerSound(); } catch (e) {}
  }
}

// Günlük içerik sekme geçişi - event bağımsız, btn parametresi ile çalışır
function switchDailyTab(tabType, btn) {
  document.querySelectorAll('.daily-tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.daily-tab-pane').forEach(pane => pane.classList.remove('active'));
  const activePane = document.getElementById('pane-' + tabType);
  if (activePane) activePane.classList.add('active');
  if (btn) btn.classList.add('active');
}

// ===== KIBLE PUSULASI (3D METALİK KROM KADRAN) =====
const KAABA_LAT = 21.4225;
const KAABA_LNG = 39.8262;
let qiblaWatchId = null;
let qiblaOrientationActive = false;
let lastQiblaHeading = 0;
let qiblaTicksGenerated = false;

function toRad(d) { return d * Math.PI / 180; }
function toDeg(r) { return r * 180 / Math.PI; }

function getQiblaBearing(lat, lng) {
  const phi1 = toRad(lat);
  const phi2 = toRad(KAABA_LAT);
  const deltaLambda = toRad(KAABA_LNG - lng);
  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
  const bearing = toDeg(Math.atan2(y, x));
  return (bearing + 360) % 360;
}

function getKaabaDistance(lat, lng) {
  const R = 6371; // km
  const dLat = toRad(KAABA_LAT - lat);
  const dLng = toRad(KAABA_LNG - lng);
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(toRad(lat)) * Math.cos(toRad(KAABA_LAT)) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return Math.round(R * c);
}

function initQiblaTicks() {
  const layer = document.getElementById('qiblaTicksLayer');
  if (!layer || qiblaTicksGenerated) return;

  let ticksSvg = '';
  const cx = 200;
  const cy = 200;
  const rOut = 168;

  for (let deg = 0; deg < 360; deg += 2) {
    const isMajor = (deg % 20 === 0);
    const isMedium = (!isMajor && deg % 10 === 0);
    const tickLen = isMajor ? 14 : (isMedium ? 9 : 5);
    const rIn = rOut - tickLen;
    const strokeColor = isMajor ? '#334155' : (isMedium ? '#64748B' : '#94A3B8');
    const strokeW = isMajor ? 1.6 : (isMedium ? 1.1 : 0.75);

    const rad = (deg - 90) * Math.PI / 180.0;
    const x1 = cx + rIn * Math.cos(rad);
    const y1 = cy + rIn * Math.sin(rad);
    const x2 = cx + rOut * Math.cos(rad);
    const y2 = cy + rOut * Math.sin(rad);

    ticksSvg += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linecap="round" />`;

    // 20 Derecede Bir Sayı Etiketi
    if (isMajor && deg !== 0 && deg !== 90 && deg !== 180 && deg !== 270) {
      const rText = 142;
      const tx = cx + rText * Math.cos(rad);
      const ty = cy + rText * Math.sin(rad);
      ticksSvg += `<text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="9" font-weight="700" fill="#64748B">${deg}</text>`;
    }
  }

  layer.innerHTML = ticksSvg;
  qiblaTicksGenerated = true;
}

let currentDialRotation = null;
let currentNeedleRotation = null;

function shortestAngleDiff(target, current) {
  let diff = (target - current) % 360;
  if (diff < -180) diff += 360;
  else if (diff > 180) diff -= 360;
  return diff;
}

function startQiblaCompass() {
  initQiblaTicks();
  if (qiblaOrientationActive) return;

  const degEl = document.getElementById('qiblaDegree');
  const dirEl = document.getElementById('qiblaDirection');
  const accEl = document.getElementById('qiblaAccuracy');
  const headingLabel = document.getElementById('qiblaHeadingLabel');
  const btn = document.getElementById('qiblaCalibrateBtn');

  if (btn) btn.style.display = 'none';

  const lat = parseFloat(localStorage.getItem('kbemLat') || '0');
  const lng = parseFloat(localStorage.getItem('kbemLng') || '0');
  const effectiveLat = lat || 37.4187;
  const effectiveLng = lng || 41.3387;

  const bearing = getQiblaBearing(effectiveLat, effectiveLng);
  const dist = getKaabaDistance(effectiveLat, effectiveLng);
  window._qiblaUserLat = effectiveLat;
  window._qiblaUserLng = effectiveLng;

  const bearingValEl = document.getElementById('qiblaBearingVal');
  if (bearingValEl) bearingValEl.textContent = Math.round(bearing) + '°';

  if (degEl) degEl.textContent = '--°';
  if (headingLabel) headingLabel.textContent = 'Pusula aranıyor...';
  if (dirEl) dirEl.textContent = 'Cihazı yere paralel tutup kıbleye çevirin';
  if (accEl) accEl.textContent = `Kâbe'ye Mesafe: ${dist.toLocaleString('tr-TR')} km`;

  // 1. Android Uygulaması (Yerel AndroidWidget) varsa HİÇBİR İZİN BEKLEMEDEN doğrudan başlat!
  if (window.AndroidWidget && typeof window.AndroidWidget.startCompass === 'function') {
    activateQiblaSensor();
    return;
  }

  // 2. iOS Safari için dokunma izni gerekliyse butonu göster
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
    if (btn) {
      btn.style.display = 'inline-block';
      btn.onclick = function() {
        DeviceOrientationEvent.requestPermission()
          .then(function(state) {
            if (state === 'granted') {
              activateQiblaSensor();
            } else {
              if (dirEl) dirEl.textContent = 'Pusula sensör izni verilmedi';
            }
          })
          .catch(function() {
            if (dirEl) dirEl.textContent = 'Pusula kullanılamıyor';
          });
      };
    }
    if (dirEl) dirEl.textContent = 'Pusulayı etkinleştirmek için dokunun';
    return;
  }

  // 3. Standart Web Tarayıcısı (Chrome, Firefox vb.) doğrudan başlat
  activateQiblaSensor();
}

function activateQiblaSensor() {
  qiblaOrientationActive = true;
  var btn = document.getElementById('qiblaCalibrateBtn');
  if (btn) btn.style.display = 'none';

  // 1. Android Yerel Donanım Sensörü (AndroidWidget) varsa YALNIZCA ONU KULLAN (Çakışmayı önler)
  if (window.AndroidWidget && typeof window.AndroidWidget.startCompass === 'function') {
    try {
      window.AndroidWidget.startCompass();
    } catch(e) {}
  } else {
    // 2. Web Tarayıcı Fallback (Yalnızca AndroidWidget olmayan saf web ortamında)
    if ('ondeviceorientationabsolute' in window) {
      window.addEventListener('deviceorientationabsolute', handleQiblaOrientation, true);
    } else if ('ondeviceorientation' in window) {
      window.addEventListener('deviceorientation', handleQiblaOrientation, true);
    }
  }

  var dirEl = document.getElementById('qiblaDirection');
  if (dirEl && dirEl.textContent === 'Pusulayı etkinleştirmek için dokunun') {
    dirEl.textContent = 'Cihazı yere paralel tutup kıbleye çevirin';
  }

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      function(pos) {
        window._qiblaUserLat = pos.coords.latitude;
        window._qiblaUserLng = pos.coords.longitude;
        var bearing = getQiblaBearing(pos.coords.latitude, pos.coords.longitude);
        var dist = getKaabaDistance(pos.coords.latitude, pos.coords.longitude);
        var bearingValEl = document.getElementById('qiblaBearingVal');
        if (bearingValEl) bearingValEl.textContent = Math.round(bearing) + '°';
        var accEl = document.getElementById('qiblaAccuracy');
        if (accEl) accEl.textContent = `Kâbe'ye Mesafe: ${dist.toLocaleString('tr-TR')} km`;
      },
      function() {},
      { maximumAge: 300000, timeout: 5000 }
    );
  }
}

function stopQiblaCompass() {
  qiblaOrientationActive = false;
  currentDialRotation = null;
  currentNeedleRotation = null;
  if (window.AndroidWidget && typeof window.AndroidWidget.stopCompass === 'function') {
    try { window.AndroidWidget.stopCompass(); } catch(e) {}
  }
  window.removeEventListener('deviceorientationabsolute', handleQiblaOrientation, true);
  window.removeEventListener('deviceorientation', handleQiblaOrientation, true);
}

window.startQiblaCompass = startQiblaCompass;
window.stopQiblaCompass = stopQiblaCompass;

window.handleNativeCompass = function(heading) {
  if (heading !== null && heading !== undefined && !isNaN(heading)) {
    applyQiblaHeading(heading);
  }
};

function handleQiblaOrientation(event) {
  let heading = null;
  if (event.webkitCompassHeading !== undefined && event.webkitCompassHeading !== null) {
    heading = event.webkitCompassHeading;
  } else if (event.alpha !== undefined && event.alpha !== null) {
    heading = (360 - event.alpha) % 360;
  }

  if (heading === null || isNaN(heading)) return;
  applyQiblaHeading(heading);
}

function applyQiblaHeading(heading) {
  lastQiblaHeading = (heading % 360 + 360) % 360;

  var lat = window._qiblaUserLat || parseFloat(localStorage.getItem('kbemLat') || '0');
  var lng = window._qiblaUserLng || parseFloat(localStorage.getItem('kbemLng') || '0');

  // Konum henüz yüklenmemişse varsayılan Mardin/Midyat koordinatlarını kullan
  if (!lat || !lng) {
    lat = 37.4187;
    lng = 41.3387;
  }

  var qiblaBearing = getQiblaBearing(lat, lng);
  
  // 1. Kadran Katmanı (Sabit ve asil pusula kadranı; fır dönmeyi ve yerinden kaymayı engeller)
  var rotatableDial = document.getElementById('qiblaRotatableDial');
  if (rotatableDial && rotatableDial.hasAttribute('transform')) {
    rotatableDial.removeAttribute('transform');
  }

  // 2. 3D Kıble İbresi (Telefona göre Kıble açısını gösterir; kullanıcı kıbleye döndüğünde 0° tepeye Kâbe hedefine kilitlenir)
  var targetNeedle = (qiblaBearing - lastQiblaHeading + 360) % 360;
  if (currentNeedleRotation === null) {
    currentNeedleRotation = targetNeedle;
  } else {
    var diffNeedle = shortestAngleDiff(targetNeedle, currentNeedleRotation);
    currentNeedleRotation += diffNeedle * 0.35;
  }

  var needleLayer = document.getElementById('qiblaNeedleLayer');
  if (needleLayer) {
    needleLayer.setAttribute('transform', 'rotate(' + currentNeedleRotation.toFixed(1) + ' 200 200)');
  }

  // Kıble Açısı ve Dönüş Farkı (İbrenin tepe Kâbe hedefine yakınlığı)
  var turnDiff = (qiblaBearing - lastQiblaHeading + 360) % 360;
  var isAligned = (turnDiff <= 5 || turnDiff >= 355);

  var bearingValEl = document.getElementById('qiblaBearingVal');
  if (bearingValEl) bearingValEl.textContent = Math.round(qiblaBearing) + '°';

  var degEl = document.getElementById('qiblaDegree');
  if (degEl) degEl.textContent = Math.round(lastQiblaHeading) + '°';

  var headingLabel = document.getElementById('qiblaHeadingLabel');
  if (headingLabel) headingLabel.textContent = 'Cihaz Yönü: ' + Math.round(lastQiblaHeading) + '°';

  var dirEl = document.getElementById('qiblaDirection');
  var turnEl = document.getElementById('qiblaTurnGuide');
  var svgEl = document.getElementById('qiblaMetallicSvg');

  if (isAligned) {
    if (dirEl) {
      dirEl.textContent = '✓ KIBLE BULUNDU (' + Math.round(qiblaBearing) + '°)';
      dirEl.style.color = '#10B981';
      dirEl.style.fontWeight = '800';
    }
    if (turnEl) {
      turnEl.textContent = 'Kâbe-i Muazzama Tam Karşınızda';
      turnEl.style.color = '#10B981';
      turnEl.style.fontWeight = '700';
    }
    if (degEl) {
      degEl.style.color = '#10B981';
      degEl.style.textShadow = '0 0 16px rgba(16, 185, 129, 0.8)';
    }
    if (svgEl) {
      svgEl.classList.add('is-aligned-qibla');
    }
    if (!window._qiblaVibrated) {
      window._qiblaVibrated = true;
      if (navigator.vibrate) {
        try { navigator.vibrate(120); } catch(e) {}
      }
      if (window.AndroidWidget && typeof window.AndroidWidget.vibrate === 'function') {
        try { window.AndroidWidget.vibrate(120); } catch(e) {}
      }
    }
  } else {
    window._qiblaVibrated = false;
    if (degEl) {
      degEl.style.color = '#0F172A';
      degEl.style.textShadow = '0 2px 8px rgba(0, 0, 0, 0.15)';
    }
    if (svgEl) {
      svgEl.classList.remove('is-aligned-qibla');
    }

    if (turnDiff < 180) {
      var rightAngle = Math.round(turnDiff);
      if (dirEl) {
        dirEl.textContent = 'Kıbleye Ulaşmak İçin Sağa Dönün';
        dirEl.style.color = 'var(--text, #1E293B)';
        dirEl.style.fontWeight = '600';
      }
      if (turnEl) {
        turnEl.textContent = rightAngle + '° Sağa Dönün ⟳';
        turnEl.style.color = '#B45309';
        turnEl.style.fontWeight = '700';
      }
    } else {
      var leftAngle = Math.round(360 - turnDiff);
      if (dirEl) {
        dirEl.textContent = 'Kıbleye Ulaşmak İçin Sola Dönün';
        dirEl.style.color = 'var(--text, #1E293B)';
        dirEl.style.fontWeight = '600';
      }
      if (turnEl) {
        turnEl.textContent = leftAngle + '° Sola Dönün ⟲';
        turnEl.style.color = '#B45309';
        turnEl.style.fontWeight = '700';
      }
    }
  }
}

function calibrateQibla() {
  stopQiblaCompass();
  setTimeout(function() {
    activateQiblaSensor();
  }, 100);

  if (window.AndroidWidget && typeof window.AndroidWidget.vibrate === 'function') {
    try { window.AndroidWidget.vibrate(60); } catch(e) {}
  }

  var turnEl = document.getElementById('qiblaTurnGuide');
  if (turnEl) {
    var oldText = turnEl.textContent;
    turnEl.textContent = 'Pusula kalibre ediliyor: Telefonu 8 çizecek şekilde çevirin';
    turnEl.style.color = '#3B82F6';
    setTimeout(function() {
      if (turnEl && turnEl.textContent.indexOf('8 çizecek') !== -1) {
        turnEl.textContent = oldText;
      }
    }, 2500);
  }
}

document.addEventListener('DOMContentLoaded', function() {
  var kibleScreen = document.getElementById('kibleScreen');
  if (kibleScreen) {
    var observer = new MutationObserver(function(mutations) {
      mutations.forEach(function(m) {
        if (m.target.classList.contains('active')) {
          startQiblaCompass();
        } else {
          stopQiblaCompass();
        }
      });
    });
    observer.observe(kibleScreen, { attributes: true, attributeFilter: ['class'] });
    if (kibleScreen.classList.contains('active')) startQiblaCompass();
  }
});

// Bildirim Tıklaması ile URL Parametre Kontrolü
document.addEventListener('DOMContentLoaded', () => {
  const params = new URLSearchParams(window.location.search);
  const showPopupVal = params.get('showEzanPopup');
  if (showPopupVal) {
    // URL'den parametreyi hemen temizle ki sayfa yenilendiğinde tekrar açılmasın
    if (window.history && window.history.replaceState) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    const k = normalizePrayerKey(showPopupVal);
    const today = getTodayLocalDate();
    const doneObj = JSON.parse(localStorage.getItem('kbem_prayers_done_' + today) || '{}');
    const dismissKey = 'ezan_popup_dismissed_' + today + '_' + k;
    if (!doneObj[k] && localStorage.getItem(dismissKey) !== 'true') {
      setTimeout(() => {
        openEzanPopup(k);
      }, 1500);
    }
  }
});

// ne yapıyor: İmsakiye ekranında bugün satırına odaklanma (scroll) yapar.
// neden böyle: navigateTo('vakitler') ile ekran her açıldığında bugünün satırına hızlıca erişmek için.
function focusTodayInImsakiye() {
  const container = document.getElementById('monthlyContent');
  if (!container) return;
  const todayRow = container.querySelector('.monthly-table tr.today');
  if (todayRow) {
    todayRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// ne yapıyor: Cihaz konumunu arka planda kontrol eder, eğer kayıtlı ilçeden farklı ise onay isteyip konumu günceller.
// neden böyle: Kullanıcının seyahat durumunda konumunun ve widget'larının otomatik değişmesi için.
function checkAutomaticLocationChange() {
  if (!navigator.geolocation) return;
  
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    
    // Reverse geocode ile ilçe adını bul
    fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=tr`)
      .then(r => r.json())
      .then(g => {
        const newDist = g.address?.town || g.address?.city || g.address?.county || '';
        const newCity = g.address?.province || g.address?.state || newDist;
        
        if (!newDist) return;
        
        const cleanDist = fixCase(newDist);
        const cleanCity = fixCase(newCity);
        
        const currentDist = localStorage.getItem('kbemDist') || 'Midyat';
        
        // Eğer konum değiştiyse ve fark varsa onay sor
        if (cleanDist.toLowerCase() !== currentDist.toLowerCase()) {
          showLocationChangeDialog(cleanDist, cleanCity, () => {
            localStorage.setItem('kbemCity', cleanCity);
            localStorage.setItem('kbemDist', cleanDist);
            localStorage.setItem('kbemLat', String(lat));
            localStorage.setItem('kbemLng', String(lng));
            localStorage.setItem('kbemUseLocation', 'true');
            
            if (typeof window.AndroidWidget !== 'undefined') {
              try {
                window.AndroidWidget.setSetting('kbemCity', cleanCity);
                window.AndroidWidget.setSetting('kbemDist', cleanDist);
                window.AndroidWidget.setSetting('kbemLat', String(lat));
                window.AndroidWidget.setSetting('kbemLng', String(lng));
                window.AndroidWidget.setSetting('kbemUseLocation', 'true');
              } catch(e) {}
            }
            
            // Namaz vakitlerini yükle
            loadPrayerTimesByCoords(lat, lng);
          });
        }
      }).catch(()=>{});
  }, () => {});
}

function showLocationChangeDialog(district, city, onConfirm) {
  if (document.getElementById('locationChangeDialog')) return;
  const dialog = document.createElement('div');
  dialog.id = 'locationChangeDialog';
  dialog.innerHTML = `<style>
    #locationChangeDialog{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:24px;background:rgba(9,20,42,.58);backdrop-filter:blur(5px)}
    #locationChangeDialog .lcd-card{width:min(100%,390px);box-sizing:border-box;border-radius:24px;padding:25px 22px 20px;background:linear-gradient(145deg,#fff,#f4f8ff);box-shadow:0 24px 60px rgba(6,24,61,.32);color:#10234a;font-family:inherit}
    #locationChangeDialog .lcd-icon{width:52px;height:52px;display:grid;place-items:center;border-radius:17px;background:linear-gradient(135deg,#1769e8,#5ca9ff);font-size:26px;box-shadow:0 10px 22px rgba(23,105,232,.28)}
    #locationChangeDialog h3{margin:17px 0 7px;font-size:20px;line-height:1.25}.lcd-place{margin:13px 0;padding:12px 14px;border-radius:14px;background:#e9f2ff;color:#1258bd;font-weight:700}.lcd-text{margin:0;color:#52647f;line-height:1.55;font-size:14px}.lcd-actions{display:flex;gap:10px;justify-content:flex-end;margin-top:22px}.lcd-btn{border:0;border-radius:12px;padding:12px 15px;font:700 14px inherit;cursor:pointer}.lcd-cancel{background:transparent;color:#59708f}.lcd-ok{color:#fff;background:linear-gradient(135deg,#0f63df,#3188f6);box-shadow:0 7px 16px rgba(23,105,232,.25)}</style>
    <section class="lcd-card" role="dialog" aria-modal="true" aria-labelledby="lcdTitle"><div class="lcd-icon">&#x1F4CD;</div><h3 id="lcdTitle">Yeni konum alg&#305;land&#305;</h3><p class="lcd-text">Namaz vakitlerinizi ve ana ekran widget'lar&#305;n&#305;z&#305; bu konuma g&#246;re g&#252;ncellemek ister misiniz?</p><div class="lcd-place">${district}, ${city}</div><div class="lcd-actions"><button class="lcd-btn lcd-cancel" type="button">&#350;imdi de&#287;il</button><button class="lcd-btn lcd-ok" type="button">G&#252;ncelle</button></div></section>`;
  document.body.appendChild(dialog);
  dialog.querySelector('.lcd-cancel').onclick = () => dialog.remove();
  dialog.querySelector('.lcd-ok').onclick = () => { dialog.remove(); onConfirm(); };
}

// ===== DESTEK MODAL & HİLAL BADGE MANTIĞI =====
function openDestekModal() {
  var m = document.getElementById('modal_destek');
  if (m) m.style.display = 'flex';
}

function closeDestekModal() {
  var m = document.getElementById('modal_destek');
  if (m) m.style.display = 'none';
}

function copyDestekIban() {
  var iban = "TR20 0001 0002 0047 3458 2350 04";
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(iban).then(function() {
      alert("IBAN kopyalandı:\n" + iban);
    }).catch(function() {
      fallbackCopyText(iban);
    });
  } else {
    fallbackCopyText(iban);
  }
}

function fallbackCopyText(text) {
  var textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.top = "0";
  textArea.style.left = "0";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  try {
    document.execCommand('copy');
    alert('IBAN kopyalandı:\n' + text);
  } catch (err) {
    alert('Kopyalanamadı: ' + text);
  }
  document.body.removeChild(textArea);
}

function toggleDestekForm() {
  var f = document.getElementById('destekFormContainer');
  if (f) {
    f.style.display = (f.style.display === 'none' || !f.style.display) ? 'block' : 'none';
  }
}

function getOrGenerateCihazId() {
  var cid = localStorage.getItem('yahu_cihaz_id');
  if (!cid) {
    cid = 'chz_' + Math.random().toString(36).substring(2, 11) + '_' + Date.now().toString(36);
    localStorage.setItem('yahu_cihaz_id', cid);
  }
  return cid;
}

function checkHilalApprovalStatus() {
  var cid = getOrGenerateCihazId();
  var localApproved = localStorage.getItem('yahu_katki_approved');
  if (localApproved === '1') {
    showHilalBadge();
  }
  
  var apiUrl = 'https://yahu.kbemyazilim.com.tr/api/katki-bildir.php?action=check&cihaz_id=' + encodeURIComponent(cid);
  fetch(apiUrl)
    .then(r => r.json())
    .then(data => {
      if (data && data.approved) {
        localStorage.setItem('yahu_katki_approved', '1');
        showHilalBadge();
      }
    })
    .catch(function() {
      if (localApproved === '1') showHilalBadge();
    });
}

function showHilalBadge() {
  var badge = document.getElementById('headerHilalBadge');
  if (badge) badge.style.display = 'inline-flex';
}

function showKbemAlert(title, message, callback) {
  var existing = document.getElementById('kbem-custom-alert-overlay');
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

  var overlay = document.createElement('div');
  overlay.id = 'kbem-custom-alert-overlay';
  overlay.style.cssText = 'position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0,0,0,0.8); backdrop-filter:blur(5px); -webkit-backdrop-filter:blur(5px); z-index:99999999; display:flex; align-items:center; justify-content:center; padding:16px; box-sizing:border-box;';

  var box = document.createElement('div');
  box.style.cssText = 'background:linear-gradient(145deg, #0b1329 0%, #162038 100%); border:2px solid #dcb360; border-radius:20px; padding:22px 20px; max-width:360px; width:100%; box-shadow:0 15px 40px rgba(0,0,0,0.8); text-align:center; color:#e2e8f0; font-family:inherit;';

  var headerTitle = title || 'KBEM YaHU';
  var html = '<div style="font-size:28px; margin-bottom:6px;">🤲</div>' +
    '<h3 style="margin:0 0 10px 0; font-size:18px; font-weight:800; color:#ffd700; letter-spacing:0.5px;">' + headerTitle + '</h3>' +
    '<div style="font-size:13px; line-height:1.6; color:#f1f5f9; background:rgba(255,255,255,0.04); border:1px solid rgba(220,179,96,0.25); border-radius:12px; padding:12px; margin-bottom:18px; white-space:pre-line; text-align:center;">' + message + '</div>' +
    '<button type="button" id="kbemAlertConfirmBtn" style="width:100%; background:linear-gradient(135deg, #dcb360, #b89047); color:#000; border:none; padding:12px; border-radius:12px; font-size:14px; font-weight:800; cursor:pointer; box-shadow:0 3px 12px rgba(220,179,96,0.35);">TAMAM</button>';

  box.innerHTML = html;
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  document.getElementById('kbemAlertConfirmBtn').onclick = function() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    if (typeof callback === 'function') callback();
  };
}

function showHilalToast() {
  showKbemAlert('KBEM YaHU', 'Katkıda bulunduğunuz için Allah razı olsun 🤲');
}

function gonderKatkiBildirimi() {
  var tutarEl = document.getElementById('destekTutar');
  var adSoyadEl = document.getElementById('destekAdSoyad');
  var notEl = document.getElementById('destekNot');
  
  var tutar = tutarEl ? tutarEl.value : '';
  var adSoyad = adSoyadEl ? adSoyadEl.value.trim() : '';
  var notMesaj = notEl ? notEl.value.trim() : '';
  var cihazId = getOrGenerateCihazId();

  if (!tutar || parseFloat(tutar) <= 0) {
    showKbemAlert('KBEM YaHU', 'Lütfen geçerli bir katkı tutarı giriniz.');
    return;
  }
  if (!adSoyad) {
    showKbemAlert('KBEM YaHU', 'Lütfen adınızı ve soyadınızı giriniz.');
    return;
  }

  var postData = {
    ad_soyad: adSoyad,
    tutar: parseFloat(tutar),
    not_mesaj: notMesaj,
    cihaz_id: cihazId
  };

  var apiUrl = 'https://yahu.kbemyazilim.com.tr/api/katki-bildir.php';
  fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(postData)
  })
  .then(r => r.json())
  .then(res => {
    if (res && res.success) {
      localStorage.setItem('yahu_katki_submitted', '1');
      closeDestekModal();
      showKbemAlert('KBEM YaHU', 'Rabbim katında kabul eylesin! 🤲\nKatkı bildiriminiz yöneticiye iletildi. Onaylandıktan sonra hilal ikonunuz aktif olacaktır.');
    } else {
      closeDestekModal();
      showKbemAlert('KBEM YaHU', (res && res.message) ? res.message : 'Katkı bildiriminiz iletildi.');
    }
  })
  .catch(err => {
    localStorage.setItem('yahu_katki_submitted', '1');
    closeDestekModal();
    showKbemAlert('KBEM YaHU', 'Rabbim katında kabul eylesin! 🤲\nKatkı bildiriminiz kaydedildi.');
  });
}

document.addEventListener('DOMContentLoaded', function() {
  checkHilalApprovalStatus();
});


