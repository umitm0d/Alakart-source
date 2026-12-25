/* ===== Dini Günler Module ===== */
let gunlerData = {};
let gunlerInited = false;
const mountMap = { 'Ocak':0, 'Şubat':1, 'Mart':2, 'Nisan':3, 'Mayıs':4, 'Haziran':5, 'Temmuz':6, 'Ağustos':7, 'Eylül':8, 'Ekim':9, 'Kasım':10, 'Aralık':11 };

// ne yapıyor: Dini günler verisini yerel json dosyasından yükler, hata durumunda sunucudaki API'den fallback olarak çeker.
// neden böyle: Bazı Android WebView sürümlerinde yerel CORS kısıtlamaları nedeniyle yerel dosya fetch hatası oluştuğunda yedek olarak internetten yükleyebilmek için.
function initGunler() {
  if (gunlerInited) return;
  gunlerInited = true;

  fetch('../data/dini_gunler.json')
    .then(r => {
      if (!r.ok) throw new Error('Local load failed');
      return r.json();
    })
    .then(data => {
      processDiniGunlerData(data);
    })
    .catch(() => {
      // Hata durumunda sunucudaki internet yedek veri kaynağından çekmeyi dener
      fetch('https://yahu.kbemyazilim.com.tr/data/dini_gunler.json')
        .then(r => r.json())
        .then(data => {
          processDiniGunlerData(data);
        })
        .catch(() => {
          showDiniGunlerError();
        });
    });
}

function processDiniGunlerData(data) {
  gunlerData = data;
  renderYearSelectors();
  // Select current year or first available
  const curY = new Date().getFullYear().toString();
  if (data[curY]) loadYear(curY);
  else { const first = Object.keys(data)[0]; if (first) loadYear(first); }
}

function showDiniGunlerError() {
  gunlerInited = false; // Yeniden denemeye izin ver
  const contentEl = document.getElementById('gunlerContent');
  if (contentEl) {
    contentEl.innerHTML = `
      <div class="empty-state" style="padding: 24px; text-align: center;">
        <div class="es-icon" style="font-size: 40px; margin-bottom: 12px;">🗓️</div>
        <h4 style="margin-bottom: 8px; color: var(--text);">Dini Günler Yüklenemedi</h4>
        <p style="font-size: 12px; color: var(--text-muted); margin-bottom: 16px;">Yerel veritabanı veya internet bağlantısı kurulamadı.</p>
        <button class="zy-but" onclick="forceDownloadDiniGunler()" style="margin: 0 auto; width: auto; padding: 10px 20px;">
          🌐 İnternetten Çek ve Güncelle
        </button>
      </div>
    `;
  }
}

function forceDownloadDiniGunler() {
  const container = document.getElementById('gunlerContent');
  if (container) {
    container.innerHTML = '<div class="loading" style="padding: 20px;"><div class="spinner"></div><span style="font-size: 12px; margin-top: 6px; color: var(--text);">İnternetten indiriliyor...</span></div>';
  }
  
  fetch('https://yahu.kbemyazilim.com.tr/data/dini_gunler.json')
    .then(r => r.json())
    .then(data => {
      processDiniGunlerData(data);
    })
    .catch(() => {
      showDiniGunlerError();
    });
}

function renderYearSelectors() {
  const container = document.getElementById('yearSelector');
  if (!container) return;
  container.innerHTML = '';
  Object.keys(gunlerData).sort().forEach(y => {
    const btn = document.createElement('button');
    btn.className = 'year-btn';
    btn.textContent = y + ' Yılı';
    btn.onclick = () => loadYear(y);
    container.appendChild(btn);
  });
}

function loadYear(year) {
  document.querySelectorAll('.year-btn').forEach(b => b.classList.remove('active'));
  const activeBtn = Array.from(document.querySelectorAll('.year-btn')).find(b => b.textContent.startsWith(year));
  if (activeBtn) activeBtn.classList.add('active');

  const days = gunlerData[year];
  if (!days) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let html = '';
  let upcomingFound = false;

  days.forEach(item => {
    const parts = item.dateStr.split(' ');
    let badgeHtml = '', passedClass = '';
    let upcomingIdAttr = '';
    if (parts.length >= 2) {
      const dayNum = parseInt(parts[0]);
      const monthNum = mountMap[parts[1]];
      if (!isNaN(dayNum) && monthNum !== undefined) {
        const target = new Date(parseInt(year), monthNum, dayNum);
        target.setHours(0, 0, 0, 0);
        const diff = Math.ceil((target - today) / (1000 * 60 * 60 * 24));
        if (diff < 0) {
          badgeHtml = `<span class="gc-badge passed">📅 ${Math.abs(diff)} gün önceydi</span>`;
          passedClass = 'passed-card';
        } else {
          if (!upcomingFound) {
            upcomingFound = true;
            upcomingIdAttr = 'id="upcomingDay"';
            passedClass = 'upcoming-highlight';
          }
          if (diff === 0) {
            badgeHtml = `<span class="gc-badge today">⭐ BUGÜN</span>`;
          } else if (diff <= 7) {
            badgeHtml = `<span class="gc-badge upcoming">⏳ ${diff} gün kaldı</span>`;
          } else {
            badgeHtml = `<span class="gc-badge upcoming">📅 ${diff} gün kaldı</span>`;
          }
        }
      }
    }

    let icon = '🌙';
    if (item.tit.includes('Kandil') || item.tit.includes('kandil')) icon = '🕌';
    if (item.tit.includes('Bayram') || item.tit.includes('bayram')) icon = '🤝';
    if (item.tit.includes('Kadir')) icon = '📖';
    if (item.tit.includes('Ramazan')) icon = '☪️';
    if (item.tit.includes('Kurban')) icon = '🐑';
    if (item.tit.includes('Aşure')) icon = '🥣';

    html += `<div class="gun-card ${passedClass}" ${upcomingIdAttr}>
      <div class="gc-icon">${icon}</div>
      <div class="gc-title">${item.tit}</div>
      <div class="gc-date">📌 ${item.dateStr} ${year}</div>
      ${badgeHtml}
    </div>`;
  });

  const contentEl = document.getElementById('gunlerContent');
  if (contentEl) {
    contentEl.innerHTML = html || `<div class="empty-state"><div class="es-icon">🗓️</div><h4>Veri bulunamadı</h4></div>`;
  }

  if (upcomingFound) {
    setTimeout(() => {
      const el = document.getElementById('upcomingDay');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 400);
  }
}
