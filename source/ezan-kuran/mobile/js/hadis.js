/* ===== Hadis-i Şerif Module ===== */
let hadisBookData = null;
let hadisFiltered = [];
let hadisPage = 1;
const hadisPerPage = 20;
let hadisSearchTerm = '';
let hadisInited = false;

const hadisBooks = {
  'tur-bukhari': 'Sahih-i Buhari',
  'tur-muslim': 'Sahih-i Müslim',
  'tur-tirmidhi': 'Sünen-i Tirmizi',
  'tur-abudawud': 'Sünen-i Ebu Davud',
  'tur-nasai': 'Sünen-i Nesai',
  'tur-ibnmajah': 'Sünen-i İbn Mace',
  'tur-malik': 'Muvatta (İmam Malik)',
  'tur-nawawi': '40 Hadis (Nevevi)'
};
const hadisCache = {};

function initHadis() {
  if (hadisInited) return;
  hadisInited = true;
  // Populate select
  const sel = document.getElementById('hadisBookSelect');
  if (sel.options.length === 0) {
    Object.entries(hadisBooks).forEach(([k, v]) => {
      const o = document.createElement('option');
      o.value = k; o.textContent = v;
      sel.appendChild(o);
    });
  }
  searchHadis();
}

function searchHadis() {
  const bookKey = document.getElementById('hadisBookSelect').value;
  hadisSearchTerm = document.getElementById('hadisSearchInput').value.trim().toLocaleLowerCase('tr-TR');
  document.getElementById('hadisResults').innerHTML = `<div class="loading"><div class="spinner"></div><span>Hadisler yükleniyor...</span></div>`;
  document.getElementById('hadisPagination').innerHTML = '';

  if (hadisCache[bookKey]) {
    hadisBookData = hadisCache[bookKey];
    processHadisData();
  } else {
    // ne yapıyor: Önce yerel klasörden (../data/[bookKey].json) yüklemeyi dener, yoksa online CDN'den çeker.
    // neden böyle: Tam çevrimdışı (offline-first) deneyim sunmak ve internet olmadığında da hadislere erişebilmek için.
    fetch(`../data/${bookKey}.json`)
      .then(r => {
        if (!r.ok) throw new Error('Yerel dosya bulunamadı');
        return r.json();
      })
      .catch(() => {
        // Yerel yoksa (örneğin Buhari/Müslim gibi büyük kitaplar) internetten indir
        return fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${bookKey}.min.json`)
          .then(r => r.json());
      })
      .then(data => {
        hadisCache[bookKey] = data;
        hadisBookData = data;
        processHadisData();
      })
      .catch(() => {
        document.getElementById('hadisResults').innerHTML = `<div class="empty-state"><div class="es-icon">⚠️</div><h4>Hadis Yüklenemedi</h4><p>Bu kitap çevrimdışı kullanım için henüz indirilmemiş. Lütfen internet bağlantınızı kontrol edin.</p></div>`;
      });
  }
}

function processHadisData() {
  if (!hadisBookData?.hadiths) return;
  if (!hadisSearchTerm) {
    hadisFiltered = hadisBookData.hadiths;
  } else {
    hadisFiltered = hadisBookData.hadiths.filter(h =>
      h.text.toLocaleLowerCase('tr-TR').includes(hadisSearchTerm)
    );
  }

  const bookName = hadisBooks[document.getElementById('hadisBookSelect').value];
  document.getElementById('hadisStats').innerHTML = `<strong>${bookName}</strong> külliyatında <strong>${hadisFiltered.length}</strong> hadis bulundu.`;
  hadisPage = 1;
  renderHadisPage();
}

function renderHadisPage() {
  const container = document.getElementById('hadisResults');
  const totalPages = Math.ceil(hadisFiltered.length / hadisPerPage);

  if (hadisFiltered.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">🔍</div><h4>Sonuç Bulunamadı</h4><p>Farklı kelimelerle aramayı deneyin.</p></div>`;
    document.getElementById('hadisPagination').innerHTML = '';
    return;
  }

  const start = (hadisPage - 1) * hadisPerPage;
  const items = hadisFiltered.slice(start, start + hadisPerPage);

  let html = '';
  items.forEach(h => {
    let text = h.text;
    if (hadisSearchTerm) {
      const regex = new RegExp(`(${hadisSearchTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
      text = text.replace(regex, '<span class="highlight">$1</span>');
    }
    html += `<div class="hadis-card">
      <div class="hc-number">📌 Hadis No: ${h.hadithnumber}</div>
      <div class="hc-book">📚 ${hadisBooks[document.getElementById('hadisBookSelect').value]}</div>
      <div class="hc-text">${text}</div>
    </div>`;
  });
  container.innerHTML = html;

  if (totalPages > 1) {
    document.getElementById('hadisPagination').innerHTML = `
      <button onclick="hadisPage=Math.max(1,hadisPage-1);renderHadisPage()" ${hadisPage <= 1 ? 'disabled' : ''}>◀ Önceki</button>
      <span>${hadisPage} / ${totalPages}</span>
      <button onclick="hadisPage=Math.min(${totalPages},hadisPage+1);renderHadisPage()" ${hadisPage >= totalPages ? 'disabled' : ''}>Sonraki ▶</button>`;
  } else {
    document.getElementById('hadisPagination').innerHTML = '';
  }
}

// Enter key support
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('hadisSearchInput')?.addEventListener('keypress', e => {
    if (e.key === 'Enter') searchHadis();
  });
});
