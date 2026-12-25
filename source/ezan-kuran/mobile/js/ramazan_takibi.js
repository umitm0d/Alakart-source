// Ramazan Takibi Modülü
// ne yapıyor: Kullanıcının Ramazan ayı boyunca tuttuğu veya kaza ettiği oruç günlerini kaydeder, grafiksel olarak 30 günü listeler ve istatistik sunar.
// neden böyle: SmartAdmin tarzı widget yapısına sahip, interaktif ve anlık güncellenen bir takip tablosu sağlamak için.

// ne yapıyor: Ramazan günleri verilerini başlatır veya tarayıcı hafızasından yükler.
// neden böyle: Kullanıcının geçmiş oruç kayıtlarını kaybetmeden uygulama açılışında geri getirmek için.
function initRamazanTakibi() {
    const varsayılanYıl = 2026;
    let veri = [];
    
    const kayitliVeri = localStorage.getItem('kbem_yahu_ramazan_takip');
    if (kayitliVeri) {
        try {
            veri = JSON.parse(kayitliVeri);
        } catch (e) {
            veri = [];
        }
    }
    
    // Eğer kayıtlı veri yoksa 30 günü "Boş" olarak dolduralım
    // ne yapıyor: 1'den 30'a kadar olan Ramazan günlerini varsayılan durumlarıyla diziye ekler.
    // neden böyle: Boş şema oluşturup ilk defa kullanan kişiye temiz bir takvim göstermek amacıyla.
    if (veri.length === 0) {
        for (let i = 1; i <= 30; i++) {
            veri.push({ gun: i, durum: 'Bos' }); // Durumlar: 'Bos', 'Tuttum', 'Tutmadim', 'Kaza'
        }
        localStorage.setItem('kbem_yahu_ramazan_takip', JSON.stringify(veri));
    }
    
    cizRamazanTakvimi(veri);
    hesaplaRamazanIstatistik(veri);
}

// ne yapıyor: 30 günlük takvim hücrelerini oluşturup ekrandaki grid alanına yerleştirir.
// neden böyle: Dinamik ve mobil uyumlu bir grid arayüzü sunarak kullanıcının tıklama yoluyla durumu değiştirmesini kolaylaştırmak için.
function cizRamazanTakvimi(veri) {
    const grid = document.getElementById('ramazan_gunler_grid');
    if (!grid) return;
    
    grid.innerHTML = '';
    veri.forEach(item => {
        const kart = document.createElement('div');
        kart.className = `ramazan-gun-kart durum-${item.durum.toLowerCase()}`;
        
        let durumMetni = window.i18n ? i18n.t('rm_status_' + item.durum.toLowerCase()) : 'Boş';
        if (!window.i18n) {
            if (item.durum === 'Tuttum') durumMetni = 'Tuttum';
            if (item.durum === 'Tutmadim') durumMetni = 'Tutmadım';
            if (item.durum === 'Kaza') durumMetni = 'Kaza';
        }
        
        const dayTitle = window.i18n ? i18n.t('rm_day_n', { day: item.gun }) : `Ramazan ${item.gun}. Gün`;
        
        kart.innerHTML = `
            <div class="rg-no">${dayTitle}</div>
            <div class="rg-durum">${durumMetni}</div>
        `;
        
        // Tıklama olayı ile durumu değiştirelim
        // ne yapıyor: Hücreye her tıklandığında durumlar arasında sırayla (Boş -> Tuttum -> Tutmadım -> Kaza -> Boş) geçiş yapar.
        // neden böyle: Kullanıcının ayrı bir modal veya form açmak zorunda kalmadan hızlıca durum güncellemesi yapabilmesi için.
        kart.onclick = () => {
            let yeniDurum = 'Bos';
            if (item.durum === 'Bos') yeniDurum = 'Tuttum';
            else if (item.durum === 'Tuttum') yeniDurum = 'Tutmadim';
            else if (item.durum === 'Tutmadim') yeniDurum = 'Kaza';
            else if (item.durum === 'Kaza') yeniDurum = 'Bos';
            
            item.durum = yeniDurum;
            localStorage.setItem('kbem_yahu_ramazan_takip', JSON.stringify(veri));
            cizRamazanTakvimi(veri);
            hesaplaRamazanIstatistik(veri);
        };
        
        grid.appendChild(kart);
    });
}

// ne yapıyor: Tuttum, Tutmadım ve Kaza durumlarındaki toplam gün sayılarını toplayıp ekrana yansıtır.
// neden böyle: Kullanıcının Ramazan ayındaki genel performansını anlık olarak izleyebilmesi ve istatistikleri görmesi için.
function hesaplaRamazanIstatistik(veri) {
    let tuttumCount = 0;
    let tutmadimCount = 0;
    let kazaCount = 0;
    
    veri.forEach(item => {
        if (item.durum === 'Tuttum') tuttumCount++;
        if (item.durum === 'Tutmadim') tutmadimCount++;
        if (item.durum === 'Kaza') kazaCount++;
    });
    
    const tuttumElement = document.getElementById('rm_stat_tuttum');
    const tutmadimElement = document.getElementById('rm_stat_tutmadim');
    const kazaElement = document.getElementById('rm_stat_kaza');
    
    if (tuttumElement) tuttumElement.textContent = tuttumCount;
    if (tutmadimElement) tutmadimElement.textContent = tutmadimCount;
    if (kazaElement) kazaElement.textContent = kazaCount;
}
