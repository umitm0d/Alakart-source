
/* ==== YETENEKLER (ÜMİT) — "Tüm Yeteneklerim" sekmesi ====
   Ümit uygulamasındaki tüm yetenekler Store içine taşındı.
   · API tabanı: kendi Cloudflare Worker'ımız (hallederiz-worker.js) — aşağıdaki HALLED_API_BASE (istersen window.HALLED_API_BASE ile dışarıdan ez).
   · Acil Durum tamamen çevrimdışı çalışır (sunucu gerekmez).
   · Her yetenek POST {API}/{uç_nokta} çağırır; kullanici_id yerel rastgele kimliktir
     (Store'un Firebase kimliği / token'ı dışarı GÖNDERİLMEZ).
   · Yeni yetenek eklemek için ABILITIES dizisine bir nesne eklemen yeterli. */
(function () {
  'use strict';
  var HALLED_API_BASE = (window.HALLED_API_BASE || 'https://yetenek.umitm0d1.workers.dev').replace(/\/+$/, '');
  var MAX_BYTES = 15 * 1024 * 1024;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function toast(m) { try { if (typeof showToast === 'function') { showToast(m); return; } } catch (e) {} alert(m); }

  // ---------- Yetenek kataloğu ----------
  var CHIPS_FOOD = ['Dürüm / Döner', 'Kokoreç', 'Çiğköfte', 'Balık', 'Kahvaltı', 'Tatlı'];
  var ABILITIES = [
    { id: 'fiyat', ep: 'fiyat_avcisi', name: 'Fiyat Avcısı', ic: 'fa-barcode', c: '#34d399', kw: 'fiyat barkod ucuz market raf e-ticaret takip indirim',
      desc: 'Barkodu okut, fotoğrafını çek ya da adını yaz. Ne kadar, nerede ucuz, içinde ne var?',
      fields: [
        { t: 'text', k: 'urun_metni', l: 'Ürün linki ya da adı', ph: 'örn: Nutella 1 kg, Coca-Cola 1L', chips: ['Nutella 1 kg', 'Coca-Cola 1L', 'Süt 1L'] },
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 1, l: 'Barkod / raf / ambalaj fotoğrafı (isteğe bağlı)' }],
      any: true, btn: 'EN UCUZUNU BUL', load: 'Market raflarına göz atıyorum...', track: true, tracklist: true },
    { id: 'nereye', ep: 'nereye_gitsek', name: 'Nereye Gitsek?', ic: 'fa-utensils', c: '#f43f8e', kw: 'yemek restoran mekan karar lezzet kafe yakın',
      desc: 'Karar veremiyor musun? Ne istediğini yaz ya da bırak ben seçeyim, en iyisine götüreyim seni!',
      fields: [
        { t: 'text', k: 'istek', l: 'Canın ne çekti?', ph: 'kokoreç, çiğköfte, balık...', chips: CHIPS_FOOD },
        { t: 'loc', req: true }],
      btn: 'BUL BENİ GÖTÜR', alt: { btn: 'SEN SEÇ KANKA!', extra: { sen_sec: true } }, load: 'En iyi mekana karar veriyorum...' },
    { id: 'acil', special: 'acil', name: 'Acil Durum', ic: 'fa-asterisk', c: '#ef4444', kw: 'acil ilk yardım 112 kalp masajı boğulma kanama yanık kırık zehir kaza' ,
      desc: 'Acil Durum her zaman, herkese, reklamsız.' },
    { id: 'alo', ep: 'alo_hallederiz', name: 'Alo Ümit', ic: 'fa-life-ring', c: '#ef4444', kw: 'yol yardım çekici lastikçi akü araç sos yolda kaldım',
      desc: 'Yolda mı kaldın? Sakin ol, en yakın yardımı buluyorum!',
      fields: [
        { t: 'text', k: 'istek', l: 'Neye ihtiyacın var?', ph: 'oto çekici, lastikçi, akü değişim servisi...', chips: ['Oto çekici', 'Lastikçi', 'Akü değişim servisi', 'Yol yardım'] },
        { t: 'loc', req: true }],
      btn: 'EN YAKIN YARDIMI BUL', load: 'Etrafın taranıyor...' },
    { id: 'piyasa', ep: 'piyasa_kurdu', name: 'Piyasa Kurdu', ic: 'fa-tag', c: '#fbbf24', kw: 'ikinci el satış fiyat ilan sahibinden letgo değer',
      desc: 'Ürünün fotoğraflarını ve kusurlarını yaz, sana 2. el piyasasındaki en dürüst fiyatı ve ilan metnini vereyim!',
      fields: [
        { t: 'ta', k: 'urun_metni', l: 'Ürün ne? Kusuru, artısı, garantisi var mı?', ph: '2018 Model PS4, kolda hafif çizik var, kutusu duruyor...' },
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 6, l: 'Fotoğraflar (en fazla 6)' }],
      any: true, btn: 'PİYASAYI ANALİZ ET!', load: 'Piyasa araştırılıyor...' },
    { id: 'sehir', ep: 'sehir_asistani', name: 'Şehir Asistanı', ic: 'fa-city', c: '#6366f1', kw: 'şehir gezi ulaşım lezzet etkinlik efsane tatil seyahat',
      desc: 'Gideceğin şehri yaz, sana o şehrin gizli kalmış tüm efsanelerini dökeyim!',
      fields: [
        { t: 'text', k: 'sehir_adi', l: 'Şehir', ph: 'İzmir, Kapadokya, Trabzon...', req: true },
        { t: 'pick', k: 'kategori', l: 'Ne öğrenmek istersin?', opts: ['Gizli Efsaneler', 'Ulaşım Taktikleri', 'Lezzet Durakları', 'Güncel Etkinlikler'] }],
      btn: 'ŞEHRİ ANLAT', load: 'Şehrin hafızasını karıştırıyorum...' },
    { id: 'seyahat', ep: 'seyahat_gurusu', name: 'Bilet Yargıcı & Rota', ic: 'fa-plane-departure', c: '#3b82f6', kw: 'bilet uçak otobüs tren rota seyahat ucuz kazık',
      desc: 'Rotanı yaz ya da bilet resmi at: uçak, otobüs, tren firmalarını, fiyatları ve en ucuz saatleri çıkarayım!',
      fields: [
        { t: 'ta', k: 'rota', l: 'Rotanı veya biletini yaz', ph: "İstanbul-Antalya  (tarih de yazabilirsin: Ankara-İzmir 15 Aralık)" },
        { t: 'pick', k: 'tarih', l: 'Ne zaman gideceksin?', opts: ['Fark etmez', 'Bugün', 'Yarın', 'Bu hafta sonu', 'Gelecek hafta'] },
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 1, l: 'Bilet / fiyat resmi yükle (isteğe bağlı)' }],
      any: true, btn: 'ROTAYI ÇÖZ', load: 'Fiyatları ve rotaları kıyaslıyorum...' },
    { id: 'mekan', ep: 'mekan_ajani', name: 'Mekan Ajanı', ic: 'fa-bullseye', c: '#2dd4bf', kw: 'mekan kafe restoran doluluk kalabalık içeri ajan',
      desc: 'Mekanı ve ilçeyi yaz, gidip kapıda kalma! İçerisi ne kadar kalabalık hemen öğren.',
      fields: [
        { t: 'text', k: 'mekan_adi', l: 'Mekan Adı', ph: 'Örn: Starbucks, Huqqa', req: true },
        { t: 'text', k: 'sehir_adi', l: 'İlçe / Semt', ph: 'Örn: Kadıköy Moda' },
        { t: 'loc', req: false }],
      btn: 'AJANI GÖNDER!', load: 'Ajan mekana sızıyor...' },
    { id: 'sanayi', ep: 'sanayi_gurusu', name: 'Sanayi Gurusu', ic: 'fa-wrench', c: '#5eead4', kw: 'araba araç tamir usta arıza ses masraf cihaz sanayi motor',
      desc: 'Araç/Cihaz bilgisini yaz, arıza sesini dinlet. Ustaya gitmeden masrafını öğren!',
      fields: [
        { t: 'text', k: 'arac_bilgisi', l: 'Araç / Cihaz Modeli', ph: 'Örn: 2012 Honda Civic', req: true },
        { t: 'ta', k: 'metin', l: 'Sorun ne?', ph: 'Çalışırken tık tık ses geliyor...' },
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 3, l: 'Fotoğraflar (isteğe bağlı)' },
        { t: 'file', k: 'dosya_byte', accept: 'audio/*', l: 'Arıza sesi (isteğe bağlı)' }],
      btn: 'USTAYA SOR', load: 'Usta dinliyor...' },
    { id: 'sinav', ep: 'sinav_gardiyani', name: 'Sınav Gardiyanı', ic: 'fa-graduation-cap', c: '#60a5fa', kw: 'sınav soru çöz ders hoca deneme koç yks kpss ders çalış',
      desc: 'Soruyu çöz, çözümünü kontrol ettir veya deneme sonuçlarından koçluk al.',
      modes: [
        { id: 'cozum', l: 'Soruyu Çöz', extra: { mod: 'cozum' }, btn: 'SORUYU ÇÖZ!', load: 'Hoca inceliyor...',
          fields: [{ t: 'ta', k: 'metin', l: 'Hangi dersten, nerede takıldın?', ph: 'Türev sorusu, 3. adımda takıldım...' },
                   { t: 'photo', k: 'soru_gorseli_base64', ks: 'resimler_base64', max: 4, l: 'Soruyu yükle (en fazla 4)' }], any: true },
        { id: 'kontrol', l: 'Hoca Kontrol Etsin', extra: { mod: 'kontrol' }, btn: 'HOCAYA GÖSTER', load: 'Nöbetçi hoca kontrol ediyor...',
          fields: [{ t: 'ta', k: 'metin', l: 'Soru / not', ph: 'İsteğe bağlı' },
                   { t: 'photo', k: 'soru_gorseli_base64', ks: 'resimler_base64', max: 4, l: 'Çözümünü kağıda yaz, fotoğrafını yükle' }], any: true },
        { id: 'koc', l: 'Deneme Koçu', extra: { mod: 'koc' }, btn: 'KARTLARI OLUŞTUR!', load: 'Koç yol haritanı çiziyor...',
          fields: [{ t: 'text', k: 'metin', l: 'Hedefin Ne?', ph: 'Örn: Hukuk, Tıp, 90 Net', req: true },
                   { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 4, l: 'Deneme sonuçlarını yükle (en fazla 4)' }] }] },
    { id: 'kaza', ep: 'kaza_hakemi', name: 'Kaza Tutanağı', ic: 'fa-car-burst', c: '#f59e0b', kw: 'kaza tutanak sigorta hasar kusur hakem dilekçe trafik',
      desc: 'Kazayı anlat, en fazla 4 fotoğraf yükle. Kusur durumunu dürüstçe değerlendireyim, tutanağı doğru doldurmana yardım edeyim.',
      fields: [
        { t: 'ta', k: 'metin', l: 'Kaza nasıl oldu?', ph: 'Ben sağdan giderken aniden önüme kırdı...' },
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 4, l: 'Fotoğraflar (en fazla 4)' }],
      any: true, btn: 'KAZAYI DEĞERLENDİR', load: 'Deliller inceleniyor...' },
    { id: 'stilist', ep: 'stilist_yargici', name: 'Acımasız Stilist', ic: 'fa-shirt', c: '#d946ef', kw: 'kombin stil moda kıyafet giyim vibe rüküş',
      desc: 'Kombinini yükle, rüküşlük seviyeni ölçeyim tatlım!',
      fields: [
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 1, l: 'Kombin fotoğrafı', req: true },
        { t: 'text', k: 'metin', l: 'Bana şöyle de... (isteğe bağlı)', ph: 'Örn: düğüne gidiyorum' }],
      btn: 'KOMBİNİMİ YARGILA', load: 'Stilist tepeden tırnağa süzüyor...' },
    { id: 'sikayet', ep: 'sikayet_matik', name: 'Şikayet-Matik', ic: 'fa-gavel', c: '#fb7185', kw: 'şikayet dilekçe tüketici hakem heyeti kargo iade şikayetvar twitter yasal',
      desc: 'Firmayla olan derdini yaz, seni haklı çıkaracak o yasal metinleri anında hazırlayayım!',
      fields: [
        { t: 'text', k: 'firma_adi', l: 'Firma', ph: 'Örn: X Kargo' },
        { t: 'text', k: 'siparis_no', l: 'Sipariş / Takip / Fatura No (isteğe bağlı)', ph: 'Örn: 123456789' },
        { t: 'text', k: 'olay_tarihi', l: 'Olay / Teslim Tarihi (isteğe bağlı)', ph: 'Örn: 18.11.2026' },
        { t: 'text', k: 'tutar', l: 'Ürün / Hizmet Bedeli (isteğe bağlı)', ph: 'Örn: 2.450 TL' },
        { t: 'text', k: 'talep', l: 'Ne istiyorsun? (isteğe bağlı)', ph: 'Örn: Ücret iadesi, ürün değişimi, tazminat' },
        { t: 'ta', k: 'metin', l: 'Derdin ne?', ph: 'Kargo 5 gündür gelmedi...', req: true }],
      btn: 'ŞİKAYETİ HAZIRLA!', load: 'Yasal silahlar hazırlanıyor...' },
    { id: 'alisveris', ep: 'alisveris_yargici', name: 'Alışveriş Yargıcı', ic: 'fa-cart-shopping', c: '#fbbf24', kw: 'alışveriş ürün yorum sahte karşılaştır trendyol amazon hepsiburada al almaz',
      desc: 'Ürün linkini veya adını yaz, sahte yorumları geçip sana gerçekleri yüzüne vurayım!',
      modes: [
        { id: 'tek', l: 'Tek ürün', extra: { mod: 'tek' }, btn: 'FİYATLARI YARGILA!', load: 'Yorumları süzüyorum...',
          fields: [{ t: 'text', k: 'urun_metni', l: 'Ürün linki ya da adı', ph: 'Trendyol, Amazon linki ya da ürün adı', req: true }] },
        { id: 'kars', l: 'Karşılaştır', extra: { mod: 'karsilastir' }, btn: 'KARŞILAŞTIR!', load: 'İkisini yan yana koyuyorum...',
          fields: [{ t: 'text', k: 'urun_metni', l: '1. ürün: link ya da ad', ph: '', req: true },
                   { t: 'text', k: 'urun_metni_2', l: '2. ürün: link ya da ad', ph: '', req: true }] }] },
    { id: 'dolap', ep: 'dolap_asci', name: 'Kör Aşçı', ic: 'fa-kitchen-set', c: '#fb923c', kw: 'yemek tarif dolap buzdolabı malzeme aşçı mutfak protein kalori vegan',
      desc: 'Buzdolabının veya elindeki malzemelerin fotoğrafını çek, sana gurme (!) bir tarif uydurayım.',
      fields: [
        { t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 3, l: 'Dolabın fotoğrafını yükle', req: true },
        { t: 'text', k: 'ozel_durum', l: 'Özel Durum', ph: 'Vegan, Kilo verme vb.' }],
      btn: 'TARİFİ OLUŞTUR!', load: 'Malzemeler inceleniyor...' },
    { id: 'ressam', ep: 'ressam', name: 'Ressam', ic: 'fa-paintbrush', c: '#a78bfa', kw: 'resim çiz görsel yapay zeka düzenle fotoğraf tuval sanat',
      desc: 'Hayalini yaz, saniyeler içinde tabloya dönüşsün! Ya da bir fotoğrafı düzenlet.',
      modes: [
        { id: 'ciz', l: 'Çiz', extra: {}, btn: 'TUVALE DÖK', load: 'Pikselleri tek tek ikna ediyorum...',
          fields: [{ t: 'ta', k: 'metin', l: 'Ne çizeyim?', ph: 'Uzayda kahve içen astronot kedi', req: true,
                     chips: ['Uzayda kahve içen astronot kedi', 'Neon ışıklı yağmurlu İstanbul sokağı, gece', "Kapadokya'da gün doğumu, balonlar, yağlı boya", 'Sevimli bir robot, çiçek suluyor, pastel renkler'] }] },
        { id: 'duzenle', l: 'Düzenle', extra: { ressam_rotus: true }, btn: 'DÜZENLE', load: 'Rötuş yapılıyor...',
          fields: [{ t: 'photo', k: 'resim_base64', ks: 'resimler_base64', max: 1, l: 'Düzenlenecek fotoğraf', req: true },
                   { t: 'text', k: 'metin', l: 'Ne değişsin?', ph: 'örn: arka planı mavi yap', req: true }] }] },
    { id: 'kasa', ep: 'evrak_analiz_et', name: 'Siber Kasa', ic: 'fa-vault', c: '#22d3ee', kw: 'evrak belge pdf word excel ses dosya analiz kasa sözleşme fatura',
      desc: 'PDF, Word, Excel, ses, fotoğraf: yükle, içindekileri okuyup sana özetleyeyim. Analizler Kasa\'na kaydedilir.',
      fields: [
        { t: 'file', k: 'dosya_byte', accept: '.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,audio/*,image/*', l: 'Dosya yükle', req: true },
        { t: 'text', k: 'soru', l: 'Ne öğrenmek istiyorsun? (isteğe bağlı)', ph: 'Bu sözleşmedeki riskler neler?' }],
      btn: 'ANALİZ ET', load: 'Belge şifreleniyor ve okunuyor...', vault: true },
    { id: 'asistan', special: 'chat', ep: 'soru_sor', name: 'Ümit Asistan', ic: 'fa-comment-dots', c: '#38bdf8', kw: 'sohbet asistan soru sor yapay zeka chat ses analiz dosya',
      desc: 'Ben Ümit. Sor, yaz, fotoğraf at...' }
  ];

  // ---------- Acil Durum (çevrimdışı) ----------
  var SOS = [
    { e: '❤️‍🩹', n: 'Kalp Durması / Nefes Yok', cpr: true,
      s: ['Omuzlarından tutup "iyi misin?" diye seslen. Tepki yoksa ve nefes almıyorsa kalp masajına başla.', "HEMEN 112'yi ara, telefonu hoparlöre al.", 'Kişiyi sert ve düz bir zemine sırtüstü yatır.', 'İki elini üst üste koy, göğüs kemiğinin TAM ORTASINA yerleştir.', 'Kollar dik, dakikada 100-120 hızında, 5-6 cm derinliğinde bastır.', 'Kesintisiz devam et. Yorulursan biri varsa değişin.', "Kişi nefes almaya başlayana veya 112 ekibi gelene kadar ASLA durma."],
      d: ['Nabız aramak için zaman kaybetme; emin değilsen masaja başla.'] },
    { e: '🫁', n: 'Boğulma / Nefes Tıkanması',
      s: ['Kişi öksürebiliyorsa öksürmeye teşvik et (kendi atabilir).', 'Konuşamıyor, nefes alamıyorsa HEIMLICH uygula: arkasına geç, kollarını beline dola.', 'Bir elini yumruk yap, göbek ile göğüs kafesi arasına koy.', 'Diğer elinle kavra, içeri ve YUKARI doğru sertçe bastır.', 'Cisim çıkana kadar tekrarla. Çıkmazsa ve kişi bayılırsa kalp masajına başla ve 112\'yi ara.', 'Bebeklerde (1 yaş altı): yüzüstü, başı aşağıda kolunda tutup sırtına 5 kez vur; çıkmazsa sırtüstü çevirip göğsüne 5 kez bas.'],
      d: ['Parmağını boğazına sokup cismi aramaya çalışma (daha içeri itebilirsin).'] },
    { e: '🩸', n: 'Kanama',
      s: ['Mümkünse temiz bez / gazlı bezle yaranın ÜZERİNE BASTIR.', 'Basıncı kesintisiz ve sıkı tut. Bez kanı emerse üzerine yenisini ekle (alttakini çıkarma).', 'Kanayan bölgeyi mümkünse kalp seviyesinin YUKARISINA kaldır.', 'Kişiyi sıcak tut, üzerini ört (şok önlemi). Ciddi kanamada 112\'yi ara.'],
      d: ['Saplanan cismi (bıçak, cam) ÇIKARMA.', 'Yarayı sürekli açıp kontrol etme, basıncı bozma.', 'Yaraya pamuk koyma (lif yapışır).'] },
    { e: '🔥', n: 'Yanık',
      s: ['Yanan bölgeyi 15-20 dakika SOĞUK (buzlu değil) akan su altında tut.', 'Yanık bölgedeki yüzük, saat, sıkı kıyafeti (yapışmadıysa) çıkar.', 'Yanığı temiz, tüy bırakmayan bir bezle gevşekçe ört.', "Büyük, derin veya yüz/el/genital bölgede yanık varsa 112'yi ara."],
      d: ['Su toplamış kabarcıkları PATLATMA.', 'Yanığa diş macunu, yoğurt, salça, yağ SÜRME.', 'Yapışan kıyafeti zorla çıkarma.'] },
    { e: '🦴', n: 'Kırık / Düşme',
      s: ['Kırık olduğundan şüpheleniyorsan bölgeyi OYNATMA, sabit tut.', 'Mümkünse tahta, karton gibi sert bir cisimle bölgeyi destekleyip sabitle (atel).', 'Şişlik için üzerine (bez sararak) soğuk uygula.', 'Açık kırık (kemik dışarıda) varsa üzerini temiz bezle ört, bastırma.', "Boyun/sırt düşmesi şüphesi varsa kişiyi KESİNLİKLE kıpırdatma, 112'yi bekle."],
      d: ['Kırık bölgeyi düzeltmeye, yerine oturtmaya çalışma.', 'Açık kırıkta kemiği içeri itme.', 'Boyun/bel yaralanmasında kişiyi oturtma veya yürütme.'] },
    { e: '⚡', n: 'Elektrik Çarpması',
      s: ['ÖNCE elektriği kes (sigorta/şalter). Kesemiyorsan kişiye DOKUNMA!', 'Kuru tahta, plastik gibi yalıtkan bir cisimle kişiyi kaynaktan uzaklaştır.', "112'yi ara.", 'Nefes alıp almadığını kontrol et. Nefes yoksa kalp masajına başla.', 'Kişiyi sıcak tut.'],
      d: ['Elektrik kesilmeden kişiye ÇIPLAK ELLE dokunma (sen de çarpılırsın).', 'Islak elle veya ıslak zeminde müdahale etme.', 'Suyla elektrik kaynağına yaklaşma.'] },
    { e: '😵', n: 'Bayılma / Baygınlık',
      s: ['Kişiyi sırtüstü yatır, bacaklarını 30 cm kadar yukarı kaldır (kan beyne gitsin).', 'Sıkı kıyafetlerini, yakasını, kemerini gevşet.', 'Nefes alıp almadığını kontrol et. Bilinç kapanırsa yan yatır.', "Birkaç dakikada kendine gelmezse 112'yi ara.", 'Kendine gelince hemen ayağa kaldırma, biraz dinlendir.'],
      d: ['Baygınken ağzına bir şey (su, yiyecek, ilaç) verme.', 'Yüzüne su çarpıp tokat atma.'] },
    { e: '☠️', n: 'Zehirlenme',
      s: ["HEMEN 114 (Ulusal Zehir Danışma Merkezi) veya 112'yi ara.", 'Ne, ne kadar, ne zaman alındığını öğren ve söyle.', 'Varsa kutu/şişe/bitki örneğini yanına al.', 'Bilinç kapanırsa yan yatır, nefesini kontrol et.'],
      d: ['Kendi kafana göre kusturma. GIDA/İLAÇ zehirlenmesinde danışman söylemedikçe kusturma.', "KİMYASAL/ASİT içildiyse ASLA kusturma; su/süt verme konusunda 114'e danış.", "114/112'ye danışmadan ev usulü (süt, yumurta vs.) deneme.", 'Tuzlu su içirme.'], tel: '114' },
    { e: '🐝', n: 'Sokma / Isırma (Arı, Yılan, Köpek)',
      s: ['ARI: İğne kaldıysa kart gibi sert bir şeyle kazıyarak çıkar, soğuk uygula.', "Nefes darlığı, şişme, baş dönmesi olursa (alerji!) HEMEN 112'yi ara.", 'KÖPEK/HAYVAN: Yarayı bol su ve sabunla 5+ dakika yıka. Kuduz riski için mutlaka hastaneye/112\'ye danış.', 'YILAN: Isırılan bölgeyi sabit ve kalp seviyesinin ALTINDA tut, kişiyi sakinleştir, hemen hastaneye git.'],
      d: ['Yılan ısırığında bölgeyi kesme, emme, turnike yapma.', 'Yılan ısırığında bölgeyi yıkama; hareketi en aza indir.', 'Isırık bölgesine buz koyma (yılanda).'] },
    { e: '🚗', n: 'Trafik Kazası',
      s: ['Kendi güvenliğini sağla, dörtlüleri yak, mümkünse üçgen reflektör koy.', "112'yi ara; konumunu net söyle (aşağıdaki konum kartını kullan).", 'Bilinci açıksa konuş, sakinleştir, nefesini kontrol et.', 'Ciddi kanama varsa temiz bezle bastır.'],
      d: ['Yaralı varsa ve yangın/patlama riski YOKSA kişiyi KIPIRDATMA.', 'Yaralıyı (özellikle boyun/sırt) gereksiz yere araçtan çıkarma.', 'Kask varsa çıkarma (motosiklet kazası).'] }
  ];

  // ---------- Durum ----------
  var S = { cur: null, mode: null, photos: {}, picks: {}, file: null, loc: null, busy: false, copy: [], lastData: null, lastForm: null, chatImg: null };
  var metro = { t: null, ctx: null, on: false };

  function uid() {
    var k = 'halledUid';
    try { var v = localStorage.getItem(k); if (!v) { v = 'web_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(k, v); } return v; } catch (e) { return 'web_anon'; }
  }
  function post(ep, body, ms) {
    var ctl = ('AbortController' in window) ? new AbortController() : null;
    S.ctl = ctl;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 100000);
    body = body || {}; body.kullanici_id = uid();
    return fetch(HALLED_API_BASE + '/' + ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        return r.text().then(function (t) {
          var d; try { d = JSON.parse(t); } catch (e) { d = { cevap: t }; }
          /* "Hallederiz" -> "Ümit": sunucudan gelen tüm metinlerde (uzun base64 verisine dokunmadan) */
          d = (function umitRename(v) {
            if (typeof v === 'string') return (v.length < 4000) ? v.replace(/halleder[iİıI]z/gi, 'Ümit') : v;
            if (Array.isArray(v)) return v.map(umitRename);
            if (v && typeof v === 'object') { for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k)) v[k] = umitRename(v[k]); } }
            return v;
          })(d);
          if (!r.ok) { var m = (d && (d.hata || d.error || d.mesaj || d.detail)) || ('Sunucu hatası (' + r.status + ')'); var er = new Error(typeof m === 'string' ? m : JSON.stringify(m)); er.status = r.status; er.data = d; throw er; }
          return d;
        });
      })
      .catch(function (e) {
        if (e && e.name === 'AbortError') throw new Error('Bu arama uzun sürdü, tekrar dener misin? (sunucu uyanıyor olabilir)');
        if (e instanceof TypeError) throw new Error('Sunucuya ulaşılamadı veya internet bağlantın koptu.');
        throw e;
      })
      .finally(function () { clearTimeout(timer); });
  }

  // ---------- Dosya / resim ----------
  function readB64(file) { return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1] || ''); }; fr.onerror = function () { rej(new Error('Dosya okunamadı')); }; fr.readAsDataURL(file); }); }
  function readImage(file) {
    return new Promise(function (res, rej) {
      if (file.size > MAX_BYTES) { rej(new Error('Resim çok büyük! Maks 15MB.')); return; }
      var url = URL.createObjectURL(file); var img = new Image();
      img.onload = function () {
        try {
          var m = 1280, w = img.width, h = img.height, sc = Math.min(1, m / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          var d = cv.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(url);
          res({ b64: d.split(',')[1], url: d });
        } catch (e) { readB64(file).then(function (b) { res({ b64: b, url: 'data:' + file.type + ';base64,' + b }); }, rej); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); readB64(file).then(function (b) { res({ b64: b, url: 'data:' + file.type + ';base64,' + b }); }, rej); };
      img.src = url;
    });
  }
  function getLoc() {
    return new Promise(function (res, rej) {
      if (!navigator.geolocation) { rej(new Error('Konum alınamadı.')); return; }
      navigator.geolocation.getCurrentPosition(function (p) { res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); },
        function () { rej(new Error('Konum alınamadı. Konum iznini kontrol et.')); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    });
  }

  // ---------- Metin / sonuç çizimi ----------
  function md(s) {
    var lines = esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<b>$1</b>').split(/\n/), out = [], inL = false;
    lines.forEach(function (ln) {
      var m = ln.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/), h = ln.match(/^\s*#{1,4}\s*(.*)$/);
      if (m) { if (!inL) { out.push('<ul>'); inL = true; } out.push('<li>' + m[1] + '</li>'); return; }
      if (inL) { out.push('</ul>'); inL = false; }
      if (h) out.push('<p><b>' + h[1] + '</b></p>'); else if (ln.trim()) out.push('<p>' + ln + '</p>');
    });
    if (inL) out.push('</ul>');
    return out.join('');
  }
  function label(k) { return String(k).replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toLocaleUpperCase('tr'); }); }
  var META = { kullanici_id: 1, limit_bitti: 1, gunluk_limit: 1, kalan_mesaj: 1, mesaj_limit: 1, ilk_hak_var: 1, durum: 1, basari: 1, success: 1, ok: 1, status: 1, ressam_limit: 1, takip_id: 1 };
  var COPYK = /metni|dilekce|dilekçe|tutanak|taslak|mesaj_metni|ilan/i;
  function isImg(k, v) { return typeof v === 'string' && (/^data:image\//.test(v) || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(v) || (/resim|image|gorsel|img/i.test(k) && /^https?:\/\//.test(v))); }
  function imgSrc(k, v) {
    if (/^(data:|https?:)/.test(v)) return v;
    return 'data:image/png;base64,' + v;
  }
  function mapLink(o) {
    var lat = o.lat != null ? o.lat : (o.enlem != null ? o.enlem : null), lng = o.lng != null ? o.lng : (o.lon != null ? o.lon : (o.boylam != null ? o.boylam : null));
    var nm = o.ad || o.isim || o.name || o.mekan_adi || o.baslik || '';
    if (lat != null && lng != null) return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lat + ',' + lng);
    if (nm && (o.adres || o.konum)) return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(nm + ' ' + (o.adres || o.konum));
    return '';
  }
  function rVal(k, v, depth) {
    if (v == null || v === '') return '';
    if (typeof v === 'string') { if (isImg(k, v) || (/resim.*base64|image.*base64/i.test(k) && v.length > 200)) return '<img src="' + esc(imgSrc(k, v)) + '" alt="">'; if (/^https?:\/\/\S+$/.test(v)) return '<p><a href="' + esc(v) + '" target="_blank" rel="noopener" style="color:var(--c)">' + esc(v) + '</a></p>'; return md(v); }
    if (typeof v === 'number' || typeof v === 'boolean') return '<p>' + esc(v) + '</p>';
    if (Array.isArray(v)) {
      if (!v.length) return '';
      if (v.every(function (x) { return typeof x !== 'object' || x === null; })) return '<ul>' + v.map(function (x) { return '<li>' + (/^https?:\/\/\S+$/.test(String(x)) ? '<a href="' + esc(x) + '" target="_blank" rel="noopener" style="color:var(--c)">' + esc(x) + '</a>' : esc(x)) + '</li>'; }).join('') + '</ul>';
      return v.map(function (x) { return rObj(x, depth + 1); }).join('');
    }
    return rObj(v, depth + 1);
  }
  function rObj(o, depth) {
    if (typeof o !== 'object' || o === null) return '<p>' + esc(o) + '</p>';
    var h = '', ml = mapLink(o);
    Object.keys(o).forEach(function (k) {
      if (META[k] || o[k] == null || o[k] === '' || /^(lat|lng|lon|enlem|boylam)$/.test(k)) return;
      var v = o[k];
      if (typeof v === 'string' && /^https?:\/\/\S+$/.test(v)) { h += '<p><a href="' + esc(v) + '" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square"></i> ' + esc(o.site || (k === 'link' ? 'Haritada / sayfada aç' : label(k))) + '</a></p>'; return; }
      if (k === 'site') return;
      if (k === 'ad') { h += '<p style="font-size:15.5px"><b>' + esc(v) + '</b></p>'; return; }
      if (typeof v === 'string' && isImg(k, v)) { h += '<img src="' + esc(imgSrc(k, v)) + '" alt="">'; return; }
      if (typeof v === 'object') { h += '<p><b>' + esc(label(k)) + ':</b></p>' + rVal(k, v, depth); return; }
      h += '<p><b>' + esc(label(k)) + ':</b> ' + esc(v) + '</p>';
    });
    if (ml) h += '<a href="' + esc(ml) + '" target="_blank" rel="noopener"><i class="fas fa-location-dot"></i> Haritada aç</a>';
    return '<div class="hl-item">' + h + '</div>';
  }
  function dirLink(x) {
    if (x.lat != null && x.lng != null) return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(x.lat + ',' + x.lng);
    if (x.link) return x.link;
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((x.ad || '') + ' ' + (x.adres || ''));
  }
  function placeCard(x, i) {
    var meta = '';
    if (x.mesafe) meta += '<span class="hl-pill"><i class="fas fa-location-arrow"></i> ' + esc(x.mesafe) + '</span>';
    if (x.acik_mi) meta += '<span class="hl-pill ' + (x.acik_mi === 'Açık' ? 'ok' : 'no') + '">' + esc(x.acik_mi) + '</span>';
    if (x.puan) meta += '<span class="hl-pill"><i class="fas fa-star" style="color:#fbbf24"></i> ' + esc(x.puan) + (x.yorum_sayisi ? ' (' + esc(x.yorum_sayisi) + ')' : '') + '</span>';
    return '<div class="hl-place"><div class="hl-pn">' + (i + 1) + '</div><div class="hl-pb"><b>' + esc(x.ad || 'Yer') + '</b>' + (meta ? '<div class="hl-pm">' + meta + '</div>' : '') +
      (x.adres ? '<div class="hl-pa">' + esc(x.adres) + '</div>' : '') + (x.calisma_saatleri ? '<div class="hl-pa"><i class="far fa-clock"></i> ' + esc(x.calisma_saatleri) + '</div>' : '') +
      '<div class="hl-pbtns"><a class="go" href="' + esc(dirLink(x)) + '" target="_blank" rel="noopener"><i class="fas fa-diamond-turn-right"></i> Yol tarifi</a>' + (x.telefon ? '<a href="tel:' + esc(String(x.telefon).replace(/[^\d+]/g, '')) + '"><i class="fas fa-phone"></i> Ara</a>' : '') + '</div></div></div>';
  }
  // ---------- Şikayet-Matik: akıllı çözümleyici + şık sonuç kartları ----------
  function skUnesc(s) {
    try { return JSON.parse('"' + s.replace(/\r?\n/g, '\\n').replace(/\t/g, '\\t') + '"'); }
    catch (e) { return s.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\\\/g, '\\'); }
  }
  // Sunucudan gelen cevap düz JSON, kod bloğuna sarılı JSON, kesik/bozuk JSON ya da düz metin olabilir.
  function skParse(raw) {
    if (raw == null) return null;
    if (typeof raw === 'object') {
      if (Array.isArray(raw)) return null;
      var real = Object.keys(raw).filter(function (k) { return !META[k] && raw[k] != null && raw[k] !== ''; });
      if (real.length === 1 && typeof raw[real[0]] === 'string' && /^(cevap|metin|sonuc|sonuç|yanit|yanıt|response|text)$/i.test(real[0])) {
        var inner = skParse(raw[real[0]]); return inner || raw;
      }
      if (real.length === 1 && raw[real[0]] && typeof raw[real[0]] === 'object' && !Array.isArray(raw[real[0]])) return raw[real[0]];
      return raw;
    }
    var s = String(raw).trim().replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '').trim();
    var a = s.indexOf('{'); if (a === -1) return null;
    var j = s.slice(a), b = j.lastIndexOf('}');
    if (b > -1) { try { var ok = JSON.parse(j.slice(0, b + 1)); if (ok && typeof ok === 'object') return skParse(ok); } catch (e) {} }
    var o = {}, re = /"([^"\\]{1,60})"\s*:\s*"((?:[^"\\]|\\[\s\S])*)(?:"|$)/g, m, n = 0;
    while ((m = re.exec(j))) { o[m[1]] = skUnesc(m[2]); n++; }
    return n ? o : null;
  }
  function skFlat(v) {
    if (v == null) return '';
    if (typeof v === 'string') return v;
    if (typeof v === 'number') return String(v);
    if (Array.isArray(v)) return v.map(skFlat).filter(Boolean).join('\n');
    if (typeof v === 'object') return Object.keys(v).map(function (k) { var x = skFlat(v[k]); return x ? (label(k) + ': ' + x) : ''; }).filter(Boolean).join('\n');
    return '';
  }
  function skTidy(t) {
    return String(t).replace(/\u00a0/g, ' ').replace(/\r/g, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^\s*#{1,4}\s+/gm, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  var SK_DEF = [
    { id: 'sosyal', o: 3, re: /sosyal|twitter|tweet|medya|paylas|paylaş|instagram|sikayetvar|şikayetvar/i, n: 'Sosyal Medya Paylaşımı', s: 'X, Instagram ve Şikayetvar için', ic: 'fa-hashtag', c: '#38bdf8' },
    { id: 'hakem', o: 2, re: /hakem|dilek|basvuru|başvuru/i, n: 'Hakem Heyeti Dilekçesi', s: 'Tüketici Hakem Heyeti resmi başvurusu', ic: 'fa-scale-balanced', c: '#fbbf24' },
    { id: 'hazir', o: 1, re: /hazir|hazır|ihtar|mail|eposta|e_posta|firma|mektup/i, n: 'Hazır Metin', s: 'Firmaya / müşteri hizmetlerine gönder', ic: 'fa-envelope-open-text', c: '#fb7185' }
  ];
  function skHtml(txt, id) {
    var s = esc(txt).replace(/\[([^\]\n]{1,90})\]/g, '<mark class="sk-ph">[$1]</mark>');
    if (id === 'sosyal') s = s.replace(/(^|[\s(])([#@][A-Za-z0-9_ÇĞİÖŞÜçğıöşü]+)/g, '$1<span class="sk-tag">$2</span>');
    return s;
  }
  function skBody(i) { var el = $('skb' + i); return el ? skTidy(el.innerText) : ''; }
  function skAll() {
    var out = [];
    document.querySelectorAll('#halledRes .sk-card').forEach(function (c) {
      var ti = c.querySelector('.sk-ht b'), bd = c.querySelector('.sk-body');
      if (bd) out.push('━━ ' + (ti ? ti.textContent : 'Metin') + ' ━━\n\n' + skTidy(bd.innerText));
    });
    return out.join('\n\n\n');
  }
  function skCopy(btn, text) {
    if (!text) { toast('Kopyalanacak metin yok'); return; }
    copyText(text);
    if (!btn || btn.getAttribute('data-busy')) return;
    var old = btn.innerHTML; btn.setAttribute('data-busy', '1'); btn.classList.add('ok'); btn.innerHTML = '<i class="fas fa-check"></i> Kopyalandı';
    setTimeout(function () { btn.innerHTML = old; btn.classList.remove('ok'); btn.removeAttribute('data-busy'); }, 1600);
  }
  function skEdit(btn, i) {
    var el = $('skb' + i); if (!el) return;
    var on = el.getAttribute('contenteditable') !== 'true';
    el.setAttribute('contenteditable', on ? 'true' : 'false'); el.classList.toggle('edit', on);
    var sp = btn.querySelector('span'); if (sp) sp.textContent = on ? 'Bitti' : 'Düzenle';
    btn.classList.toggle('on', on);
    if (on) { el.focus(); toast('Metne dokunup düzenleyebilirsin'); }
  }
  function renderSikayet(d) {
    var o = skParse(d), items = [], notes = [];
    if (!o) { var raw = typeof d === 'string' ? d : (d && (d.cevap || d.metin || d.sonuc)); if (typeof raw === 'string' && raw.trim()) o = { hazir_metin: raw }; }
    if (!o || typeof o !== 'object') return '';
    Object.keys(o).forEach(function (k) {
      if (META[k] || o[k] == null || typeof o[k] === 'boolean') return;
      var txt = skTidy(skFlat(o[k])); if (!txt) return;
      if (/^(uyari|uyarı|not|notlar|hukuki|dikkat|bilgi)/i.test(k)) { notes.push(txt); return; }
      var def = null;
      for (var q = 0; q < SK_DEF.length; q++) { if (SK_DEF[q].re.test(k)) { def = SK_DEF[q]; break; } }
      if (!def) def = { id: 'diger', o: 9, n: label(k), s: '', ic: 'fa-file-lines', c: '#a78bfa' };
      items.push({ d: def, t: txt });
    });
    if (!items.length) return '';
    items.sort(function (a, b) { return a.d.o - b.d.o; });
    var h = '<div class="hl-res sk-res" id="halledRes"><div class="sk-top"><h3><i class="fas fa-circle-check" style="color:#4ade80"></i> Şikayet paketin hazır</h3>' +
      '<p>' + items.length + ' metin hazırlandı. Sarı <mark class="sk-ph">[ ]</mark> alanları kendi bilgilerinle doldur. “Düzenle” ile metni değiştirebilir, tek dokunuşla komple kopyalayabilirsin.</p>';
    if (items.length > 1) h += '<div class="sk-nav">' + items.map(function (x, i) { return '<span class="sk-pill" style="--k:' + x.d.c + '" data-act="skgo" data-i="' + i + '"><i class="fas ' + x.d.ic + '"></i>' + esc(x.d.n) + '</span>'; }).join('') + '</div>';
    h += '<div class="sk-topbtns"><button type="button" class="sk-b main" data-act="skall"><i class="fas fa-copy"></i> Tümünü kopyala</button></div></div>';
    items.forEach(function (x, i) {
      var words = x.t.split(/\s+/).filter(Boolean).length, meta = x.d.id === 'sosyal' ? (x.t.length + ' karakter') : (words + ' kelime');
      h += '<section class="sk-card" id="skc' + i + '" style="--k:' + x.d.c + '"><header class="sk-hd"><span class="sk-ico"><i class="fas ' + x.d.ic + '"></i></span>' +
        '<div class="sk-ht"><b>' + esc(x.d.n) + '</b>' + (x.d.s ? '<small>' + esc(x.d.s) + '</small>' : '') + '</div><span class="sk-meta">' + meta + '</span></header>' +
        '<div class="sk-body" id="skb' + i + '" contenteditable="false" spellcheck="false">' + skHtml(x.t, x.d.id) + '</div>' +
        '<footer class="sk-ft"><button type="button" class="sk-b main" data-act="skcopy" data-i="' + i + '"><i class="fas fa-copy"></i> Kopyala</button>' +
        '<button type="button" class="sk-b" data-act="skedit" data-i="' + i + '"><i class="fas fa-pen"></i> <span>Düzenle</span></button>' +
        (x.d.id === 'sosyal'
          ? '<button type="button" class="sk-b" data-act="skwa" data-i="' + i + '"><i class="fab fa-whatsapp"></i> WhatsApp</button><button type="button" class="sk-b" data-act="skx" data-i="' + i + '"><i class="fab fa-x-twitter"></i> X</button>'
          : '<button type="button" class="sk-b" data-act="skshare" data-i="' + i + '"><i class="fas fa-share-nodes"></i> Paylaş</button>') +
        '</footer></section>';
    });
    notes.forEach(function (n) { h += '<div class="sk-note"><i class="fas fa-circle-info"></i><span>' + esc(n) + '</span></div>'; });
    if (d && typeof d === 'object' && d.kalan_mesaj != null) h += '<div class="hl-note">Kalan hak: ' + esc(d.kalan_mesaj) + '</div>';
    return h + '</div>';
  }
  // ---------- Bilet Yargıcı: seçenek kartları ----------
  var SY_IC = { ucak: ['fa-plane', '#60a5fa'], otobus: ['fa-bus', '#34d399'], tren: ['fa-train', '#fbbf24'], araba: ['fa-car', '#f472b6'] };
  function syKind(t) { t = String(t || '').toLocaleLowerCase('tr'); if (/u[cç]ak|uçuş|ucus/.test(t)) return 'ucak'; if (/otob|bus/.test(t)) return 'otobus'; if (/tren|yht|ray/.test(t)) return 'tren'; if (/araba|araç|arac|otomobil/.test(t)) return 'araba'; return ''; }
  function syNum(v) { var m = String(v || '').replace(/\./g, '').match(/\d{3,6}/); return m ? parseInt(m[0], 10) : null; }
  function renderSeyahat(d) {
    if (!d || typeof d !== 'object') return '';
    var sec = Array.isArray(d.secenekler) ? d.secenekler.filter(function (x) { return x && typeof x === 'object'; }) : [];
    if (!sec.length) return '';
    var pr = sec.map(function (x) { return syNum(x.fiyat); }), known = pr.filter(function (p) { return p != null; }), min = known.length > 1 ? Math.min.apply(null, known) : null;
    var h = '<div class="hl-res" id="halledRes">';
    if (d.veri_kaynagi) h += '<div class="hl-live"><span class="dot"></span>' + esc(d.veri_kaynagi) + '</div>';
    if (d.aranan_tarih) h += '<div class="sy-date"><i class="far fa-calendar"></i> ' + esc(d.aranan_tarih) + '</div>';
    if (typeof d.karar === 'string' && d.karar) h += '<div class="hl-hero"><small>KARAR</small><div>' + md(d.karar) + '</div></div>';
    if (typeof d.en_ucuz === 'string' && d.en_ucuz) h += '<div class="sy-best"><i class="fas fa-tags"></i><div><small>EN UCUZ BULUNAN</small><b>' + esc(d.en_ucuz) + '</b></div></div>';
    h += '<h4><span>Seçenekler</span></h4><div class="sy-list">' + sec.map(function (x, i) {
      var k = syKind(x.tur), ic = SY_IC[k] || ['fa-route', '#a78bfa'], best = min != null && pr[i] === min;
      var pills = '';
      if (x.kalkis) pills += '<span class="hl-pill"><i class="far fa-clock"></i> ' + esc(x.kalkis) + '</span>';
      if (x.sure) pills += '<span class="hl-pill"><i class="fas fa-hourglass-half"></i> ' + esc(x.sure) + '</span>';
      return '<div class="sy-card' + (best ? ' best' : '') + '" style="--k:' + ic[1] + '"><div class="sy-ic"><i class="fas ' + ic[0] + '"></i></div><div class="sy-bd"><div class="sy-top"><b>' + esc(x.firma || (x.tur ? label(x.tur) : 'Seçenek')) + '</b>' + (best ? '<span class="sy-tag">EN UCUZ</span>' : '') + '</div>' +
        (pills ? '<div class="hl-pm">' + pills + '</div>' : '') + (x.not ? '<div class="sy-nt">' + esc(x.not) + '</div>' : '') + '</div><div class="sy-pr">' + esc(x.fiyat || 'fiyat yok') + '</div></div>';
    }).join('') + '</div>';
    if (typeof d.kazik_kontrolu === 'string' && d.kazik_kontrolu) h += '<h4><span>Kazık kontrolü</span></h4>' + md(d.kazik_kontrolu);
    var tk = Array.isArray(d.ucuz_bilet_taktikleri) ? d.ucuz_bilet_taktikleri : [];
    if (tk.length) h += '<h4><span>Ucuz bilet taktikleri</span></h4><div class="sy-tips">' + tk.map(function (t) { return '<div class="sy-tip"><i class="fas fa-lightbulb"></i><span>' + esc(t) + '</span></div>'; }).join('') + '</div>';
    if (Array.isArray(d.taktikler) && d.taktikler.length) h += '<h4><span>Bu rotaya özel</span></h4>' + rVal('taktikler', d.taktikler, 0);
    var lk = Array.isArray(d.canli_fiyat_linkleri) ? d.canli_fiyat_linkleri : [];
    if (lk.length) h += '<h4><span>Canlı fiyat / bilet al</span></h4><div class="sy-links">' + lk.map(function (x) { return '<a href="' + esc(x.link) + '" target="_blank" rel="noopener"><i class="fas fa-up-right-from-square"></i> ' + esc(x.site || 'Link') + '</a>'; }).join('') + '</div>';
    if (d.uyari) h += '<div class="hl-note"><i class="fas fa-circle-info"></i> ' + esc(d.uyari) + '</div>';
    if (Array.isArray(d.kaynaklar) && d.kaynaklar.length) h += '<div class="hl-src">' + d.kaynaklar.map(function (x) { return '<a href="' + esc(x.link) + '" target="_blank" rel="noopener">' + esc(String(x.site || 'Kaynak').slice(0, 28)) + '</a>'; }).join('') + '</div>';
    if (d.limit_bitti) h += '<div class="hl-note">Bugünlük hakkın dolmuş görünüyor.</div>';
    if (d.kalan_mesaj != null) h += '<div class="hl-note">Kalan hak: ' + esc(d.kalan_mesaj) + '</div>';
    h += '<div class="hl-row"><button class="hl-btn2" data-act="copyall"><i class="fas fa-copy"></i> Kopyala</button><button class="hl-btn2" data-act="share"><i class="fas fa-share-nodes"></i> Paylaş</button></div></div>';
    return h;
  }
  var SKIPK = { veri_kaynagi: 1, kaynaklar: 1, mekanlar: 1, uyari: 1 };
  function renderResult(d) {
    S.copy = [];
    if (typeof d === 'string') d = { cevap: d };
    if (S.cur && S.cur.id === 'sikayet') { try { var skr = renderSikayet(d); if (skr) return skr; } catch (e) {} }
    if (S.cur && S.cur.id === 'seyahat') { try { var syr = renderSeyahat(d); if (syr) return syr; } catch (e) {} }
    var h = '<div class="hl-res" id="halledRes">';
    if (d.veri_kaynagi) h += '<div class="hl-live"><span class="dot"></span>' + esc(d.veri_kaynagi) + '</div>';
    var hero = (typeof d.karar === 'string' && d.karar) ? d.karar : '';
    if (hero) h += '<div class="hl-hero"><small>KARAR</small><div>' + md(hero) + '</div></div>';
    if (Array.isArray(d.mekanlar) && d.mekanlar.length) h += '<h4><span>Sana en yakın yerler</span></h4><div class="hl-places">' + d.mekanlar.map(placeCard).join('') + '</div>';
    var keys = Object.keys(d).filter(function (k) { return !META[k] && !SKIPK[k] && !(hero && k === 'karar') && d[k] != null && d[k] !== '' && !(Array.isArray(d[k]) && !d[k].length); });
    keys.forEach(function (k) {
      var v = d[k];
      var title = (keys.length === 1 && !hero && !d.mekanlar && typeof v === 'string') ? '' : '<h4><span>' + esc(label(k)) + '</span>' + ((typeof v === 'string' && COPYK.test(k) && !isImg(k, v)) ? '<button class="hl-btn2" data-act="copy" data-i="' + (S.copy.push(v) - 1) + '"><i class="fas fa-copy"></i> Kopyala</button>' : '') + '</h4>';
      h += title + rVal(k, v, 0);
    });
    if (!keys.length && !hero && !(d.mekanlar && d.mekanlar.length)) h += '<p>Sonuç boş döndü. Tekrar dene.</p>';
    if (d.uyari) h += '<div class="hl-note"><i class="fas fa-circle-info"></i> ' + esc(d.uyari) + '</div>';
    if (Array.isArray(d.kaynaklar) && d.kaynaklar.length) h += '<div class="hl-src">' + d.kaynaklar.map(function (x) { return '<a href="' + esc(x.link) + '" target="_blank" rel="noopener">' + esc(String(x.site || 'Kaynak').slice(0, 28)) + '</a>'; }).join('') + '</div>';
    if (d.limit_bitti) h += '<div class="hl-note">Bugünlük hakkın dolmuş görünüyor.</div>';
    if (d.kalan_mesaj != null) h += '<div class="hl-note">Kalan hak: ' + esc(d.kalan_mesaj) + '</div>';
    h += '<div class="hl-row"><button class="hl-btn2" data-act="copyall"><i class="fas fa-copy"></i> Kopyala</button><button class="hl-btn2" data-act="share"><i class="fas fa-share-nodes"></i> Paylaş</button>' + (S.cur && S.cur.track ? '<button class="hl-btn2" data-act="track"><i class="fas fa-bell"></i> Fiyat takibine al</button>' : '') + '</div></div>';
    return h;
  }

  // ---------- Ana ekran ----------
  var OTHER_VIEWS = ['forumView', 'dmView', 'sohbetView', 'studioView', 'tvView', 'radioView', 'm3uListView', 'futbolView', 'csRepoView'];
  function buildGrid(q) {
    q = (q || '').toLocaleLowerCase('tr').trim();
    var list = ABILITIES.filter(function (a) { return !q || (a.name + ' ' + a.kw + ' ' + a.desc).toLocaleLowerCase('tr').indexOf(q) > -1; });
    $('halledGrid').innerHTML = list.map(function (a) {
      return '<div class="hl-card" role="button" tabindex="0" data-ab="' + a.id + '" style="--c:' + a.c + '"><div class="hl-ic"><i class="fas ' + a.ic + '"></i></div><span>' + esc(a.name) + '</span></div>';
    }).join('');
    $('halledEmpty').style.display = list.length ? 'none' : '';
    $('halledCount').textContent = list.length + ' yetenek';
  }
  function hideStoreChrome() { document.querySelectorAll('main, .search-container, .stats-section, .categories-nav, .filter-section, .hero, .pagination-container, #siteFooter').forEach(function (el) { el.style.display = 'none'; }); }
  function showStoreChrome() { document.querySelectorAll('main, .search-container, .stats-section, .categories-nav, .filter-section, .hero, #siteFooter').forEach(function (el) { el.style.display = ''; }); var p = $('paginationContainer'); if (p) p.style.display = ''; }
  function isOpen() { var v = $('halledView'); return v && v.style.display !== 'none'; }

  function openHalled() {
    try { if (typeof closeDm === 'function') closeDm(); } catch (e) {}
    var map = { forumView: 'closeForum', sohbetView: 'closeSohbet', studioView: 'closeStudio', tvView: 'closeTv', radioView: 'closeRadio', m3uListView: 'closeM3uList', futbolView: 'closeFutbol', csRepoView: 'closeCsRepo' };
    Object.keys(map).forEach(function (id) { var el = $(id); if (el && el.style.display !== 'none') { try { if (typeof window[map[id]] === 'function') window[map[id]](); else el.style.display = 'none'; } catch (e) { el.style.display = 'none'; } } });
    hideStoreChrome();
    $('halledView').style.display = 'block';
    try { if (typeof umitmodSetActiveNav === 'function') umitmodSetActiveNav('halled'); } catch (e) {}
    $('halledNavBadge').classList.add('active');
    var tb = $('umitTeaserBtn'); if (tb) tb.style.display = 'none';
    buildGrid($('halledSearch').value);
    window.scrollTo(0, 0);
  }
  function closeHalled(silent) {
    stopMetro(); closeSheet();
    $('halledView').style.display = 'none';
    $('halledNavBadge').classList.remove('active');
    if (!silent) { var tb = $('umitTeaserBtn'); if (tb) tb.style.display = ''; showStoreChrome(); }
  }
  window.openHalled = openHalled; window.closeHalled = closeHalled;

  // ---------- Sheet ----------
  function openSheet(a) {
    S.cur = a; S.mode = a.modes ? a.modes[0] : null; S.photos = {}; S.picks = {}; S.file = null; S.loc = null; S.lastData = null; S.chatImg = null;
    var sh = $('halledSheet'); sh.style.setProperty('--c', a.c); sh.style.display = 'block'; sh.scrollTop = 0;
    $('halledChatBar').style.setProperty('--c', a.c);
    $('halledSheetTitle').innerHTML = '<i class="fas ' + a.ic + '" style="color:' + a.c + '"></i> ' + esc(a.name);
    if (a.special === 'acil') renderSos(); else if (a.special === 'chat') renderChat(); else renderForm();
  }
  function closeSheet() { stopMetro(); var sh = $('halledSheet'); if (sh) sh.style.display = 'none'; $('halledChatBar').style.display = 'none'; S.cur = null; }
  function curFields() { return (S.mode ? S.mode.fields : S.cur.fields) || []; }

  function renderForm() {
    var a = S.cur, m = S.mode, h = '<p class="hl-desc">' + esc(a.desc) + '</p>';
    if (a.modes) h += '<div class="hl-modes">' + a.modes.map(function (x) { return '<button type="button" class="hl-mode' + (x === m ? ' on' : '') + '" data-act="mode" data-id="' + x.id + '">' + esc(x.l) + '</button>'; }).join('') + '</div>';
    curFields().forEach(function (f, i) {
      if (f.t === 'text') h += '<label class="hl-lbl">' + esc(f.l) + (f.req ? ' *' : '') + '</label><input class="hl-in" data-k="' + f.k + '" placeholder="' + esc(f.ph || '') + '" autocomplete="off">' + chips(f, 'text');
      else if (f.t === 'ta') h += '<label class="hl-lbl">' + esc(f.l) + (f.req ? ' *' : '') + '</label><textarea class="hl-ta" data-k="' + f.k + '" placeholder="' + esc(f.ph || '') + '"></textarea>' + chips(f, 'text');
      else if (f.t === 'pick') { h += '<label class="hl-lbl">' + esc(f.l) + '</label><div class="hl-chips">' + f.opts.map(function (o, j) { return '<span class="hl-chip' + (((S.picks[f.k] || f.opts[0]) === o) ? ' hl-on' : '') + '"' + (((S.picks[f.k] || f.opts[0]) === o) ? ' style="background:var(--c);color:#06060c"' : '') + ' data-act="pick" data-k="' + f.k + '" data-v="' + esc(o) + '">' + esc(o) + '</span>'; }).join('') + '</div>'; if (!S.picks[f.k]) S.picks[f.k] = f.opts[0]; }
      else if (f.t === 'photo') h += '<label class="hl-lbl">' + esc(f.l) + (f.req ? ' *' : '') + '</label><div class="hl-photos" data-photos="' + f.k + '"></div>';
      else if (f.t === 'file') h += '<label class="hl-lbl">' + esc(f.l) + (f.req ? ' *' : '') + '</label><div class="hl-row" style="margin-top:0"><button type="button" class="hl-btn2" data-act="file" data-i="' + i + '"><i class="fas fa-file-arrow-up"></i> Dosya seç</button><span id="halledFileName" style="font-size:12.5px;color:#b0b0c0;align-self:center">' + (S.file ? esc(S.file.name) : 'Seçilmedi') + '</span></div>';
      else if (f.t === 'loc') h += '<label class="hl-lbl">Konum' + (f.req ? ' *' : ' (isteğe bağlı)') + '</label><div class="hl-loc"><i class="fas fa-location-crosshairs"></i><span id="halledLocTxt" style="flex:1">' + (S.loc ? 'Konum alındı ✓' : 'Konum alınmadı') + '</span><button type="button" class="hl-btn2" data-act="loc">Konumumu al</button></div>';
    });
    var btn = (m && m.btn) || a.btn || 'GÖNDER';
    h += '<button class="hl-btn" id="halledGo" data-act="go">' + esc(btn) + '</button>';
    if (a.alt) h += '<button class="hl-btn" style="background:transparent;color:var(--c);border:1.5px solid var(--c);margin-top:10px" data-act="alt">' + esc(a.alt.btn) + '</button>';
    if (a.tracklist) h += '<div class="hl-row"><button class="hl-btn2" data-act="tracklist"><i class="fas fa-bell"></i> Takip listem</button></div>';
    h += '<div id="halledOut"></div>';
    if (a.vault) h += '<div id="halledVault"></div>';
    $('halledSheetBody').innerHTML = h;
    curFields().forEach(function (f) { if (f.t === 'photo') drawPhotos(f); });
    if (a.vault) drawVault();
  }
  function chips(f) { return f.chips ? '<div class="hl-chips">' + f.chips.map(function (c) { return '<span class="hl-chip" data-act="chip" data-k="' + f.k + '" data-v="' + esc(c) + '">' + esc(c) + '</span>'; }).join('') + '</div>' : ''; }
  function drawPhotos(f) {
    var box = document.querySelector('[data-photos="' + f.k + '"]'); if (!box) return;
    var arr = S.photos[f.k] || [];
    box.innerHTML = arr.map(function (p, i) { return '<div class="hl-ph"><img src="' + p.url + '" alt=""><b data-act="delph" data-k="' + f.k + '" data-i="' + i + '">×</b></div>'; }).join('') +
      (arr.length < f.max ? '<div class="hl-add" data-act="addph" data-k="' + f.k + '"><i class="fas fa-camera"></i>' + (f.max > 1 ? 'Ekle (' + arr.length + '/' + f.max + ')' : 'Fotoğraf') + '</div>' : '');
  }
  function pickPhotos(f) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = f.max > 1;
    inp.onchange = function () {
      var arr = S.photos[f.k] = S.photos[f.k] || [], files = Array.prototype.slice.call(inp.files || []), skipped = false;
      var chain = Promise.resolve();
      files.forEach(function (file) { chain = chain.then(function () { if (arr.length >= f.max) return; return readImage(file).then(function (p) { arr.push(p); }, function (e) { skipped = true; toast(e.message); }); }); });
      chain.then(function () { drawPhotos(f); if (files.length > f.max - 0 && arr.length >= f.max && files.length > arr.length) toast('En fazla ' + f.max + ' fotoğraf eklenebilir.'); });
    };
    inp.click();
  }
  function pickFile(f) {
    var inp = $('halledFileInput'); inp.value = ''; inp.accept = f.accept || '*/*';
    inp.onchange = function () {
      var file = inp.files && inp.files[0]; if (!file) return;
      if (file.size > MAX_BYTES) { toast('15 MB üstü dosyalar atlandı.'); return; }
      readB64(file).then(function (b) { S.file = { name: file.name, type: file.type || 'application/octet-stream', b64: b }; var n = $('halledFileName'); if (n) n.textContent = file.name; }, function (e) { toast(e.message); });
    };
    inp.click();
  }

  // ---------- Gönder ----------
  function collect(extra) {
    var body = {}, fields = curFields(), firstText = '', miss = '', any = false;
    fields.forEach(function (f) {
      if (f.t === 'text' || f.t === 'ta') {
        var el = document.querySelector('[data-k="' + f.k + '"]'), v = el ? el.value.trim() : '';
        if (v) { body[f.k] = v; any = true; if (!firstText) firstText = v; } else if (f.req && !(extra && extra.sen_sec)) miss = miss || f.l;
      } else if (f.t === 'pick') { body[f.k] = S.picks[f.k]; }
      else if (f.t === 'photo') {
        var arr = S.photos[f.k] || [];
        if (arr.length) { any = true; body[f.k] = arr[0].b64; body[f.ks || f.k + 's'] = arr.map(function (p) { return p.b64; }); } else if (f.req) miss = miss || f.l;
      } else if (f.t === 'file') {
        if (S.file) { any = true; body[f.k] = S.file.b64; body.dosya_tipi = S.file.type; body.dosya_adlari = [S.file.name]; body.dosya_adi = S.file.name; } else if (f.req) miss = miss || f.l;
      } else if (f.t === 'loc') {
        if (S.loc) { body.enlem = S.loc.lat; body.boylam = S.loc.lng; body.konum = { lat: S.loc.lat, lng: S.loc.lng }; } else if (f.req) miss = miss || 'Konum';
      }
    });
    var anyReq = (S.mode && S.mode.any) || S.cur.any;
    if (anyReq && !any && !miss) miss = 'Bir metin veya fotoğraf';
    if (firstText) { body.metin = body.metin || firstText; body.soru = firstText; }
    var ex = Object.assign({}, S.mode ? S.mode.extra : {}, extra || {}); Object.keys(ex).forEach(function (k) { body[k] = ex[k]; });
    if (S.cur && S.cur.id === 'sikayet' && body.metin) {
      var u = body.metin, L = [];
      L.push('GÖREV: Aşağıdaki bilgilere göre Türkiye hukukuna uygun, DETAYLI ve PROFESYONEL şikayet metinleri hazırla.');
      L.push('Resmi, saygılı ama net ve kararlı bir dil kullan. Yazım ve noktalama kusursuz olsun. Kısa geçiştirme, her metni tam ve eksiksiz yaz.');
      L.push('Hazır metin: olayı kronolojik anlat (ne zaman, ne oldu, firmaya nasıl ulaşıldı), mağduriyeti ve talebi açıkça belirt, firmaya makul bir süre (7 gün) tanı.');
      L.push('Hakem Heyeti dilekçesi: Başvurulan kurum, başvuran/karşı taraf bilgi alanları, olaylar, hukuki sebepler (6502 sayılı Tüketicinin Korunması Hakkında Kanun ve ilgili yönetmelikler, kargo ise ayrıca Posta Hizmetleri mevzuatı), deliller listesi ve sonuç/talep bölümlerini resmi dilekçe formatında yaz.');
      L.push('Sosyal medya metni: sakin ve ikna edici, hakaret/iftira içermeyen, olay özetini ve talebi içeren, etiket önerili profesyonel bir paylaşım yaz.');
      L.push('Bilgi eksikse köşeli parantezle [doldurulacak alan] bırak. Verilmeyen bilgiyi UYDURMA. Hukuki garanti verme, kısa bir not düş.');
      L.push('ÇIKTI BİÇİMİ: Yalnızca geçerli tek bir JSON nesnesi döndür (kod bloğu ve ek açıklama yok). Anahtarlar tam olarak şunlar olsun: "hazir_metin", "hakem_heyeti_dilekcesi", "sosyal_medya_metni", "uyari". Her değer düz metin olsun (markdown yıldızı kullanma), paragrafları boş satırla ayır. Üç metni de eksiksiz yaz.');
      if (body.firma_adi) L.push('FİRMA: ' + body.firma_adi);
      if (body.siparis_no) L.push('SİPARİŞ/TAKİP/FATURA NO: ' + body.siparis_no);
      if (body.olay_tarihi) L.push('OLAY/TESLİM TARİHİ: ' + body.olay_tarihi);
      if (body.tutar) L.push('ÜRÜN/HİZMET BEDELİ: ' + body.tutar);
      if (body.talep) L.push('TALEP: ' + body.talep);
      L.push('KULLANICININ ANLATIMI: ' + u);
      body.metin = L.join('\n'); body.soru = body.metin;
    }
    return { body: body, miss: miss, text: firstText };
  }
  function run(extra) {
    if (S.busy) return;
    var c = collect(extra);
    if (c.miss) { $('halledOut').innerHTML = '<div class="hl-err"><i class="fas fa-circle-exclamation"></i> Eksik: ' + esc(c.miss) + '. Doldur da devam edelim.</div>'; return; }
    S.busy = true; S.lastForm = c; S.cancel = false;
    var go = $('halledGo'); if (go) go.disabled = true;
    var steps = [(S.mode && S.mode.load) || S.cur.load || 'İşleniyor...', 'Sunucuya bağlanılıyor...', 'Veriler toplanıyor...', 'Cevap hazırlanıyor...', 'Biraz uzadı, sunucu uyanıyor olabilir...'];
    var t0 = Date.now(), outEl = $('halledOut');
    outEl.innerHTML = '<div class="hl-load2"><div class="hl-orb"></div><div class="hl-lt" id="hlLT">' + esc(steps[0]) + '</div><div class="hl-ls" id="hlLS">0 sn</div><div class="hl-bar"><i></i></div><button class="hl-btn2" data-act="cancel">İptal</button></div>';
    var tick = setInterval(function () { var sec = Math.floor((Date.now() - t0) / 1000), i = Math.min(steps.length - 1, Math.floor(sec / 4)), a = $('hlLT'), b = $('hlLS'); if (a) a.textContent = steps[i]; if (b) b.textContent = sec + ' sn'; }, 500);
    function attempt(n) {
      return post(S.cur.ep, c.body, 50000).catch(function (e) {
        if (S.cancel) throw e;
        if (n < 1 && !e.status) { steps[1] = steps[2] = steps[3] = 'Bağlantı yenileniyor, tekrar deniyorum...'; return attempt(n + 1); }
        throw e;
      });
    }
    attempt(0).then(function (d) {
      S.lastData = d; outEl.innerHTML = renderResult(d);
      if (S.cur && S.cur.vault) { var v = lsGet('halledVaultV1', []); var txt = (typeof d === 'string' ? d : (d.ozet || d.cevap || d.sonuc || d.rapor || JSON.stringify(d))); v.unshift({ ad: S.file ? S.file.name : 'Belge', ts: Date.now(), ozet: String(txt).slice(0, 4000) }); lsSet('halledVaultV1', v.slice(0, 40)); drawVault(); }
      var r = $('halledRes'); if (r) r.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function (e) {
      var msg = S.cancel ? 'İptal edildi.' : (e.message || 'Bir şeyler ters gitti, tekrar dene.');
      outEl.innerHTML = '<div class="hl-err"><i class="fas fa-circle-exclamation"></i> ' + esc(msg) + '</div><div class="hl-row"><button class="hl-btn2" data-act="go"><i class="fas fa-rotate-right"></i> Tekrar dene</button></div>';
    }).finally(function () { clearInterval(tick); S.busy = false; var g = $('halledGo'); if (g) g.disabled = false; });
  }
  function drawVault() {
    var box = $('halledVault'); if (!box) return; var v = lsGet('halledVaultV1', []);
    if (!v.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<h4 style="margin:26px 0 6px;font-size:13px;color:var(--c);text-transform:uppercase">Kasam (' + v.length + ')</h4>' + v.map(function (x, i) {
      return '<div class="hl-item"><b>' + esc(x.ad) + '</b> <span style="font-size:11.5px;color:#9a9aa8">' + new Date(x.ts).toLocaleString('tr-TR') + '</span><div style="font-size:13px;margin-top:6px;white-space:pre-wrap;max-height:120px;overflow:hidden">' + esc(x.ozet.slice(0, 400)) + '</div><div class="hl-row"><button class="hl-btn2" data-act="vshow" data-i="' + i + '">Aç</button><button class="hl-btn2 red" data-act="vdel" data-i="' + i + '">Sil</button></div></div>';
    }).join('');
  }

  // ---------- Fiyat takibi ----------
  function doTrack() {
    var d = S.lastData || {}, c = S.lastForm || { body: {} };
    var body = { urun_adi: d.urun_adi || c.body.urun_metni || c.text || 'Ürün', urun_metni: c.body.urun_metni || c.text || '', son_fiyat: d.son_fiyat != null ? d.son_fiyat : (d.fiyat != null ? d.fiyat : undefined), son_fiyat_metni: d.son_fiyat_metni || d.fiyat_metni || '', baslangic_fiyat: d.baslangic_fiyat, baslangic_fiyat_metni: d.baslangic_fiyat_metni || d.fiyat_metni || '' };
    post('takip_ekle', body, 40000).then(function () { toast('Takibe alındı! Fiyat düşünce haber vereceğim.'); }, function (e) { toast(e.message); });
  }
  function showTrackList() {
    $('halledOut').innerHTML = '<div class="hl-load"><div class="hl-spin"></div>Takip listen alınıyor...</div>';
    post('takipler', {}, 60000).then(function (d) {
      var arr = Array.isArray(d) ? d : (d.takipler || d.liste || d.urunler || []);
      if (!arr.length) { $('halledOut').innerHTML = '<div class="hl-res"><p>Henüz takipte ürün yok.</p></div>'; return; }
      $('halledOut').innerHTML = '<div class="hl-res"><h4><span>Takipte (' + arr.length + ')</span></h4>' + arr.map(function (x) {
        return '<div class="hl-item"><b>' + esc(x.urun_adi || x.ad || 'Ürün') + '</b><div style="font-size:13px;margin-top:4px">Başlangıç: ' + esc(x.baslangic_fiyat_metni || x.baslangic_fiyat || '-') + ' · Son: ' + esc(x.son_fiyat_metni || x.son_fiyat || '-') + '</div><div class="hl-row"><button class="hl-btn2 red" data-act="untrack" data-id="' + esc(x.takip_id || x.id || '') + '">Takipten çıkar</button></div></div>';
      }).join('') + '</div>';
    }).catch(function (e) { $('halledOut').innerHTML = '<div class="hl-err">' + esc(e.message) + '</div>'; });
  }

  // ---------- Acil Durum ----------
  function renderSos() {
    var h = '<div class="hl-sos"><a class="call" href="tel:112"><i class="fas fa-phone"></i> 112\'yi ara</a><button class="loc" data-act="sosloc"><i class="fas fa-location-dot"></i> Konumumu paylaş</button></div>';
    h += '<div id="halledSosLoc"></div><p class="hl-desc">Sakin ol. Durumu seç, adımları takip et. Hayati tehlikede önce 112\'yi ara. Sağlık, polis, jandarma ve itfaiye artık TEK numarada.</p>';
    h += SOS.map(function (x, i) { return '<button class="hl-sc" data-act="sos" data-i="' + i + '"><span class="e">' + x.e + '</span><span>' + esc(x.n) + '</span></button>'; }).join('');
    h += '<div class="hl-warn">Bu bilgiler genel ilk yardım rehberidir, profesyonel tıbbi müdahale yerine geçmez. Her acil durumda mutlaka 112\'yi arayın ve sağlık ekibinin talimatlarına uyun.</div>';
    $('halledSheetBody').innerHTML = h;
  }
  function showSos(i) {
    var x = SOS[i], h = '<button class="hl-btn2" data-act="sosback" style="margin-bottom:10px"><i class="fas fa-arrow-left"></i> Tüm Acil Durumlar</button>';
    h += '<h3 style="margin:6px 0;font-size:20px">' + x.e + ' ' + esc(x.n) + '</h3>';
    h += '<div class="hl-sos"><a class="call" href="tel:' + (x.tel || '112') + '"><i class="fas fa-phone"></i> ' + (x.tel || '112') + '\'yi ara</a>' + (x.tel ? '<a class="call" style="background:#b91c1c" href="tel:112">112</a>' : '') + '</div>';
    if (x.cpr) h += '<div class="hl-beat" id="halledBeat">❤️</div><button class="hl-btn2" id="halledMetroBtn" data-act="metro" style="display:block;margin:0 auto 10px">▶ Metronomu başlat (110/dk)</button>';
    h += '<ol class="hl-steps">' + x.s.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>';
    if (x.d && x.d.length) h += '<h4 style="margin:16px 0 4px;font-size:13px;color:#ef4444;text-transform:uppercase">Yapma!</h4><ul class="hl-dont">' + x.d.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    h += '<div class="hl-warn">Genel ilk yardım rehberidir; profesyonel müdahale yerine geçmez. Hayati tehlikede önce 112\'yi ara.</div>';
    $('halledSheetBody').innerHTML = h; $('halledSheet').scrollTop = 0;
  }
  function stopMetro() { if (metro.t) { clearInterval(metro.t); metro.t = null; } metro.on = false; var b = $('halledBeat'); if (b) b.classList.remove('on'); var mb = $('halledMetroBtn'); if (mb) mb.textContent = '▶ Metronomu başlat (110/dk)'; }
  function beep() {
    try {
      metro.ctx = metro.ctx || new (window.AudioContext || window.webkitAudioContext)();
      var o = metro.ctx.createOscillator(), g = metro.ctx.createGain(); o.frequency.value = 880; g.gain.value = 0.25; o.connect(g); g.connect(metro.ctx.destination);
      o.start(); o.stop(metro.ctx.currentTime + 0.06);
    } catch (e) {}
    try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
  }
  function toggleMetro() {
    if (metro.on) { stopMetro(); return; }
    metro.on = true; $('halledBeat').classList.add('on'); $('halledMetroBtn').textContent = '■ Durdur'; beep();
    metro.t = setInterval(beep, Math.round(60000 / 110));
  }
  function sosLocation() {
    var box = $('halledSosLoc'); box.innerHTML = '<div class="hl-load" style="margin:0 0 10px;padding:8px"><div class="hl-spin"></div>Konum alınıyor...</div>';
    getLoc().then(function (p) {
      var url = 'https://maps.google.com/?q=' + p.lat + ',' + p.lng, msg = 'ACİL DURUM! Yardıma ihtiyacım var. Konumum: ' + url;
      box.innerHTML = '<div class="hl-res" style="margin:0 0 12px"><p><b>Konumun:</b> ' + p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) + ' (±' + Math.round(p.acc) + ' m)</p><p>112\'ye bu konumu net söyle.</p><div class="hl-row"><a class="hl-btn2" href="https://wa.me/?text=' + encodeURIComponent(msg) + '" target="_blank" rel="noopener">WhatsApp ile gönder</a><a class="hl-btn2" href="' + url + '" target="_blank" rel="noopener">Haritada aç</a><button class="hl-btn2" data-act="copyloc" data-v="' + esc(msg) + '">Kopyala</button></div></div>';
    }).catch(function () { box.innerHTML = '<div class="hl-err">Konum alınamadı. Adresini 112\'ye sözlü tarif et.</div>'; });
  }

  // ---------- Asistan sohbeti ----------
  function chatHist() { return lsGet('halledChatV1', []); }
  function renderChat() {
    var hist = chatHist();
    var h = '<p class="hl-desc">' + esc(S.cur.desc) + ' Fotoğraf ekleyebilir, istediğini sorabilirsin.</p><div class="hl-chat" id="halledChat">' +
      hist.map(function (m) { return '<div class="hl-msg ' + (m.r === 'u' ? 'u' : 'b') + '">' + (m.r === 'u' ? esc(m.t).replace(/\n/g, '<br>') : md(m.t)) + '</div>'; }).join('') + '</div>' +
      (hist.length ? '<div class="hl-row"><button class="hl-btn2 red" data-act="chatclear">Sohbeti temizle</button></div>' : '');
    $('halledSheetBody').innerHTML = h; $('halledChatBar').style.display = 'block';
    setTimeout(function () { $('halledSheet').scrollTop = $('halledSheet').scrollHeight; }, 30);
  }
  function chatSend() {
    if (S.busy) return;
    var inp = $('halledChatInput'), t = inp.value.trim(); if (!t && !S.chatImg) return;
    var hist = chatHist(); var shown = t || '📷 Fotoğraf'; hist.push({ r: 'u', t: shown }); lsSet('halledChatV1', hist.slice(-60));
    var body = { mesaj: t, soru: t, metin: t, gecmis: hist.slice(-9, -1).map(function (m) { return { rol: m.r === 'u' ? 'user' : 'assistant', metin: m.t }; }) };
    if (S.chatImg) { body.resim_base64 = S.chatImg.b64; body.resimler_base64 = [S.chatImg.b64]; }
    inp.value = ''; S.chatImg = null; $('halledChatAttach').style.color = '#fff';
    renderChat(); S.busy = true;
    var box = $('halledChat'); var typing = document.createElement('div'); typing.className = 'hl-msg b'; typing.textContent = 'Yazıyorum...'; box.appendChild(typing); $('halledSheet').scrollTop = $('halledSheet').scrollHeight;
    post('soru_sor', body).then(function (d) {
      var txt = typeof d === 'string' ? d : (d.cevap || d.yanit || d.sonuc || d.mesaj || d.metin || d.text || JSON.stringify(d));
      var hh = chatHist(); hh.push({ r: 'b', t: String(txt) }); lsSet('halledChatV1', hh.slice(-60));
      if (d && d.limit_bitti) { hh.push({ r: 'b', t: 'Bugünlük mesaj hakkın doldu.' }); lsSet('halledChatV1', hh.slice(-60)); }
    }).catch(function (e) { var hh = chatHist(); hh.push({ r: 'b', t: '⚠️ ' + (e.message || 'Hata') }); lsSet('halledChatV1', hh.slice(-60)); })
      .finally(function () { S.busy = false; if (S.cur && S.cur.special === 'chat') renderChat(); });
  }

  // ---------- Olaylar ----------
  function plainText() { var r = $('halledRes'); return r ? r.innerText : ''; }
  function copyText(t) { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Kopyalandı!'); }, function () { toast('Kopyalanamadı'); }); else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('Kopyalandı!'); } catch (e) {} ta.remove(); } }

  $('halledGrid').addEventListener('click', function (e) { var c = e.target.closest('[data-ab]'); if (!c) return; var a = ABILITIES.filter(function (x) { return x.id === c.getAttribute('data-ab'); })[0]; if (a) openSheet(a); });
  $('halledGrid').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { var c = e.target.closest('[data-ab]'); if (c) { e.preventDefault(); c.click(); } } });
  $('halledSearch').addEventListener('input', function () { buildGrid(this.value); });
  $('halledSheetBack').addEventListener('click', closeSheet);
  $('halledBackToStoreBtn').addEventListener('click', function () { closeHalled(false); if (typeof openStoreHome === 'function') openStoreHome(); });
  $('halledNavBadge').addEventListener('click', function () { if (isOpen()) { closeHalled(false); if (typeof openStoreHome === 'function') openStoreHome(); } else openHalled(); });
  $('halledNavBadge').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.click(); } });
  $('storeNavBadge') && $('storeNavBadge').addEventListener('click', function () { if (isOpen()) closeHalled(false); }, true);
  $('halledChatSend').addEventListener('click', chatSend);
  $('halledChatInput').addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); chatSend(); } });
  $('halledChatAttach').addEventListener('click', function () {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () { var f = inp.files && inp.files[0]; if (!f) return; readImage(f).then(function (p) { S.chatImg = p; $('halledChatAttach').style.color = '#34d399'; toast('Fotoğraf eklendi'); }, function (er) { toast(er.message); }); };
    inp.click();
  });

  $('halledSheetBody').addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t) return; var act = t.getAttribute('data-act'), k = t.getAttribute('data-k'), i = +t.getAttribute('data-i');
    var f = k ? curFields().filter(function (x) { return x.k === k; })[0] : null;
    switch (act) {
      case 'mode': S.mode = S.cur.modes.filter(function (m) { return m.id === t.getAttribute('data-id'); })[0]; S.photos = {}; S.file = null; renderForm(); break;
      case 'chip': var el = document.querySelector('[data-k="' + k + '"]'); if (el) { el.value = t.getAttribute('data-v'); el.focus(); } break;
      case 'pick': S.picks[k] = t.getAttribute('data-v'); t.parentNode.querySelectorAll('.hl-chip').forEach(function (c) { c.classList.toggle('hl-on', c === t); c.style.background = c === t ? 'var(--c)' : ''; c.style.color = c === t ? '#06060c' : ''; }); break;
      case 'addph': if (f) pickPhotos(f); break;
      case 'delph': (S.photos[k] || []).splice(i, 1); if (f) drawPhotos(f); break;
      case 'file': pickFile(curFields()[i]); break;
      case 'loc': var lt = $('halledLocTxt'); lt.textContent = 'Konum alınıyor...'; getLoc().then(function (p) { S.loc = p; lt.textContent = 'Konum alındı ✓'; }, function (er) { lt.textContent = er.message; }); break;
      case 'cancel': S.cancel = true; try { if (S.ctl) S.ctl.abort(); } catch (er) {} break;
      case 'go': run(); break;
      case 'alt': run(S.cur.alt.extra); break;
      case 'copy': copyText(S.copy[i] || ''); break;
      case 'copyall': copyText(plainText()); break;
      case 'skcopy': skCopy(t, skBody(i)); break;
      case 'skall': skCopy(t, skAll()); break;
      case 'skedit': skEdit(t, i); break;
      case 'skgo': var skc = $('skc' + i); if (skc) skc.scrollIntoView({ behavior: 'smooth', block: 'start' }); break;
      case 'skwa': window.open('https://wa.me/?text=' + encodeURIComponent(skBody(i)), '_blank'); break;
      case 'skx': window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(skBody(i)), '_blank'); break;
      case 'skshare': var skt = skBody(i); if (navigator.share) navigator.share({ title: S.cur.name + ' — ÜmitMod', text: skt }).catch(function () {}); else skCopy(null, skt); break;
      case 'share': var tx = plainText(); if (navigator.share) navigator.share({ title: S.cur.name + ' — ÜmitMod', text: tx }).catch(function () {}); else copyText(tx); break;
      case 'track': doTrack(); break;
      case 'tracklist': showTrackList(); break;
      case 'untrack': post('takip_sil', { takip_id: t.getAttribute('data-id') }, 40000).then(function () { toast('Takipten çıkarıldı'); showTrackList(); }, function (er) { toast(er.message); }); break;
      case 'vshow': var vv = lsGet('halledVaultV1', [])[i]; if (vv) $('halledOut').innerHTML = renderResult({ ozet: vv.ozet }); break;
      case 'vdel': var vl = lsGet('halledVaultV1', []); vl.splice(i, 1); lsSet('halledVaultV1', vl); drawVault(); break;
      case 'sos': showSos(i); break;
      case 'sosback': stopMetro(); renderSos(); break;
      case 'sosloc': sosLocation(); break;
      case 'metro': toggleMetro(); break;
      case 'copyloc': copyText(t.getAttribute('data-v')); break;
      case 'chatclear': lsSet('halledChatV1', []); renderChat(); break;
    }
  });

  // Başka bir ekran açılınca (Forum, Sohbet, TV...) Yetenekler'i sessizce kapat
  try {
    var mo = new MutationObserver(function () { if (!isOpen()) return; for (var j = 0; j < OTHER_VIEWS.length; j++) { var v = $(OTHER_VIEWS[j]); if (v && v.style.display !== 'none' && v.style.display !== '') { closeHalled(true); return; } } });
    OTHER_VIEWS.forEach(function (id) { var v = $(id); if (v) mo.observe(v, { attributes: true, attributeFilter: ['style', 'class'] }); });
  } catch (e) {}
  // umitmodSetActiveNav başka sekmeye geçince rozetin 'active' durumunu sıfırlasın
  try { var _san = window.umitmodSetActiveNav; if (typeof _san === 'function') window.umitmodSetActiveNav = function (t) { _san.apply(this, arguments); var b = $('halledNavBadge'); if (b && t !== 'halled') b.classList.remove('active'); }; } catch (e) {}
  buildGrid('');
})();
