(function () {
    'use strict';

    const LOCAL_DATA_URL = 'data/quran-meal-tr.json';
    const ANDROID_DATA_URL = 'https://yahu.local/quran/meal.json';
    let quranData = null;

    const indexContainer = document.getElementById('quranIndex');
    const readingContainer = document.getElementById('readingContainer');
    const searchContainer = document.querySelector('.surah-filter-container');
    const sourceNote = document.querySelector('.meal-source-note');
    const searchInput = document.getElementById('surahSearch');
    const title = document.getElementById('readingTitle');
    const versesContainer = document.getElementById('versesContainer');

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();

    async function init() {
        document.getElementById('backButton').addEventListener('click', goBack);
        try {
            const dataUrl = resolveMealDataUrl();
            if (!dataUrl) {
                showInstallCard();
                return;
            }
            const response = await fetch(dataUrl, { cache: 'no-store' });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            quranData = await response.json();
            if (!Array.isArray(quranData.surahs) || quranData.surahs.length !== 114 || quranData.verseCount !== 6236) {
                throw new Error('Kur’an meal paketi eksik');
            }
            renderSurahList(quranData.surahs);
        } catch (error) {
            console.error(error);
            showInstallCard('Meal paketi açılamadı. Paketi yeniden indirmeyi deneyin.');
        }
    }

    function resolveMealDataUrl() {
        if (!window.AndroidWidget) return LOCAL_DATA_URL;
        try {
            const installed = window.AndroidWidget.isQuranMealPackageInstalled
                ? window.AndroidWidget.isQuranMealPackageInstalled()
                : window.AndroidWidget.isQuranTextPackageInstalled?.();
            if (!installed) return '';
            return window.AndroidWidget.getQuranMealDataUrl?.() || ANDROID_DATA_URL;
        } catch (_) {
            return '';
        }
    }

    function showInstallCard(message) {
        searchContainer.style.display = 'none';
        sourceNote.style.display = 'none';
        indexContainer.innerHTML = '';
        const card = document.createElement('section');
        card.className = 'meal-install-card';
        const heading = document.createElement('h2');
        heading.textContent = 'Türkçe Meal Paketi';
        const copy = document.createElement('p');
        copy.textContent = message || 'Türkçe meal isteğe bağlıdır. Bir defa indirildikten sonra internet olmadan okunabilir.';
        const status = document.createElement('p');
        status.className = 'meal-install-status';
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Türkçe Meali İndir';
        button.addEventListener('click', () => installMeal(button, status));
        card.append(heading, copy, status, button);
        indexContainer.appendChild(card);
    }

    function installMeal(button, status) {
        if (!window.AndroidWidget?.installQuranMealPackage) {
            status.textContent = 'İndirme Android uygulamasında kullanılabilir.';
            return;
        }
        button.disabled = true;
        status.textContent = 'Meal paketi hazırlanıyor…';
        window.onQuranOfflineProgress = (scope, percent, done, total, message) => {
            if (scope === 'meal') status.textContent = message || `%${Math.round(percent)}`;
        };
        window.onQuranMealPackageInstalled = message => {
            status.textContent = message || 'Türkçe meal hazır';
            window.location.reload();
        };
        window.onQuranOfflineError = message => {
            button.disabled = false;
            status.textContent = message || 'İndirme tamamlanamadı.';
        };
        window.AndroidWidget.installQuranMealPackage();
    }

    window.filterSurahs = function filterSurahs() {
        if (!quranData) return;
        const query = normalize(searchInput.value);
        const filtered = quranData.surahs.filter(surah =>
            normalize(`${surah.number} ${surah.nameTr} ${surah.nameLatin}`).includes(query)
        );
        renderSurahList(filtered);
    };

    function renderSurahList(surahs) {
        indexContainer.innerHTML = '';
        const fragment = document.createDocumentFragment();
        surahs.forEach(surah => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'surah-item';
            item.addEventListener('click', () => openSurah(surah));

            const number = document.createElement('span');
            number.className = 'surah-number';
            number.textContent = String(surah.number);

            const details = document.createElement('span');
            details.className = 'surah-details';
            const trName = document.createElement('span');
            trName.className = 'surah-tr-name';
            trName.textContent = `${surah.nameTr} Suresi`;
            const info = document.createElement('span');
            info.className = 'surah-info';
            info.textContent = `${surah.ayahCount} ayet · Türkçe meal`;
            details.append(trName, info);

            const label = document.createElement('span');
            label.className = 'meal-list-label';
            label.textContent = 'MEAL';
            item.append(number, details, label);
            fragment.appendChild(item);
        });
        indexContainer.appendChild(fragment);
    }

    function openSurah(surah) {
        indexContainer.style.display = 'none';
        searchContainer.style.display = 'none';
        sourceNote.style.display = 'none';
        readingContainer.style.display = 'block';
        title.textContent = `${surah.nameTr} Suresi · ${surah.ayahCount} Ayet`;
        versesContainer.innerHTML = '';

        const fragment = document.createDocumentFragment();
        surah.ayahs.forEach(ayah => {
            const verse = document.createElement('article');
            verse.className = 'verse-block meal-only-verse';

            const number = document.createElement('span');
            number.className = 'verse-end';
            number.textContent = String(ayah.number);

            const translation = document.createElement('div');
            translation.className = 'v-translation';
            translation.textContent = ayah.translation;
            verse.append(number, translation);

            if (ayah.footnotes) {
                const footnote = document.createElement('div');
                footnote.className = 'v-transliteration';
                footnote.textContent = ayah.footnotes;
                verse.appendChild(footnote);
            }
            fragment.appendChild(verse);
        });
        versesContainer.appendChild(fragment);
        window.scrollTo({ top: 0, behavior: 'auto' });
    }

    function goBack() {
        if (readingContainer.style.display !== 'none') {
            readingContainer.style.display = 'none';
            indexContainer.style.display = '';
            searchContainer.style.display = '';
            sourceNote.style.display = '';
            title.textContent = '';
            window.scrollTo({ top: 0, behavior: 'auto' });
            return;
        }
        history.back();
    }

    function normalize(value) {
        return String(value || '')
            .toLocaleLowerCase('tr-TR')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }
})();
