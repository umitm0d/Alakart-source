/* ===== KBEM YaHU - Cüz & Hatim Paylaşım Kardeşliği Modülü ===== */
/* KBEM Yazılım — Bilal USLU */

const JUZ_PAGE_RANGES = [
  { juz: 1,  startPage: 1,   endPage: 21,  surah: "Fâtiha - Bakara (141)" },
  { juz: 2,  startPage: 22,  endPage: 41,  surah: "Bakara (142 - 252)" },
  { juz: 3,  startPage: 42,  endPage: 61,  surah: "Bakara (253) - Âl-i İmrân (92)" },
  { juz: 4,  startPage: 62,  endPage: 81,  surah: "Âl-i İmrân (93) - Nisâ (23)" },
  { juz: 5,  startPage: 82,  endPage: 101, surah: "Nisâ (24 - 147)" },
  { juz: 6,  startPage: 102, endPage: 121, surah: "Nisâ (148) - Mâide (81)" },
  { juz: 7,  startPage: 122, endPage: 141, surah: "Mâide (82) - En'âm (110)" },
  { juz: 8,  startPage: 142, endPage: 161, surah: "En'âm (111) - A'râf (87)" },
  { juz: 9,  startPage: 162, endPage: 181, surah: "A'râf (88) - Enfâl (40)" },
  { juz: 10, startPage: 182, endPage: 201, surah: "Enfâl (41) - Tevbe (92)" },
  { juz: 11, startPage: 202, endPage: 221, surah: "Tevbe (93) - Hûd (5)" },
  { juz: 12, startPage: 222, endPage: 241, surah: "Hûd (6) - Yûsuf (52)" },
  { juz: 13, startPage: 242, endPage: 261, surah: "Yûsuf (53) - İbrâhîm (52)" },
  { juz: 14, startPage: 262, endPage: 281, surah: "Hicr (1) - Nahl (128)" },
  { juz: 15, startPage: 282, endPage: 301, surah: "İsrâ (1) - Kehf (74)" },
  { juz: 16, startPage: 302, endPage: 321, surah: "Kehf (75) - Tâhâ (135)" },
  { juz: 17, startPage: 322, endPage: 341, surah: "Enbiyâ (1) - Hac (78)" },
  { juz: 18, startPage: 342, endPage: 361, surah: "Mü'minûn (1) - Furkân (20)" },
  { juz: 19, startPage: 362, endPage: 381, surah: "Furkân (21) - Neml (55)" },
  { juz: 20, startPage: 382, endPage: 401, surah: "Neml (56) - Ankebût (45)" },
  { juz: 21, startPage: 402, endPage: 421, surah: "Ankebût (46) - Ahzâb (30)" },
  { juz: 22, startPage: 422, endPage: 441, surah: "Ahzâb (31) - Yâsîn (27)" },
  { juz: 23, startPage: 442, endPage: 461, surah: "Yâsîn (28) - Zümer (31)" },
  { juz: 24, startPage: 462, endPage: 481, surah: "Zümer (32) - Fussilet (46)" },
  { juz: 25, startPage: 482, endPage: 501, surah: "Fussilet (47) - Câsiye (37)" },
  { juz: 26, startPage: 502, endPage: 521, surah: "Ahkâf (1) - Zâriyât (30)" },
  { juz: 27, startPage: 522, endPage: 541, surah: "Zâriyât (31) - Hadîd (29)" },
  { juz: 28, startPage: 542, endPage: 561, surah: "Mücâdele (1) - Tahrîm (12)" },
  { juz: 29, startPage: 562, endPage: 581, surah: "Mülk (1) - Mürselât (50)" },
  { juz: 30, startPage: 582, endPage: 604, surah: "Nebe (1) - Nâs (6)" }
];

const HATIM_STORAGE_KEY = 'kbem_hatim_chain_v1';

function getHatimData() {
  try {
    const raw = localStorage.getItem(HATIM_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return initNewHatimData("Ortak Hatim");
}

function saveHatimData(data) {
  try {
    localStorage.setItem(HATIM_STORAGE_KEY, JSON.stringify(data));
  } catch (_) {}
}

function initNewHatimData(title) {
  const juzs = JUZ_PAGE_RANGES.map(item => ({
    juz: item.juz,
    status: 'available', // available | reading | completed
    reader: '',
    updatedAt: Date.now()
  }));
  return {
    title: title || "Ortak Hatim Zinciri",
    createdAt: new Date().toLocaleDateString('tr-TR'),
    juzs: juzs
  };
}

function openHatimPaylasimModal() {
  let modal = document.getElementById('hatimPaylasimModal');
  if (!modal) {
    createHatimPaylasimModalDOM();
    modal = document.getElementById('hatimPaylasimModal');
  }
  renderHatimJuzCards();
  modal.style.display = 'flex';
}

function closeHatimPaylasimModal() {
  const modal = document.getElementById('hatimPaylasimModal');
  if (modal) modal.style.display = 'none';
}

function renderHatimJuzCards() {
  const data = getHatimData();
  const listEl = document.getElementById('hatimJuzListContainer');
  const titleEl = document.getElementById('hatimModalTitleText');
  const statsEl = document.getElementById('hatimModalStatsText');
  const progressEl = document.getElementById('hatimModalProgressBar');

  if (titleEl) titleEl.textContent = data.title || "Ortak Hatim Zinciri";

  let completedCount = 0;
  let readingCount = 0;
  data.juzs.forEach(j => {
    if (j.status === 'completed') completedCount++;
    else if (j.status === 'reading') readingCount++;
  });

  const percent = Math.round((completedCount / 30) * 100);
  if (statsEl) {
    statsEl.innerHTML = `<strong>${completedCount}/30</strong> Tamamlandı · <strong>${readingCount}</strong> Okunuyor · <strong>${30 - completedCount - readingCount}</strong> Boşta (%${percent})`;
  }
  if (progressEl) progressEl.style.width = percent + '%';

  if (!listEl) return;

  listEl.innerHTML = data.juzs.map(j => {
    const meta = JUZ_PAGE_RANGES[j.juz - 1];
    let badgeClass = 'hatim-badge-available';
    let badgeText = '🤲 Boşta';
    let statusBorder = 'border-color: rgba(212,168,67,0.3);';

    if (j.status === 'completed') {
      badgeClass = 'hatim-badge-completed';
      badgeText = '✅ Tamamlandı';
      statusBorder = 'border-color: #10b981; background: rgba(16,185,129,0.06);';
    } else if (j.status === 'reading') {
      badgeClass = 'hatim-badge-reading';
      badgeText = '📖 Okunuyor';
      statusBorder = 'border-color: #3b82f6; background: rgba(59,130,246,0.06);';
    }

    const readerText = j.reader ? `<div style="font-size:11px;font-weight:700;color:var(--text-primary,#1e293b);margin-top:2px;">👤 ${escapeHatimHtml(j.reader)}</div>` : '';

    return `
      <div class="hatim-juz-card" style="${statusBorder}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;">
          <div>
            <div style="font-size:14px;font-weight:800;color:var(--primary,#d4a843);">${j.juz}. Cüz</div>
            <div style="font-size:10.5px;color:var(--text-secondary,#64748b);">${meta.surah}</div>
            <div style="font-size:10px;color:var(--text-muted,#94a3b8);">Sayfa ${meta.startPage} - ${meta.endPage}</div>
            ${readerText}
          </div>
          <span class="hatim-status-badge ${badgeClass}">${badgeText}</span>
        </div>
        <div class="hatim-juz-actions" style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
          ${j.status === 'available' ? `
            <button class="hatim-btn-take" onclick="promptTakeHatimJuz(${j.juz})">✋ Cüzü Al</button>
          ` : `
            <button class="hatim-btn-toggle" onclick="toggleHatimJuzStatus(${j.juz})">
              ${j.status === 'completed' ? '↩ Okunuyor Yap' : '✔ Okundu İşaretle'}
            </button>
            <button class="hatim-btn-release" onclick="releaseHatimJuz(${j.juz})">Bırak</button>
          `}
          <button class="hatim-btn-read" onclick="readHatimJuzDirectly(${meta.startPage})">📖 Oku</button>
        </div>
      </div>
    `;
  }).join('');
}

function promptTakeHatimJuz(juzNum) {
  const currentReader = localStorage.getItem('kbem_hatim_user_name') || '';
  const name = prompt(`${juzNum}. Cüzü kim okuyacak? Lütfen isim yazınız:`, currentReader);
  if (name === null) return;
  const trimmed = name.trim() || 'Gönüllü Okuyucu';
  localStorage.setItem('kbem_hatim_user_name', trimmed);

  const data = getHatimData();
  const target = data.juzs.find(j => j.juz === juzNum);
  if (target) {
    target.status = 'reading';
    target.reader = trimmed;
    target.updatedAt = Date.now();
    saveHatimData(data);
    renderHatimJuzCards();
    if (typeof showToast === 'function') showToast(`${juzNum}. Cüz ${trimmed} adına kaydedildi 📖`);
  }
}

function toggleHatimJuzStatus(juzNum) {
  const data = getHatimData();
  const target = data.juzs.find(j => j.juz === juzNum);
  if (!target) return;

  if (target.status === 'reading') {
    target.status = 'completed';
    if (typeof showToast === 'function') showToast(`${juzNum}. Cüz tamamlandı olarak işaretlendi! Allah kabul etsin 🤲`);
  } else {
    target.status = 'reading';
  }
  target.updatedAt = Date.now();
  saveHatimData(data);
  renderHatimJuzCards();
}

function releaseHatimJuz(juzNum) {
  if (!confirm(`${juzNum}. Cüzü boşa çıkarmak istediğinize emin misiniz?`)) return;
  const data = getHatimData();
  const target = data.juzs.find(j => j.juz === juzNum);
  if (target) {
    target.status = 'available';
    target.reader = '';
    target.updatedAt = Date.now();
    saveHatimData(data);
    renderHatimJuzCards();
  }
}

function readHatimJuzDirectly(page) {
  closeHatimPaylasimModal();
  window.location.href = `../KuranV3/mushaf.html?page=${page}`;
}

function editHatimTitlePrompt() {
  const data = getHatimData();
  const newTitle = prompt("Hatim Başlığını Belirleyin (Örn: Aile Hatmi, Ramazan Hatmi):", data.title || "Ortak Hatim");
  if (newTitle !== null && newTitle.trim()) {
    data.title = newTitle.trim();
    saveHatimData(data);
    renderHatimJuzCards();
  }
}

function resetHatimChainPrompt() {
  if (!confirm("Tüm cüz kayıtları sıfırlanıp yeni bir hatim zinciri başlatılacak. Onaylıyor musunuz?")) return;
  const newTitle = prompt("Yeni Hatim Başlığı:", "Yeni Ortak Hatim");
  const data = initNewHatimData(newTitle);
  saveHatimData(data);
  renderHatimJuzCards();
  if (typeof showToast === 'function') showToast("Yeni hatim zinciri başlatıldı 🌸");
}

function shareHatimListWhatsApp() {
  const data = getHatimData();
  let completed = 0;
  let lines = [];

  data.juzs.forEach(j => {
    if (j.status === 'completed') {
      completed++;
      lines.push(`${j.juz}. Cüz: ${j.reader || 'Bilinmiyor'} (Tamamlandı ✅)`);
    } else if (j.status === 'reading') {
      lines.push(`${j.juz}. Cüz: ${j.reader || 'Bilinmiyor'} (Okunuyor 📖)`);
    } else {
      lines.push(`${j.juz}. Cüz: [BOŞTA - Alınabilir 🤲]`);
    }
  });

  const text = `🕌 *${data.title || 'Ortak Hatim Zinciri'}* 📖\n`
    + `Durum: 30 Cüzün ${completed} tanesi tamamlandı (%${Math.round((completed/30)*100)})\n\n`
    + lines.join('\n')
    + `\n\n📌 _Cüz almak için gruptan yazabilir veya KBEM YaHU uygulamasından takip edebilirsiniz._\n`
    + `*KBEM Yazılım — Bilal USLU*`;

  if (navigator.share) {
    navigator.share({ text: text }).catch(() => {
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    });
  } else {
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  }
}

function escapeHatimHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function createHatimPaylasimModalDOM() {
  const modal = document.createElement('div');
  modal.id = 'hatimPaylasimModal';
  modal.className = 'hatim-modal-overlay';
  modal.style.cssText = `
    display:none; position:fixed; inset:0; z-index:999999;
    background:rgba(0,0,0,0.7); backdrop-filter:blur(6px);
    align-items:center; justify-content:center; padding:12px;
  `;

  modal.innerHTML = `
    <div class="hatim-modal-content" style="
      background:var(--card-bg, #1a2332); color:var(--text-primary, #ffffff);
      border:1px solid rgba(212,168,67,0.3); border-radius:18px; width:100%; max-width:480px;
      max-height:90vh; display:flex; flex-direction:column; box-shadow:0 20px 50px rgba(0,0,0,0.5);
      overflow:hidden;
    ">
      <!-- Modal Header -->
      <div style="padding:16px 18px; border-bottom:1px solid rgba(212,168,67,0.2); display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:20px;">🤝</span>
            <h3 id="hatimModalTitleText" style="margin:0;font-size:16px;font-weight:800;color:var(--primary,#d4a843);">Ortak Hatim Kardeşliği</h3>
            <button onclick="editHatimTitlePrompt()" style="background:none;border:none;color:var(--text-secondary,#94a3b8);cursor:pointer;font-size:13px;" title="Başlığı Değiştir">✏️</button>
          </div>
          <div id="hatimModalStatsText" style="font-size:11px;color:var(--text-secondary,#94a3b8);margin-top:3px;">
            Yükleniyor...
          </div>
        </div>
        <button onclick="closeHatimPaylasimModal()" style="background:rgba(255,255,255,0.1); border:none; color:#fff; width:30px; height:30px; border-radius:50%; font-size:14px; cursor:pointer;">✕</button>
      </div>

      <!-- İlerleme Çubuğu -->
      <div style="width:100%; height:4px; background:rgba(255,255,255,0.1);">
        <div id="hatimModalProgressBar" style="width:0%; height:100%; background:linear-gradient(90deg, #d4a843, #10b981); transition:width 0.4s ease;"></div>
      </div>

      <!-- Araç Çubuğu -->
      <div style="padding:10px 16px; background:rgba(0,0,0,0.2); display:flex; gap:8px; justify-content:space-between; align-items:center;">
        <button onclick="shareHatimListWhatsApp()" class="hatim-toolbar-btn" style="background:#25D366;color:#fff;border:none;padding:6px 12px;border-radius:8px;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;cursor:pointer;">
          <span>💬</span> WhatsApp'ta Paylaş
        </button>
        <button onclick="resetHatimChainPrompt()" class="hatim-toolbar-btn" style="background:rgba(239,68,68,0.15);color:#ef4444;border:1px solid rgba(239,68,68,0.3);padding:6px 10px;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer;">
          🔄 Yeni Hatim Başlat
        </button>
      </div>

      <!-- Cüz Listesi -->
      <div id="hatimJuzListContainer" style="padding:14px; overflow-y:auto; flex:1; display:grid; grid-template-columns:1fr; gap:10px;">
        <!-- Cüz kartları dinamik eklenir -->
      </div>

      <!-- Footer İmza -->
      <div style="padding:10px 16px; border-top:1px solid rgba(255,255,255,0.08); text-align:center; font-size:10.5px; color:var(--text-muted,#64748b);">
        KBEM Yazılım — Bilal USLU
      </div>
    </div>
  `;

  // Stil Tanımları
  const style = document.createElement('style');
  style.textContent = `
    .hatim-juz-card {
      background: var(--card-bg-subtle, rgba(255,255,255,0.04));
      border: 1px solid rgba(212,168,67,0.25);
      border-radius: 12px;
      padding: 10px 12px;
      transition: all 0.2s ease;
    }
    .hatim-status-badge {
      font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 6px;
    }
    .hatim-badge-available { background: rgba(212,168,67,0.15); color: #d4a843; }
    .hatim-badge-reading { background: rgba(59,130,246,0.15); color: #60a5fa; }
    .hatim-badge-completed { background: rgba(16,185,129,0.15); color: #34d399; }

    .hatim-btn-take {
      background: #d4a843; color: #121824; font-weight: 700; font-size: 11px;
      border: none; padding: 5px 10px; border-radius: 6px; cursor: pointer;
    }
    .hatim-btn-toggle {
      background: #10b981; color: #fff; font-weight: 700; font-size: 11px;
      border: none; padding: 5px 10px; border-radius: 6px; cursor: pointer;
    }
    .hatim-btn-release {
      background: rgba(239,68,68,0.12); color: #ef4444; font-size: 11px;
      border: 1px solid rgba(239,68,68,0.3); padding: 5px 8px; border-radius: 6px; cursor: pointer;
    }
    .hatim-btn-read {
      background: rgba(255,255,255,0.1); color: var(--text-primary, #fff); font-size: 11px;
      border: 1px solid rgba(255,255,255,0.2); padding: 5px 8px; border-radius: 6px; cursor: pointer;
    }
  `;
  document.head.appendChild(style);
  document.body.appendChild(modal);
}

// Global export
window.openHatimPaylasimModal = openHatimPaylasimModal;
window.closeHatimPaylasimModal = closeHatimPaylasimModal;
