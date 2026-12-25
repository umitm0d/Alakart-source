// Yönetim panelinden yayınlanan Zikir Yolu ve oyun içeriklerini tek seferde yükler.
// Ağ yoksa son başarılı içerik kullanılır; o da yoksa modüllerin gömülü içeriği kalır.
(function () {
    'use strict';

    const CACHE_KEY = 'kbem_managed_content_cache_v1';
    const endpoint = location.protocol === 'file:'
        ? 'https://yahu.kbemyazilim.com.tr/api/managed_content.php'
        : '../api/managed_content.php';

    function readCache() {
        try {
            const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
            return parsed && parsed.data ? parsed : null;
        } catch (_) {
            return null;
        }
    }

    function publish(payload, source) {
        if (!payload || !payload.data) return null;
        const detail = {
            data: payload.data,
            version: payload.version || '',
            source: source
        };
        window.KBEM_MANAGED_CONTENT = detail;
        window.dispatchEvent(new CustomEvent('kbem-managed-content-ready', { detail }));
        return detail;
    }

    window.kbemManagedContentPromise = fetch(endpoint, {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        cache: 'no-cache'
    })
        .then(response => {
            if (!response.ok) throw new Error('İçerik sunucusu yanıt vermedi.');
            return response.json();
        })
        .then(payload => {
            if (!payload || payload.ok !== true || !payload.data) {
                throw new Error('İçerik yanıtı geçersiz.');
            }
            localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
            return publish(payload, 'network');
        })
        .catch(() => publish(readCache(), 'cache'));
})();

