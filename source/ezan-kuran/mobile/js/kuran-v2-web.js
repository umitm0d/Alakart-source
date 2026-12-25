(function () {
  'use strict';

  const THEMES = ['emerald', 'ivory', 'night'];
  const THEME_LABELS = { emerald: 'Zümrüt tema', ivory: 'Fildişi tema', night: 'Gece teması' };
  const FONT_STACKS = {
    times: '"Times New Roman", Times, serif',
    scheherazade: '"Scheherazade New Local", "Scheherazade New", serif',
    abay: '"Amasya Abay Local", "Amasya Abay", serif',
    hamdullah: '"Şeyh Hamdullah Mushaf Local", "Sheyh Hamdullah Mushaf", serif'
  };
  const FONT_LABELS = { times: 'Times New Roman', scheherazade: 'Scheherazade New', abay: 'Amasya Abay', hamdullah: 'Şeyh Hamdullah Mushaf' };
  const FONT_DEFAULT_VERSION = 'abay-web-v1';
  const REMOTE_DATA_URL = 'https://yahu.kbemyazilim.com.tr/mobile/data/quran-tr-full.json';
  const LOCAL_DATA_URL = 'mobile/data/quran-tr-full.json';
  const ANDROID_DATA_URL = 'https://yahu.local/quran/data.json';
  const DEFAULT_AUDIO_BASE = 'https://everyayah.com/data/Alafasy_64kbps/';
  const requestedSurahId = Number(new URLSearchParams(window.location.search).get('surah'));
  const requestedPageNumber = Number(new URLSearchParams(window.location.search).get('page'));
  const LEGACY_EMBED = new URLSearchParams(window.location.search).get('embed') === 'legacy';
  const SURAH_MODE_ID = Number.isInteger(requestedSurahId) && requestedSurahId >= 1 && requestedSurahId <= 114
    ? requestedSurahId : null;

  const state = {
    source: null,
    pages: [],
    surahs: [],
    pageIndex: SURAH_MODE_ID ? 0 : clamp((Number.isInteger(requestedPageNumber) && requestedPageNumber >= 1 && requestedPageNumber <= 604
      ? requestedPageNumber - 1 : Number(localStorage.getItem('quranV2TextPage')) || 0), 0, 603),
    surahModeId: SURAH_MODE_ID,
    theme: localStorage.getItem('quranV2Theme') || 'emerald',
    tajweed: localStorage.getItem('quranV2TajweedV2') || 'on',
    font: localStorage.getItem('quranV2FontDefaultVersion') === FONT_DEFAULT_VERSION
      ? (localStorage.getItem('quranV2Font') || 'scheherazade')
      : 'abay',
    zoom: clamp(Number(localStorage.getItem('quranV2Zoom')) || 1, .7, 1.5),
    simpleReading: localStorage.getItem('quranWebSimpleReading') !== 'false',
    readingFontSize: clamp(Number(localStorage.getItem('quranWebReadingFontSize')) || 36, 26, 56),
    bookmarks: readBookmarks(),
    drawerTab: 'surah',
    selectedPageIndex: null,
    selectedSurahId: null,
    selectedAyahNumber: null,
    landscapeReading: false,
    landscapeNavVisible: false,
    reading: false,
    readingPosition: 0,
    readingUnits: [],
    activeVerseCard: null,
    touchStartX: 0,
    touchStartY: 0,
    touchStartAt: 0,
    touchStartInteractive: false
  };

  const byId = id => document.getElementById(id);
  const elements = {
    body: document.body, book: byId('book'), rightPage: byId('rightPage'), previous: byId('previousPage'), next: byId('nextPage'),
    surahName: byId('surahName'), locationMeta: byId('locationMeta'), range: byId('pageRange'), progressStart: byId('progressStart'),
    progressEnd: byId('progressEnd'), bookmark: byId('bookmarkButton'), theme: byId('themeButton'), readingButton: byId('readingButton'),
    readingButtonIcon: byId('readingButtonIcon'), fullscreen: byId('fullscreenButton'), focus: byId('focusButton'), fontSelect: byId('fontSelect'),
    simpleReadingButton: byId('simpleReadingButton'), readingFontSize: byId('readingFontSize'), readingFontSizeValue: byId('readingFontSizeValue'),
    tajweedSelect: byId('tajweedSelect'), tajweedLegend: byId('tajweedLegend'), zoomIn: byId('zoomIn'), zoomOut: byId('zoomOut'),
    zoomValue: byId('zoomValue'), openIndex: byId('openIndex'), closeIndex: byId('closeIndex'), drawer: byId('indexDrawer'),
    backdrop: byId('drawerBackdrop'), search: byId('surahSearch'), drawerContent: byId('drawerContent'), toast: byId('toast'), reader: byId('reader'),
    audioButton: byId('audioButton'), offlineButton: byId('offlineButton'), quranAudio: byId('quranAudio'),
    verseCardBackdrop: byId('verseCardBackdrop'), verseCardClose: byId('verseCardClose'), verseCardSurah: byId('verseCardSurah'),
    verseCardTitle: byId('verseCardTitle'), verseCardArabic: byId('verseCardArabic'), verseCardMeal: byId('verseCardMeal'),
    verseCardFootnote: byId('verseCardFootnote'), playVerseAudio: byId('playVerseAudio'), downloadVerseAudio: byId('downloadVerseAudio'),
    shareVerseText: byId('shareVerseText'), shareVerseImage: byId('shareVerseImage'), downloadSheet: byId('downloadSheetBackdrop'),
    closeDownloadSheet: byId('closeDownloadSheet'), offlineStatus: byId('offlineStatus'), installArabicPackage: byId('installArabicPackage'),
    installMealPackage: byId('installMealPackage'),
    downloadProgress: byId('downloadProgress'), downloadProgressBar: byId('downloadProgressBar'), downloadProgressText: byId('downloadProgressText'),
    clearAudioDownloads: byId('clearAudioDownloads'),
    landscapeNavigation: byId('landscapeNavigation'), landscapeSurahSelect: byId('landscapeSurahSelect'),
    landscapeJuzSelect: byId('landscapeJuzSelect'), landscapePageSelect: byId('landscapePageSelect'),
    webSurahSelect: byId('webSurahSelect'), webJuzSelect: byId('webJuzSelect'), webPageSelect: byId('webPageSelect'),
    tabs: { surah: byId('surahTab'), pages: byId('juzTab'), source: byId('pageTab') }
  };

  let toastTimer;
  let fitFrame;
  let readingTimer;
  let longPressTimer;
  let longPressStart;
  let suppressAyahClick = false;
  let wakeLockSentinel = null;

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
      }
    } catch (_) {}
    try { window.AndroidWidget?.setKeepScreenOn?.(true); } catch (_) {}
    try { window.AndroidWidget?.setQuranReadingMode?.(true); } catch (_) {}
  }

  function releaseWakeLock() {
    try {
      if (wakeLockSentinel) {
        wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch (_) {}
    try { window.AndroidWidget?.setKeepScreenOn?.(false); } catch (_) {}
  }

  async function init() {
    if (!THEMES.includes(state.theme)) state.theme = 'ivory';
    if (LEGACY_EMBED) elements.body.classList.add('is-legacy-embed');
    if (window.AndroidWidget) elements.body.classList.add('is-android-app');
    if (localStorage.getItem('quranV2FontDefaultVersion') !== FONT_DEFAULT_VERSION) {
      localStorage.setItem('quranV2Font', 'abay');
      localStorage.setItem('quranV2FontDefaultVersion', FONT_DEFAULT_VERSION);
    }
    elements.body.dataset.theme = state.theme;
    setSimpleReading(state.simpleReading, false);
    setReadingFontSize(state.readingFontSize, false);
    requestWakeLock();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') requestWakeLock();
    });
    syncLandscapeReadingMode();
    setFont(state.font, false);
    setTajweed(state.tajweed, false);
    setZoom(state.zoom, false);
    bindEvents();
    try {
      state.source = await loadQuranData();
      normalizeQuranData(state.source);
      prepareLandscapeNavigation();
      prepareWebQuickNavigation();
      state.pageIndex = clamp(state.pageIndex, 0, state.pages.length - 1);
      elements.range.max = String(state.pages.length);
      elements.progressEnd.textContent = String(state.pages.length);
      renderDrawer();
      render();
      document.fonts?.ready.then(schedulePageFit);
    } catch (error) {
      console.error(error);
      elements.rightPage.innerHTML = '<div class="quran-page-error">Kur’an çevrimdışı paketi bulunamadı. Paketler düğmesinden Arapça metin ve meali kurun.</div>';
      showToast('Kur’an metin paketi kurulmalı');
      if (window.AndroidWidget) openDownloadSheet();
    }
  }

  async function loadQuranData() {
    const candidates = [];
    if (window.AndroidWidget) {
      try {
        const hasArabic = window.AndroidWidget.isQuranArabicPackageInstalled
          ? window.AndroidWidget.isQuranArabicPackageInstalled()
          : window.AndroidWidget.isQuranTextPackageInstalled?.();
        if (hasArabic) candidates.push(window.AndroidWidget.getQuranDataUrl?.() || ANDROID_DATA_URL);
      } catch (_) { /* older bridge */ }
      candidates.push(LOCAL_DATA_URL);
      candidates.push(REMOTE_DATA_URL);
    } else {
      candidates.push(LOCAL_DATA_URL);
      candidates.push(REMOTE_DATA_URL);
    }
    let lastError;
    for (const url of [...new Set(candidates)]) {
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (data?.surahs?.length !== 114 || data?.verseCount !== 6236) throw new Error('Eksik Kur’an paketi');
        return data;
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error('Kur’an paketi yüklenemedi');
  }

  function normalizeQuranData(data) {
    const buckets = Array.from({ length: Number(data.pageCount) || 604 }, () => []);
    state.surahs = data.surahs.map(surah => {
      const pageNumbers = [...new Set(surah.ayahs.map(ayah => ayah.page))];
      const normalized = { ...surah, id: surah.number, nameAr: surah.nameArabic, pages: pageNumbers };
      surah.ayahs.forEach(ayah => buckets[ayah.page - 1].push({ ...ayah, surahId: surah.number, nameTr: surah.nameTr, nameAr: surah.nameArabic, ayahCount: surah.ayahCount }));
      return normalized;
    });
    const fullPages = buckets.map((ayahs, index) => {
      const first = ayahs[0];
      const last = ayahs[ayahs.length - 1];
      return { pageNumber: index + 1, ayahs, surahId: first.surahId, nameTr: first.nameTr, nameAr: first.nameAr, fromAyah: first.number, toAyah: last.number, juz: first.juz };
    });
    if (!state.surahModeId) {
      state.pages = fullPages;
      return;
    }
    const selectedSurah = getSurah(state.surahModeId);
    state.pages = selectedSurah.pages.map(pageNumber => {
      const ayahs = buckets[pageNumber - 1].filter(ayah => ayah.surahId === state.surahModeId);
      const first = ayahs[0];
      const last = ayahs[ayahs.length - 1];
      return {
        pageNumber,
        ayahs,
        surahId: selectedSurah.id,
        nameTr: selectedSurah.nameTr,
        nameAr: selectedSurah.nameAr,
        fromAyah: first.number,
        toAyah: last.number,
        juz: first.juz
      };
    }).filter(page => page.ayahs.length);
    state.pageIndex = 0;
  }

  function bindEvents() {
    elements.previous.addEventListener('click', () => turnPage(-1));
    elements.next.addEventListener('click', () => turnPage(1));
    elements.range.addEventListener('input', event => goToPage(Number(event.target.value) - 1, false));
    elements.bookmark.addEventListener('click', toggleBookmark);
    elements.theme.addEventListener('click', cycleTheme);
    elements.readingButton.addEventListener('click', toggleReading);
    elements.fullscreen.addEventListener('click', toggleFullscreen);
    elements.focus.addEventListener('click', () => toggleFocus());
    elements.fontSelect.addEventListener('change', event => setFont(event.target.value));
    elements.simpleReadingButton.addEventListener('click', () => setSimpleReading(!state.simpleReading));
    elements.readingFontSize.addEventListener('input', event => setReadingFontSize(Number(event.target.value)));
    elements.tajweedSelect.addEventListener('change', event => setTajweed(event.target.value));
    elements.zoomIn.addEventListener('click', () => setZoom(state.zoom + .1));
    elements.zoomOut.addEventListener('click', () => setZoom(state.zoom - .1));
    elements.openIndex.addEventListener('click', openDrawer);
    elements.closeIndex.addEventListener('click', closeDrawer);
    elements.backdrop.addEventListener('click', closeDrawer);
    elements.search.addEventListener('input', renderDrawer);
    elements.audioButton.addEventListener('click', playCurrentVerse);
    elements.offlineButton.addEventListener('click', openDownloadSheet);
    elements.closeDownloadSheet.addEventListener('click', closeDownloadSheet);
    elements.downloadSheet.addEventListener('click', event => { if (event.target === elements.downloadSheet) closeDownloadSheet(); });
    elements.installArabicPackage.addEventListener('click', installArabicPackage);
    elements.installMealPackage.addEventListener('click', installMealPackage);
    elements.clearAudioDownloads.addEventListener('click', clearAudioDownloads);
    elements.landscapeSurahSelect.addEventListener('change', event => {
      const surah = getSurah(Number(event.target.value));
      const pageIndex = surah ? state.pages.findIndex(page => page.ayahs.some(ayah => ayah.surahId === surah.id)) : -1;
      if (pageIndex >= 0) goToPage(pageIndex);
    });
    elements.landscapeJuzSelect.addEventListener('change', event => {
      const pageIndex = state.pages.findIndex(page => page.juz === Number(event.target.value));
      if (pageIndex >= 0) goToPage(pageIndex);
    });
    elements.landscapePageSelect.addEventListener('change', event => goToPage(Number(event.target.value) - 1));
    elements.webSurahSelect.addEventListener('change', event => goToSurah(Number(event.target.value)));
    elements.webJuzSelect.addEventListener('change', event => goToJuz(Number(event.target.value)));
    elements.webPageSelect.addEventListener('change', event => goToPage(Number(event.target.value) - 1));
    document.querySelectorAll('[data-download-scope]').forEach(button => button.addEventListener('click', () => startAudioDownload(button.dataset.downloadScope)));

    elements.rightPage.addEventListener('click', event => {
      const ayah = event.target.closest('.ayah[data-ayah-number]');
      if (!ayah || suppressAyahClick) { suppressAyahClick = false; return; }
      selectAyah(Number(ayah.dataset.surahId), Number(ayah.dataset.ayahNumber));
    });
    elements.rightPage.addEventListener('pointerdown', startAyahLongPress);
    elements.rightPage.addEventListener('pointermove', trackAyahLongPress);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(name => elements.rightPage.addEventListener(name, cancelAyahLongPress));
    elements.rightPage.addEventListener('contextmenu', event => {
      const ayah = event.target.closest('.ayah[data-ayah-number]');
      if (!ayah) return;
      event.preventDefault();
      openVerseCard(Number(ayah.dataset.surahId), Number(ayah.dataset.ayahNumber));
    });
    elements.rightPage.addEventListener('keydown', event => {
      const ayah = event.target.closest('.ayah[data-ayah-number]');
      if (ayah && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        selectAyah(Number(ayah.dataset.surahId), Number(ayah.dataset.ayahNumber));
      }
    });
    elements.verseCardClose.addEventListener('click', closeVerseCard);
    elements.verseCardBackdrop.addEventListener('click', event => { if (event.target === elements.verseCardBackdrop) closeVerseCard(); });
    elements.playVerseAudio.addEventListener('click', playCurrentVerse);
    elements.downloadVerseAudio.addEventListener('click', () => startAudioDownload('ayah'));
    elements.shareVerseText.addEventListener('click', shareActiveVerseText);
    elements.shareVerseImage.addEventListener('click', shareActiveVerseImage);
    Object.entries(elements.tabs).forEach(([tab, button]) => button.addEventListener('click', () => setDrawerTab(tab)));

    document.addEventListener('keydown', event => {
      if (event.target.matches('input, select, textarea')) return;
      if (event.key === 'ArrowLeft' || event.key === 'PageDown') turnPage(1);
      if (event.key === 'ArrowRight' || event.key === 'PageUp') turnPage(-1);
      if (event.key.toLowerCase() === 'f') toggleFocus();
      if (event.key.toLowerCase() === 'b') toggleBookmark();
      if (event.key === 'Escape') { closeVerseCard(); closeDownloadSheet(); closeDrawer(); if (elements.body.classList.contains('is-focus')) toggleFocus(false); }
    });
    elements.reader.addEventListener('touchstart', event => {
      const touch = event.changedTouches[0];
      state.touchStartX = touch.clientX;
      state.touchStartY = touch.clientY;
      state.touchStartAt = Date.now();
      state.touchStartInteractive = Boolean(event.target.closest('button, input, select, a'));
    }, { passive: true });
    elements.reader.addEventListener('touchend', event => {
      const touch = event.changedTouches[0];
      const dx = touch.clientX - state.touchStartX;
      const dy = touch.clientY - state.touchStartY;
      const distance = Math.hypot(dx, dy);
      const duration = Date.now() - state.touchStartAt;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
        turnPage(dx < 0 ? 1 : -1);
        return;
      }
      if (state.landscapeReading && !state.touchStartInteractive && distance <= 12 && duration <= 480) toggleLandscapeNavigation();
    }, { passive: true });
    window.addEventListener('resize', () => {
      syncLandscapeReadingMode();
      render();
    });
    window.addEventListener('pagehide', () => setNativeReadingMode(false));
    window.addEventListener('message', event => {
      if (event.data?.type !== 'yahu-quran-page') return;
      const page = Number(event.data.page);
      if (Number.isInteger(page) && page >= 1 && page <= state.pages.length) goToPage(page - 1);
    });
  }

  function syncLandscapeReadingMode() {
    const landscape = window.matchMedia('(orientation: landscape) and (max-height: 650px)').matches;
    const touchDevice = window.matchMedia('(pointer: coarse)').matches;
    const active = landscape && (Boolean(window.AndroidWidget) || touchDevice);
    if (state.landscapeReading === active && elements.body.classList.contains('is-landscape-reading') === active) return;
    state.landscapeReading = active;
    elements.body.classList.toggle('is-landscape-reading', active);
    if (!active) setLandscapeNavigationVisible(false);
    setNativeReadingMode(active);
    elements.reader.scrollTop = 0;
  }

  function setSimpleReading(enabled, persist = true) {
    state.simpleReading = Boolean(enabled);
    elements.body.classList.toggle('is-simple-reading', state.simpleReading);
    elements.simpleReadingButton.classList.toggle('is-active', state.simpleReading);
    elements.simpleReadingButton.querySelector('span').textContent = state.simpleReading ? '▣' : 'Aa';
    elements.simpleReadingButton.title = state.simpleReading ? 'Tezhipli Mushaf görünümüne geç' : 'Sade okuma görünümüne geç';
    elements.simpleReadingButton.setAttribute('aria-label', elements.simpleReadingButton.title);
    if (persist) localStorage.setItem('quranWebSimpleReading', state.simpleReading ? 'true' : 'false');
    if (state.pages.length) schedulePageFit();
  }

  function setReadingFontSize(value, persist = true) {
    state.readingFontSize = clamp(Number(value) || 36, 26, 56);
    elements.readingFontSize.value = String(state.readingFontSize);
    elements.readingFontSizeValue.textContent = String(state.readingFontSize);
    elements.body.style.setProperty('--simple-reading-font-size', `${state.readingFontSize}px`);
    if (persist) localStorage.setItem('quranWebReadingFontSize', String(state.readingFontSize));
    if (state.pages.length) schedulePageFit();
  }

  function toggleLandscapeNavigation() {
    setLandscapeNavigationVisible(!state.landscapeNavVisible);
  }

  function setLandscapeNavigationVisible(visible) {
    state.landscapeNavVisible = Boolean(visible && state.landscapeReading);
    elements.body.classList.toggle('is-landscape-nav-visible', state.landscapeNavVisible);
    elements.landscapeNavigation.setAttribute('aria-hidden', String(!state.landscapeNavVisible));
  }

  function prepareLandscapeNavigation() {
    const availableSurahs = state.surahModeId ? [getSurah(state.surahModeId)] : state.surahs;
    elements.landscapeSurahSelect.innerHTML = availableSurahs.map(surah =>
      `<option value="${surah.id}">${surah.id}. ${escapeHtml(surah.nameTr)}</option>`
    ).join('');
    const availableJuz = [...new Set(state.pages.map(page => page.juz))];
    elements.landscapeJuzSelect.innerHTML = availableJuz.map(juz =>
      `<option value="${juz}">${juz}. Cüz</option>`
    ).join('');
    elements.landscapePageSelect.innerHTML = state.pages.map((page, index) =>
      `<option value="${index + 1}">Sayfa ${page.pageNumber}</option>`
    ).join('');
  }

  function prepareWebQuickNavigation() {
    const availableSurahs = state.surahModeId ? [getSurah(state.surahModeId)] : state.surahs;
    elements.webSurahSelect.innerHTML = availableSurahs.map(surah =>
      `<option value="${surah.id}">${surah.id}. ${escapeHtml(surah.nameTr)}</option>`
    ).join('');
    const availableJuz = [...new Set(state.pages.map(page => page.juz))];
    elements.webJuzSelect.innerHTML = availableJuz.map(juz =>
      `<option value="${juz}">${juz}. Cüz</option>`
    ).join('');
    elements.webPageSelect.innerHTML = state.pages.map((page, index) =>
      `<option value="${index + 1}">Sayfa ${page.pageNumber}</option>`
    ).join('');
  }

  function goToSurah(surahId) {
    const surah = getSurah(surahId);
    const pageIndex = surah ? state.pages.findIndex(page => page.ayahs.some(ayah => ayah.surahId === surah.id)) : -1;
    if (pageIndex >= 0) goToPage(pageIndex);
  }

  function goToJuz(juz) {
    const pageIndex = state.pages.findIndex(page => page.juz === juz);
    if (pageIndex >= 0) goToPage(pageIndex);
  }

  function syncLandscapeNavigation() {
    if (!state.pages.length) return;
    const page = state.pages[state.pageIndex];
    elements.landscapeSurahSelect.value = String(page.surahId);
    elements.landscapeJuzSelect.value = String(page.juz);
    elements.landscapePageSelect.value = String(state.pageIndex + 1);
    elements.webSurahSelect.value = String(page.surahId);
    elements.webJuzSelect.value = String(page.juz);
    elements.webPageSelect.value = String(state.pageIndex + 1);
  }

  function setNativeReadingMode(active) {
    try { window.AndroidWidget?.setQuranReadingMode?.(Boolean(active)); }
    catch (_) { /* Eski Android köprüsünde tam ekran desteği olmayabilir. */ }
  }

  function render() {
    if (!state.pages.length) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    const page = state.pages[state.pageIndex];
    renderPage(elements.rightPage, page);
    elements.surahName.textContent = `${page.nameTr} Suresi`;
    elements.locationMeta.textContent = pageLocationText(page);
    elements.range.value = String(state.pageIndex + 1);
    elements.progressStart.textContent = String(state.pageIndex + 1);
    syncLandscapeNavigation();
    elements.range.style.setProperty('--range-progress', `${state.pageIndex / Math.max(1, state.pages.length - 1) * 100}%`);
    elements.previous.disabled = state.pageIndex === 0;
    elements.next.disabled = state.pageIndex === state.pages.length - 1;
    const bookmarked = state.bookmarks.includes(page.pageNumber);
    elements.bookmark.classList.toggle('is-bookmarked', bookmarked);
    elements.bookmark.querySelector('span').textContent = bookmarked ? '◆' : '◇';
    elements.bookmark.setAttribute('aria-label', bookmarked ? 'Yer imini kaldır' : 'Bu sayfayı kaydet');
    restoreReadingSelection();
    schedulePageFit();
    if (!state.surahModeId) localStorage.setItem('quranV2TextPage', String(state.pageIndex));
  }

  function pageLocationText(page) {
    if (state.surahModeId) {
      return `${getSurah(state.surahModeId).ayahCount} ayet · Bölüm ${state.pageIndex + 1}/${state.pages.length} · Mushaf ${page.pageNumber}`;
    }
    return `${page.juz}. Cüz · Sayfa ${page.pageNumber}/604`;
  }

  function renderPage(container, page) {
    const firstSurah = getSurah(page.surahId);
    let previousSurahId = page.surahId;
    const ayahs = page.ayahs.map((ayah, index) => {
      const surah = getSurah(ayah.surahId);
      const divider = index > 0 && ayah.surahId !== previousSurahId
        ? `<span class="surah-break"><strong>${escapeHtml(surah.nameTr)} Suresi</strong><small>${surah.ayahCount} ayet</small></span>` : '';
      previousSurahId = ayah.surahId;
      return `${divider}<span class="ayah" data-surah-id="${ayah.surahId}" data-ayah-number="${ayah.number}" tabindex="0" role="button" aria-label="${surah.nameTr} ${ayah.number}. ayet">${formatAyahText(ayah.text)} <span class="ayah-number"><span>${toArabicNumber(ayah.number)}</span></span></span>`;
    }).join(' ');
    const compact = page.ayahs.reduce((sum, ayah) => sum + ayah.text.length, 0) > 1150;
    container.setAttribute('aria-label', `${page.nameTr} Suresi, Mushaf sayfa ${page.pageNumber}`);
    container.innerHTML = `
      <div class="tezhip-frame" aria-hidden="true"><span class="tezhip-corner corner-top-right"></span><span class="tezhip-corner corner-top-left"></span><span class="tezhip-corner corner-bottom-right"></span><span class="tezhip-corner corner-bottom-left"></span><span class="tezhip-rosette rosette-top">✦</span><span class="tezhip-rosette rosette-bottom">✦</span></div>
      <header class="quran-page-header"><span class="surah-ornament ornament-right" aria-hidden="true"></span><span class="quran-page-title"><strong>${escapeHtml(firstSurah.nameArabic)}</strong><em class="surah-turkish-title">${escapeHtml(firstSurah.nameTr)} Suresi (${firstSurah.ayahCount} ayet)</em><small>عَدَدُ آيَاتِهَا ${toArabicNumber(firstSurah.ayahCount)}</small></span><span class="surah-ornament ornament-left" aria-hidden="true"></span></header>
      <div class="quran-page-body"><div class="quran-page-text${compact ? ' is-compact' : ''}">${ayahs}</div></div>
      <footer class="quran-page-footer"><span>${page.juz}. Cüz</span><span>Sayfa ${page.pageNumber}</span></footer><span class="reading-pointer" aria-hidden="true"></span>`;
  }

  function getSurah(id) { return state.surahs[id - 1]; }
  function turnPage(direction) { goToPage(state.pageIndex + direction); }
  function goToPage(index, announce = true, preserveReading = false) {
    if (!state.pages.length) return;
    if (!preserveReading) clearReadingSelection();
    state.pageIndex = clamp(Math.round(index), 0, state.pages.length - 1);
    if (state.landscapeReading) elements.reader.scrollTop = 0;
    render();
    if (announce) showToast(`${state.pages[state.pageIndex].nameTr} · Mushaf sayfa ${state.pages[state.pageIndex].pageNumber}`);
  }

  function toggleBookmark() {
    const key = state.pages[state.pageIndex].pageNumber;
    const index = state.bookmarks.indexOf(key);
    if (index >= 0) { state.bookmarks.splice(index, 1); showToast('Yer imi kaldırıldı'); }
    else { state.bookmarks.push(key); state.bookmarks.sort((a, b) => a - b); showToast('Sayfa kaydedildi'); }
    localStorage.setItem('quranV2TextBookmarks', JSON.stringify(state.bookmarks));
    render();
  }
  function readBookmarks() {
    try { return JSON.parse(localStorage.getItem('quranV2TextBookmarks') || '[]').filter(page => Number.isInteger(page) && page >= 1 && page <= 604); }
    catch (_) { return []; }
  }
  function cycleTheme() {
    state.theme = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
    elements.body.dataset.theme = state.theme;
    localStorage.setItem('quranV2Theme', state.theme);
    showToast(THEME_LABELS[state.theme]);
  }
  function toggleFocus(force) {
    const active = typeof force === 'boolean' ? force : !elements.body.classList.contains('is-focus');
    elements.body.classList.toggle('is-focus', active);
    elements.focus.classList.toggle('is-active', active);
    if (active) {
      requestWakeLock();
      showToast('Odak Modu (Tam Ekran) Açıldı');
    } else {
      showToast('Odak Modundan Çıkıldı');
    }
    window.setTimeout(render, 350);
  }
  function toggleFullscreen() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
  function setFont(value, persist = true) {
    state.font = FONT_STACKS[value] ? value : 'abay';
    document.documentElement.style.setProperty('--quran-font', FONT_STACKS[state.font]);
    elements.fontSelect.value = state.font;
    if (persist) { localStorage.setItem('quranV2Font', state.font); showToast(`${FONT_LABELS[state.font]} seçildi`); }
    schedulePageFit();
  }
  function setZoom(value, persist = true) {
    state.zoom = clamp(Math.round(value * 10) / 10, .7, 2.2);
    document.documentElement.style.setProperty('--zoom', String(state.zoom));
    document.documentElement.style.setProperty('--quran-scale', String(state.zoom));
    elements.zoomValue.textContent = `${Math.round(state.zoom * 100)}%`;
    elements.zoomOut.disabled = state.zoom <= .7;
    elements.zoomIn.disabled = state.zoom >= 2.2;
    if (persist) localStorage.setItem('quranV2Zoom', String(state.zoom));
    schedulePageFit();
  }
  function setTajweed(value, persist = true) {
    state.tajweed = value === 'off' ? 'off' : 'on';
    elements.tajweedSelect.value = state.tajweed;
    if (elements.tajweedLegend) elements.tajweedLegend.hidden = state.tajweed !== 'on';
    if (state.pages.length) render();
    if (persist) { localStorage.setItem('quranV2TajweedV2', state.tajweed); showToast(state.tajweed === 'on' ? 'Tecvit renkleri açıldı' : 'Normal okuma açıldı'); }
  }

  function isLafzatullahWord(text) {
    if (!text) return false;
    let t = String(text).replace(/[ٱأإآ]/g, 'ا');
    t = t.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '');
    return /^(?:[وفبتكل]*ا?)?لله(م)?$/u.test(t);
  }
  function formatAyahText(text) {
    if (isLafzatullahWord(text)) {
      return `<span class="lafzatullah">${escapeHtml(text)}</span>`;
    }
    return formatTajweedText(text);
  }
  function formatTajweedText(text) {
    if (state.tajweed !== 'on') return escapeHtml(text);
    const clusters = typeof Intl.Segmenter === 'function' ? Array.from(new Intl.Segmenter('ar', { granularity: 'grapheme' }).segment(text), item => item.segment) : Array.from(text);
    const letter = /[ء-غف-يٱ]/u;
    return clusters.map((cluster, index) => {
      const base = cluster.match(letter)?.[0] || '';
      let rule = null;
      if (/[نم]/u.test(base) && cluster.includes('\u0651')) rule = 'ghunnah';
      else if (/[قطبجد]/u.test(base) && cluster.includes('\u0652')) rule = 'qalqalah';
      else if (base === 'آ' || cluster.includes('\u0653')) rule = 'madd';
      else if ((base === 'ن' && cluster.includes('\u0652')) || /[\u064B-\u064D]/u.test(cluster)) {
        const next = clusters.slice(index + 1).map(item => item.match(letter)?.[0]).find(Boolean) || '';
        if (next === 'ب') rule = 'iqlab'; else if (/[يرملون]/u.test(next)) rule = 'idgham'; else if (/[تثجذزسشصضطظفقك]/u.test(next)) rule = 'ikhfa';
      }
      return rule ? `<span class="tajweed tajweed-${rule}">${escapeHtml(cluster)}</span>` : escapeHtml(cluster);
    }).join('');
  }

  function schedulePageFit() {
    if (!state.pages.length) return;
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(() => requestAnimationFrame(fitPageText));
  }
  function fitPageText() {
    const body = elements.rightPage.querySelector('.quran-page-body');
    const text = elements.rightPage.querySelector('.quran-page-text');
    if (!body || !text) return;
    if (state.simpleReading) {
      text.style.fontSize = `${state.readingFontSize * state.zoom}px`;
      text.style.lineHeight = '1.72';
      refreshReadingPointer();
      return;
    }
    text.style.fontSize = '';
    text.style.lineHeight = '1.42';
    const style = getComputedStyle(body);
    const available = Math.max(120, body.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 4);
    const base = parseFloat(getComputedStyle(text).fontSize);
    let low = 8, high = Math.min(46, base * 1.45);
    for (let i = 0; i < 10; i += 1) { const size = (low + high) / 2; text.style.fontSize = `${size}px`; if (text.scrollHeight <= available) low = size; else high = size; }
    
    const scaledSize = low * state.zoom;
    text.style.fontSize = `${scaledSize.toFixed(2)}px`;
    text.style.lineHeight = '1.54';
    if (text.scrollHeight > available && state.zoom <= 1) text.style.lineHeight = '1.36';
    
    if (scaledSize > low) {
      body.style.overflowY = 'auto';
    } else {
      body.style.overflowY = '';
    }
    refreshReadingPointer();
  }

  function selectAyah(surahId, ayahNumber, announce = true) {
    clearTimeout(readingTimer);
    state.selectedPageIndex = state.pageIndex;
    state.selectedSurahId = surahId;
    state.selectedAyahNumber = ayahNumber;
    state.readingPosition = 0;
    restoreReadingSelection();
    if (state.reading) readingTimer = setTimeout(runReadingStep, 420);
    if (announce) showToast(`${getSurah(surahId).nameTr} Suresi · ${ayahNumber}. ayet seçildi`);
  }
  function restoreReadingSelection() {
    elements.rightPage.querySelectorAll('.ayah.is-selected').forEach(item => item.classList.remove('is-selected'));
    const selected = state.selectedPageIndex === state.pageIndex ? elements.rightPage.querySelector(`.ayah[data-surah-id="${state.selectedSurahId}"][data-ayah-number="${state.selectedAyahNumber}"]`) : null;
    if (selected) { selected.classList.add('is-selected'); state.readingUnits = buildReadingUnits(selected); }
    else { state.readingUnits = []; hideReadingPointer(); }
    updateReadingLocation();
  }
  function buildReadingUnits(element) {
    const units = [];
    const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ar', { granularity: 'grapheme' }) : null;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      if (!node.parentElement.closest('.ayah-number')) {
        const segments = segmenter ? Array.from(segmenter.segment(node.textContent)) : Array.from(node.textContent).map((segment, index) => ({ segment, index }));
        segments.forEach(item => { if (/[ء-غف-يٱ]/u.test(item.segment)) units.push({ node, start: item.index, end: item.index + item.segment.length }); });
      }
      node = walker.nextNode();
    }
    return units;
  }
  function toggleReading() {
    if (state.reading) { pauseReading(true); return; }
    const first = state.pages[state.pageIndex]?.ayahs[0];
    if (!first) return;
    state.reading = true;
    updateReadingButton();
    if (state.selectedPageIndex !== state.pageIndex || state.selectedAyahNumber == null) selectAyah(first.surahId, first.number, false);
    else { restoreReadingSelection(); readingTimer = setTimeout(runReadingStep, 180); }
    showToast('Takipli okuma başladı');
  }
  function pauseReading(announce = false) { state.reading = false; clearTimeout(readingTimer); updateReadingButton(); if (announce) showToast('Takipli okuma duraklatıldı'); }
  function updateReadingButton() { elements.readingButton.classList.toggle('is-reading', state.reading); elements.readingButtonIcon.textContent = state.reading ? 'Ⅱ' : '▶'; }
  function runReadingStep() {
    if (!state.reading) return;
    if (!state.readingUnits.length) restoreReadingSelection();
    if (state.readingPosition >= state.readingUnits.length) { advanceReadingAyah(); return; }
    positionReadingPointer(state.readingUnits[state.readingPosition++]);
    readingTimer = setTimeout(runReadingStep, 360);
  }
  function advanceReadingAyah() {
    const page = state.pages[state.pageIndex];
    const index = page.ayahs.findIndex(item => item.surahId === state.selectedSurahId && item.number === state.selectedAyahNumber);
    if (index >= 0 && index < page.ayahs.length - 1) { const next = page.ayahs[index + 1]; selectAyah(next.surahId, next.number, false); return; }
    if (state.pageIndex < state.pages.length - 1) {
      const nextPage = state.pages[state.pageIndex + 1]; const next = nextPage.ayahs[0];
      state.selectedPageIndex = state.pageIndex + 1; state.selectedSurahId = next.surahId; state.selectedAyahNumber = next.number; state.readingPosition = 0;
      goToPage(state.pageIndex + 1, false, true); readingTimer = setTimeout(runReadingStep, 600); return;
    }
    pauseReading();
    showToast(state.surahModeId ? `${getSurah(state.surahModeId).nameTr} Suresi tamamlandı` : 'Kur’an’ın sonuna ulaşıldı');
  }
  let lastAutoScrollTime = 0;
  function autoScrollToReadingElement(el) {
    if (!el || !state.reading) return;
    const now = Date.now();
    if (now - lastAutoScrollTime < 250) return;
    const container = elements.reader && elements.reader.scrollHeight > elements.reader.clientHeight ? elements.reader : null;
    const rect = el.getBoundingClientRect();
    const containerTop = container ? container.getBoundingClientRect().top : 0;
    const viewportHeight = container ? container.clientHeight : window.innerHeight;
    const relativeTop = rect.top - containerTop;
    const relativeBottom = rect.bottom - containerTop;
    const upperLimit = viewportHeight * 0.15;
    const lowerLimit = viewportHeight * 0.65;
    if (relativeBottom > lowerLimit || relativeTop < upperLimit) {
      lastAutoScrollTime = now;
      const targetOffset = relativeTop - (viewportHeight * 0.25);
      if (container) {
        container.scrollBy({ top: targetOffset, behavior: 'smooth' });
      } else {
        window.scrollBy({ top: targetOffset, behavior: 'smooth' });
      }
    }
  }

  function positionReadingPointer(unit) {
    const pointer = elements.rightPage.querySelector('.reading-pointer');
    if (!pointer || !unit?.node?.isConnected) return;
    const range = document.createRange(); range.setStart(unit.node, unit.start); range.setEnd(unit.node, unit.end);
    const rect = Array.from(range.getClientRects()).find(item => item.width > .4 && item.height > .4); if (!rect) return;
    const pageRect = elements.rightPage.getBoundingClientRect();
    pointer.style.left = `${clamp(rect.left - pageRect.left + rect.width / 2, 12, pageRect.width - 12)}px`;
    pointer.style.top = `${clamp(rect.bottom - pageRect.top + 1, 12, pageRect.height - 24)}px`;
    pointer.classList.add('is-visible');
    if (unit.node.parentElement) autoScrollToReadingElement(unit.node.parentElement);
  }
  function refreshReadingPointer() { if (state.readingUnits.length) positionReadingPointer(state.readingUnits[clamp(state.readingPosition - 1, 0, state.readingUnits.length - 1)]); }
  function hideReadingPointer() { elements.rightPage.querySelector('.reading-pointer')?.classList.remove('is-visible'); }
  function clearReadingSelection() { pauseReading(); state.selectedPageIndex = null; state.selectedSurahId = null; state.selectedAyahNumber = null; state.readingPosition = 0; state.readingUnits = []; hideReadingPointer(); }
  function updateReadingLocation() {
    const page = state.pages[state.pageIndex]; if (!page) return;
    elements.locationMeta.textContent = state.selectedPageIndex === state.pageIndex && state.selectedAyahNumber != null ? `${getSurah(state.selectedSurahId).nameTr} · ${state.selectedAyahNumber}. ayet` : pageLocationText(page);
  }

  function startAyahLongPress(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const ayah = event.target.closest('.ayah[data-ayah-number]'); if (!ayah) return;
    longPressStart = { x: event.clientX, y: event.clientY, surahId: Number(ayah.dataset.surahId), ayahNumber: Number(ayah.dataset.ayahNumber) };
    longPressTimer = setTimeout(() => { suppressAyahClick = true; navigator.vibrate?.(22); openVerseCard(longPressStart.surahId, longPressStart.ayahNumber); longPressStart = null; setTimeout(() => { suppressAyahClick = false; }, 1000); }, 680);
  }
  function trackAyahLongPress(event) { if (longPressStart && Math.hypot(event.clientX - longPressStart.x, event.clientY - longPressStart.y) > 12) cancelAyahLongPress(); }
  function cancelAyahLongPress() { clearTimeout(longPressTimer); longPressStart = null; }
  function findVerse(surahId, ayahNumber) { return getSurah(surahId)?.ayahs.find(ayah => ayah.number === ayahNumber); }
  function currentVerse() {
    if (state.activeVerseCard) return { surahId: state.activeVerseCard.surahId, ayahNumber: state.activeVerseCard.ayahNumber, ayah: findVerse(state.activeVerseCard.surahId, state.activeVerseCard.ayahNumber) };
    if (state.selectedPageIndex === state.pageIndex && state.selectedAyahNumber != null) return { surahId: state.selectedSurahId, ayahNumber: state.selectedAyahNumber, ayah: findVerse(state.selectedSurahId, state.selectedAyahNumber) };
    const ayah = state.pages[state.pageIndex]?.ayahs[0]; return ayah ? { surahId: ayah.surahId, ayahNumber: ayah.number, ayah } : null;
  }
  function openVerseCard(surahId, ayahNumber) {
    const surah = getSurah(surahId); const ayah = findVerse(surahId, ayahNumber); if (!surah || !ayah) return;
    pauseReading();
    state.activeVerseCard = { surahId, surahName: surah.nameTr, ayahNumber, arabic: ayah.text, translation: ayah.translation || 'Türkçe meal paketi indirilmedi.', footnotes: ayah.footnotes || '' };
    elements.verseCardSurah.textContent = `${surah.nameTr} Suresi`;
    elements.verseCardTitle.textContent = `${ayahNumber}. Ayet`;
    elements.verseCardArabic.innerHTML = formatAyahText(ayah.text);
    elements.verseCardMeal.textContent = ayah.translation || 'Türkçe meal paketi indirilmedi.';
    elements.verseCardFootnote.textContent = ayah.footnotes || '';
    elements.verseCardFootnote.hidden = !ayah.footnotes;
    elements.verseCardBackdrop.hidden = false;
  }
  function closeVerseCard() { elements.verseCardBackdrop.hidden = true; state.activeVerseCard = null; }
  function buildVerseShareText(card) { return `${card.surahName} Suresi · ${card.ayahNumber}. Ayet\n\n${card.arabic}\n\nTürkçe meal:\n${card.translation}${card.footnotes ? `\n\n${card.footnotes}` : ''}\n\nYaHU Ezan ve Kuran Asistanı\nKBEM Yazılım Bilal USLU`; }
  async function shareActiveVerseText() {
    const card = state.activeVerseCard; if (!card) return; const text = buildVerseShareText(card);
    try { if (navigator.share) await navigator.share({ title: `${card.surahName} ${card.ayahNumber}. Ayet`, text }); else { await copyText(text); showToast('Ayet metni panoya kopyalandı'); } }
    catch (error) { if (error.name !== 'AbortError') { await copyText(text); showToast('Ayet metni panoya kopyalandı'); } }
  }
  async function shareActiveVerseImage() {
    const card = state.activeVerseCard; if (!card) return;
    const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1350; const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1350); gradient.addColorStop(0, '#fffdf7'); gradient.addColorStop(1, '#f4ead4'); ctx.fillStyle = gradient; ctx.fillRect(0, 0, 1080, 1350);
    ctx.strokeStyle = '#0d6b59'; ctx.lineWidth = 5; ctx.strokeRect(38, 38, 1004, 1274); ctx.strokeStyle = '#c59a3e'; ctx.lineWidth = 3; ctx.strokeRect(55, 55, 970, 1240);
    ctx.textAlign = 'center'; ctx.fillStyle = '#0d6655'; ctx.font = 'italic 30px Georgia'; ctx.fillText(`${card.surahName} Suresi · ${card.ayahNumber}. Ayet`, 540, 145);
    let y = 245; ctx.direction = 'rtl'; ctx.font = `52px ${FONT_STACKS[state.font]}`; ctx.fillStyle = '#18211e';
    wrapCanvasText(ctx, card.arabic, 880).forEach(line => { ctx.fillText(line, 540, y); y += 78; });
    y += 45; ctx.direction = 'ltr'; ctx.fillStyle = '#a17624'; ctx.font = '22px Arial'; ctx.fillText('TÜRKÇE MEAL', 540, y); y += 55; ctx.fillStyle = '#2d3d38'; ctx.font = '34px Georgia';
    wrapCanvasText(ctx, card.translation, 850).slice(0, 10).forEach(line => { ctx.fillText(line, 540, y); y += 50; });
    ctx.fillStyle = '#0d6655'; ctx.fillRect(55, 1145, 970, 150); ctx.fillStyle = '#fff9e9'; ctx.font = '36px Georgia'; ctx.fillText('YaHU Ezan ve Kuran Asistanı', 540, 1210); ctx.fillStyle = '#ead6a4'; ctx.font = '22px Arial'; ctx.fillText('KBEM YAZILIM · BİLAL USLU', 540, 1260);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png', .96)); const file = new File([blob], `yahu-${card.surahId}-${card.ayahNumber}.png`, { type: 'image/png' });
    if (navigator.share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `${card.surahName} ${card.ayahNumber}. Ayet` }); else { downloadBlob(blob, file.name); showToast('Ayet kartı PNG olarak indirildi'); }
  }
  function wrapCanvasText(ctx, text, width) { const lines = []; let line = ''; String(text).split(/\s+/).forEach(word => { const next = line ? `${line} ${word}` : word; if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; } else line = next; }); if (line) lines.push(line); return lines; }
  async function copyText(text) { if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text); const area = document.createElement('textarea'); area.value = text; document.body.appendChild(area); area.select(); document.execCommand('copy'); area.remove(); }
  function downloadBlob(blob, name) { const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500); }

  let audioQueue = [];
  let audioQueueIndex = 0;
  let nextAudioPreload = new Audio();

  function updateV2MediaSession(surahName, ayahNum) {
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `${surahName || 'Kuran-ı Kerim'} - ${ayahNum}. Ayet`,
          artist: 'Kuran Tilaveti',
          album: 'KBEM YaHU Mushaf-ı Şerif'
        });
        navigator.mediaSession.setActionHandler('play', () => elements.quranAudio.play());
        navigator.mediaSession.setActionHandler('pause', () => elements.quranAudio.pause());
        navigator.mediaSession.setActionHandler('nexttrack', () => {
          if (audioQueueIndex + 1 < audioQueue.length) {
            audioQueueIndex++;
            playNextInQueue();
          }
        });
      } catch (_) {}
    }
  }

  async function playNextInQueue() {
    if (!audioQueue.length || audioQueueIndex >= audioQueue.length) {
      showToast('Sayfa Tilaveti Tamamlandı');
      return;
    }
    const target = audioQueue[audioQueueIndex];
    let url = `${state.source?.audioSource?.baseUrl || DEFAULT_AUDIO_BASE}${target.ayah.audioFile}`;
    try { if (window.AndroidWidget?.getQuranAudioUrl) url = window.AndroidWidget.getQuranAudioUrl(target.surahId, target.ayahNumber) || url; } catch (_) {}
    
    elements.quranAudio.src = url;
    elements.quranAudio.load();
    updateV2MediaSession(getSurah(target.surahId)?.nameTr, target.ayahNumber);

    if (audioQueueIndex + 1 < audioQueue.length) {
      const nextT = audioQueue[audioQueueIndex + 1];
      let nextUrl = `${state.source?.audioSource?.baseUrl || DEFAULT_AUDIO_BASE}${nextT.ayah.audioFile}`;
      try { if (window.AndroidWidget?.getQuranAudioUrl) nextUrl = window.AndroidWidget.getQuranAudioUrl(nextT.surahId, nextT.ayahNumber) || nextUrl; } catch (_) {}
      nextAudioPreload.src = nextUrl;
      nextAudioPreload.load();
    }

    try {
      await elements.quranAudio.play();
      showToast(`${getSurah(target.surahId)?.nameTr} ${target.ayahNumber}. ayet dinletiliyor`);
    } catch (_) {
      setTimeout(async () => {
        try { await elements.quranAudio.play(); }
        catch (e) { showToast('Tilavet açılamadı; ekrana dokunup tekrar deneyin'); }
      }, 150);
    }
  }

  elements.quranAudio.onended = () => {
    audioQueueIndex++;
    playNextInQueue();
  };

  async function playCurrentVerse() {
    const page = state.pages[state.pageIndex];
    if (!page || !page.ayahs || page.ayahs.length === 0) {
      const verse = currentVerse();
      if (!verse) return;
      audioQueue = [verse];
      audioQueueIndex = 0;
      await playNextInQueue();
      return;
    }
    audioQueue = page.ayahs.slice(state.ayahIndex);
    audioQueueIndex = 0;
    await playNextInQueue();
  }
  function openDownloadSheet() { elements.downloadSheet.hidden = false; refreshOfflineStatus(); }
  function closeDownloadSheet() { elements.downloadSheet.hidden = true; }
  function refreshOfflineStatus() {
    if (!window.AndroidWidget?.getQuranOfflineStatus) { elements.offlineStatus.textContent = 'Web önizlemesi: Arapça ve meal bu cihazda hazır. Ses paketleri Android uygulamasından indirilebilir.'; return; }
    try {
      const status = JSON.parse(window.AndroidWidget.getQuranOfflineStatus());
      const arabic = status.arabicInstalled ? 'Arapça kurulu' : 'Arapça kurulu değil';
      const meal = status.mealInstalled ? 'Meal kurulu' : 'Meal kurulu değil';
      elements.offlineStatus.textContent = `${arabic} · ${meal} · ${status.audioFiles || 0} tilavet · ${formatBytes(status.audioBytes || 0)}`;
    } catch (_) { elements.offlineStatus.textContent = 'Paket durumu okunamadı.'; }
  }
  function installArabicPackage() {
    if (!window.AndroidWidget?.installQuranArabicPackage) { showToast('Arapça metin web önizlemesinde hazır'); return; }
    setDownloadProgress(0, 'Arapça Kur’an metni hazırlanıyor…');
    window.AndroidWidget.installQuranArabicPackage();
  }
  function installMealPackage() {
    if (!window.AndroidWidget?.installQuranMealPackage) { showToast('Türkçe meal web önizlemesinde hazır'); return; }
    setDownloadProgress(0, 'Türkçe meal hazırlanıyor…');
    window.AndroidWidget.installQuranMealPackage();
  }
  function startAudioDownload(scope) {
    if (!window.AndroidWidget?.downloadQuranAudio) { showToast('Ses indirme Android uygulamasında kullanılabilir'); return; }
    const verse = currentVerse();
    if (scope !== 'all' && !verse) {
      showToast('Lütfen önce bir ayet veya sure seçin');
      return;
    }
    if (scope === 'all' && !window.confirm('Tüm Kur’an tilaveti büyük bir indirmedir. Wi‑Fi bağlantısıyla devam edilsin mi?')) return;
    setDownloadProgress(0, 'Tilavet listesi hazırlanıyor…');
    const surahId = verse?.surahId || 1;
    const ayahNumber = verse?.ayahNumber || 1;
    const pageNumber = (state.pages && state.pages[state.pageIndex]) ? state.pages[state.pageIndex].pageNumber : 1;
    window.AndroidWidget.downloadQuranAudio(scope, surahId, ayahNumber, pageNumber);
  }
  function clearAudioDownloads() { if (!window.AndroidWidget?.clearQuranAudio) { showToast('Android uygulamasında kullanılabilir'); return; } if (window.confirm('İndirilen tüm tilavetler temizlensin mi?')) window.AndroidWidget.clearQuranAudio(); }
  function setDownloadProgress(percent, message) { elements.downloadProgress.hidden = false; elements.downloadProgressBar.style.width = `${clamp(Number(percent) || 0, 0, 100)}%`; elements.downloadProgressText.textContent = message; }
  window.onQuranOfflineProgress = (scope, percent, done, total, message) => setDownloadProgress(percent, message || `${done}/${total} dosya`);
  window.onQuranOfflineComplete = message => { setDownloadProgress(100, message || 'İndirme tamamlandı'); refreshOfflineStatus(); showToast(message || 'Çevrimdışı paket hazır'); };
  window.onQuranOfflineError = message => { setDownloadProgress(0, message || 'İndirme tamamlanamadı'); showToast(message || 'İndirme hatası'); };
  window.onQuranArabicPackageInstalled = message => { window.onQuranOfflineComplete(message || 'Arapça Kur’an kuruldu'); if (!state.pages.length) window.location.reload(); };
  window.onQuranMealPackageInstalled = message => { window.onQuranOfflineComplete(message || 'Türkçe meal kuruldu'); if (state.pages.length) window.location.reload(); };
  window.onQuranTextPackageInstalled = message => { window.onQuranOfflineComplete(message || 'Arapça metin ve meal kuruldu'); window.location.reload(); };
  window.onQuranOfflineStatusChanged = refreshOfflineStatus;

  function openDrawer() { elements.drawer.classList.add('is-open'); elements.drawer.setAttribute('aria-hidden', 'false'); elements.backdrop.hidden = false; requestAnimationFrame(() => elements.backdrop.classList.add('is-visible')); renderDrawer(); }
  function closeDrawer() { if (!elements.drawer.classList.contains('is-open')) return; elements.drawer.classList.remove('is-open'); elements.drawer.setAttribute('aria-hidden', 'true'); elements.backdrop.classList.remove('is-visible'); setTimeout(() => { elements.backdrop.hidden = true; }, 300); }
  function setDrawerTab(tab) { state.drawerTab = tab; Object.entries(elements.tabs).forEach(([name, button]) => { button.classList.toggle('is-active', name === tab); button.setAttribute('aria-selected', String(name === tab)); }); elements.search.closest('.search-box').hidden = tab === 'source'; elements.search.value = ''; renderDrawer(); }
  function renderDrawer() {
    if (!state.pages.length) return;
    if (state.drawerTab === 'source') { renderSource(); return; }
    const query = normalize(elements.search.value);
    const visibleSurahs = state.surahModeId ? [getSurah(state.surahModeId)] : state.surahs;
    const items = state.drawerTab === 'surah'
      ? visibleSurahs.map(surah => ({
        id: surah.number,
        title: `${surah.nameTr} Suresi`,
        detail: `${surah.ayahCount} ayet · ${state.surahModeId ? `${state.pages.length} bölüm` : `Sayfa ${surah.firstPage}`}`,
        pageIndex: state.surahModeId ? 0 : state.pages.findIndex(page => page.ayahs.some(ayah => ayah.surahId === surah.number)),
        badge: surah.number
      }))
      : state.pages.map((page, pageIndex) => ({ id: page.pageNumber, title: `Mushaf Sayfası ${page.pageNumber}`, detail: `${page.juz}. Cüz · ${page.nameTr}`, pageIndex, badge: page.pageNumber }));
    const filtered = items.filter(item => normalize(`${item.id} ${item.title} ${item.detail}`).includes(query));
    elements.drawerContent.innerHTML = `<div class="index-list">${filtered.map(item => `<button class="index-item${state.pageIndex === item.pageIndex ? ' is-current' : ''}" type="button" data-page-index="${item.pageIndex}"><span class="index-number"><span>${item.badge}</span></span><span class="index-copy"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></span><span class="index-page">${item.pageIndex + 1}/${state.pages.length}</span></button>`).join('')}</div>`;
    elements.drawerContent.querySelectorAll('[data-page-index]').forEach(button => button.addEventListener('click', () => { goToPage(Number(button.dataset.pageIndex)); closeDrawer(); }));
  }
  function renderSource() {
    const fontName = state.font === 'scheherazade' ? 'Scheherazade New' : 'Times New Roman';
    const mealSource = state.source.translationSource?.sourceUrl;
    const mealCard = mealSource
      ? `<div class="source-card"><span class="eyebrow">Meal</span><h3>Türkçe meal</h3><p>Meal verisi QuranEnc açık API’sinden çevrimdışı paketlenir.</p><a href="${escapeHtml(mealSource)}" target="_blank" rel="noreferrer">Meal kaynağını aç</a></div>`
      : '<div class="source-card"><span class="eyebrow">Meal</span><h3>Meal paketi kurulu değil</h3><p>Türkçe meal, paketler bölümünden ayrıca indirilebilir.</p></div>';
    elements.drawerContent.innerHTML = `<div class="source-card"><span class="eyebrow">Arapça metin</span><h3>Tanzil Uthmani Quran Text</h3><p>Kur’an metni değiştirilmeden kullanılır. Tanzil Project, Creative Commons Attribution 3.0.</p><a href="${escapeHtml(state.source.textSource.sourceUrl)}" target="_blank" rel="noreferrer">Metin kaynağını aç</a></div>${mealCard}<div class="source-card"><span class="eyebrow">Yazı tipi</span><h3>${fontName}</h3><p>Yazı tipi alt menüden değiştirilebilir; kalın yazı kullanılmaz.</p></div>`;
  }

  function formatBytes(bytes) { if (bytes < 1024) return `${bytes} B`; if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`; return `${(bytes / 1048576).toFixed(1)} MB`; }
  function toArabicNumber(value) { return new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false }).format(value); }
  function showToast(message) { clearTimeout(toastTimer); elements.toast.textContent = message; elements.toast.classList.add('is-visible'); toastTimer = setTimeout(() => elements.toast.classList.remove('is-visible'), 2200); }
  function normalize(value) { return String(value).toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

  init();
}());
