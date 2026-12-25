// Zekat Hesapla Modülü
// ne yapıyor: Kullanıcının girdiği nakit, döviz ve altın miktarlarını güncel kurlar üzerinden hesaplayıp zekat durumunu gösterir.
// neden böyle: SmartAdmin ve Signature UI standartlarına uygun, dinamik ve modern bir hesap makinesi sunmak için bu yapı seçilmiştir.

const ZEKAT_KUR = {
    USD: 46.94,
    EUR: 53.62,
    GBP: 62.89,
    GRAM_ALTIN: 6193.58,
    CEYREK_ALTIN: 9887.48,
    YARIM_ALTIN: 19713.17,
    TAM_ALTIN: 39549.93
};

const ZEKAT_NISAP_GRAM = 80.18;
const ZEKAT_NISAP_TL = ZEKAT_NISAP_GRAM * ZEKAT_KUR.GRAM_ALTIN; // 496,601.24 TL

// ne yapıyor: Zekat hesaplama formundaki verileri okur, hesaplar ve sonucu ekrana basar.
// neden böyle: Kullanıcı her veri girdiğinde anlık (reactive) olarak hesaplamayı güncelleyip akıcı bir deneyim sağlamak amacıyla.
function hesaplaZekat() {
    // Giriş alanlarından verileri güvenli şekilde çekelim
    const tl = parseFloat(document.getElementById('zk_tl').value) || 0;
    const usd = parseFloat(document.getElementById('zk_usd').value) || 0;
    const eur = parseFloat(document.getElementById('zk_eur').value) || 0;
    const gbp = parseFloat(document.getElementById('zk_gbp').value) || 0;
    
    const gramAltin = parseFloat(document.getElementById('zk_gram_altin').value) || 0;
    const ceyrekAltin = parseFloat(document.getElementById('zk_ceyrek_altin').value) || 0;
    const yarimAltin = parseFloat(document.getElementById('zk_yarim_altin').value) || 0;
    const tamAltin = parseFloat(document.getElementById('zk_tam_altin').value) || 0;
    
    // Toplam TL tutarını hesaplayalım
    // ne yapıyor: Farklı varlık tiplerini önceden tanımlanmış kurlar üzerinden Türk Lirası'na çevirip toplar.
    // neden böyle: Zekat nisap kontrolünün tek bir ortak para birimi (TL) üzerinden yapılması gerektiği için.
    const toplamTL = tl +
        (usd * ZEKAT_KUR.USD) +
        (eur * ZEKAT_KUR.EUR) +
        (gbp * ZEKAT_KUR.GBP) +
        (gramAltin * ZEKAT_KUR.GRAM_ALTIN) +
        (ceyrekAltin * ZEKAT_KUR.CEYREK_ALTIN) +
        (yarimAltin * ZEKAT_KUR.YARIM_ALTIN) +
        (tamAltin * ZEKAT_KUR.TAM_ALTIN);
        
    const sonucAlani = document.getElementById('zk_sonuc_paneli');
    const toplamGosterge = document.getElementById('zk_toplam_varlik');
    const zekatGosterge = document.getElementById('zk_zekat_miktari');
    
    toplamGosterge.textContent = formatlaPara(toplamTL) + ' TL';
    
    // Nisap miktarı kontrolü
    // ne yapıyor: Toplam varlığın 80.18 gram altın değerini (nisap sınırını) aşıp aşmadığını kontrol eder.
    // neden böyle: Dinimize göre zekat mükellefi olmak için varlığın nisap sınırının üzerinde olması gerektiği için.
    if (toplamTL >= ZEKAT_NISAP_TL) {
        const zekatMiktari = toplamTL * 0.025; // %2.5 (1/40)
        const tZakat = window.i18n ? i18n.t('zk_your_zakat') : 'Zekat Miktarınız:';
        zekatGosterge.innerHTML = `<strong>${tZakat}</strong> <span style="color:#10b981; font-size:1.4rem;">${formatlaPara(zekatMiktari)} TL</span>`;
        sonucAlani.className = "zk-result-card active-zekat";
    } else {
        const tBelow = window.i18n ? i18n.t('zk_below_nisap') : 'Varlığınız Nisap Miktarının Altındadır. Zekat Düşmemektedir.';
        const tReq = window.i18n ? i18n.t('zk_required_nisap', { amount: formatlaPara(ZEKAT_NISAP_TL) }) : `Gereken Nisap: ${formatlaPara(ZEKAT_NISAP_TL)} TL`;
        zekatGosterge.innerHTML = `${tBelow}<br><small>${tReq}</small>`;
        sonucAlani.className = "zk-result-card passive-zekat";
    }
    
    // Verileri kaydedelim
    kaydetZekatVerileri({tl, usd, eur, gbp, gramAltin, ceyrekAltin, yarimAltin, tamAltin});
}

// ne yapıyor: Sayıyı TL para formatına dönüştürür (binlik ayraçlı).
// neden böyle: Kullanıcının hesaplanan büyük sayıları rahat okuyabilmesi için standardizasyon sağlar.
function formatlaPara(sayi) {
    return sayi.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ne yapıyor: Form girdilerini tarayıcı hafızasına kaydeder.
// neden böyle: Kullanıcı uygulamayı kapatıp açtığında girdiği değerlerin silinmeyerek formda kalması için.
function kaydetZekatVerileri(data) {
    localStorage.setItem('kbem_yahu_zekat', JSON.stringify(data));
}

// ne yapıyor: Kaydedilmiş form girdilerini yükler ve formu doldurur.
// neden böyle: Sayfa yüklendiğinde eski hesaplama geçmişini ekranda hazır göstermek için.
function yukleZekatVerileri() {
    const dataRaw = localStorage.getItem('kbem_yahu_zekat');
    if (dataRaw) {
        try {
            const data = JSON.parse(dataRaw);
            document.getElementById('zk_tl').value = data.tl || '';
            document.getElementById('zk_usd').value = data.usd || '';
            document.getElementById('zk_eur').value = data.eur || '';
            document.getElementById('zk_gbp').value = data.gbp || '';
            document.getElementById('zk_gram_altin').value = data.gramAltin || '';
            document.getElementById('zk_ceyrek_altin').value = data.ceyrekAltin || '';
            document.getElementById('zk_yarim_altin').value = data.yarimAltin || '';
            document.getElementById('zk_tam_altin').value = data.tamAltin || '';
            hesaplaZekat();
        } catch (e) {
            console.error("Zekat verisi yuklenemedi", e);
        }
    }
}
