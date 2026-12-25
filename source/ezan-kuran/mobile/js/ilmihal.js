/* ===== 4 Mezhep İlmihal Module ===== */
let ilmihalData = [];
let ilmihalSearchTerm = '';
let ilmihalInited = false;

function initIlmihal() {
  if (ilmihalInited) return;
  ilmihalInited = true;

  const nativeAsset = (typeof window.AndroidWidget !== 'undefined'
      && typeof window.AndroidWidget.getAssetFile === 'function')
    ? window.AndroidWidget.getAssetFile('data/ilmihal.json') : '';
  const ilmihalRequest = nativeAsset
    ? Promise.resolve(JSON.parse(nativeAsset))
    : fetch('../data/ilmihal.json').then(r => {
        if (!r.ok) throw new Error('İlmihal verisi bulunamadı');
        return r.json();
      });
  ilmihalRequest
    .then(data => {
      ilmihalData = data;
      searchIlmihal();
    })
    .catch(() => {
      document.getElementById('ilmihalStats').innerHTML = '<span style="color:var(--primary)">⚠️ Veri yüklenemedi</span>';
    });
}

function searchIlmihal() {
  const inputEl = document.getElementById('ilmihalSearchInput');
  ilmihalSearchTerm = inputEl ? inputEl.value.trim().toLocaleLowerCase('tr-TR') : '';
  const katEl = document.getElementById('ilmihalKategori');
  const kat = katEl ? katEl.value : '';

  const results = ilmihalData.filter(item => {
    let matchesKat = true;
    let matchesWord = true;
    if (kat) matchesKat = item.kategori.includes(kat);
    if (ilmihalSearchTerm) {
      const haystack = (item.konu + ' ' +
        (item.mezhepler ? (item.mezhepler.Hanefi + ' ' + item.mezhepler.Safii + ' ' + item.mezhepler.Maliki + ' ' + item.mezhepler.Hanbeli) : '') + ' ' +
        item.ortak_hukum).toLocaleLowerCase('tr-TR');
      matchesWord = haystack.includes(ilmihalSearchTerm);
    }
    return matchesKat && matchesWord;
  });

  const tFound = window.i18n ? i18n.t('ilmihal_found', { count: results.length }) : `<strong>${results.length}</strong> fıkhi mesele bulundu.`;
  const statsEl = document.getElementById('ilmihalStats');
  if (statsEl) statsEl.innerHTML = tFound;
  renderIlmihalResults(results);
}

function renderIlmihalResults(results) {
  const container = document.getElementById('ilmihalResults');
  if (!container) return;
  if (results.length === 0) {
    const tEmptyTitle = window.i18n ? i18n.t('ilmihal_empty_title') : 'Sonuç Bulunamadı';
    const tEmptyDesc = window.i18n ? i18n.t('ilmihal_empty_desc') : 'Arama terimini veya kategoriyi değiştirin.';
    container.innerHTML = `<div class="empty-state"><div class="es-icon">📚</div><h4>${tEmptyTitle}</h4><p>${tEmptyDesc}</p></div>`;
    return;
  }

  const tCommon = window.i18n ? i18n.t('ilmihal_common_ruling') : 'Ortak Hüküm:';

  let html = '';
  results.forEach(m => {
    const konuHL = ilmihalSearchTerm ? highlightIlmihal(m.konu, ilmihalSearchTerm) : m.konu;
    const hanefiHL = ilmihalSearchTerm ? highlightIlmihal(m.mezhepler.Hanefi, ilmihalSearchTerm) : m.mezhepler.Hanefi;
    const safiiHL = ilmihalSearchTerm ? highlightIlmihal(m.mezhepler.Safii, ilmihalSearchTerm) : m.mezhepler.Safii;
    const malikiHL = ilmihalSearchTerm ? highlightIlmihal(m.mezhepler.Maliki, ilmihalSearchTerm) : m.mezhepler.Maliki;
    const hanbeliHL = ilmihalSearchTerm ? highlightIlmihal(m.mezhepler.Hanbeli, ilmihalSearchTerm) : m.mezhepler.Hanbeli;
    const ortakHL = ilmihalSearchTerm ? highlightIlmihal(m.ortak_hukum, ilmihalSearchTerm) : m.ortak_hukum;

    html += `<div class="ilmihal-card">
      <div class="ic-header">
        <h4>${konuHL}</h4>
        <span class="ic-cat">${m.kategori}</span>
      </div>
      <div class="ic-body">
        <div class="mezhep-row">
          <div class="mezhep-box mz-hanefi">
            <div class="mz-title" style="color:var(--accent-green)">◆ Hanefi</div>
            <div class="mz-text">${hanefiHL}</div>
          </div>
          <div class="mezhep-box mz-safii">
            <div class="mz-title" style="color:var(--primary)">◆ Şafii</div>
            <div class="mz-text">${safiiHL}</div>
          </div>
          <div class="mezhep-box mz-maliki">
            <div class="mz-title" style="color:#0d6efd">◆ Maliki</div>
            <div class="mz-text">${malikiHL}</div>
          </div>
          <div class="mezhep-box mz-hanbeli">
            <div class="mz-title" style="color:#dc3545">◆ Hanbeli</div>
            <div class="mz-text">${hanbeliHL}</div>
          </div>
        </div>
        <div class="ic-ortak">💡 <strong>${tCommon}</strong> ${ortakHL}</div>
      </div>
    </div>`;
  });
  container.innerHTML = html;
}

function highlightIlmihal(text, term) {
  if (!term || !text) return text;
  const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
  return text.replace(regex, '<span class="search-highlight">$1</span>');
}
