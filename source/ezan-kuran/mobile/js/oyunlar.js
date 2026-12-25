// Oyunlar Modülü (Kelime Oyunu ve Tek Kişilik Doğru/Yanlış)
// ne yapıyor: Kelime tahmin ve bilgi yarışması mantıklarını yönetir.
// neden böyle: Kullanıcının dini bilgilerini sıkılmadan ve tekrarsız sorularla test edebilmesi için.

// ==========================================
// 1. KELİME OYUNU
// ==========================================
let ISLAMI_KELIMELER = [
    { ipucu: 'İslamın 5 şartından biri, günde 5 vakit kılınır', kelime: 'NAMAZ' },
    { ipucu: 'Ramazan ayında yapılan nefis terbiyesi ve ibadet', kelime: 'ORUÇ' },
    { ipucu: 'Varlıklı Müslümanların yılda bir kez verdiği arınma yardımı', kelime: 'ZEKAT' },
    { ipucu: 'Mekke\'deki Kabe\'yi ziyaret ederek yapılan farz ibadet', kelime: 'HAC' },
    { ipucu: 'Yüce yaratıcının gönderdiği kutsal mesajların bütünü', kelime: 'VAHİY' },
    { ipucu: 'Allah\'ın birliğini ve Peygamber Efendimiz\'in elçiliğini ikrar etmek', kelime: 'ŞEHADET' },
    { ipucu: 'İslam dininin kutsal rehber kitabı', kelime: 'KURAN' },
    { ipucu: 'Müslümanların namaz kılarken yöneldiği kutsal ev', kelime: 'KABE' },
    { ipucu: 'Namaz vaktinin girdiğini bildiren kutsal çağrı', kelime: 'EZAN' },
    { ipucu: 'Ezan okuyan görevli kişi', kelime: 'MÜEZZİN' },
    { ipucu: 'Namaz kıldırırken cemaatin önüne geçen önder', kelime: 'İMAM' },
    { ipucu: 'Allah\'ın elçisi, habercisi olan kutsal zat', kelime: 'PEYGAMBER' },
    { ipucu: 'Peygamber Efendimiz\'in sözleri, işleri ve onayları', kelime: 'HADİS' },
    { ipucu: 'İbadet etmek amacıyla toplanılan kutsal mekan', kelime: 'CAMİ' },
    { ipucu: 'Zekat verilebilmesi için gereken zenginlik ölçüsü sınırı', kelime: 'NİSAP' },
    { ipucu: 'Namaz kılmak için temizlenmek amacıyla alınan abdest türü', kelime: 'BOYABDESTİ' },
    { ipucu: 'Namazda Kabe yönüne doğru yönelmek', kelime: 'KIBLE' },
    { ipucu: 'Farz olmamakla birlikte yapılması sevap olan ibadetler', kelime: 'NAFİLE' },
    { ipucu: 'Kutsal gecelerden biri, Kur\'an\'ın indirilmeye başlandığı gece', kelime: 'KADİR' },
    { ipucu: 'Sabah namazından önce yenen sahur yemeği vakti', kelime: 'SAHUR' },
    { ipucu: 'Akşam namazı vaktiyle birlikte oruç açma anı', kelime: 'İFTAR' },
    { ipucu: 'Allah\'ın güzel isimlerine genel olarak verilen ad', kelime: 'ESMAÜLHÜSNA' },
    { ipucu: 'Yalan, gıybet gibi günahlardan dili ve kalbi korumak', kelime: 'TAKVA' },
    { ipucu: 'Allah\'ı anmak, hatırlamak ve dille zikretmek', kelime: 'ZİKİR' },
    { ipucu: 'Müslümanların Mekke\'den Medine\'ye yaptığı kutsal göç', kelime: 'HİCRET' },
    { ipucu: 'İslam dininin inanç esaslarına verilen ad', kelime: 'AKİDE' },
    { ipucu: 'Yüce Allah’ın her şeyi önceden bilmesi ve planlaması', kelime: 'KADER' },
    { ipucu: 'Kaderde belirlenmiş olan olayların gerçekleşme anı', kelime: 'KAZA' },
    { ipucu: 'İlk yaratılan insan ve ilk peygamber', kelime: 'ADEM' },
    { ipucu: 'Peygamber Efendimiz’in doğduğu kutlu gece ve mevlid', kelime: 'MEVLİD' },
    { ipucu: 'Cennetteki en büyük ve en meşhur nehir/havuz', kelime: 'KEVSER' },
    { ipucu: 'Namazın her bir rekatında ayakta durma farzı', kelime: 'KIYAM' },
    { ipucu: 'Namazda ayakta dururken Kur\'an okumak', kelime: 'KIRAAT' },
    { ipucu: 'Namazda elleri dizlere koyarak eğilmek', kelime: 'RUKÜ' },
    { ipucu: 'Namazda alnı ve burnu yere koyarak secde etmek', kelime: 'SECDE' },
    { ipucu: 'Namazın sonundaki oturuş farzı', kelime: 'KADEİAHİRE' },
    { ipucu: 'Zekat verilecek kişilerden biri, yolda kalmış yolcu', kelime: 'YOLCU' },
    { ipucu: 'Peygamber Efendimiz’in hicret arkadaşı ve ilk halife', kelime: 'EBUBEKİR' },
    { ipucu: 'Adaleti ile bilinen ikinci İslam halifesi', kelime: 'ÖMER' },
    { ipucu: 'Kur\'an-ı Kerim\'i kitap haline getiren üçüncü halife', kelime: 'OSMAN' },
    { ipucu: 'İlim kapısı olarak anılan dördüncü halife', kelime: 'ALİ' },
    { ipucu: 'Namazdan önce abdest alırken ağza su vermeye ne denir?', kelime: 'MAZMAZA' },
    { ipucu: 'Namazdan önce abdest alırken burna su vermeye ne denir?', kelime: 'İSTİNŞAK' },
    { ipucu: 'Başkasının gıyabında konuşmak, İslam\'da haram kılınan gıybet', kelime: 'GIYBET' },
    { ipucu: 'Kötü zanda bulunmak, suizan', kelime: 'SUİZAN' },
    { ipucu: 'İyi ve güzel zanda bulunmak, hüsnüzan', kelime: 'HÜSNÜZAN' },
    { ipucu: 'Peygamber Efendimiz’in süt annesinin adı', kelime: 'HALİME' },
    { ipucu: 'Peygamber Efendimiz’in annesinin adı', kelime: 'AMİNE' },
    { ipucu: 'Peygamber Efendimiz’in babasının adı', kelime: 'ABDULLAH' },
    { ipucu: 'Peygamber Efendimiz’in dedesinin adı', kelime: 'ABDULMUTTALİB' }
];

// Tekrarsız karıştırma için havuzlar
let dySoruHavuzu = [];
let koKelimeHavuzu = [];

// ne yapıyor: Gönderilen diziyi rastgele karıştırarak yeni bir kopya döndürür.
// neden böyle: Soruların veya kelimelerin sırasının her oyunda farklı ve öngörülemez olmasını sağlamak için.
function karistirDizi(array) {
    let arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

let aktifKelimeIndex = 0;
let tahminHakki = 5;
let koKazanilanPuan = 0;

function uygulaYonetilenOyunIcerikleri(data) {
    if (!data) return;
    if (Array.isArray(data.kelime)) {
        ISLAMI_KELIMELER = data.kelime.map(item => ({
            ipucu: String(item.prompt || '').trim(),
            kelime: String(item.answer_text || '').trim()
        })).filter(item => item.ipucu && item.kelime);
        koKelimeHavuzu = [];
    }
    if (Array.isArray(data.dogru_yanlis)) {
        DOGRU_YANLIS_SORULARI = data.dogru_yanlis.map(item => ({
            ifade: String(item.prompt || '').trim(),
            cevap: item.answer_bool === true
        })).filter(item => item.ifade);
        dySoruHavuzu = [];
    }
}

window.addEventListener('kbem-managed-content-ready', event => {
    uygulaYonetilenOyunIcerikleri(event.detail ? event.detail.data : null);
});

// Türkçe büyük/küçük harf farklarını ve klavyede sık yapılan aksansız
// girişleri eşitler: İMAM/imam/ımam ve KIYAM/kıyam/kiyam aynı kabul edilir.
function normalizeKelimeTahmini(value) {
    return String(value || '')
        .trim()
        .toLocaleLowerCase('tr-TR')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/ı/g, 'i')
        .replace(/ç/g, 'c')
        .replace(/ğ/g, 'g')
        .replace(/ö/g, 'o')
        .replace(/ş/g, 's')
        .replace(/ü/g, 'u')
        .replace(/\s+/g, '');
}

// ne yapıyor: Kelime oyunu ekranını sıfırlar, karıştırılmış havuzdan yeni bir kelime seçer ve harf kutularını oluşturur.
// neden böyle: Tekrar etmeyen akıcı bir oyun deneyimi sunmak için.
function baslatKelimeOyunu() {
    guncelleJokerButonlari();
    if (ISLAMI_KELIMELER.length === 0) {
        document.getElementById('ko_ipucu').textContent = 'Henüz yayınlanmış kelime sorusu yok.';
        document.getElementById('ko_mesaj').textContent = 'Lütfen daha sonra tekrar deneyin.';
        document.getElementById('ko_harf_kutulari').innerHTML = '';
        return;
    }
    if (koKelimeHavuzu.length === 0) {
        koKelimeHavuzu = karistirDizi(ISLAMI_KELIMELER.map((_, idx) => idx));
    }
    
    aktifKelimeIndex = koKelimeHavuzu.pop();
    tahminHakki = 5;
    
    const kelimeObj = ISLAMI_KELIMELER[aktifKelimeIndex];
    document.getElementById('ko_ipucu').textContent = "İpucu: " + kelimeObj.ipucu;
    document.getElementById('ko_mesaj').textContent = `Tahmin Hakkı: ${tahminHakki}`;
    document.getElementById('ko_mesaj').style.color = '#7a8ba8';
    
    const harfContainer = document.getElementById('ko_harf_kutulari');
    harfContainer.innerHTML = '';
    
    const kelime = kelimeObj.kelime;
    for (let i = 0; i < kelime.length; i++) {
        const kutu = document.createElement('div');
        kutu.className = 'ko-harf-kutu';
        if (i === 0 || i === kelime.length - 1) {
            kutu.textContent = kelime[i];
            kutu.classList.add('dogru');
        } else {
            kutu.textContent = '?';
        }
        harfContainer.appendChild(kutu);
    }
    document.getElementById('ko_tahmin_input').value = '';
}

// ne yapıyor: Kullanıcının girdiği kelime tahminini kontrol eder, hakları günceller ve skoru yazar.
// neden böyle: Oyun mantığı kurallarına (kazanma/kaybetme ve puan kazanımı) göre aksiyon almak için.
function kontrolEtKelimeTahmin() {
    const input = normalizeKelimeTahmini(document.getElementById('ko_tahmin_input').value);
    if (!input) return;
    
    const dogruKelime = ISLAMI_KELIMELER[aktifKelimeIndex].kelime;
    const mesajEl = document.getElementById('ko_mesaj');
    
    if (input === normalizeKelimeTahmini(dogruKelime)) {
        mesajEl.style.color = '#10b981';
        mesajEl.textContent = "TEBRİKLER! Doğru bildiniz! +50 Puan!";
        
        const kutular = document.querySelectorAll('.ko-harf-kutu');
        kutular.forEach((k, idx) => {
            k.textContent = dogruKelime[idx];
            k.classList.add('dogru');
        });
        
        ekleOyunPuani(50);
        
        setTimeout(() => {
            baslatKelimeOyunu();
        }, 2000);
    } else {
        tahminHakki--;
        if (tahminHakki <= 0) {
            mesajEl.style.color = '#ef4444';
            mesajEl.textContent = `Maalesef kaybettiniz! Doğru Kelime: ${dogruKelime}`;
            
            setTimeout(() => {
                baslatKelimeOyunu();
            }, 2500);
        } else {
            mesajEl.style.color = '#f59e0b';
            mesajEl.textContent = `Yanlış Tahmin! Kalan Hak: ${tahminHakki}`;
        }
    }
}

// ==========================================
// 2. TEK KİŞİLİK DOĞRU / YANLIŞ BİLGİ MARATONU
// ==========================================
let DOGRU_YANLIS_SORULARI = [
    { ifade: "Kur'an-ı Kerim 30 cüzden oluşmaktadır.", cevap: true },
    { ifade: "Peygamber Efendimiz (s.a.v.) Medine şehrinde dünyaya gelmiştir.", cevap: false },
    { ifade: "Hicri takvimin ilk ayı Muharrem ayıdır.", cevap: true },
    { ifade: "İslam'ın şartı 5, İmanın şartı 6'dır.", cevap: true },
    { ifade: "Namaz ibadeti dinin direği olarak kabul edilir.", cevap: true },
    { ifade: "Zekat vermek sadece fakirlere farz olan bir ibadettir.", cevap: false },
    { ifade: "Hac ibadeti zengin olan Müslümanlara ömürde bir defa farzdır.", cevap: true },
    { ifade: "Peygamber Efendimiz'e (s.a.v.) ilk vahiy Hira Mağarasında gelmiştir.", cevap: true },
    { ifade: "Kur'an-ı Kerim'in en uzun suresi Bakara suresidir.", cevap: true },
    { ifade: "Sabah namazının farzı 3 rekattır.", cevap: false },
    { ifade: "Yatsı namazının farzı 4 rekattır.", cevap: true },
    { ifade: "Kur'an-ı Kerim'de toplam 114 sure bulunmaktadır.", cevap: true },
    { ifade: "İslamiyet'te ilk ezan Hz. Ebubekir tarafından okunmuştur.", cevap: false },
    { ifade: "Müslümanların ilk kıblesi Kabe'dir.", cevap: false },
    { ifade: "Kur'an-ı Kerim'in ilk suresi Fatiha suresidir.", cevap: true },
    { ifade: "Kurban ibadeti sadece Ramazan ayında yerine getirilir.", cevap: false },
    { ifade: "Peygamber Efendimiz'in en büyük mucizesi Kur'an-ı Kerim'dir.", cevap: true },
    { ifade: "İncil, Hz. Musa'ya indirilmiş kutsal bir kitaptır.", cevap: false },
    { ifade: "Tevrat, Hz. Musa'ya indirilmiş kutsal bir kitaptır.", cevap: true },
    { ifade: "Zebur, Hz. Davud'a indirilmiş kutsal bir kitaptır.", cevap: true },
    { ifade: "İslamiyet'te cuma günü haftalık bayram günü olarak kabul edilir.", cevap: true },
    { ifade: "Oruç ibadeti sadece Şevval ayında farzdır.", cevap: false },
    { ifade: "Zekat oranı genel olarak varlığın kırkta biridir (%2,5).", cevap: true },
    { ifade: "Fıtır sadakası (fitre) vermek vacip bir ibadettir.", cevap: true },
    { ifade: "Teyemmüm abdesti sadece su bulunmadığında veya kullanılamadığında alınır.", cevap: true },
    { ifade: "Peygamber Efendimiz (s.a.v.) 63 yaşında vefat etmiştir.", cevap: true },
    { ifade: "Namazın içinde toplam 6 adet farz (rükün) bulunur.", cevap: true },
    { ifade: "Namazın dışındaki farzlara 'şartlar' denir.", cevap: true },
    { ifade: "Boy abdestinde (gusül) ağza ve burna su vermek farz değildir.", cevap: false },
    { ifade: "Kur'an-ı Kerim'in en kısa suresi Kevser suresidir.", cevap: true },
    { ifade: "İlk cuma namazı hicret esnasında Ranuna Vadisi'nde kılınmıştır.", cevap: true },
    { ifade: "Ezan okumak kadınlar için de farz-ı ayındır.", cevap: false },
    { ifade: "İslam'da ilk şehit Hz. Sümeyye'dir.", cevap: true },
    { ifade: "Peygamberimizin en küçük kızı Hz. Fatıma'dır.", cevap: true },
    { ifade: "Kerbela'da şehit edilen peygamber torunu Hz. Hüseyin'dir.", cevap: true },
    { ifade: "Mekke fethi hicretin 8. yılında gerçekleşmiştir.", cevap: true },
    { ifade: "Oruç tutarken bilerek bir şey yemek orucu bozmaz.", cevap: false },
    { ifade: "Hac ibadeti Şevval ayının ilk günü yapılır.", cevap: false },
    { ifade: "Müslümanların ilk müezzini Hz. Bilal-i Habeşi'dir.", cevap: true },
    { ifade: "Kur'an'da adı en çok geçen peygamber Hz. Musa'dır.", cevap: true },
    { ifade: "İslam fıkhında haram, kesinlikle yasaklanmış davranışlardır.", cevap: true },
    { ifade: "Kaza namazı sadece vakti geçirilen namazın farzı için kılınır.", cevap: true },
    { ifade: "Yalan söylemek büyük günahlar arasında yer almaz.", cevap: false },
    { ifade: "Kur'an surelerinin tamamı 'Bismillah' ile başlar.", cevap: false },
    { ifade: "Zemzem suyu Mekke'de Kabe'nin yakınından çıkan kutsal sudur.", cevap: true },
    { ifade: "İslam dininin ilk savaşı Bedir Savaşı'dır.", cevap: true },
    { ifade: "Hz. Nuh peygamberin gemisi Cudi Dağı'na oturmuştur.", cevap: true },
    { ifade: "Müslümanlar günde toplam 40 rekat namaz kılarlar (farz, sünnet, vitir dahil).", cevap: true },
    { ifade: "Vitir namazı Hanefi mezhebine göre vaciptir.", cevap: true }
];

let aktifDYIndex = 0;
let dyKilitli = false;

// ne yapıyor: Doğru/Yanlış soru sistemini sıfırlar ve yeni bir soruyu karıştırılmış havuzdan ekrana yükler.
// neden böyle: Kullanıcının beklemeden hızlıca soru çözebilmesi ve soruların tekrarlamaması için.
function baslatDuello() {
    dyKilitli = false;
    guncelleJokerButonlari();
    if (DOGRU_YANLIS_SORULARI.length === 0) {
        document.getElementById('dl_soru').textContent = 'Henüz yayınlanmış doğru/yanlış sorusu yok.';
        document.getElementById('dl_sonuc').textContent = 'Lütfen daha sonra tekrar deneyin.';
        return;
    }
    
    if (dySoruHavuzu.length === 0) {
        dySoruHavuzu = karistirDizi(DOGRU_YANLIS_SORULARI.map((_, idx) => idx));
    }
    
    aktifDYIndex = dySoruHavuzu.pop();
    const soru = DOGRU_YANLIS_SORULARI[aktifDYIndex];
    
    document.getElementById('dl_soru').textContent = soru.ifade;
    document.getElementById('dl_sonuc').textContent = 'Doğru mu, Yanlış mı?';
    document.getElementById('dl_sonuc').style.color = '#7a8ba8';
}

// ne yapıyor: Kullanıcının verdiği cevabı kontrol eder, puan ekler ve 1.5 saniye sonra yeni soruya geçer.
// neden böyle: Akıcı ve kilitlenmeyen tek kişilik bir yarış deneyimi yaşatmak için.
function cevaplaDY(secim) {
    if (dyKilitli) return;
    dyKilitli = true;
    
    const soru = DOGRU_YANLIS_SORULARI[aktifDYIndex];
    const sonucEl = document.getElementById('dl_sonuc');
    
    if (secim === soru.cevap) {
        sonucEl.style.color = '#10b981';
        sonucEl.textContent = 'Doğru Cevap! +30 Puan!';
        ekleOyunPuani(30);
    } else {
        sonucEl.style.color = '#ef4444';
        sonucEl.textContent = 'Yanlış Cevap!';
    }
    
    setTimeout(() => {
        baslatDuello();
    }, 1500);
}

// ne yapıyor: Kazanılan puanı yerel depolamaya ve arayüze ekler.
// neden böyle: Kullanıcının toplam oyun puanı birikimini kalıcı hale getirmek için.
function ekleOyunPuani(puan) {
    let mevcutPuan = parseInt(localStorage.getItem('kbem_oyun_puani')) || 0;
    mevcutPuan += puan;
    localStorage.setItem('kbem_oyun_puani', mevcutPuan.toString());
    
    const elementsToUpdate = ['ko_skor', 'dl_skor', 'oyun_toplam_puan'];
    elementsToUpdate.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = mevcutPuan;
    });
}

// ==========================================
// 3. JOKER SİSTEMİ (GÜNLÜK 1 KULLANIM)
// ==========================================
function getBugunTarihString() {
    const d = new Date();
    return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}

const GUNLUK_JOKER_LIMITI = 5;

function getKullanilanJokerSayisi() {
    const bugun = getBugunTarihString();
    const sonTarih = localStorage.getItem('yahu_joker_date');
    if (sonTarih !== bugun) return 0;

    const kayitliSayac = localStorage.getItem('yahu_joker_count');
    // Eski sürüm yalnızca tarihi tutuyordu. Bugünkü eski kullanımı bir say.
    if (kayitliSayac === null) return 1;
    return Math.max(0, parseInt(kayitliSayac, 10) || 0);
}

function getKalanJokerHakki() {
    return Math.max(0, GUNLUK_JOKER_LIMITI - getKullanilanJokerSayisi());
}

function isJokerKullanilabilir() {
    return getKalanJokerHakki() > 0;
}

function kullanGunlukJokerHakki() {
    if (!isJokerKullanilabilir()) return false;

    const yeniSayac = getKullanilanJokerSayisi() + 1;
    localStorage.setItem('yahu_joker_date', getBugunTarihString());
    localStorage.setItem('yahu_joker_count', yeniSayac.toString());
    return true;
}

function guncelleJokerButonlari() {
    const kullanilabilir = isJokerKullanilabilir();
    const kalanHak = getKalanJokerHakki();
    
    const koJokerBtn = document.getElementById('ko_joker_btn');
    if (koJokerBtn) {
        koJokerBtn.disabled = !kullanilabilir;
        koJokerBtn.textContent = kullanilabilir
            ? `💡 Benim Yerime Çöz (Kalan Günlük Hak: ${kalanHak})`
            : '💡 Günlük Joker Hakkınız Bitti';
        koJokerBtn.style.opacity = kullanilabilir ? '1' : '0.5';
    }
    
    const dlJokerBtn = document.getElementById('dl_joker_btn');
    if (dlJokerBtn) {
        dlJokerBtn.disabled = !kullanilabilir;
        dlJokerBtn.textContent = kullanilabilir
            ? `💡 Benim Yerime Çöz (Kalan Günlük Hak: ${kalanHak})`
            : '💡 Günlük Joker Hakkınız Bitti';
        dlJokerBtn.style.opacity = kullanilabilir ? '1' : '0.5';
    }
}

function kullanJokerKelime() {
    if (!kullanGunlukJokerHakki()) return;
    
    guncelleJokerButonlari();
    
    const dogruKelime = ISLAMI_KELIMELER[aktifKelimeIndex].kelime;
    const mesajEl = document.getElementById('ko_mesaj');
    mesajEl.style.color = '#b89047';
    mesajEl.textContent = `JOKER KULLANILDI! Kelime çözüldü: ${dogruKelime}. +50 Puan!`;
    
    const kutular = document.querySelectorAll('.ko-harf-kutu');
    kutular.forEach((k, idx) => {
        k.textContent = dogruKelime[idx];
        k.classList.add('dogru');
    });
    
    ekleOyunPuani(50);
    
    setTimeout(() => {
        baslatKelimeOyunu();
    }, 2000);
}

function kullanJokerDY() {
    if (!kullanGunlukJokerHakki()) return;
    
    guncelleJokerButonlari();
    
    const soru = DOGRU_YANLIS_SORULARI[aktifDYIndex];
    const sonucEl = document.getElementById('dl_sonuc');
    
    sonucEl.style.color = '#b89047';
    sonucEl.textContent = `JOKER KULLANILDI! Doğru cevap: ${soru.cevap ? 'DOĞRU' : 'YANLIŞ'}. +30 Puan!`;
    
    ekleOyunPuani(30);
    
    setTimeout(() => {
        baslatDuello();
    }, 1500);
}

// Oyun yüklendiğinde toplam puanı ekrana bas
document.addEventListener('DOMContentLoaded', () => {
    let mevcutPuan = parseInt(localStorage.getItem('kbem_oyun_puani')) || 0;
    const el = document.getElementById('oyun_toplam_puan');
    if (el) el.textContent = mevcutPuan;
});
