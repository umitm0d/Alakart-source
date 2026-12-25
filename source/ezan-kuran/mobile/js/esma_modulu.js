// =============================================================================
// KBEM YaHU - Esmaül Hüsna Modülü (Allah'ın 99 İsmi)
// Çevrimdışı (offline) çalışır; kart odak modu, 99 toplu liste, tam harekeli
// klasik hat Arapça yazımı, 3 içerik modu ve hafıza (localStorage) desteği sunar.
// =============================================================================

let ehCurrentIndex = 0;
let ehViewMode = 'card';       // 'card' or 'grid'
let ehCardShape = 'rect';      // 'circle' or 'rect' (varsayılan geniş kutu)
let ehThemeMode = 'dark';      // 'dark' or 'light'
let ehContentMode = 'all';     // 'all' (Mealli), 'arabic' (Sadece Arapça), 'turkish' (Türkçe & Meal)
let ehSearchQuery = '';
let ehSettingsOpen = false;    // Varsayılan kapalı akordiyon
let ehFullscreenOpen = false;
let ehFsTheme = 'dark';        // 'dark', 'light', 'sepia'
let ehFsScale = 1.0;

function getAppThemeDefault() {
    try {
        const isLight = document.documentElement.classList.contains('light-theme') ||
                        document.body.classList.contains('light-theme') ||
                        document.body.classList.contains('basit-light');
        return isLight ? 'light' : 'dark';
    } catch(e) {
        return 'light';
    }
}

// Hafızadan önceki ayarları yükle
try {
    const savedView = localStorage.getItem('kbem_esma_view_mode');
    if (savedView) ehViewMode = savedView;
    const savedShape = localStorage.getItem('kbem_esma_card_shape');
    if (savedShape) ehCardShape = savedShape;
    const savedTheme = localStorage.getItem('kbem_esma_theme');
    if (savedTheme) {
        ehThemeMode = savedTheme;
    } else {
        ehThemeMode = getAppThemeDefault();
    }
    const savedContent = localStorage.getItem('kbem_esma_content_mode');
    if (savedContent) ehContentMode = savedContent;
    const savedFsTheme = localStorage.getItem('kbem_esma_fs_theme');
    if (savedFsTheme) {
        ehFsTheme = savedFsTheme;
    } else {
        ehFsTheme = getAppThemeDefault();
    }
} catch (e) {
    console.warn('Esmaül Hüsna hafıza okuma hatası:', e);
}

function getEsmaList() {
    if (typeof window !== 'undefined' && Array.isArray(window.ESMAUL_HUSNA) && window.ESMAUL_HUSNA.length) {
        return window.ESMAUL_HUSNA;
    }
    if (typeof ESMAUL_HUSNA !== 'undefined' && Array.isArray(ESMAUL_HUSNA) && ESMAUL_HUSNA.length) {
        return ESMAUL_HUSNA;
    }
    return [];
}

function initEsmaulHusna() {
    const list = getEsmaList();
    if (!list || !list.length) return;
    if (!localStorage.getItem('kbem_esma_theme')) {
        ehThemeMode = getAppThemeDefault();
    }
    uygulaEhNightModeUi();
    renderEsmaulHusna();
}

function uygulaEhNightModeUi() {
    const container = document.getElementById('esmaulhusnaScreen');
    if (container) {
        const isNight = ehThemeMode === 'dark';
        container.classList.toggle('eh-night-mode', isNight);
        container.classList.toggle('eh-light-mode', !isNight);
    }
}

function renderEsmaulHusna() {
    const container = document.getElementById('esmaulhusna_container');
    if (!container) return;

    if (ehViewMode === 'grid') {
        renderEsmaulHusnaGrid(container);
    } else {
        renderEsmaulHusnaCard(container);
    }
}

function toggleEhSettingsAccordion(e) {
    if (e && typeof e.stopPropagation === 'function') {
        e.stopPropagation();
    }
    ehSettingsOpen = !ehSettingsOpen;
    const acc = document.getElementById('eh_settings_accordion');
    const arrow = document.getElementById('eh_acc_arrow');
    if (acc) {
        acc.style.display = ehSettingsOpen ? 'flex' : 'none';
    }
    if (arrow) {
        arrow.textContent = ehSettingsOpen ? '▴' : '▾';
    }
    titretEskiVibration();
}

function titretEskiVibration() {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try { navigator.vibrate(35); } catch (err) {}
    }
}

function setEhViewMode(mode, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    ehViewMode = mode;
    try { localStorage.setItem('kbem_esma_view_mode', mode); } catch (err) {}
    titretEskiVibration();
    renderEsmaulHusna();
}

function setEhContentMode(mode, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    ehContentMode = mode;
    try { localStorage.setItem('kbem_esma_content_mode', mode); } catch (err) {}
    titretEskiVibration();
    renderEsmaulHusna();
}

function setEhCardShape(shape, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    ehCardShape = shape;
    try { localStorage.setItem('kbem_esma_card_shape', shape); } catch (err) {}
    titretEskiVibration();
    renderEsmaulHusna();
}

function setEhThemeMode(theme, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    ehThemeMode = theme;
    try { localStorage.setItem('kbem_esma_theme', theme); } catch (err) {}
    uygulaEhNightModeUi();
    titretEskiVibration();
    renderEsmaulHusna();
}

function ehSonrakiEsma(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    if (!list.length) return;
    ehCurrentIndex = (ehCurrentIndex + 1) % list.length;
    titretEskiVibration();
    renderEsmaulHusna();
}

function ehOncekiEsma(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    if (!list.length) return;
    ehCurrentIndex = (ehCurrentIndex - 1 + list.length) % list.length;
    titretEskiVibration();
    renderEsmaulHusna();
}

function ehRastgeleEsma(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    if (!list.length) return;
    const yeniIndex = Math.floor(Math.random() * list.length);
    ehCurrentIndex = yeniIndex;
    titretEskiVibration();
    renderEsmaulHusna();
}

function ehEsmaSec(index, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    ehCurrentIndex = Math.max(0, Math.min(list.length - 1, Number(index) || 0));
    openEhFullscreenReader(ehCurrentIndex, e);
}

function ehFiltrele(query) {
    ehSearchQuery = String(query || '').trim().toLowerCase();
    if (ehViewMode === 'grid') {
        const container = document.getElementById('esmaulhusna_container');
        if (container) renderEsmaulHusnaGrid(container);
    }
}

// ================================================================
// TAM EKRAN DEV OKUMA & ERİŞİLEBİLİRLİK MODU (Yaşlılar & Görme Zorluğu)
// ================================================================
function openEhFullscreenReader(index, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    if (!list.length) return;
    if (typeof index === 'number') {
        ehCurrentIndex = Math.max(0, Math.min(list.length - 1, index));
    }
    ehFullscreenOpen = true;
    titretEskiVibration();
    renderEhFullscreenReader();
}

function closeEhFullscreenReader(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    ehFullscreenOpen = false;
    const overlay = document.getElementById('eh_fullscreen_overlay');
    if (overlay) overlay.remove();
    renderEsmaulHusna();
}

function ehFsNextEsma(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    if (!list.length) return;
    ehCurrentIndex = (ehCurrentIndex + 1) % list.length;
    titretEskiVibration();
    renderEhFullscreenReader();
}

function ehFsPrevEsma(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    const list = getEsmaList();
    if (!list.length) return;
    ehCurrentIndex = (ehCurrentIndex - 1 + list.length) % list.length;
    titretEskiVibration();
    renderEhFullscreenReader();
}

function ehFsToggleTheme(e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    if (ehFsTheme === 'dark') ehFsTheme = 'light';
    else if (ehFsTheme === 'light') ehFsTheme = 'sepia';
    else ehFsTheme = 'dark';
    try { localStorage.setItem('kbem_esma_fs_theme', ehFsTheme); } catch (err) {}
    titretEskiVibration();
    renderEhFullscreenReader();
}

function ehFsScaleFont(delta, e) {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    ehFsScale = Math.max(0.85, Math.min(1.45, ehFsScale + delta));
    titretEskiVibration();
    renderEhFullscreenReader();
}

function renderEhFullscreenReader() {
    if (!ehFullscreenOpen) return;
    const list = getEsmaList();
    const item = list[ehCurrentIndex] || list[0];
    if (!item) return;

    let overlay = document.getElementById('eh_fullscreen_overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'eh_fullscreen_overlay';
        document.body.appendChild(overlay);
    }

    const themeClass = ehFsTheme === 'light' ? 'is-light' : (ehFsTheme === 'sepia' ? 'is-sepia' : 'is-dark');
    const themeIcon = ehFsTheme === 'light' ? '☀️ Gündüz' : (ehFsTheme === 'sepia' ? '📜 Kitap' : '🌙 Gece');

    overlay.className = 'eh-fullscreen-reader ' + themeClass;
    overlay.innerHTML = `
        <div class="eh-fs-header">
            <button type="button" class="eh-fs-close-btn" onclick="closeEhFullscreenReader(event)" title="Kapat">✕</button>
            <div class="eh-fs-badge">#${item.id} / ${list.length}</div>
            <div class="eh-fs-tools">
                <button type="button" class="eh-fs-tool-btn" onclick="ehFsScaleFont(-0.1, event)" title="Yazıyı Küçült">A-</button>
                <button type="button" class="eh-fs-tool-btn" onclick="ehFsScaleFont(0.1, event)" title="Yazıyı Büyüt">A+</button>
                <button type="button" class="eh-fs-tool-btn" onclick="ehFsToggleTheme(event)" title="Renk Teması">${themeIcon}</button>
            </div>
        </div>

        <div class="eh-fs-body" onclick="ehFsNextEsma(event)" style="font-size: ${ehFsScale * 100}%" role="button" tabindex="0" title="Sonraki isme geçmek için ekrana dokunun">
            <div class="eh-fs-arabic">${item.arabic || ''}</div>
            <div class="eh-fs-trans">${item.transliteration || item.name || ''}</div>
            <div class="eh-fs-meaning">${item.meaning || ''}</div>
            ${item.benefit ? `<div class="eh-fs-ebced-pill">✨ ${item.benefit}</div>` : ''}
        </div>

        <div class="eh-fs-footer">
            <div class="eh-fs-tap-hint">👉 Ekrana dokunarak sırayla ilerleyin</div>
            <div class="eh-fs-nav-row">
                <button type="button" class="eh-fs-nav-btn" onclick="ehFsPrevEsma(event)">‹ Önceki İsim</button>
                <button type="button" class="eh-fs-nav-btn btn-primary" onclick="ehFsNextEsma(event)">Sonraki İsim ›</button>
            </div>
        </div>
    `;
}

function renderEsmaulHusnaCard(container) {
    const list = getEsmaList();
    const item = list[ehCurrentIndex] || list[0];
    if (!item) return;

    const yuzde = Math.round(((ehCurrentIndex + 1) / list.length) * 100);
    const shapeClass = ehCardShape === 'circle' ? 'is-circle' : 'is-rect';
    const themeClass = ehThemeMode === 'dark' ? 'is-dark' : 'is-light';
    const contentClass = 'content-' + ehContentMode;
    const accordionDisp = ehSettingsOpen ? 'flex' : 'none';
    const arrowSymbol = ehSettingsOpen ? '▴' : '▾';

    let cardContentHtml = '';
    if (ehContentMode === 'arabic') {
        cardContentHtml = `
            <div class="eh-card-arabic eh-large-arabic">${item.arabic || ''}</div>
            <div class="eh-card-trans eh-subtle-trans">${item.transliteration || item.name || ''}</div>
        `;
    } else if (ehContentMode === 'turkish') {
        cardContentHtml = `
            <div class="eh-card-trans eh-large-turkish">${item.transliteration || item.name || ''}</div>
            <div class="eh-card-meaning">${item.meaning || ''}</div>
        `;
    } else {
        // 'all' (Arapça + Okunuş + Mealli)
        cardContentHtml = `
            <div class="eh-card-arabic">${item.arabic || ''}</div>
            <div class="eh-card-trans">${item.transliteration || item.name || ''}</div>
            <div class="eh-card-meaning">${item.meaning || ''}</div>
        `;
    }

    container.innerHTML = `
        <div class="eh-wrapper eh-card-mode">
            <!-- Üst Akordeon Butonu -->
            <div class="eh-accordion-header">
                <button type="button" class="eh-accordion-toggle-btn" onclick="toggleEhSettingsAccordion(event)">
                    <span class="eh-acc-icon">⚙️</span>
                    <span class="eh-acc-title">Görünüm ve İçerik Ayarları</span>
                    <span class="eh-acc-arrow" id="eh_acc_arrow">${arrowSymbol}</span>
                </button>
            </div>

            <!-- Akordeon İçerik Paneli -->
            <div class="eh-accordion-content" id="eh_settings_accordion" style="display: ${accordionDisp};">
                <div class="eh-controls-row">
                    <!-- 1. İçerik Seçeneği -->
                    <div class="eh-toggle-group eh-content-toggle-group" title="Gösterim Seçeneği">
                        <button type="button" class="eh-opt-btn ${ehContentMode === 'all' ? 'active' : ''}" onclick="setEhContentMode('all', event)">📖 Mealli</button>
                        <button type="button" class="eh-opt-btn ${ehContentMode === 'arabic' ? 'active' : ''}" onclick="setEhContentMode('arabic', event)">📿 Sadece Arapça</button>
                        <button type="button" class="eh-opt-btn ${ehContentMode === 'turkish' ? 'active' : ''}" onclick="setEhContentMode('turkish', event)">🇹🇷 Türkçe & Meal</button>
                    </div>

                    <!-- 2. Mod Seçimi -->
                    <div class="eh-toggle-group" title="Görünüm Modu">
                        <button type="button" class="eh-toggle-btn ${ehViewMode === 'card' ? 'active' : ''}" onclick="setEhViewMode('card', event)">🎴 Tek Kart</button>
                        <button type="button" class="eh-toggle-btn ${ehViewMode === 'grid' ? 'active' : ''}" onclick="setEhViewMode('grid', event)">⣿ 99 Liste</button>
                    </div>

                    <!-- 3. Şekil Seçimi -->
                    <div class="eh-toggle-group" title="Kart Şekli">
                        <button type="button" class="eh-opt-btn ${ehCardShape === 'rect' ? 'active' : ''}" onclick="setEhCardShape('rect', event)">▭ Kutu</button>
                        <button type="button" class="eh-opt-btn ${ehCardShape === 'circle' ? 'active' : ''}" onclick="setEhCardShape('circle', event)">⭕ Halka</button>
                    </div>

                    <!-- 4. Tema Seçimi -->
                    <div class="eh-toggle-group" title="Renk Teması">
                        <button type="button" class="eh-opt-btn ${ehThemeMode === 'dark' ? 'active' : ''}" onclick="setEhThemeMode('dark', event)">🌙 Karanlık</button>
                        <button type="button" class="eh-opt-btn ${ehThemeMode === 'light' ? 'active' : ''}" onclick="setEhThemeMode('light', event)">☀️ Aydınlık</button>
                    </div>
                </div>
            </div>

            <!-- Tam Ekran Dev Okuma Modu Butonu -->
            <button type="button" class="eh-fullscreen-trigger-btn" onclick="openEhFullscreenReader(${ehCurrentIndex}, event)">
                <span>🔍</span> <span>Tam Ekran Dev Okuma Modu</span>
            </button>

            <!-- Ana Kart Alanı -->
            <div class="eh-main-card ${shapeClass} ${themeClass} ${contentClass}" onclick="openEhFullscreenReader(${ehCurrentIndex}, event)" role="button" tabindex="0" title="Tam ekran büyük okuma modunu açmak için dokunun">
                <div class="eh-card-badge">#${item.id} / ${list.length}</div>
                ${cardContentHtml}
                <div class="eh-card-tap-hint">🔍 Büyük okuma modu için dokunun</div>
            </div>

            <!-- İlerleme Çubuğu -->
            <div class="eh-progress-bar-wrap">
                <div class="eh-progress-bar" style="width: ${yuzde}%"></div>
            </div>

            <!-- Alt Navigasyon Butonları -->
            <div class="eh-nav-controls">
                <button type="button" class="eh-nav-btn eh-btn-prev" onclick="ehOncekiEsma(event)">‹ Önceki</button>
                <button type="button" class="eh-nav-btn eh-btn-rand" onclick="ehRastgeleEsma(event)">🎲 Rastgele</button>
                <button type="button" class="eh-nav-btn eh-btn-next" onclick="ehSonrakiEsma(event)">Sonraki ›</button>
            </div>
        </div>
    `;
}

function renderEsmaulHusnaGrid(container) {
    const list = getEsmaList();
    const filtered = list.filter(item => {
        if (!ehSearchQuery) return true;
        const q = ehSearchQuery;
        return (item.name && item.name.toLowerCase().includes(q)) ||
               (item.transliteration && item.transliteration.toLowerCase().includes(q)) ||
               (item.meaning && item.meaning.toLowerCase().includes(q)) ||
               (item.arabic && item.arabic.includes(q)) ||
               (String(item.id) === q);
    });

    const accordionDisp = ehSettingsOpen ? 'flex' : 'none';
    const arrowSymbol = ehSettingsOpen ? '▴' : '▾';

    const cardsHtml = filtered.map(item => {
        const isActive = item.id === (ehCurrentIndex + 1) ? 'is-active' : '';
        
        let gridBody = '';
        if (ehContentMode === 'arabic') {
            gridBody = `
                <div class="eh-grid-arabic eh-large-arabic">${item.arabic || ''}</div>
                <div class="eh-grid-trans">${item.transliteration || item.name || ''}</div>
            `;
        } else if (ehContentMode === 'turkish') {
            gridBody = `
                <div class="eh-grid-trans eh-large-turkish">${item.transliteration || item.name || ''}</div>
                <div class="eh-grid-meaning">${item.meaning || ''}</div>
            `;
        } else {
            gridBody = `
                <div class="eh-grid-arabic">${item.arabic || ''}</div>
                <div class="eh-grid-trans">${item.transliteration || item.name || ''}</div>
                <div class="eh-grid-meaning">${item.meaning || ''}</div>
            `;
        }

        return `
            <div class="eh-grid-card ${isActive}" onclick="openEhFullscreenReader(${item.id - 1}, event)" role="button" tabindex="0" title="Büyük okumak için dokunun">
                <div class="eh-grid-badge">#${item.id}</div>
                ${gridBody}
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="eh-wrapper eh-grid-mode">
            <div class="eh-accordion-header">
                <button type="button" class="eh-accordion-toggle-btn" onclick="toggleEhSettingsAccordion(event)">
                    <span class="eh-acc-icon">⚙️</span>
                    <span class="eh-acc-title">Görünüm ve İçerik Ayarları</span>
                    <span class="eh-acc-arrow" id="eh_acc_arrow">${arrowSymbol}</span>
                </button>
            </div>

            <div class="eh-accordion-content" id="eh_settings_accordion" style="display: ${accordionDisp};">
                <div class="eh-controls-row">
                    <div class="eh-toggle-group eh-content-toggle-group">
                        <button type="button" class="eh-opt-btn ${ehContentMode === 'all' ? 'active' : ''}" onclick="setEhContentMode('all', event)">📖 Mealli</button>
                        <button type="button" class="eh-opt-btn ${ehContentMode === 'arabic' ? 'active' : ''}" onclick="setEhContentMode('arabic', event)">📿 Sadece Arapça</button>
                        <button type="button" class="eh-opt-btn ${ehContentMode === 'turkish' ? 'active' : ''}" onclick="setEhContentMode('turkish', event)">🇹🇷 Türkçe & Meal</button>
                    </div>

                    <div class="eh-toggle-group">
                        <button type="button" class="eh-toggle-btn ${ehViewMode === 'card' ? 'active' : ''}" onclick="setEhViewMode('card', event)">🎴 Tek Kart</button>
                        <button type="button" class="eh-toggle-btn ${ehViewMode === 'grid' ? 'active' : ''}" onclick="setEhViewMode('grid', event)">⣿ 99 Liste</button>
                    </div>
                </div>
            </div>

            <!-- Tam Ekran Dev Okuma Modu Butonu -->
            <button type="button" class="eh-fullscreen-trigger-btn" onclick="openEhFullscreenReader(${ehCurrentIndex}, event)">
                <span>🔍</span> <span>Tam Ekran Dev Okuma Modu</span>
            </button>

            <div class="eh-search-box">
                <input type="text" class="eh-search-input" placeholder="🔍 İsim, Arapça veya anlam ara..." value="${ehSearchQuery}" oninput="ehFiltrele(this.value)">
            </div>

            <div class="eh-grid-container">
                ${cardsHtml || '<div class="eh-grid-empty">Aradığınız kritere uygun isim bulunamadı.</div>'}
            </div>
        </div>
    `;
}

// Window global erişim tanımları (WebView ve HTML onclick garantisi)
if (typeof window !== 'undefined') {
    window.initEsmaulHusna = initEsmaulHusna;
    window.renderEsmaulHusna = renderEsmaulHusna;
    window.toggleEhSettingsAccordion = toggleEhSettingsAccordion;
    window.setEhViewMode = setEhViewMode;
    window.setEhContentMode = setEhContentMode;
    window.setEhCardShape = setEhCardShape;
    window.setEhThemeMode = setEhThemeMode;
    window.ehSonrakiEsma = ehSonrakiEsma;
    window.ehOncekiEsma = ehOncekiEsma;
    window.ehRastgeleEsma = ehRastgeleEsma;
    window.ehEsmaSec = ehEsmaSec;
    window.ehFiltrele = ehFiltrele;
    window.openEhFullscreenReader = openEhFullscreenReader;
    window.closeEhFullscreenReader = closeEhFullscreenReader;
    window.ehFsNextEsma = ehFsNextEsma;
    window.ehFsPrevEsma = ehFsPrevEsma;
    window.ehFsToggleTheme = ehFsToggleTheme;
    window.ehFsScaleFont = ehFsScaleFont;
}

// Sayfa yüklendiğinde otomatik başlat
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initEsmaulHusna);
    } else {
        initEsmaulHusna();
    }
}
