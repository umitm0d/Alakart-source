(function () {
  'use strict';

  const LOCAL_DATA_URL = 'data/dualar.json';
  let duas = [];
  let initialized = false;

  function clean(value) {
    return value == null ? '' : String(value).trim();
  }

  function normalize(value) {
    return clean(value)
      .toLocaleLowerCase('tr-TR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function normalizeDua(item, index) {
    return {
      id: Number(item && item.id) || ('offline-' + index),
      title: clean(item && item.title),
      arabic_text: clean(item && item.arabic_text),
      transliteration_text: clean(item && item.transliteration_text),
      meaning_text: clean(item && item.meaning_text),
      explanation_text: clean(item && item.explanation_text),
      sort_order: Number(item && item.sort_order) || index + 1
    };
  }

  function hasContent(item) {
    return item.title || item.arabic_text || item.transliteration_text
      || item.meaning_text || item.explanation_text;
  }

  function field(label, value, className, attributes) {
    if (!value) return null;
    const section = document.createElement('section');
    section.className = 'dua-field ' + (className || '');
    const heading = document.createElement('span');
    heading.className = 'dua-field-label';
    heading.textContent = label;
    const text = document.createElement('p');
    text.className = 'dua-field-text';
    text.textContent = value;
    if (attributes) {
      Object.keys(attributes).forEach(key => text.setAttribute(key, attributes[key]));
    }
    section.append(heading, text);
    return section;
  }

  function buildDuaShareText(item) {
    const parts = [];
    if (item.title) parts.push(item.title);
    if (item.arabic_text) parts.push('\n' + item.arabic_text);
    if (item.transliteration_text) parts.push('\nOkunuşu:\n' + item.transliteration_text);
    if (item.meaning_text) parts.push('\nAnlamı:\n' + item.meaning_text);
    if (item.explanation_text) parts.push('\nKaynak / Açıklama:\n' + item.explanation_text);
    parts.push('\nYaHU Ezan ve Kur’an Asistanı');
    return parts.join('\n');
  }

  function copyDuaText(item) {
    const text = buildDuaShareText(item);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (typeof showToast === 'function') showToast('Dua metni kopyalandı 📋');
        else alert('Dua metni kopyalandı 📋');
      });
    } else {
      alert('Kopyalandı:\n' + text);
    }
  }

  function shareDuaText(item) {
    const text = buildDuaShareText(item);
    if (navigator.share) {
      navigator.share({
        title: item.title || 'Dua Köşesi',
        text: text
      }).catch(() => {
        const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
      });
    } else {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
      window.open(url, '_blank');
    }
  }

  function shareDuaImageCard(item) {
    if (typeof shareDuaCardAsImage === 'function') {
      shareDuaCardAsImage(item);
    } else if (typeof shareCardAsImage === 'function') {
      const combined = [item.arabic_text, item.meaning_text].filter(Boolean).join('\n\n');
      shareCardAsImage(item.title || 'Dua Köşesi', combined, item.explanation_text || '');
    } else {
      alert('Görsel kart oluşturma desteklenmiyor.');
    }
  }

  function card(item) {
    const article = document.createElement('article');
    article.className = 'dua-card';

    if (item.title) {
      const title = document.createElement('h3');
      title.className = 'dua-card-title';
      title.textContent = item.title;
      article.appendChild(title);
    }

    const tArabic = window.i18n ? i18n.t('dua_arabic_text') : 'Duanın Arapçası';
    const tReading = window.i18n ? i18n.t('dua_reading') : 'Arapça Okunuşu';
    const tMeaning = window.i18n ? i18n.t('dua_meaning') : 'Türkçesi';
    const tExplanation = window.i18n ? i18n.t('dua_explanation') : 'Açıklama ve Kaynak';

    const body = document.createElement('div');
    body.className = 'dua-card-body';
    [
      field(tArabic, item.arabic_text, 'dua-field-arabic', { dir: 'rtl', lang: 'ar' }),
      field(tReading, item.transliteration_text, 'dua-field-reading'),
      field(tMeaning, item.meaning_text, 'dua-field-meaning'),
      field(tExplanation, item.explanation_text, 'dua-field-explanation')
    ].filter(Boolean).forEach(node => body.appendChild(node));
    article.appendChild(body);

    // Paylaşım ve Görsel Kart Aksiyon Barı
    const actions = document.createElement('div');
    actions.className = 'dua-card-actions';

    const btnCopy = document.createElement('button');
    btnCopy.className = 'dua-btn dua-btn-copy';
    btnCopy.innerHTML = '<span>📋</span> Metin Kopyala';
    btnCopy.onclick = () => copyDuaText(item);

    const btnShare = document.createElement('button');
    btnShare.className = 'dua-btn dua-btn-share';
    btnShare.innerHTML = '<span>💬</span> Metin Paylaş';
    btnShare.onclick = () => shareDuaText(item);

    const btnCard = document.createElement('button');
    btnCard.className = 'dua-btn dua-btn-card';
    btnCard.innerHTML = '<span>🎨</span> Görsel Kart Yap';
    btnCard.onclick = () => shareDuaImageCard(item);

    actions.append(btnCopy, btnShare, btnCard);
    article.appendChild(actions);

    return article;
  }

  function render() {
    const list = document.getElementById('duaList');
    const input = document.getElementById('duaSearchInput');
    const status = document.getElementById('duaStatus');
    const empty = document.getElementById('duaEmpty');
    if (!list || !input || !status || !empty) return;

    const query = normalize(input.value);
    const filtered = duas.filter(item => {
      if (!query) return true;
      return normalize([
        item.title,
        item.arabic_text,
        item.transliteration_text,
        item.meaning_text,
        item.explanation_text
      ].join(' ')).includes(query);
    });

    list.replaceChildren();
    filtered.forEach(item => list.appendChild(card(item)));
    empty.hidden = filtered.length !== 0;
    
    if (window.i18n) {
      status.textContent = query
        ? i18n.t('dua_found', { count: filtered.length })
        : i18n.t('dua_showing', { count: duas.length });
    } else {
      status.textContent = query
        ? `${filtered.length} dua bulundu`
        : `${duas.length} dua gösteriliyor`;
    }
  }

  function setDuas(items) {
    const next = (Array.isArray(items) ? items : [])
      .map(normalizeDua)
      .filter(hasContent)
      .sort((a, b) => a.sort_order - b.sort_order);
    if (next.length) {
      duas = next;
      render();
    }
  }

  function managedDuas(detail) {
    return detail && detail.data && Array.isArray(detail.data.dua)
      ? detail.data.dua : [];
  }

  function bind() {
    const input = document.getElementById('duaSearchInput');
    const clear = document.getElementById('duaSearchClear');
    if (!input || input.dataset.bound === '1') return;
    input.dataset.bound = '1';
    input.addEventListener('input', render);
    clear.addEventListener('click', () => {
      input.value = '';
      input.focus();
      render();
    });
  }

  window.initDuaKosesi = function () {
    bind();
    render();
    if (initialized) return;
    initialized = true;

    fetch(LOCAL_DATA_URL, { cache: 'no-cache' })
      .then(response => {
        if (!response.ok) throw new Error('Yerel dua verisi okunamadı.');
        return response.json();
      })
      .then(setDuas)
      .catch(() => {
        const status = document.getElementById('duaStatus');
        if (status && !duas.length) status.textContent = 'Offline dua verisi bulunamadı.';
      });

    const current = managedDuas(window.KBEM_MANAGED_CONTENT);
    if (current.length) setDuas(current);

    if (window.kbemManagedContentPromise) {
      window.kbemManagedContentPromise.then(detail => {
        const updated = managedDuas(detail);
        if (updated.length) setDuas(updated);
      });
    }
  };

  window.addEventListener('kbem-managed-content-ready', event => {
    const updated = managedDuas(event.detail);
    if (updated.length) setDuas(updated);
  });
})();
