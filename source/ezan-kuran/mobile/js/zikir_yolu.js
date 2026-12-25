// Zikir Yolu ve Zikir Bahçesi
// Yol sıralaması yönetim panelinden gelir; kullanıcı hedef adedini değiştiremez.

const ZIKIR_ARAPCA = [
    'أَسْتَغْفِرُ اللّٰهَ',
    'سُبْحَانَ اللّٰهِ',
    'اَلْحَمْدُ لِلّٰهِ',
    'لَا إِلٰهَ إِلَّا اللّٰهُ',
    'اَللّٰهُ أَكْبَرُ',
    'سُبْحَانَ اللّٰهِ وَبِحَمْدِهِ',
    'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ',
    'سُبْحَانَ اللّٰهِ الْعَظِيمِ',
    'حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَكِيلُ',
    'لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    'اَللّٰهُمَّ صَلِّ عَلٰى سَيِّدِنَا مُحَمَّدٍ وَعَلٰى آلِ سَيِّدِنَا مُحَمَّدٍ'
];

const ZIKIR_ANLAMLARI = [
    'Allah’tan bağışlanma dilerim.',
    'Allah’ı bütün eksikliklerden tenzih ederim.',
    'Hamd ve şükür Allah’a mahsustur.',
    'Allah’tan başka ilâh yoktur.',
    'Allah en büyüktür.',
    'Allah’ı hamdiyle birlikte bütün eksikliklerden tenzih ederim.',
    'Güç ve kuvvet ancak Allah’ın yardımıyladır.',
    'Yüce Allah’ı bütün eksikliklerden tenzih ederim.',
    'Allah bize yeter; O ne güzel vekildir.',
    'Allah’tan başka ilâh yoktur. O tektir, ortağı yoktur.',
    'Allah’ım, Efendimiz Muhammed’e ve O’nun âline salât ve selâm eyle.'
];

const ZIKIR_AGAC_GORSELLERI = [
    'tree-olive-natural-v1.png',
    'tree-cypress-natural-v1.png',
    'tree-palm-natural-v1.png',
    'tree-pine-natural-v1.png',
    'tree-plane-natural-v1.png',
    'tree-pomegranate-natural-v1.png',
    'tree-cedar-natural-v1.png',
    'tree-willow-natural-v1.png',
    'tree-oak-natural-v1.png',
    'tree-acacia-natural-v1.png',
    'tree-judas-natural-v1.png'
];

let ZIKIR_YOLU_VARSAYILAN_NODES = [
    ['Estağfirullah', 100],
    ['Sübhânallah', 200],
    ['Elhamdülillah', 300],
    ['Lâ ilâhe illallâh', 400],
    ['Allâhu Ekber', 500],
    ['Sübhânallâhi ve bi-hamdihî', 600],
    ['Lâ havle velâ kuvvete illâ billâh', 700],
    ['Sübhânallâhil azîm', 800],
    ["Hasbünallâhu ve ni'mel vekîl", 900],
    ['Lâ ilâhe illallâhu vahdehû lâ şerîke leh', 1000],
    ['Salavat-ı Şerife', 1100]
].map((item, index) => ({
    id: index + 1,
    baslik: item[0],
    arapca: ZIKIR_ARAPCA[index],
    anlam: ZIKIR_ANLAMLARI[index],
    hedef: item[1],
    agacGorseli: ZIKIR_AGAC_GORSELLERI[index],
    mevcut: 0,
    toplam: 0,
    agaclar: [0],
    kilitli: index > 0,
    tip: 'zikir'
}));

let zikirYoluVeri = [];
let zyActiveFocusNodeId = null;
let zyGardenGrouped = localStorage.getItem('kbem_zikir_bahce_gruplu') === '1';
let zyGardenDetailNodeId = null;
let zyNightMode = localStorage.getItem('kbem_zikir_yolu_gece_modu') === '1';

function toggleZyNightMode() {
    zyNightMode = !zyNightMode;
    localStorage.setItem('kbem_zikir_yolu_gece_modu', zyNightMode ? '1' : '0');
    uygulaZyNightModeUi();
}

function uygulaZyNightModeUi() {
    const screen = document.getElementById('zikiryoluScreen');
    const overlay = document.getElementById('zikiryolu_focus_overlay');
    if (screen) screen.classList.toggle('zy-night-mode', zyNightMode);
    if (overlay) overlay.classList.toggle('zy-night-mode', zyNightMode);

    const toggleBtns = document.querySelectorAll('.zy-night-toggle-btn');
    toggleBtns.forEach(btn => {
        btn.classList.toggle('is-night', zyNightMode);
        btn.innerHTML = zyNightMode ? '☀️ Gündüz Modu' : '🌙 Gece Modu';
    });
}

function zyEscape(value) {
    const div = document.createElement('div');
    div.textContent = value == null ? '' : String(value);
    return div.innerHTML;
}

function zyNodeTamamlandi(node) {
    return Array.isArray(node.agaclar) && node.agaclar.some(agac => {
        const kayit = zyAgacKaydi(agac, node.hedef);
        return kayit.adet >= kayit.hedef;
    });
}

function zyAktifAgacTamamlandi(node) {
    const aktifAgac = zyAktifAgac(node);
    return aktifAgac.adet >= aktifAgac.hedef;
}

function zyAktifAgacIndex(node) {
    return Math.max(0, (Array.isArray(node.agaclar) ? node.agaclar.length : 1) - 1);
}

function zyAgacKaydi(agac, varsayilanHedef) {
    if (agac && typeof agac === 'object') {
        return {
            adet: Math.max(0, Number(agac.adet) || 0),
            hedef: Math.max(1, Number(agac.hedef) || varsayilanHedef)
        };
    }
    return {
        adet: Math.max(0, Number(agac) || 0),
        hedef: Math.max(1, Number(varsayilanHedef) || 100)
    };
}

function zyAktifAgac(node) {
    const index = zyAktifAgacIndex(node);
    return zyAgacKaydi(node.agaclar[index], node.hedef);
}

function zyAgacToplami(node) {
    return node.agaclar.reduce((sum, agac) => sum + zyAgacKaydi(agac, node.hedef).adet, 0);
}

function zyKaydet() {
    localStorage.setItem('kbem_yahu_zikir_yolu', JSON.stringify(zikirYoluVeri));
}

function uygulaYonetilenZikirler(items) {
    if (!Array.isArray(items) || !items.length) return;
    ZIKIR_YOLU_VARSAYILAN_NODES = items.map((item, index) => ({
        id: Number(item.id),
        baslik: String(item.title || '').trim(),
        arapca: String(item.arabic_text || ZIKIR_ARAPCA[index] || item.title || '').trim(),
        anlam: String(item.meaning_text || ZIKIR_ANLAMLARI[index] || '').trim(),
        hedef: Math.max(1, Number(item.target_count) || 100),
        agacGorseli: ZIKIR_AGAC_GORSELLERI[index % ZIKIR_AGAC_GORSELLERI.length],
        mevcut: 0,
        toplam: 0,
        agaclar: [0],
        kilitli: index > 0,
        tip: 'zikir'
    })).filter(item => item.id > 0 && item.baslik);

    if (document.getElementById('zikiryoluScreen')) initZikirYolu();
}

window.addEventListener('kbem-managed-content-ready', event => {
    uygulaYonetilenZikirler(event.detail && event.detail.data
        ? event.detail.data.zikir : null);
});

(function yukleSenkronOnbellek() {
    try {
        if (window.KBEM_MANAGED_CONTENT && window.KBEM_MANAGED_CONTENT.data && window.KBEM_MANAGED_CONTENT.data.zikir) {
            uygulaYonetilenZikirler(window.KBEM_MANAGED_CONTENT.data.zikir);
            return;
        }
        const cached = JSON.parse(localStorage.getItem('kbem_managed_content_cache_v1') || 'null');
        if (cached && cached.data && Array.isArray(cached.data.zikir) && cached.data.zikir.length) {
            uygulaYonetilenZikirler(cached.data.zikir);
        }
    } catch (_) {}
})();

function zyEskiKaydiAgaclaraCevir(eski, hedef) {
    if (Array.isArray(eski.agaclar) && eski.agaclar.length) {
        return eski.agaclar.map(agac => {
            const kayit = zyAgacKaydi(agac, hedef);
            return {
                adet: Math.min(kayit.hedef, kayit.adet),
                hedef: kayit.hedef
            };
        });
    }

    let kalan = Math.max(Number(eski.toplam) || 0, Number(eski.mevcut) || 0);
    if (kalan <= 0) return [0];
    const agaclar = [];
    while (kalan >= hedef) {
        agaclar.push({ adet: hedef, hedef });
        kalan -= hedef;
    }
    if (kalan > 0) agaclar.push({ adet: kalan, hedef });
    return agaclar.length ? agaclar : [{ adet: 0, hedef }];
}

function onAsamaliZikirYolu(kayitli) {
    const onceki = Array.isArray(kayitli) ? kayitli : [];
    const sonuc = ZIKIR_YOLU_VARSAYILAN_NODES.map((varsayilan, index) => {
        const eski = onceki.find(node => Number(node.id) === Number(varsayilan.id)) || {};
        const agaclar = zyEskiKaydiAgaclaraCevir(eski, varsayilan.hedef);
        return {
            ...varsayilan,
            agaclar,
            mevcut: zyAgacKaydi(agaclar[agaclar.length - 1], varsayilan.hedef).adet,
            toplam: agaclar.reduce((sum, agac) => sum + zyAgacKaydi(agac, varsayilan.hedef).adet, 0),
            kilitli: index > 0
        };
    });

    onceki.forEach(eskiNode => {
        if (!eskiNode || !eskiNode.id) return;
        const varMi = sonuc.some(n => Number(n.id) === Number(eskiNode.id));
        if (!varMi) {
            const hedef = Math.max(1, Number(eskiNode.hedef) || 100);
            const agaclar = zyEskiKaydiAgaclaraCevir(eskiNode, hedef);
            sonuc.push({
                ...eskiNode,
                id: Number(eskiNode.id),
                hedef,
                agaclar,
                mevcut: zyAgacKaydi(agaclar[agaclar.length - 1], hedef).adet,
                toplam: agaclar.reduce((sum, agac) => sum + zyAgacKaydi(agac, hedef).adet, 0),
                kilitli: true
            });
        }
    });

    sonuc.sort((a, b) => Number(a.id) - Number(b.id));

    sonuc.forEach((node, index) => {
        node.kilitli = index > 0 && !zyNodeTamamlandi(sonuc[index - 1]);
    });
    return sonuc;
}

function initZikirYolu() {
    let kayitli = [];
    try {
        kayitli = JSON.parse(localStorage.getItem('kbem_yahu_zikir_yolu') || '[]');
    } catch (error) {}
    zikirYoluVeri = onAsamaliZikirYolu(kayitli);
    zyKaydet();
    uygulaZyNightModeUi();
    cizZikirYolu();
    cizZikirBahcesi();
    guncelleZikirYoluIstatistik();
    window.removeEventListener('resize', drawZigzagPath);
    window.addEventListener('resize', drawZigzagPath);
}

function zikirYoluIlerlemeOrani() {
    if (!zikirYoluVeri.length) return 0;
    let toplam = 0;
    zikirYoluVeri.forEach(node => {
        if (!node.kilitli) {
            const aktifAgac = zyAktifAgac(node);
            toplam += Math.min(1, aktifAgac.adet / aktifAgac.hedef);
        } else if (zyNodeTamamlandi(node)) {
            toplam += 1;
        }
    });
    return Math.min(1, toplam / zikirYoluVeri.length);
}

function zikirYoluManzaraHtml() {
    return `
        <div class="zy-route-intro">
            <span class="zy-route-compass">✦</span>
            <div><strong>Nur Rotası</strong><small>${zikirYoluVeri.length} durak • Her zikir bir adım</small></div>
            <button type="button" class="zy-night-toggle-btn ${zyNightMode ? 'is-night' : ''}" onclick="toggleZyNightMode()">
                ${zyNightMode ? '☀️ Gündüz Modu' : '🌙 Gece Modu'}
            </button>
        </div>`;
}

function cizZikirYolu() {
    const container = document.getElementById('zikiryolu_harita_container');
    if (!container) return;
    container.innerHTML = zikirYoluManzaraHtml();

    const aktif = zikirYoluVeri.find(node => !node.kilitli && !zyAktifAgacTamamlandi(node));
    zikirYoluVeri.forEach((node, index) => {
        const wrapper = document.createElement('div');
        const aktifAgac = zyAktifAgac(node);
        const aktifAgacTamam = aktifAgac.adet >= aktifAgac.hedef;
        const tamamlandi = aktifAgacTamam;
        const burada = !!aktif && aktif.id === node.id;
        const yuzde = Math.min(100, Math.round((aktifAgac.adet / aktifAgac.hedef) * 100));
        wrapper.className = `zy-dugum-wrapper zy-pos-${index % 2} ${burada ? 'zy-current-stop' : ''}`;
        wrapper.innerHTML = `
            ${burada ? '<div class="zy-you-are-here"><span></span>Buradasın</div>' : ''}
            <button type="button" class="zy-dugum-kart ${node.kilitli ? 'zy-kilitli' : 'zy-aktif'} ${tamamlandi ? 'zy-tamamlandi' : ''}"
                    onclick="openZyFocus(${node.id})" ${node.kilitli ? 'aria-disabled="true"' : ''}>
                <span class="zy-stage-number">${index + 1}</span>
                <span class="zy-dugum-turkish">${zyEscape(node.baslik)}</span>
                <span class="zy-dugum-progress"><i style="width:${yuzde}%"></i></span>
                <small>${aktifAgac.adet} / ${aktifAgac.hedef}</small>
            </button>
            ${aktifAgacTamam ? `
                <button type="button" class="zy-plant-again" onclick="yeniFidanDik(${node.id}, event)">
                    <span>＋</span> Yeni fidan dik
                </button>` : ''}`;
        container.appendChild(wrapper);
    });

    const tumuTamam = zikirYoluVeri.length > 0 && zikirYoluVeri.every(zyAktifAgacTamamlandi);
    const hedef = document.createElement('div');
    hedef.className = `zy-destination ${tumuTamam ? 'zy-destination-reached' : ''}`;
    hedef.innerHTML = `
        <div class="zy-gate-aura" aria-hidden="true"></div>
        <img class="zy-gate-image" src="assets/zikir/zikir-huzur-gate-v1.png" alt="">
        <strong>Huzur Bahçesi</strong>
        <span>${tumuTamam ? 'Bütün durakları tamamladın! Tebrikler.' : 'Bütün durakları tamamlayınca ulaşılır'}</span>
        <small>%${Math.round(zikirYoluIlerlemeOrani() * 100)} tamamlandı</small>
        ${tumuTamam ? `
            <button type="button" class="zy-plant-again" style="margin-top:10px;background:#10b981;color:#fff;" onclick="yeniTurBaslat(event)">
                🔄 Yeni Tur Başlat
            </button>` : ''}`;
    container.appendChild(hedef);
    setTimeout(drawZigzagPath, 120);
}

function drawZigzagPath() {
    const container = document.getElementById('zikiryolu_harita_container');
    if (!container) return;
    container.querySelector('.zy-path-svg')?.remove();
    const karts = container.querySelectorAll('.zy-dugum-kart');
    if (karts.length < 2) return;
    const containerRect = container.getBoundingClientRect();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'zy-path-svg');
    let pathD = '';
    karts.forEach((kart, index) => {
        const rect = kart.getBoundingClientRect();
        const x = rect.left - containerRect.left + rect.width / 2;
        const y = rect.top - containerRect.top + rect.height / 2;
        if (index === 0) {
            pathD = `M ${x} ${y}`;
            return;
        }
        const onceki = karts[index - 1].getBoundingClientRect();
        const oncekiX = onceki.left - containerRect.left + onceki.width / 2;
        const oncekiY = onceki.top - containerRect.top + onceki.height / 2;
        const ortaY = (oncekiY + y) / 2;
        pathD += ` C ${oncekiX} ${ortaY}, ${x} ${ortaY}, ${x} ${y}`;
    });
    const yol = sinif => {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('class', sinif);
        path.setAttribute('d', pathD);
        return path;
    };
    const golge = yol('zy-road-shadow');
    const taban = yol('zy-road-base');
    const ilerleme = yol('zy-road-progress');
    const adimlar = yol('zy-road-steps');
    svg.append(golge, taban, ilerleme, adimlar);
    container.appendChild(svg);
    requestAnimationFrame(() => {
        try {
            const uzunluk = ilerleme.getTotalLength();
            ilerleme.style.strokeDasharray = `${uzunluk}`;
            ilerleme.style.strokeDashoffset = `${uzunluk * (1 - zikirYoluIlerlemeOrani())}`;
        } catch (error) {}
    });
}

function openZyFocus(id) {
    const node = zikirYoluVeri.find(item => Number(item.id) === Number(id));
    if (!node) return;
    if (node.kilitli) {
        alert('Bu zikir durağı henüz kilitli. Lütfen önceki durağı tamamlayın.');
        return;
    }
    zyActiveFocusNodeId = Number(id);
    const aktifAgac = zyAktifAgac(node);
    
    const targetTextEl = document.getElementById('zy_focus_target_text');
    if (targetTextEl) targetTextEl.textContent = node.baslik;

    const arabicEl = document.getElementById('zy_focus_arabic');
    if (arabicEl) arabicEl.textContent = node.arapca || '';

    const meaningEl = document.getElementById('zy_focus_meaning');
    if (meaningEl) meaningEl.textContent = node.anlam || 'Anlam bilgisi henüz eklenmedi.';

    const countEl = document.getElementById('zy_focus_count');
    if (countEl) countEl.textContent = aktifAgac.adet;

    const hedefEl = document.getElementById('zy_focus_hedef');
    if (hedefEl) {
        hedefEl.textContent =
            aktifAgac.adet >= aktifAgac.hedef ? 'Ağaç tamamlandı • Yeni fidan dikebilirsin' : `Hedef: ${aktifAgac.hedef}`;
    }

    zyFocusIlerlemeGuncelle(aktifAgac);
    const overlay = document.getElementById('zikiryolu_focus_overlay');
    if (overlay) overlay.style.display = 'flex';
    if (navigator.vibrate) navigator.vibrate(80);
}

function kapatZyFocus() {
    const overlay = document.getElementById('zikiryolu_focus_overlay');
    if (overlay) overlay.style.display = 'none';
    zyActiveFocusNodeId = null;
    cizZikirYolu();
    cizZikirBahcesi();
    guncelleZikirYoluIstatistik();
}

function zyFocusTikla(event) {
    if (event && event.target.closest('.zy-focus-close')) return;
    const node = zikirYoluVeri.find(item => Number(item.id) === Number(zyActiveFocusNodeId));
    if (!node) return;

    let agacIndex = zyAktifAgacIndex(node);
    let aktifAgac = zyAktifAgac(node);
    
    if (aktifAgac.adet >= aktifAgac.hedef) {
        yeniFidanDik(node.id);
        agacIndex = zyAktifAgacIndex(node);
        aktifAgac = zyAktifAgac(node);
    }

    aktifAgac.adet = Math.min(aktifAgac.hedef, aktifAgac.adet + 1);
    node.agaclar[agacIndex] = aktifAgac;
    node.mevcut = aktifAgac.adet;
    node.toplam = zyAgacToplami(node);

    const countEl = document.getElementById('zy_focus_count');
    if (countEl) countEl.textContent = node.mevcut;

    zyFocusIlerlemeGuncelle(aktifAgac);

    const bugunAdet = getZikirBugun();
    const toplamAdet = parseInt(localStorage.getItem('kbem_zikir_toplam'), 10) || 0;
    localStorage.setItem('kbem_zikir_bugun', String(bugunAdet + 1));
    localStorage.setItem('kbem_zikir_toplam', String(toplamAdet + 1));

    if (navigator.vibrate) {
        navigator.vibrate(node.mevcut % 33 === 0 ? [100, 50, 100] : 40);
    }
    if (aktifAgac.adet >= aktifAgac.hedef) {
        kilitAcSonrakiNode(node.id);
        const hedefEl = document.getElementById('zy_focus_hedef');
        if (hedefEl) hedefEl.textContent = 'Ağaç tamamlandı • Yeni fidan dikebilirsin';
        zyKaydet();
        if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 300]);
        gosterZyTamamlandi(node);
        return;
    }
    zyKaydet();
    cizZikirBahcesi();
}

function getZikirBugun() {
    const simdi = new Date();
    const bugunTarih = `${simdi.getFullYear()}-${String(simdi.getMonth()+1).padStart(2,'0')}-${String(simdi.getDate()).padStart(2,'0')}`;
    const kayitliTarih = localStorage.getItem('kbem_zikir_bugun_tarih');
    if (kayitliTarih !== bugunTarih) {
        localStorage.setItem('kbem_zikir_bugun_tarih', bugunTarih);
        localStorage.setItem('kbem_zikir_bugun', '0');
        return 0;
    }
    return parseInt(localStorage.getItem('kbem_zikir_bugun'), 10) || 0;
}

function zyFocusIlerlemeGuncelle(agac) {
    const circle = document.querySelector('.zy-focus-circle');
    const yuzde = Math.min(100, Math.round((agac.adet / agac.hedef) * 100));
    if (circle) circle.style.setProperty('--zy-focus-progress', `${yuzde * 3.6}deg`);
}

function kilitAcSonrakiNode(mevcutId) {
    const index = zikirYoluVeri.findIndex(node => Number(node.id) === Number(mevcutId));
    if (index >= 0 && index + 1 < zikirYoluVeri.length) {
        zikirYoluVeri[index + 1].kilitli = false;
    }
}

function yeniFidanDik(id, event) {
    event?.stopPropagation();
    const node = zikirYoluVeri.find(item => Number(item.id) === Number(id));
    if (!node) return;
    const aktifAgac = zyAktifAgac(node);
    if (aktifAgac.adet < aktifAgac.hedef) return;
    const yeniHedef = Math.max(1, Number(node.hedef) || 100) + (node.agaclar.length * 100);
    node.agaclar.push({ adet: 0, hedef: yeniHedef });
    node.mevcut = 0;
    node.toplam = zyAgacToplami(node);
    zikirYoluVeri.forEach((item, index) => {
        item.kilitli = index > 0 && !zyNodeTamamlandi(zikirYoluVeri[index - 1]);
    });
    zyKaydet();
    uygulaZyNightModeUi();
    cizZikirYolu();
    cizZikirBahcesi();
    openZyFocus(id);
}

function guncelleZikirYoluIstatistik() {
    const bugunEl = document.getElementById('zy_stat_bugun');
    const toplamEl = document.getElementById('zy_stat_toplam');
    const bugunAdet = getZikirBugun();
    let toplamAdet = parseInt(localStorage.getItem('kbem_zikir_toplam'), 10) || 0;
    const nodeToplami = Array.isArray(zikirYoluVeri) ? zikirYoluVeri.reduce((sum, n) => sum + zyAgacToplami(n), 0) : 0;
    toplamAdet = Math.max(toplamAdet, nodeToplami);
    localStorage.setItem('kbem_zikir_toplam', String(toplamAdet));
    if (bugunEl) bugunEl.textContent = String(bugunAdet);
    if (toplamEl) toplamEl.textContent = String(toplamAdet);
}

function gosterZyTamamlandi(node) {
    const modal = document.getElementById('zy_completion_modal');
    const zikir = document.getElementById('zy_completion_zikir');
    if (!modal) return;
    if (zikir) zikir.textContent = `"${node.baslik}"`;
    modal.style.display = 'grid';
    requestAnimationFrame(() => modal.classList.add('is-visible'));
}

function kapatZyTamamlandi(bahceyiAc) {
    const modal = document.getElementById('zy_completion_modal');
    if (modal) {
        modal.classList.remove('is-visible');
        modal.style.display = 'none';
    }
    kapatZyFocus();
    if (bahceyiAc) {
        const panel = document.getElementById('zy_garden_panel');
        if (panel) {
            panel.hidden = false;
            document.getElementById('zy_garden_arrow')?.classList.add('is-open');
            cizZikirBahcesi();
            setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80);
        }
    }
}

function toggleZikirBahcesi() {
    const panel = document.getElementById('zy_garden_panel');
    const arrow = document.getElementById('zy_garden_arrow');
    if (!panel) return;
    panel.hidden = !panel.hidden;
    arrow?.classList.toggle('is-open', !panel.hidden);
    if (!panel.hidden) cizZikirBahcesi();
}

function zyBahceAgaclari() {
    const kayitlar = [];
    zikirYoluVeri.forEach((node, nodeIndex) => {
        node.agaclar.forEach((agac, agacIndex) => {
            const kayit = zyAgacKaydi(agac, node.hedef);
            if (kayit.adet <= 0 && agacIndex === 0) return;
            kayitlar.push({ node, nodeIndex, agacIndex, adet: kayit.adet, hedef: kayit.hedef });
        });
    });
    return kayitlar;
}

function toggleZikirBahcesiGruplu() {
    zyGardenGrouped = !zyGardenGrouped;
    zyGardenDetailNodeId = null;
    localStorage.setItem('kbem_zikir_bahce_gruplu', zyGardenGrouped ? '1' : '0');
    cizZikirBahcesi();
}

function zikirBahcesiGrupAc(nodeId) {
    if (!zyGardenGrouped) return;
    zyGardenDetailNodeId = Number(nodeId);
    cizZikirBahcesi();
}

function zikirBahcesiGruplaraDon() {
    zyGardenDetailNodeId = null;
    cizZikirBahcesi();
}

function cizZikirBahcesi() {
    const land = document.getElementById('zy_garden_land');
    const count = document.getElementById('zy_garden_tree_count');
    const modeButton = document.getElementById('zy_garden_group_toggle');
    const detailBar = document.getElementById('zy_garden_detail_bar');
    if (!land) return;
    const agaclar = zyBahceAgaclari();
    if (count) count.textContent = `${agaclar.length} ağaç`;
    if (modeButton) {
        modeButton.classList.toggle('is-active', zyGardenGrouped);
        modeButton.setAttribute('aria-pressed', zyGardenGrouped ? 'true' : 'false');
        modeButton.querySelector('span').textContent = zyGardenGrouped ? 'Gruplu görünüm açık' : 'Gruplu görünüm';
    }
    if (detailBar) detailBar.hidden = !zyGardenDetailNodeId;
    if (!agaclar.length) {
        land.innerHTML = `
            <div class="zy-garden-empty">
                <span>◌</span>
                <strong>Bahçen ilk fidanını bekliyor</strong>
                <small>Zikre başladığında ilk fidanın burada görünecek.</small>
            </div>`;
        return;
    }

    if (zyGardenGrouped && !zyGardenDetailNodeId) {
        const gruplar = zikirYoluVeri.map((node, nodeIndex) => ({
            node,
            nodeIndex,
            agaclar: agaclar.filter(kayit => Number(kayit.node.id) === Number(node.id))
        })).filter(grup => grup.agaclar.length);
        land.innerHTML = gruplar.map(({ node, nodeIndex, agaclar: grupAgaclari }) => {
            const temsilci = grupAgaclari[grupAgaclari.length - 1];
            const seviye = Math.max(1, Math.min(10, Math.ceil((temsilci.adet / temsilci.hedef) * 10)));
            return `
                <button type="button" class="zy-tree-plot zy-tree-group zy-tree-slot-${nodeIndex % 5}"
                        onclick="zikirBahcesiGrupAc(${node.id})">
                    <div class="zy-real-tree zy-growth-${seviye}">
                        <img src="assets/zikir/${zyEscape(node.agacGorseli)}" alt="${zyEscape(node.baslik)} ağaç grubu">
                        <i class="zy-real-tree-shadow" aria-hidden="true"></i>
                    </div>
                    <span class="zy-tree-caption">
                        <strong>${zyEscape(node.baslik)}</strong>
                        <small>${grupAgaclari.length} ağaç • Görmek için dokun</small>
                    </span>
                </button>`;
        }).join('');
        return;
    }

    const gorunenAgaclar = zyGardenDetailNodeId
        ? agaclar.filter(kayit => Number(kayit.node.id) === Number(zyGardenDetailNodeId))
        : agaclar;
    const detayNode = zikirYoluVeri.find(node => Number(node.id) === Number(zyGardenDetailNodeId));
    const detailTitle = document.getElementById('zy_garden_detail_title');
    if (detailTitle && detayNode) detailTitle.textContent = `${detayNode.baslik} Bahçesi`;

    land.innerHTML = gorunenAgaclar.map(({ node, nodeIndex, agacIndex, adet, hedef }) => {
        const seviye = Math.max(1, Math.min(10, Math.ceil((adet / hedef) * 10)));
        const tamam = adet >= hedef;
        return `
            <article class="zy-tree-plot zy-tree-slot-${(nodeIndex + agacIndex) % 5}">
                <div class="zy-real-tree zy-growth-${seviye} ${tamam ? 'is-mature' : ''}">
                    <img src="assets/zikir/${zyEscape(node.agacGorseli)}" alt="${zyEscape(node.baslik)} ağacı">
                    <i class="zy-real-tree-shadow" aria-hidden="true"></i>
                </div>
                <span class="zy-tree-caption">
                    <strong>${zyEscape(node.baslik)}${agacIndex ? ` • ${agacIndex + 1}` : ''}</strong>
                    <small>${adet} / ${hedef} zikir</small>
                </span>
            </article>`;
    }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('zikiryoluScreen')) initZikirYolu();
});

function yeniTurBaslat(event) {
    event?.stopPropagation();
    if (!confirm('Tüm durakları başarıyla tamamladınız! Nur Rotasında yeni bir tura başlamak istiyor musunuz?\nYetiştirdiğiniz tüm ağaçlar Zikir Bahçenizde korunacaktır.')) return;
    zikirYoluVeri.forEach((node, index) => {
        const sonAgac = zyAktifAgac(node);
        if (sonAgac.adet >= sonAgac.hedef) {
            const yeniHedef = Math.max(1, Number(node.hedef) || 100);
            node.agaclar.push({ adet: 0, hedef: yeniHedef });
        }
        node.mevcut = zyAktifAgac(node).adet;
        node.toplam = zyAgacToplami(node);
        node.kilitli = index > 0;
    });
    zyKaydet();
    uygulaZyNightModeUi();
    cizZikirYolu();
    cizZikirBahcesi();
}
