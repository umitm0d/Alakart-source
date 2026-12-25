/* ===== KBEM YaHU - Kaza Namazı ve Oruç Takip Modülü (Gelişmiş & Yüksek Kontrast) ===== */

/* ===== SABİT VERİLER ===== */
const KAZA_TYPES = [
  { id: 'fajr',    name: 'Sabah',  icon: '🌅', color: '#2563eb' },
  { id: 'dhuhr',   name: 'Öğle',   icon: '☀️', color: '#d97706' },
  { id: 'asr',     name: 'İkindi', icon: '🌤️', color: '#ea580c' },
  { id: 'maghrib', name: 'Akşam',  icon: '🌇', color: '#dc2626' },
  { id: 'isha',    name: 'Yatsı',  icon: '🌙', color: '#7c3aed' }
];

const KAZA_STORAGE_PREFIX = 'kbem_kaza_v2_';

/* ===== STORAGE HELPERS ===== */
function kazaGet(key, defaultVal) {
  const v = localStorage.getItem(KAZA_STORAGE_PREFIX + key);
  if (v === null) return defaultVal;
  try { return JSON.parse(v); } catch(e) { return v; }
}
function kazaSet(key, value) {
  localStorage.setItem(KAZA_STORAGE_PREFIX + key, JSON.stringify(value));
}

function getPrayerDebt(typeId)   { return Math.max(0, parseInt(kazaGet('debt_' + typeId, 0)) || 0); }
function setPrayerDebt(typeId, v){ kazaSet('debt_' + typeId, Math.max(0, parseInt(v) || 0)); }
function getPrayerDone(typeId)   { return Math.max(0, parseInt(kazaGet('done_' + typeId, 0)) || 0); }
function setPrayerDone(typeId, v){ kazaSet('done_' + typeId, Math.max(0, parseInt(v) || 0)); }
function getFastingDebt()        { return Math.max(0, parseInt(kazaGet('fasting_debt', 0)) || 0); }
function setFastingDebt(v)       { kazaSet('fasting_debt', Math.max(0, parseInt(v) || 0)); }
function getFastingDone()        { return Math.max(0, parseInt(kazaGet('fasting_done', 0)) || 0); }
function setFastingDone(v)       { kazaSet('fasting_done', Math.max(0, parseInt(v) || 0)); }
function getTotalDebt(typeId)    { return getPrayerDebt(typeId) + getPrayerDone(typeId); }

/* ===== CSS DEĞİŞKEN YARDIMCISI ===== */
function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/* ===== GÜNLÜK HEDEF ===== */
function getDailyGoal() { return parseInt(kazaGet('daily_goal', 5)) || 5; }
function setDailyGoal(v){ kazaSet('daily_goal', Math.max(1, parseInt(v) || 5)); }
function getTodayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
}
function getTodayDone() { return parseInt(kazaGet('today_' + getTodayKey(), 0)) || 0; }
function addTodayDone(n) {
  kazaSet('today_' + getTodayKey(), getTodayDone() + n);
  const week = kazaGet('weekly_log', {});
  const dk = getTodayKey();
  week[dk] = (week[dk] || 0) + n;
  const keys = Object.keys(week).sort().slice(-7);
  const trimmed = {};
  keys.forEach(k => { trimmed[k] = week[k]; });
  kazaSet('weekly_log', trimmed);
}
function getWeeklyLog() { return kazaGet('weekly_log', {}); }

/* ===== KAZA KILINDI ===== */
function markKazaDone(typeId, count) {
  count = parseInt(count) || 1;
  const debt = getPrayerDebt(typeId);
  const actual = Math.min(debt, count);
  if (actual <= 0) { showKazaToast('Bu vakit için borç kalmadı! ✅', 'success'); return; }
  setPrayerDebt(typeId, debt - actual);
  setPrayerDone(typeId, getPrayerDone(typeId) + actual);
  addTodayDone(actual);
  if (window.AndroidWidget && typeof window.AndroidWidget.vibrate === 'function') {
    try { window.AndroidWidget.vibrate(35); } catch(e){}
  }
  renderKazaDashboard();
  const type = KAZA_TYPES.find(t => t.id === typeId);
  showKazaToast(`${type.name} ${actual} vakit kılındı ✅`, 'success');
  checkDailyGoal();
}

function markFastingDone(count) {
  count = parseInt(count) || 1;
  const debt = getFastingDebt();
  const actual = Math.min(debt, count);
  if (actual <= 0) { showKazaToast('Oruç borcun kalmadı! ✅', 'success'); return; }
  setFastingDebt(debt - actual);
  setFastingDone(getFastingDone() + actual);
  renderKazaDashboard();
  showKazaToast(`${actual} gün kaza orucu tamamlandı ✅`, 'success');
}

/* ===== MODAL ŞABLON YARDIMCISI ===== */
function kazaModalBase(innerHtml) {
  return `
    <div id="kazaEditModal" style="position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.65);backdrop-filter:blur(5px);padding:16px;box-sizing:border-box;">
      <div style="background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #e2e8f0);border-radius:18px;padding:24px;width:100%;max-width:350px;box-shadow:0 10px 30px rgba(0,0,0,0.25);color:var(--text, #1e293b);">
        ${innerHtml}
      </div>
    </div>`;
}

function closeKazaModal() {
  const m1 = document.getElementById('kazaEditModal');
  if (m1) m1.remove();
  const m2 = document.getElementById('kazaWizardModal');
  if (m2) m2.remove();
}

/* ===== DÜZENLEME MODALİ ===== */
function openEditModal(typeId, typeName) {
  const debt = getPrayerDebt(typeId);
  const done = getPrayerDone(typeId);
  document.body.insertAdjacentHTML('beforeend', kazaModalBase(`
    <h3 style="margin:0 0 16px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">✎ ${typeName} Namazı Düzenle</h3>
    <div style="margin-bottom:14px;">
      <label style="color:var(--text-secondary, #475569);font-size:13px;font-weight:700;display:block;margin-bottom:6px;">Kalan Borç (Vakit)</label>
      <input id="kazaEditDebt" type="number" min="0" value="${debt}" style="width:100%;padding:12px;border-radius:10px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
    </div>
    <div style="margin-bottom:20px;">
      <label style="color:var(--text-secondary, #475569);font-size:13px;font-weight:700;display:block;margin-bottom:6px;">Kılınan Toplam</label>
      <input id="kazaEditDone" type="number" min="0" value="${done}" style="width:100%;padding:12px;border-radius:10px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
    </div>
    <div style="display:flex;gap:10px;">
      <button onclick="saveEditModal('${typeId}')" style="flex:1;padding:12px;background:#059669;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.3);">Kaydet</button>
      <button onclick="closeKazaModal()" style="flex:1;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;">İptal</button>
    </div>
  `));
}

function saveEditModal(typeId) {
  const debt = parseInt(document.getElementById('kazaEditDebt').value) || 0;
  const done = parseInt(document.getElementById('kazaEditDone').value) || 0;
  setPrayerDebt(typeId, debt);
  setPrayerDone(typeId, done);
  closeKazaModal();
  renderKazaDashboard();
  showKazaToast('Veriler güncellendi ✅', 'success');
}

function openEditFastingModal() {
  const debt = getFastingDebt();
  const done = getFastingDone();
  document.body.insertAdjacentHTML('beforeend', kazaModalBase(`
    <h3 style="margin:0 0 16px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">🌙 Kaza Orucu Düzenle</h3>
    <div style="margin-bottom:14px;">
      <label style="color:var(--text-secondary, #475569);font-size:13px;font-weight:700;display:block;margin-bottom:6px;">Kalan Oruç Borcu (Gün)</label>
      <input id="fastingEditDebt" type="number" min="0" value="${debt}" style="width:100%;padding:12px;border-radius:10px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
    </div>
    <div style="margin-bottom:20px;">
      <label style="color:var(--text-secondary, #475569);font-size:13px;font-weight:700;display:block;margin-bottom:6px;">Tutulan Toplam (Gün)</label>
      <input id="fastingEditDone" type="number" min="0" value="${done}" style="width:100%;padding:12px;border-radius:10px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
    </div>
    <div style="display:flex;gap:10px;">
      <button onclick="saveEditFastingModal()" style="flex:1;padding:12px;background:#059669;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.3);">Kaydet</button>
      <button onclick="closeKazaModal()" style="flex:1;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;">İptal</button>
    </div>
  `));
}

function saveEditFastingModal() {
  const debt = parseInt(document.getElementById('fastingEditDebt').value) || 0;
  const done = parseInt(document.getElementById('fastingEditDone').value) || 0;
  setFastingDebt(debt);
  setFastingDone(done);
  closeKazaModal();
  renderKazaDashboard();
  showKazaToast('Oruç verileri güncellendi ✅', 'success');
}

/* ===== HESAPLAMA SİHİRBAZI ===== */
let _wizData = {};
function openKazaWizard() {
  _wizData = {};
  renderWizardStep(1);
}

function renderWizardStep(step) {
  closeKazaModal();
  let content = '';
  if (step === 1) {
    content = `
      <h3 style="margin:0 0 8px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">🧮 Otomatik Borç Hesaplama</h3>
      <p style="color:var(--text-secondary, #64748b);font-size:13px;margin:0 0 16px;">Adım 1/4 — Cinsiyetinizi seçin</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
        <button onclick="_wizData.gender='male';renderWizardStep(2);" style="padding:18px 10px;background:var(--bg-card2, #f8fafc);border:2px solid var(--border, #cbd5e1);border-radius:14px;color:var(--text, #1e293b);font-size:14px;font-weight:800;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;">
          <span style="font-size:26px;">👨</span> Erkek
        </button>
        <button onclick="_wizData.gender='female';renderWizardStep(2);" style="padding:18px 10px;background:var(--bg-card2, #f8fafc);border:2px solid var(--border, #cbd5e1);border-radius:14px;color:var(--text, #1e293b);font-size:14px;font-weight:800;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;">
          <span style="font-size:26px;">👩</span> Kadın
        </button>
      </div>
      <button onclick="closeKazaModal()" style="width:100%;padding:12px;background:none;border:1px solid var(--border, #cbd5e1);color:var(--text-secondary, #64748b);border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">Vazgeç</button>`;
  } else if (step === 2) {
    content = `
      <h3 style="margin:0 0 6px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">🧮 Süre Belirleme</h3>
      <p style="color:var(--text-secondary, #64748b);font-size:13px;margin:0 0 14px;">Adım 2/4 — Kaza namazı borcunuz olan süreyi girin</p>
      <div style="margin-bottom:12px;">
        <label style="color:var(--text-secondary, #475569);font-size:12.5px;font-weight:700;display:block;margin-bottom:4px;">Yıl</label>
        <input id="wiz_years" type="number" min="0" max="80" placeholder="0" style="width:100%;padding:10px 12px;border-radius:8px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
      </div>
      <div style="margin-bottom:12px;">
        <label style="color:var(--text-secondary, #475569);font-size:12.5px;font-weight:700;display:block;margin-bottom:4px;">Ay</label>
        <input id="wiz_months" type="number" min="0" max="11" placeholder="0" style="width:100%;padding:10px 12px;border-radius:8px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
      </div>
      <div style="margin-bottom:18px;">
        <label style="color:var(--text-secondary, #475569);font-size:12.5px;font-weight:700;display:block;margin-bottom:4px;">Gün</label>
        <input id="wiz_days" type="number" min="0" max="30" placeholder="0" style="width:100%;padding:10px 12px;border-radius:8px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
      </div>
      <div style="display:flex;gap:10px;">
        <button onclick="renderWizardStep(1)" style="flex:0 0 76px;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">← Geri</button>
        <button onclick="wizStep2Next()" style="flex:1;padding:12px;background:#059669;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.3);">İleri →</button>
      </div>`;
  } else if (step === 3) {
    if (_wizData.gender === 'female') {
      content = `
        <h3 style="margin:0 0 6px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">🧮 Hayız Bilgisi (Opsiyonel)</h3>
        <p style="color:var(--text-secondary, #64748b);font-size:13px;margin:0 0 12px;">Adım 3/4 — Hayız günleri namaz borcundan düşülür.</p>
        <div style="margin-bottom:18px;">
          <label style="color:var(--text-secondary, #475569);font-size:12.5px;font-weight:700;display:block;margin-bottom:4px;">Aylık ortalama gün sayısı (Boş bırakırsanız düşülmez)</label>
          <input id="wiz_hayz" type="number" min="0" max="15" placeholder="Örn: 6" style="width:100%;padding:10px 12px;border-radius:8px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
        </div>
        <div style="display:flex;gap:10px;">
          <button onclick="renderWizardStep(2)" style="flex:0 0 76px;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">← Geri</button>
          <button onclick="wizStep3Next()" style="flex:1;padding:12px;background:#059669;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.3);">İleri →</button>
        </div>`;
    } else {
      _wizData.hayzDays = 0;
      renderWizardStep(4);
      return;
    }
  } else if (step === 4) {
    const totalDays = _wizData.totalDays || 0;
    const estimatedFasting = Math.floor(totalDays / 365) * 30;
    content = `
      <h3 style="margin:0 0 6px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">🌙 Kaza Orucu</h3>
      <p style="color:var(--text-secondary, #64748b);font-size:13px;margin:0 0 12px;">Adım 4/4 — Tahmini <b style="color:#047857;">${estimatedFasting} gün</b> oruç borcu hesaplandı.</p>
      <div style="margin-bottom:18px;">
        <label style="color:var(--text-secondary, #475569);font-size:12.5px;font-weight:700;display:block;margin-bottom:4px;">Kaza Oruç Borcu (Gün)</label>
        <input id="wiz_fasting" type="number" min="0" value="${estimatedFasting}" style="width:100%;padding:10px 12px;border-radius:8px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:16px;font-weight:700;box-sizing:border-box;">
      </div>
      <div style="display:flex;gap:10px;">
        <button onclick="renderWizardStep(${_wizData.gender==='female'?3:2})" style="flex:0 0 76px;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:13px;font-weight:700;cursor:pointer;">← Geri</button>
        <button onclick="wizFinish()" style="flex:1;padding:12px;background:#059669;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.3);">✅ Hesapla & Kaydet</button>
      </div>`;
  }

  const html = `
    <div id="kazaWizardModal" style="position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.65);backdrop-filter:blur(5px);padding:16px;box-sizing:border-box;">
      <div style="background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #cbd5e1);border-radius:20px;padding:24px;width:100%;max-width:380px;box-shadow:0 10px 30px rgba(0,0,0,0.25);color:var(--text, #1e293b);">
        ${content}
      </div>
    </div>`;
  document.body.insertAdjacentHTML('beforeend', html);
}

function wizStep2Next() {
  const years  = parseInt(document.getElementById('wiz_years').value) || 0;
  const months = parseInt(document.getElementById('wiz_months').value) || 0;
  const days   = parseInt(document.getElementById('wiz_days').value) || 0;
  const totalDays = years * 365 + months * 30 + days;
  if (totalDays <= 0) { showKazaToast('Lütfen en az bir süre girin', 'error'); return; }
  _wizData.years = years; _wizData.months = months; _wizData.days = days;
  _wizData.totalDays = totalDays;
  renderWizardStep(3);
}
function wizStep3Next() {
  _wizData.hayzDays = parseInt(document.getElementById('wiz_hayz').value) || 0;
  renderWizardStep(4);
}
function wizFinish() {
  const fasting = parseInt(document.getElementById('wiz_fasting').value) || 0;
  const totalDays = _wizData.totalDays || 0;
  const totalMonths = totalDays / 30;
  const hayzTotalDays = Math.round((_wizData.hayzDays || 0) * totalMonths);
  const prayingDays = Math.max(0, totalDays - hayzTotalDays);

  KAZA_TYPES.forEach(t => { setPrayerDebt(t.id, getPrayerDebt(t.id) + prayingDays); });
  setFastingDebt(getFastingDebt() + fasting);
  closeKazaModal();
  renderKazaDashboard();
  let msg = '';
  if (_wizData.years) msg += _wizData.years + ' yıl ';
  if (_wizData.months) msg += _wizData.months + ' ay ';
  if (_wizData.days) msg += _wizData.days + ' gün ';
  showKazaToast(`✅ ${msg}için ${(prayingDays * 5).toLocaleString('tr-TR')} vakit borç eklendi`, 'success');
}

/* ===== SIFIRLAMA ===== */
function resetAllKazaCounts() {
  document.body.insertAdjacentHTML('beforeend', kazaModalBase(`
    <div style="text-align:center;">
      <div style="font-size:40px;margin-bottom:12px;">⚠️</div>
      <h3 style="margin:0 0 10px;color:var(--text, #1e293b);font-size:18px;font-weight:800;">Tümünü Sıfırla</h3>
      <p style="color:var(--text-secondary, #64748b);font-size:13px;margin:0 0 20px;">Tüm kaza verileri silinecektir. Bu işlem geri alınamaz.</p>
      <div style="display:flex;gap:10px;">
        <button onclick="doResetAll()" style="flex:1;padding:12px;background:#dc2626;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;">Sıfırla</button>
        <button onclick="closeKazaModal()" style="flex:1;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;">İptal</button>
      </div>
    </div>
  `));
}
function doResetAll() {
  KAZA_TYPES.forEach(t => { setPrayerDebt(t.id,0); setPrayerDone(t.id,0); });
  setFastingDebt(0); setFastingDone(0);
  closeKazaModal(); renderKazaDashboard();
  showKazaToast('Tüm veriler sıfırlandı', 'info');
}

/* ===== GÜNLÜK HEDEF MODALİ ===== */
function openGoalModal() {
  document.body.insertAdjacentHTML('beforeend', kazaModalBase(`
    <h3 style="margin:0 0 10px;color:var(--text, #1e293b);font-size:17px;font-weight:800;">🎯 Günlük Hedef</h3>
    <p style="color:var(--text-secondary, #64748b);font-size:13px;margin:0 0 14px;">Bugün kaç vakit kaza kılmak istiyorsunuz?</p>
    <input id="goalInput" type="number" min="1" max="50" value="${getDailyGoal()}" style="width:100%;padding:12px;border-radius:10px;border:1.5px solid var(--border, #cbd5e1);background:var(--bg-card2, #f8fafc);color:var(--text, #0f172a);font-size:24px;font-weight:900;text-align:center;box-sizing:border-box;margin-bottom:18px;">
    <div style="display:flex;gap:10px;">
      <button onclick="saveGoalModal()" style="flex:1;padding:12px;background:#059669;color:#fff;border:none;border-radius:10px;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.3);">Kaydet</button>
      <button onclick="closeKazaModal()" style="flex:1;padding:12px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:10px;font-size:14px;font-weight:700;cursor:pointer;">İptal</button>
    </div>
  `));
}
function saveGoalModal() {
  const v = parseInt(document.getElementById('goalInput').value) || 5;
  setDailyGoal(v); closeKazaModal(); renderKazaDashboard();
  showKazaToast(`Günlük hedef ${v} vakit olarak ayarlandı 🎯`, 'success');
}
function checkDailyGoal() {
  const goal = getDailyGoal(), done = getTodayDone();
  if (done === goal) showKazaToast(`🎉 Günlük hedefinize ulaştınız! (${goal} vakit)`, 'success');
}

/* ===== TOAST ===== */
function showKazaToast(msg, type) {
  const existing = document.getElementById('kazaToast');
  if (existing) existing.remove();
  const colors = { success: '#059669', error: '#dc2626', info: '#2563eb' };
  const el = document.createElement('div');
  el.id = 'kazaToast';
  el.style.cssText = `position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:${colors[type]||'#2563eb'};color:#fff;padding:10px 20px;border-radius:20px;font-size:13px;font-weight:700;z-index:99999;box-shadow:0 4px 20px rgba(0,0,0,0.3);transition:opacity 0.4s;max-width:90vw;text-align:center;`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 400); }, 2500);
}

/* ===== TAHMİNİ BİTİŞ ===== */
function estimateCompletion() {
  const goal = getDailyGoal();
  let totalDebt = 0;
  KAZA_TYPES.forEach(t => { totalDebt += getPrayerDebt(t.id); });
  if (totalDebt <= 0 || goal <= 0) return '';
  const daysNeeded = Math.ceil(totalDebt / goal);
  if (daysNeeded > 3650) return `~${Math.ceil(daysNeeded/365)} yılda tamamlanır`;
  if (daysNeeded > 60)   return `~${Math.ceil(daysNeeded/30)} ayda tamamlanır`;
  return `~${daysNeeded} günde tamamlanır`;
}

/* ===== HAFTALIK GRAFİK ===== */
function renderWeeklyChart() {
  const log = getWeeklyLog();
  const today = new Date();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.getFullYear() + '-' + (d.getMonth()+1) + '-' + d.getDate();
    const labels = ['Paz','Pzt','Sal','Çar','Per','Cum','Cmt'];
    days.push({ key, label: labels[d.getDay()], count: log[key] || 0 });
  }
  const maxCount = Math.max(...days.map(d => d.count), 1);
  const goal = getDailyGoal();
  const todayKey = getTodayKey();

  const bars = days.map(d => {
    const h = Math.max(6, Math.round((d.count / Math.max(maxCount, goal)) * 56));
    const isToday = d.key === todayKey;
    const isGoalMet = d.count >= goal && d.count > 0;
    const barColor = isGoalMet ? '#059669' : isToday ? '#2563eb' : 'rgba(148, 163, 184, 0.4)';
    return `
      <div style="display:flex;flex-direction:column;align-items:center;gap:4px;flex:1;">
        <span style="color:var(--text, #334155);font-size:11px;font-weight:700;">${d.count || ''}</span>
        <div style="width:100%;background:var(--bg-card2, rgba(0,0,0,0.05));border-radius:6px;height:60px;display:flex;align-items:flex-end;overflow:hidden;">
          <div style="width:100%;height:${h}px;background:${barColor};border-radius:6px;transition:height 0.4s;"></div>
        </div>
        <span style="color:${isToday?'#2563eb':'var(--text-secondary, #64748b)'};font-size:11px;font-weight:${isToday?'800':'600'};">${d.label}</span>
      </div>`;
  }).join('');

  return `
    <div style="padding:15px;background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #e2e8f0);border-radius:14px;margin-bottom:14px;box-shadow:0 2px 8px rgba(0,0,0,0.03);">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
        <span style="font-size:13.5px;font-weight:800;color:var(--text, #1e293b);">📈 Haftalık Kılınan Kaza</span>
        <span style="font-size:11.5px;font-weight:700;color:var(--text-secondary, #64748b);">Hedef: ${goal}/gün</span>
      </div>
      <div style="display:flex;gap:6px;align-items:flex-end;">${bars}</div>
    </div>`;
}

/* ===== KAZA BİTİŞ PROJEKSİYONU & MOTİVASYON ANALİTİĞİ ===== */
function renderKazaAnalyticsCard(totalDebt) {
  if (totalDebt <= 0) {
    return `
      <div style="background:linear-gradient(135deg, #059669 0%, #047857 100%);border-radius:16px;padding:18px;margin-bottom:14px;color:#fff;box-shadow:0 4px 15px rgba(5,150,105,0.25);text-align:center;">
        <div style="font-size:32px;margin-bottom:6px;">🎉 🏆</div>
        <div style="font-size:16px;font-weight:900;margin-bottom:4px;">Elhamdülillah! Kaza Namazı Borcunuz Yok</div>
        <div style="font-size:12.5px;opacity:0.95;">Tüm kaza namazlarınızı tamamladınız. Rabbim ibadetlerinizi dergah-ı izzetinde kabul eylesin.</div>
      </div>`;
  }

  const log = getWeeklyLog();
  let weeklyTotal = 0;
  Object.values(log).forEach(v => { weeklyTotal += (parseInt(v) || 0); });
  const dailyGoal = getDailyGoal();
  
  const actualDailyAvg = weeklyTotal > 0 ? (weeklyTotal / 7) : 0;
  const effectivePace = actualDailyAvg > 0 ? actualDailyAvg : dailyGoal;
  
  const daysNeeded = Math.ceil(totalDebt / effectivePace);
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() + daysNeeded);
  const formattedTargetDate = targetDate.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
  
  let timeSpanDesc = '';
  if (daysNeeded > 365) {
    const years = (daysNeeded / 365).toFixed(1);
    timeSpanDesc = `yaklaşık <strong>${years} yıl</strong> (${formattedTargetDate})`;
  } else if (daysNeeded > 60) {
    const months = Math.ceil(daysNeeded / 30);
    timeSpanDesc = `yaklaşık <strong>${months} ay</strong> (${formattedTargetDate})`;
  } else {
    timeSpanDesc = `yaklaşık <strong>${daysNeeded} gün</strong> (${formattedTargetDate})`;
  }

  let paceBadge = '';
  if (actualDailyAvg >= 10) {
    paceBadge = '🚀 Yüksek Tempo (Hızlı İlerleme)';
  } else if (actualDailyAvg >= 5) {
    paceBadge = '⚡ Kararlı & İstikrarlı';
  } else if (actualDailyAvg > 0) {
    paceBadge = '🌱 İstikrarlı Adımlar';
  } else {
    paceBadge = '🎯 Hedef Tempo Planı';
  }

  return `
    <div style="background:linear-gradient(135deg, #1e1b4b 0%, #312e81 100%);border:1.5px solid rgba(199,210,254,0.2);border-radius:16px;padding:16px;margin-bottom:14px;color:#ffffff;box-shadow:0 4px 16px rgba(30,27,75,0.25);">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:20px;">🔮</span>
          <span style="font-size:14px;font-weight:900;letter-spacing:0.3px;">Bitiş Projeksiyonu & Analitik</span>
        </div>
        <span style="font-size:10.5px;font-weight:800;background:rgba(255,255,255,0.15);padding:4px 8px;border-radius:20px;border:1px solid rgba(255,255,255,0.2);">${paceBadge}</span>
      </div>

      <div style="background:rgba(255,255,255,0.08);border-radius:12px;padding:12px;margin-bottom:12px;border:1px solid rgba(255,255,255,0.12);">
        <div style="font-size:12px;color:rgba(255,255,255,0.8);margin-bottom:4px;">Mevcut Kılma Temposu:</div>
        <div style="font-size:15px;font-weight:800;margin-bottom:6px;">
          Günde ortalama <span style="color:#fbbf24;">${effectivePace.toFixed(1)} vakit</span>
          <span style="font-size:11.5px;font-weight:600;opacity:0.8;">(${weeklyTotal > 0 ? 'Son 7 gün ortalaması' : 'Günlük hedef baz alındı'})</span>
        </div>
        <div style="font-size:13px;line-height:1.45;color:rgba(255,255,255,0.95);">
          🏁 Bu hızla devam ederseniz tüm kaza borçlarınız ${timeSpanDesc} tamamlanacaktır!
        </div>
      </div>

      <div style="display:flex;align-items:center;gap:10px;font-size:11.5px;color:rgba(255,255,255,0.85);background:rgba(0,0,0,0.2);padding:8px 12px;border-radius:10px;">
        <span style="font-size:16px;">💡</span>
        <span>"Amellerin Allah'a en sevimli olanı, az da olsa devamlı olanıdır." Her gün düzenli kılınan kazalar sizi hedefinize ulaştırır.</span>
      </div>
    </div>`;
}

/* ===== ANA RENDER ===== */
function renderKazaDashboard() {
  const container = document.getElementById('kazaTakipGrid');
  if (!container) return;

  let totalDebt = 0, totalDone = 0, totalOriginal = 0;
  KAZA_TYPES.forEach(t => {
    totalDebt     += getPrayerDebt(t.id);
    totalDone     += getPrayerDone(t.id);
    totalOriginal += getTotalDebt(t.id);
  });
  const progress    = totalOriginal > 0 ? Math.min(100, Math.round((totalDone / totalOriginal) * 100)) : 0;
  const todayDone   = getTodayDone();
  const dailyGoal   = getDailyGoal();
  const goalPct     = Math.min(100, Math.round((todayDone / dailyGoal) * 100));
  const estimateMsg = estimateCompletion();

  /* --- Özet Kartı --- */
  const summaryEl = document.getElementById('kazaSummaryCard');
  if (summaryEl) {
    summaryEl.innerHTML = `
      <!-- Genel İlerleme -->
      <div style="background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #e2e8f0);border-radius:16px;padding:16px;margin-bottom:12px;box-shadow:0 2px 8px rgba(0,0,0,0.03);">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
          <div>
            <div style="font-size:12px;font-weight:700;color:var(--text-secondary, #64748b);margin-bottom:3px;">Toplam Namaz Borcu</div>
            <div style="font-size:26px;font-weight:900;color:var(--text, #0f172a);">${totalDebt.toLocaleString('tr-TR')} <span style="font-size:14px;font-weight:600;color:var(--text-secondary, #64748b);">vakit</span></div>
            <div style="font-size:11.5px;font-weight:600;color:var(--text-secondary, #64748b);">~${Math.ceil(totalDebt/5).toLocaleString('tr-TR')} günlük kaza</div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:12px;font-weight:700;color:var(--text-secondary, #64748b);margin-bottom:3px;">Kılınan</div>
            <div style="font-size:24px;font-weight:900;color:#047857;">${totalDone.toLocaleString('tr-TR')}</div>
            <div style="font-size:11.5px;font-weight:700;color:#047857;">${progress}% tamamlandı</div>
          </div>
        </div>
        <div style="background:var(--bg-card2, rgba(0,0,0,0.06));border-radius:50px;height:9px;overflow:hidden;">
          <div style="height:100%;width:${progress}%;background:linear-gradient(90deg,#059669,#047857);border-radius:50px;transition:width 0.6s ease;"></div>
        </div>
        ${estimateMsg ? `<div style="font-size:11.5px;font-weight:700;color:var(--text-secondary, #475569);margin-top:8px;text-align:center;">⏳ ${estimateMsg}</div>` : ''}
      </div>

      <!-- Günlük Hedef -->
      <div style="background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #e2e8f0);border-radius:16px;padding:15px;margin-bottom:12px;box-shadow:0 2px 8px rgba(0,0,0,0.03);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:13.5px;font-weight:800;color:var(--text, #1e293b);">🎯 Bugünkü Hedef</span>
          <button onclick="openGoalModal()" style="font-size:11.5px;font-weight:800;color:#047857;background:rgba(5,150,105,0.12);border:1px solid rgba(5,150,105,0.25);border-radius:8px;padding:4px 10px;cursor:pointer;">Değiştir</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:22px;font-weight:900;color:var(--text, #0f172a);">${todayDone} <span style="font-size:14px;font-weight:600;color:var(--text-secondary, #64748b);">/ ${dailyGoal}</span></span>
          <span style="font-size:12.5px;font-weight:800;color:${goalPct>=100?'#047857':'var(--text-secondary, #64748b)'};">${goalPct>=100?'✅ Hedefe Ulaştın!':goalPct+'%'}</span>
        </div>
        <div style="background:var(--bg-card2, rgba(0,0,0,0.06));border-radius:50px;height:7px;overflow:hidden;">
          <div style="height:100%;width:${goalPct}%;background:linear-gradient(90deg,#2563eb,#38bdf8);border-radius:50px;transition:width 0.4s;"></div>
        </div>
      </div>

      <!-- Haftalık Graf -->
      ${renderWeeklyChart()}

      <!-- Projeksiyon ve Motivasyon Analitiği -->
      ${renderKazaAnalyticsCard(totalDebt)}

      <!-- Kaza Oruç -->
      <div style="background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #e2e8f0);border-radius:16px;padding:16px;margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;box-shadow:0 2px 8px rgba(0,0,0,0.03);">
        <div>
          <div style="font-size:12.5px;font-weight:700;color:var(--text-secondary, #64748b);margin-bottom:3px;">🌙 Kaza Orucu Borcu</div>
          <div style="font-size:24px;font-weight:900;color:#047857;">${getFastingDebt()} <span style="font-size:14px;font-weight:600;color:var(--text-secondary, #64748b);">Gün</span></div>
          <div style="font-size:11.5px;font-weight:600;color:var(--text-secondary, #64748b);">Tutulan: ${getFastingDone()} gün</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button onclick="markFastingDone(1)" style="padding:9px 16px;background:#059669;color:#ffffff;border:none;border-radius:10px;font-size:12.5px;font-weight:800;cursor:pointer;box-shadow:0 3px 10px rgba(5,150,105,0.25);">+1 Tutuldu</button>
          <button onclick="openEditFastingModal()" style="padding:6px 14px;background:var(--bg-card2, #f1f5f9);color:var(--text, #334155);border:1px solid var(--border, #cbd5e1);border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer;">✎ Düzenle</button>
        </div>
      </div>
    `;
  }

  /* --- Namaz Kartları --- */
  let gridHtml = '';
  KAZA_TYPES.forEach(item => {
    const debt  = getPrayerDebt(item.id);
    const done  = getPrayerDone(item.id);
    const total = debt + done;
    const p     = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

    gridHtml += `
      <div style="background:var(--bg-card, #ffffff);border:1.5px solid var(--border, #e2e8f0);border-radius:16px;padding:16px;margin-bottom:12px;box-shadow:0 2px 8px rgba(0,0,0,0.03);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <span style="font-size:24px;">${item.icon}</span>
            <div>
              <div style="font-size:15px;font-weight:800;color:var(--text, #0f172a);">${item.name} Namazı</div>
              <div style="font-size:11.5px;font-weight:600;color:var(--text-secondary, #64748b);">${done.toLocaleString('tr-TR')} kılındı / ${total.toLocaleString('tr-TR')} toplam</div>
            </div>
          </div>
          <button onclick="openEditModal('${item.id}','${item.name}')" style="font-size:12px;font-weight:700;color:var(--text, #334155);background:var(--bg-card2, #f1f5f9);border:1px solid var(--border, #cbd5e1);border-radius:8px;padding:5px 10px;cursor:pointer;">✎</button>
        </div>
        <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:8px;">
          <span style="font-size:30px;font-weight:900;color:${item.color};line-height:1;">${debt.toLocaleString('tr-TR')}</span>
          <span style="font-size:13px;font-weight:700;color:var(--text-secondary, #64748b);">vakit kaldı</span>
          <span style="margin-left:auto;font-size:12.5px;font-weight:800;color:${item.color};">${p}%</span>
        </div>
        <div style="background:var(--bg-card2, rgba(0,0,0,0.06));border-radius:50px;height:6px;overflow:hidden;margin-bottom:14px;">
          <div style="height:100%;width:${p}%;background:${item.color};border-radius:50px;transition:width 0.5s;"></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;">
          <button onclick="markKazaDone('${item.id}',1)"  style="padding:10px 4px;background:rgba(5,150,105,0.08);color:#047857;border:1.5px solid rgba(5,150,105,0.25);border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;transition:all 0.15s ease;">+1<br><span style="font-size:9.5px;font-weight:600;">kıldım</span></button>
          <button onclick="markKazaDone('${item.id}',5)"  style="padding:10px 4px;background:rgba(5,150,105,0.08);color:#047857;border:1.5px solid rgba(5,150,105,0.25);border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;transition:all 0.15s ease;">+5<br><span style="font-size:9.5px;font-weight:600;">kıldım</span></button>
          <button onclick="markKazaDone('${item.id}',10)" style="padding:10px 4px;background:rgba(5,150,105,0.08);color:#047857;border:1.5px solid rgba(5,150,105,0.25);border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;transition:all 0.15s ease;">+10<br><span style="font-size:9.5px;font-weight:600;">kıldım</span></button>
          <button onclick="markKazaDone('${item.id}',20)" style="padding:10px 4px;background:rgba(5,150,105,0.08);color:#047857;border:1.5px solid rgba(5,150,105,0.25);border-radius:10px;font-size:13px;font-weight:800;cursor:pointer;transition:all 0.15s ease;">+20<br><span style="font-size:9.5px;font-weight:600;">kıldım</span></button>
        </div>
      </div>`;
  });

  container.innerHTML = gridHtml;
}

/* ===== INIT ===== */
document.addEventListener('DOMContentLoaded', () => { renderKazaDashboard(); });
