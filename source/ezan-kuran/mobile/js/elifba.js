const DEFAULT_ELIFBA_CURRICULUM = [
  {
    "ders_id": 1,
    "baslik": "Arap Alfabesine Giriş",
    "aciklama": "Kur'an harflerinin bağımsız (yalın) halleri ve mahreçleri (çıkış yerleri).",
    "icerikler": [
      {"ar": "ا", "tr": "Elif", "tip": "İnce / Uzatıcı"},
      {"ar": "ب", "tr": "Be", "tip": "Dudak / Kalkale"},
      {"ar": "ت", "tr": "Te", "tip": "Dil Ucu"},
      {"ar": "ث", "tr": "Se (Peltek)", "tip": "Dil Ucu"},
      {"ar": "ج", "tr": "Cim", "tip": "Dil Ortası"},
      {"ar": "ح", "tr": "Ha", "tip": "Boğaz / Kalın"},
      {"ar": "خ", "tr": "Hı", "tip": "Boğaz / Kalın"},
      {"ar": "د", "tr": "Dal", "tip": "Dil Ucu"},
      {"ar": "ذ", "tr": "Zel (Peltek)", "tip": "Dil Ucu"},
      {"ar": "ر", "tr": "Ra", "tip": "Kalın (Bazen İnce)"},
      {"ar": "ز", "tr": "Ze (Keskin)", "tip": "Dil Ucu"},
      {"ar": "س", "tr": "Sin", "tip": "Islıklı"},
      {"ar": "ش", "tr": "Şin", "tip": "Dil Ortası"},
      {"ar": "ص", "tr": "Sad", "tip": "Dolgun / Kalın"},
      {"ar": "ض", "tr": "Dad", "tip": "Dil Yanı / Kalın"},
      {"ar": "ط", "tr": "Tı", "tip": "Kalın"},
      {"ar": "ظ", "tr": "Zı (Peltek)", "tip": "Kalın"},
      {"ar": "ع", "tr": "Ayn", "tip": "Boğaz Ortası"},
      {"ar": "غ", "tr": "Ğayn", "tip": "Boğaz / Kalın"},
      {"ar": "ف", "tr": "Fe", "tip": "Dudak İçi"},
      {"ar": "ق", "tr": "Kaf", "tip": "Kalın / Kalkale"},
      {"ar": "ك", "tr": "Kef", "tip": "İnce"},
      {"ar": "ل", "tr": "Lam", "tip": "İnce"},
      {"ar": "م", "tr": "Mim", "tip": "Dudak / Gunne"},
      {"ar": "ن", "tr": "Nun", "tip": "Dil Ucu / Gunne"},
      {"ar": "و", "tr": "Vav", "tip": "Dudak"},
      {"ar": "ه", "tr": "He", "tip": "Boğaz Dibinden"},
      {"ar": "ي", "tr": "Ye", "tip": "Dil Ortası"}
    ]
  },
  {
    "ders_id": 2,
    "baslik": "Harflerin Bitişme Halleri",
    "aciklama": "Arapça sağdan sola yazılır ve harfler kelime içindeki konumlarına (başta, ortada, sonda) göre şekil değiştirir.",
    "icerikler": [
      {"baslik": "Bitişmeyen 6 Harf", "detay": "ا (Elif), د (Dal), ذ (Zel), ر (Ra), ز (Ze), و (Vav). Bu harfler KENDİNDEN SONRAKİ harfe BİTİŞMEZLER. Yazılışları genellikle aynı kalır."},
      {"baslik": "B (Be) Harfi", "detay": "Başta: بـ / Ortada: ـبـ / Sonda: ـب"},
      {"baslik": "M (Mim) Harfi", "detay": "Başta: مـ / Ortada: ـمـ / Sonda: ـم"},
      {"baslik": "Ayn ve Ğayn Harfi", "detay": "Başta içi açıktır (عـ), Ortada ve Sonda içi kapalı/karalanmış bir üçgenimsi şekil alır. Sonda: ـع / ـغ"}
    ]
  },
  {
    "ders_id": 3,
    "baslik": "Harekeler (Sesliler)",
    "aciklama": "Arapçada harfleri seslendiren işaretlere 'Hareke' denir.",
    "icerikler": [
      {"baslik": "Üstün (Fetha)", "ar": "بَ", "detay": "Harfin üzerindedir. İnce harfi E, kalını A okutur. Örn: Be"},
      {"baslik": "Esre (Kesra)", "ar": "بِ", "detay": "Harfin altındadır. İnce harfi İ, kalını I-İ arası okutur. Örn: Bi"},
      {"baslik": "Ötre (Damme)", "ar": "بُ", "detay": "Harfin üzerindeki küçük 'vav' gibidir. Dudak yuvarlanarak U/Ü sesiyle okunur. Örn: Bü"}
    ]
  },
  {
    "ders_id": 4,
    "baslik": "Cezm (Sükun) ve Kalkale",
    "aciklama": "Harflerin birleştirilmesi ve vurgu kuralları.",
    "icerikler": [
      {"baslik": "Cezm ( ْ )", "ar": "اَبْ", "detay": "Yuvarlaktır. Harfi hareketsiz bırakarak önceki harfe bağlar. (Örn: Eb)"},
      {"baslik": "Kalkale Kuralı", "detay": "Kaf(ق), Tı(ط), Be(ب), Cim(ج), Dal(د) (KUTBU CED) harfleri cezimliyken titretilerek, çarptırılarak bir nevi 'yankı' yaptırılır. (Örn: Kul Eûzü Birabbil FeleG)"}
    ]
  },
  {
    "ders_id": 5,
    "baslik": "Şedde (Çiftleme İşareti)",
    "aciklama": "Üzerinde bulunduğu harfi iki defa (Önce cezimli tutup, sonra harekeli) okutur.",
    "icerikler": [
      {"baslik": "Şedde ( ّ )", "ar": "رَبِّ", "detay": "'Rab-bi' - Önce bağlar sonra okutur. (Mim ve Nun şeddeli olduğunda burunda ses 1-2 saniye bekletilir; buna Gunne denir)"}
    ]
  },
  {
    "ders_id": 6,
    "baslik": "Med (Uzatma) Harfleri",
    "aciklama": "Harekesiz Elif, Vav ve Ye kendinden önceki harekeyi 1 elif miktarı (yaklaşık 1 saniye) uzattırır.",
    "icerikler": [
      {"baslik": "Elif ile Uzatma", "ar": "بَا", "detay": "Bâ (A/E arası ses 1 sn uzar)"},
      {"baslik": "Vav ile Uzatma", "ar": "بُو", "detay": "Bû (U/Ü sesi 1 sn uzar)"},
      {"baslik": "Ye ile Uzatma", "ar": "بِي", "detay": "Bî (İ sesi 1 sn uzar)"}
    ]
  },
  {
    "ders_id": 7,
    "baslik": "Tenvin (Çift Sesler)",
    "aciklama": "Harflerin sonuna 'N' sesi (an/en, in/ın, un/ün) ekler.",
    "icerikler": [
      {"baslik": "İki Üstün", "ar": "بًا", "detay": "En/An. (Çoğunlukla fazladan bir Elif üzerinde yazılır)"},
      {"baslik": "İki Esre", "ar": "بٍ", "detay": "İn/In."},
      {"baslik": "İki Ötre", "ar": "بٌ", "detay": "Ün/Un."}
    ]
  },
  {
    "ders_id": 8,
    "baslik": "Zirve: Temel Tecvid (İhfa, İzhar, İdgam)",
    "aciklama": "Kur'an'ın tam tecvidli, akıcı okunması için bilinmesi gereken zirve kurallar.",
    "icerikler": [
      {"baslik": "İzhar (Açıkça Okumak)", "detay": "Cezimli Nun veya Tenvin'den sonra Boğaz Harfleri (ء , ه , ع , ح , غ , خ) gelirse 'N' sesi net ve gizlemeden okunur."},
      {"baslik": "İhfa (Gizlemek)", "detay": "Cezimli Nun veya Tenvin'den sonra 15 ihfa harfi gelirse 'N' sesi genizden hafif tutularak gizlenerek okunur."},
      {"baslik": "İdgam-ı Meal Gunne", "detay": "Cezimli Nun veya Tenvin'den sonra (Y, M, N, V - ي م ن و) harfleri gelirse katılarak ve tutularak okunur."}
    ]
  }
];

/* ===== Elifba (Quran Academy) Module ===== */
let elifbaCurriculum = [];
let elifbaCurrentIndex = -1;
let elifbaCompleted = [];
let elifbaInited = false;

function initElifba() {
  if (elifbaInited) return;
  elifbaInited = true;

  const saved = localStorage.getItem('kbem_lms_progress');
  if (saved) elifbaCompleted = JSON.parse(saved);

  // ne yapıyor: Elifba yerel müfredat verisini JSON dosyasından yükler
  // neden böyle: Local dosya sistemi (file://) üzerinde query parametreleri (?v=...) dosya bulunamadı hatası yarattığı için parametre kaldırılmıştır
  const nativeAsset = (typeof window.AndroidWidget !== 'undefined'
      && typeof window.AndroidWidget.getAssetFile === 'function')
    ? window.AndroidWidget.getAssetFile('data/elifba.json') : '';
  const handleData = (data) => {
    elifbaCurriculum = (data && data.curriculum && data.curriculum.length) ? data.curriculum : DEFAULT_ELIFBA_CURRICULUM;
    renderLessonList();
    updateElifbaProgress();

    let target = 0;
    for (let i = 0; i < elifbaCurriculum.length; i++) {
      if (!elifbaCompleted.includes(elifbaCurriculum[i].ders_id)) {
        target = i; break;
      }
    }
    if (elifbaCurriculum.length > 0) loadElifbaLesson(target);
  };

  if (nativeAsset) {
    try {
      handleData(JSON.parse(nativeAsset));
    } catch(e) {
      handleData({curriculum: DEFAULT_ELIFBA_CURRICULUM});
    }
  } else {
    fetch('data/elifba.json')
      .then(r => r.json())
      .then(data => handleData(data))
      .catch(() => handleData({curriculum: DEFAULT_ELIFBA_CURRICULUM}));
  }
}

function getEl(id) {
  return document.getElementById(id);
}

function renderLessonList() {
  const listEl = getEl('elifbaLessonList');
  if (!listEl) return;
  let html = '';
  elifbaCurriculum.forEach((ders, index) => {
    const isCompleted = elifbaCompleted.includes(ders.ders_id);
    const isActive = elifbaCurrentIndex === index;
    html += `<div class="lesson-card ${isActive ? 'active-lesson' : ''} ${isCompleted ? 'completed' : ''}" onclick="loadElifbaLesson(${index})">
      <div class="lc-left">
        <div class="lc-num">Ders ${ders.ders_id}</div>
        <div class="lc-title">${ders.baslik}</div>
      </div>
      <div class="lc-icon ${isCompleted ? 'done' : 'pending'}">${isCompleted ? '✅' : '⭕'}</div>
    </div>`;
  });
  listEl.innerHTML = html;
  const loading = getEl('elifbaLoadingLessons');
  if (loading) loading.style.display = 'none';
}

function updateElifbaProgress() {
  if (!elifbaCurriculum.length) return;
  const pct = Math.round((elifbaCompleted.length / elifbaCurriculum.length) * 100);
  const fill = getEl('elifbaProgFill');
  const text = getEl('elifbaProgText');
  if (fill) fill.style.width = pct + '%';
  if (text) text.textContent = `İlerleme: %${pct} (${elifbaCompleted.length}/${elifbaCurriculum.length} ders)`;
}

function loadElifbaLesson(index) {
  if (index < 0 || index >= elifbaCurriculum.length) return;
  elifbaCurrentIndex = index;
  const ders = elifbaCurriculum[index];
  if (!ders) return;

  const startEl = getEl('elifbaStart');
  const viewEl = getEl('elifbaLessonView');
  const titleEl = getEl('elifbaLessonTitle');
  const descEl = getEl('elifbaLessonDesc');
  const contentEl = getEl('elifbaLessonContent');

  if (startEl) startEl.style.display = 'none';
  if (viewEl) viewEl.style.display = 'block';
  if (titleEl) titleEl.textContent = ders.ders_id + '. ' + ders.baslik;
  if (descEl) descEl.textContent = ders.aciklama || '';

  let cHtml = '';
  if (ders.icerikler && ders.icerikler[0]?.ar && ders.icerikler[0]?.tr) {
    cHtml += '<div class="content-grid">';
    ders.icerikler.forEach(item => {
      cHtml += `<div class="content-card">
        <div class="cc-ar">${item.ar}</div>
        <div class="cc-tr">${item.tr}</div>
        <div class="cc-tip">${item.tip || item.detay || ''}</div>
      </div>`;
    });
    cHtml += '</div>';
  } else if (ders.icerikler) {
    ders.icerikler.forEach(item => {
      cHtml += `<div class="text-card">
        ${item.ar ? `<div class="tc-ar">${item.ar}</div>` : ''}
        <div class="tc-title">${item.baslik || ''}</div>
        <div class="tc-text">${item.detay || ''}</div>
      </div>`;
    });
  }
  if (contentEl) contentEl.innerHTML = cHtml;

  const isCompleted = elifbaCompleted.includes(ders.ders_id);
  const btn = getEl('elifbaCompleteBtn');
  const prevBtn = getEl('elifbaPrevBtn');
  const nextBtn = getEl('elifbaNextBtn');

  if (prevBtn) prevBtn.style.display = index > 0 ? 'block' : 'none';

  if (btn) {
    if (isCompleted) {
      btn.textContent = index < elifbaCurriculum.length - 1 ? '▶ Sonraki Ders' : 'ğŸ† Tebrikler!';
    } else {
      btn.textContent = '✅ Dersi Tamamla';
    }
  }

  if (nextBtn) nextBtn.style.display = index < elifbaCurriculum.length - 1 ? 'block' : 'none';

  renderLessonList();
}

function completeElifbaLesson() {
  const ders = elifbaCurriculum[elifbaCurrentIndex];
  if (!ders) return;
  if (!elifbaCompleted.includes(ders.ders_id)) {
    elifbaCompleted.push(ders.ders_id);
    localStorage.setItem('kbem_lms_progress', JSON.stringify(elifbaCompleted));
    updateElifbaProgress();
  }
  if (elifbaCurrentIndex < elifbaCurriculum.length - 1) {
    loadElifbaLesson(elifbaCurrentIndex + 1);
  } else {
    const contentEl = getEl('elifbaLessonContent');
    if (contentEl) {
      contentEl.innerHTML =
        `<div class="text-center" style="padding:32px">
          <div style="font-size:48px;margin-bottom:12px">ğŸ‰</div>
          <h3>Elhamdülillah! Eğitim Tamamlandı.</h3>
          <p class="text-muted" style="margin-top:8px;font-size:13px">Şimdi Kur'an okumaya geçebilirsiniz.</p>
        </div>`;
    }
    const btn = getEl('elifbaCompleteBtn');
    const nextBtn = getEl('elifbaNextBtn');
    const prevBtn = getEl('elifbaPrevBtn');
    if (btn) btn.style.display = 'none';
    if (nextBtn) nextBtn.style.display = 'none';
    if (prevBtn) prevBtn.style.display = 'none';
  }
}

function prevElifbaLesson() {
  if (elifbaCurrentIndex > 0) loadElifbaLesson(elifbaCurrentIndex - 1);
}

function nextElifbaLesson() {
  if (elifbaCurrentIndex < elifbaCurriculum.length - 1) loadElifbaLesson(elifbaCurrentIndex + 1);
}
