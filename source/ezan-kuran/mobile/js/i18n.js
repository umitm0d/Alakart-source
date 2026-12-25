/**
 * KBEM YaHU - Çoklu Dil / i18n (Internationalization) Modülü
 * Desteklenen Diller: Türkçe (tr), English (en), العربية (ar)
 * Telif Hakkı: KBEM Yazılım (Bilal Uslu)
 */

const i18n = (function () {
  'use strict';

  var currentLang = 'tr';
  var STORAGE_KEY = 'kbem_language';

  var dictionary = {
    tr: {
      lang_name: 'Türkçe',
      app_title: 'KBEM YaHU',
      app_subtitle: 'Ezan ve Kur\'an-ı Kerim Asistanı',
      
      // Kurulum Sihirbazı
      setup_title: 'Sistem Yapılandırması',
      setup_lang_select: 'Dil Seçimi / Language',
      language_hero_title: '🌐 Dil Seçimi / Language',
      language_hero_desc: 'Uygulama dilini anında değiştirin',
      setup_sub_1: 'Huzura açılan kapınızı hazırlıyoruz.',
      setup_welcome_badge: 'KBEM YAZILIM • GÜVENLİ KURULUM',
      setup_welcome_title: 'Hoş geldiniz',
      setup_welcome_desc: 'KBEM YaHU; namaz vakitleri, Kur\'an-ı Kerim ve manevi içeriklere sade ve güvenilir erişim için hazırlandı.',
      setup_welcome_card_title: 'Sizin için özenle hazırlandı',
      setup_welcome_card_desc: 'Reklamsız, ücretsiz ve gizliliğinize saygılı bir deneyim sunuyoruz. Kısa kurulumla uygulamayı ihtiyaçlarınıza göre ayarlayabilirsiniz.',
      setup_welcome_pray: 'Hayır dualarınız bizim için kıymetlidir.',
      setup_step1_badge: '%100 Ücretsiz & Sadece Allah Rızası İçin!',
      setup_step1_desc: 'Bu uygulama <span style="color:#fff; font-weight:bold;">KBEM Yazılım (Bilal Uslu)</span> tarafından hiçbir ticari kazanç, reklam veya gizli gelir modeli güdülmeden, tamamen ümmetin ücretsiz yararlanması için geliştirilmiştir.',
      setup_step1_pray: 'Uygulamadan tek beklentimiz samimi bir hayır duanızdır. Teşekkür ederiz.',
      setup_step1_btn: 'Kabul Et ve Başla ▶',

      setup_step2_title: 'Gerekli İzinler',
      setup_step2_desc: 'Uygulamanın tam performansta çalışması için aşağıdaki izinlere ihtiyacı var:',
      setup_perm_loc_name: 'Konum Erişimi',
      setup_perm_loc_desc: 'Namaz vakitlerinin doğru hesaplanması için.',
      setup_perm_notif_name: 'Bildirimler',
      setup_perm_notif_desc: 'Ezan vakitlerinde bildirim almak için.',
      setup_perm_bat_name: 'Batarya Optimizasyonu',
      setup_perm_bat_desc: 'Kesintisiz vakit hesaplamaları için pil optimizasyonunu kapatın.',
      setup_perm_dnd_name: 'Rahatsız Etmeyin',
      setup_perm_dnd_desc: 'Namaz vaktinde cihazı otomatik sessize almak için.',
      setup_btn_grant: 'İzin Ver',
      setup_step2_loc: 'Konum İzni (GPS)',
      setup_step2_loc_desc: 'Bulunduğunuz konuma özel namaz vakitleri ve kıble açısı için gereklidir.',
      setup_step2_notif: 'Bildirim ve Ezan İzni',
      setup_step2_notif_desc: 'Vakit girdiğinde ezan sesi ve hatırlatıcı gönderebilmek için gereklidir.',
      setup_step2_bat: 'Arka Plan & Pil İzni',
      setup_step2_bat_desc: 'Uygulama kapalıyken ezanların tam vaktinde çalabilmesi için gereklidir.',
      setup_step2_btn: 'İzinleri Ayarla & Devam Et ▶',

      setup_step3_title: 'Konum Seçimi',
      setup_step3_desc: 'Namaz vakitlerinin doğru hesaplanması için konumunuzu belirleyin.',
      setup_loc_auto: 'Otomatik',
      setup_loc_manual: 'Manuel',
      setup_loc_find: 'Konumumu Bul',
      setup_loc_nogps: 'Henüz konum alınmadı.',
      setup_loc_city_default: 'İl Seçiniz',
      setup_loc_dist_default: 'Önce İl Seçiniz',
      setup_step3_gps_btn: '📍 GPS ile Otomatik Konum Algıla',
      setup_step3_city_lbl: 'İl Seçimi',
      setup_step3_dist_lbl: 'İlçe Seçimi',
      setup_step3_apply_btn: 'Konumu Kaydet & Uygula',
      setup_step3_skip: 'Varsayılanla Devam Et ▶',

      setup_step4_title: 'Tema Seçimi',
      setup_step4_desc: 'Kullanmak istediğiniz arayüz temasını seçin.',
      setup_theme_islamic_dark: 'İslami Gece',
      setup_theme_islamic_dark_desc: 'Koyu zemin, altın tonları',
      setup_theme_islamic_light: 'İslami Aydınlık',
      setup_theme_islamic_light_desc: 'Açık zemin, altın tonları',
      setup_theme_blue: 'Mavi Işık',
      setup_theme_blue_desc: 'Aydınlık, modern tasarım',
      setup_theme_emerald: 'Kum Zümrütü',
      setup_theme_emerald_desc: 'Kum zemin, 24s vakit çarkı & zümrüt',
      setup_theme_simple: 'Basit Tema',
      setup_theme_simple_desc: 'Sade sayaç ve 2×3 menü',
      setup_step4_guest: 'Misafir Olarak Devam Et ▶',
      setup_step4_login: 'Giriş Yap / Kayıt Ol',

      setup_step5_title: 'Çevrimdışı Paketler Kuruluyor',
      setup_step5_desc: 'Kur\'an-ı Kerim Arapça metni, Türkçe meali ve bir aylık namaz vakitleri güvenli biçimde indiriliyor.',
      setup_dl_status: 'Hazırlanıyor...',
      setup_dl_sub: '604 sayfalık metin Mushafı kuruluyor. Yazı tipi uygulamayla birlikte gelir; tilavetler Kur\'an ekranından seçilerek indirilebilir.',
      setup_dl_retry: 'Tekrar Dene',
      setup_dl_later: 'Sonra İndir',
      setup_step5_download: 'Verileri Çevrimdışı İndir',
      setup_step5_skip: 'Şimdilik Atla & Devam Et ▶',

      setup_step6_title: 'Namaz Vakti Sesleri',
      setup_step6_desc: 'Her vakit için hangi alarm tipinin çalacağını seçin.',
      setup_step6_theme_gold: 'Altın Varak (Klasik)',
      setup_step6_theme_emerald: 'Zümrüt Yeşili',
      setup_step6_theme_midnight: 'Gece Mavisi',
      setup_step6_theme_dark: 'Koyu Tema',
      setup_step6_next: 'Temayı Onayla ▶',

      setup_step7_title: 'Ana Ekran Widget\'ları',
      setup_step7_desc: 'Hangi widget\'ların ana ekranınıza eklenmesini istersiniz?',
      setup_widget_next: 'Sonraki Vakit',
      setup_widget_next_desc: 'Geri sayım ve vakit bilgisi',
      setup_widget_quick: 'Hızlı Erişim',
      setup_widget_quick_desc: 'Kur\'an, Vakitler, Zikirmatik kısayolları',
      setup_widget_daily: 'Günün İçeriği',
      setup_widget_daily_desc: 'Ayet, hadis ve Risale tek sekmeli widget\'ta',
      setup_widget_kerahat: 'Namaz & Kerahat Kadranı',
      setup_widget_kerahat_desc: 'Dinamik renkli kadran, 6 vakit ve kerahat uyarıları',
      setup_widget_wheel: 'Vakit Çarkı (360°)',
      setup_widget_wheel_desc: '9 dilimli dairesel çark, canlı sayaç ve kerahat takibi',
      setup_step7_ezan: 'Tam Ezan',
      setup_step7_beep: 'Kısa Bip',
      setup_step7_silent: 'Sessiz',
      setup_step7_next: 'Ayarları Kaydet ▶',

      setup_step8_title: 'Kurulum Tamamlandı!',
      setup_step8_desc: '<strong style="color:var(--primary);">KBEM YaHU</strong> tamamen ücretsiz, reklamsız ve<br>sadece <strong style="color:var(--primary);">Allah rızası</strong> için dağıtılmaktadır.<br><br>Bu uygulamayı arkadaşlarınıza tavsiye ederek<br>sevabınıza ortak olabilirsiniz.',
      setup_share_btn: 'WhatsApp\'tan Paylaş',
      setup_start_btn: 'Uygulamaya Başla',
      setup_step8_finish: 'Uygulamayı Kullanmaya Başla 🕌',
      setup_btn_back: 'Geri',
      setup_btn_next: 'İleri',

      // Namaz Vakitleri
      fajr: 'İmsak',
      sunrise: 'Güneş',
      dhuhr: 'Öğle',
      asr: 'İkindi',
      maghrib: 'Akşam',
      isha: 'Yatsı',
      
      remaining_time: 'Vaktine Kalan Süre',
      time_until: '{prayer} Vaktine Kalan',
      prayer_entered: 'Vakit Girdi',
      loading: 'Yükleniyor...',
      connection_error: 'Bağlantı Hatası',
      retry: 'Tekrar Dene',

      // Alt Navigasyon
      nav_home: 'Ana Sayfa',
      nav_quran: 'Kur\'an',
      nav_qibla: 'Kıble',
      nav_library: 'Kütüphane',
      nav_menu: 'Menü',

      // Menü Çekmecesi & Grid Modülleri
      menu_all_features: 'Tüm Özellikler',
      menu_sec_worship: '📖 Dini Modüller & İbadet',
      menu_sec_app: '⚙️ Hesap & Uygulama',
      menu_hatim: 'Hatim',
      menu_zikirmatik: 'Zikirmatik',
      menu_zikiryolu: 'Zikir Yolu',
      menu_cuma: 'Cuma Mesajları',
      menu_kaza: 'Kaza Takibi',
      menu_camiler: 'Camiler',
      menu_qibla: 'Kıble Pusulası',
      menu_fav: 'Favoriler',
      menu_sleep: 'Uyku Modu',
      menu_prayer_times: 'Vakitler',
      menu_dua: 'Dua',
      menu_ilmihal: 'İlmihal',
      menu_elifba: 'Elifba',
      menu_zekat: 'Zekat',
      menu_ramazan: 'Ramazan',
      menu_games: 'Oyunlar',
      menu_profile: 'Giriş/Kayıt Panelim',
      menu_notifications: 'Bildirimlerim',
      menu_feedback: 'Geri Bildirim',
      menu_location: 'Konum İşlemleri',
      menu_themes: 'Temalar',
      menu_update: 'Güncelleme',
      menu_settings: 'Ayarlar & Hakkında',

      // Sayfa Başlıkları
      qibla_title: '🧭 Kıble Pusulası',
      qibla_desc: 'Manyetik ve coğrafi hassas kıble yönü tespiti',
      elifba_title: '📖 Kur\'an Akademisi',
      elifba_desc: 'Sıfırdan tecvidli Kur\'an okumayı öğren',
      dua_title: '🤲 Dua Köşesi',
      dua_desc: 'Peygamber duaları ve İslam büyüklerinden özlü niyazlar',
      hadith_title: '📜 Kütüb-i Sitte',
      hadith_desc: 'Büyük hadis külliyatında arama yapın',
      ilmihal_title: '📚 4 Mezhep İlmihali',
      ilmihal_desc: 'Hanefi, Şafii, Maliki, Hanbeli fıkıh ansiklopedisi',
      gunler_title: '🗓️ Dini Günler',
      gunler_desc: 'Diyanet takvimine göre kandil, bayram ve özel günler',
      hatim_title: '📖 Hatim Takibi',
      hatim_desc: 'Mevcut Kur\'an okuma yapısını bozmadan ayrı bir hatim ilerlemesi tutar',
      zikirmatik_title: '📿 Zikirmatik',
      zikirmatik_desc: 'Niyetinize göre sayacınızı kullanın',
      sleep_title: '🌙 Uyku Modu',
      sleep_desc: 'Ekran kapanmadan uygulamayı açık tutun',
      zekat_title: '🪙 Zekat Hesapla',
      zekat_desc: 'Nakit, döviz ve altın varlıklarınızı girip zekatınızı hesaplayın',
      ramadan_title: '🌙 Ramazan Takibi',
      ramadan_desc: 'Oruç ve kaza günlerinizi interaktif takvimden işaretleyin',
      esma_title: '✨ Esmaül Hüsna',
      esma_desc: 'Allah’ın 99 ismi, Arapça yazılışları ve hikmetli anlamları',
      zikiryolu_title: '🛣️ Zikir Yolu',
      zikiryolu_desc: 'Zikir haritanızdaki kilitleri açarak manevi hedeflerinize ilerleyin',
      games_title: '🎮 Eğlen ve Öğren',
      games_desc: 'Dini oyunlarla bilginizi geliştirin ve puanlar kazanın',

      // Zikirmatik Modülü
      select_dhikr: 'Zikir Seçin',
      dhikr_tap: 'Zikret',
      reset_counter: 'Sayacı sıfırla',
      add_custom_dhikr: '+ Kendi zikrini ekle',
      save_dhikr: 'Zikri kaydet',
      statistics: 'İstatistik',
      today_count: 'Bugün',
      total_count: 'Toplam',
      dhikr_types: 'Zikir çeşidi',
      no_dhikr_recorded: 'Henüz zikir kaydı yok.',
      custom_dhikr_name: 'Zikir adı',
      custom_dhikr_arabic: 'Arapça veya okunuşu',
      custom_dhikr_meaning: 'Türkçe anlamı / meali',

      // Dua Modülü
      dua_arabic_text: 'Duanın Arapçası',
      dua_reading: 'Arapça Okunuşu',
      dua_meaning: 'Türkçe Anlamı',
      dua_explanation: 'Açıklama ve Kaynak',
      dua_search_ph: 'Başlık, okunuş, Türkçe veya açıklama...',
      dua_search_lbl: 'Dualarda ara',
      dua_clear: 'Temizle',
      dua_found: '{count} dua bulundu',
      dua_showing: '{count} dua gösteriliyor',
      dua_empty_title: 'Sonuç bulunamadı',
      dua_empty_desc: 'Farklı bir kelimeyle yeniden arayabilirsiniz.',

      // Zekat Modülü
      zk_nisap_amount: 'Nisap Miktarı:',
      zk_gold_basis: '(80.18 gram altın baz alınmıştır)',
      zk_cash_fx: 'Nakit & Döviz',
      zk_tl: 'Türk Lirası (TL)',
      zk_usd: 'Dolar (USD)',
      zk_eur: 'Euro (EUR)',
      zk_gbp: 'Sterlin (GBP)',
      zk_gold_silver: 'Altın & Gümüş',
      zk_gram_gold: 'Gram Altın (24 Ayar)',
      zk_quarter_gold: 'Çeyrek Altın',
      zk_half_gold: 'Yarım Altın',
      zk_full_gold: 'Tam Altın',
      zk_total_wealth: 'Toplam Varlık:',
      zk_your_zakat: 'Zekat Miktarınız:',
      zk_below_nisap: 'Varlığınız Nisap Miktarının Altındadır. Zekat Düşmemektedir.',
      zk_required_nisap: 'Gereken Nisap: {amount} TL',

      // Ramazan Modülü
      rm_fasted: 'Tuttum',
      rm_not_fasted: 'Tutmadım',
      rm_qadha: 'Kaza',
      rm_info_text: 'Karelere tıklayarak o gün için \'Tuttum\', \'Tutmadım\' veya \'Kaza\' durumunu seçebilirsiniz.',
      rm_day_n: 'Ramazan {day}. Gün',
      rm_status_bos: 'Boş',
      rm_status_tuttum: 'Tuttum',
      rm_status_tutmadim: 'Tutmadım',
      rm_status_kaza: 'Kaza',

      // İlmihal Modülü
      ilmihal_cat_all: 'Tüm Kategoriler',
      ilmihal_cat_taharet: 'Taharet (Temizlik)',
      ilmihal_cat_namaz: 'Namaz',
      ilmihal_cat_oruc: 'Oruç',
      ilmihal_cat_zekat: 'Zekat',
      ilmihal_cat_hac: 'Hac',
      ilmihal_search_ph: 'Fıkhi bir kural veya kelime arayın...',
      ilmihal_btn_search: '🔍 Ara',
      ilmihal_found: '<strong>{count}</strong> fıkhi mesele bulundu.',
      ilmihal_common_ruling: 'Ortak Hüküm:',
      ilmihal_empty_title: 'Sonuç Bulunamadı',
      ilmihal_empty_desc: 'Arama terimini veya kategoriyi değiştirin.',

      // Zikir Yolu Modülü
      zy_today: 'Bugün:',
      zy_total: 'Toplam:',
      zy_garden: 'Zikir Bahçesi',
      zy_garden_desc: 'Tamamlanan zikirlerin burada ağaca dönüşür',
      zy_your_garden: 'Bahçen',
      zy_tree_count: '{count} ağaç',
      zy_tree_grows: 'Zikre devam ettikçe ağaçların büyür',
      zy_wisdom_verse: '“Ey iman edenler! Allah’ı çokça zikredin.” (Ahzâb, 33/41)',
      zy_wisdom_hadith: '“Dilin sürekli Allah’ın zikriyle ıslansın.” (Tirmizî, Deavât, 4)',

      // Ana Sayfa Büyük Kartları & Sekmeler
      card_spiritual_journey: 'MANEVİ YOLCULUK',
      card_dhikr_step_desc: 'Adım adım zikirlerle ilerleyin',
      card_names_of_allah: 'ALLAH\'IN 99 İSMİ',
      card_esma_title: 'Esmaül Hüsna',
      card_esma_desc: 'En güzel isimler, anlamları ve zikir faziletleri',
      card_greeting_msg: 'TEBRİK & MESAJ',
      card_cuma_desc: 'Görsel ve yazılı cuma tebrikleri',
      card_tracker_count: 'ÇETELLE & TAKİP',
      card_kaza_desc: 'Kaza namazı ve oruç borçlarınızı takip edin',
      tab_ayet: '📖 Ayet',
      tab_hadis: '📜 Hadis',
      tab_risale: 'Risale',
      title_daily_ayet: 'Günün Ayeti',
      title_daily_hadis: 'Günün Hadisi',
      title_daily_risale: 'Günün Risale Sözü',

      // Ayarlar Ekranı & Başlıkları
      settings_title: '⚙️ Ayarlar',
      settings_desc: 'Uygulama tercihlerini özelleştirin',
      shortcut_adhan: '🕌 Ezan',
      shortcut_quran_offline: '📖 Kur\'an Offline',
      shortcut_perms_notifs: '🛡️ İzinler & Bildirimler',
      shortcut_appearance: '🎨 Görünüm & Uygulama',
      shortcut_about: '🏢 Hakkımızda',
      panel_downloads: '📥 İndirmeler',
      panel_adhan: '🕌 Ezan Ayarları',
      panel_widgets: '🖼️ Ana Ekran Widget\'ları',
      panel_system: '🛡️ Sistem İzinleri & Bildirim Görünümü',
      panel_appearance: '🎨 Görünüm & Uygulama Tercihleri',
      panel_location: '📍 Konum Ayarı',
      panel_community: '💬 Hesap, Yedek & Geri Bildirim',
      panel_about: '🏢 Hakkımızda',

      // Kum Zümrütü (SalahCircle) Dashboard
      sc_period_fajr: 'İMSAK',
      sc_period_sunrise: 'KUŞLUK',
      sc_period_dhuhr: 'ÖĞLE',
      sc_period_asr: 'İKİNDİ',
      sc_period_maghrib: 'AKŞAM',
      sc_period_isha: 'YATSI',
      sc_kerahat_pill: 'KERAHET',
      sc_kerahat_title: 'KERAHAT VAKTİ',
      sc_kerahat_remaining: 'Kalan: {min} dk',
      sc_kerahat_sun: 'Güneş doğuşu kerahatidir. Namaz kılmak mekruhtur.',
      sc_kerahat_mid: 'Öğleye 45 dk kala (İstivâ). Namaz kılmak mekruhtur.',
      sc_kerahat_sunset: 'Akşama 45 dk kala. Yalnızca günün ikindi farzı kılınabilir.',
      sc_tracker_title: 'NAMAZ · BUGÜN · {count}',
      sc_tracker_streak: '🔥 {count} gün seri',
      sc_daily_wisdom_title: '✨ GÜNLÜK MANEVİ HİKMETLER',
      sc_daily_wisdom_badge: 'Ayet · Hadis · Hikmet',
      sc_daily_ayet: '📖 Ayet',
      sc_daily_hadis: '📜 Hadis',
      sc_daily_soz: '💡 Hikmet',
      sc_share_text: 'Metin',
      sc_share_img: 'Görsel',
      sc_qa_quran: 'Kur\'an',
      sc_qa_tasbih: 'Zikirmatik',
      sc_qa_path: 'Zikir Yolu',
      sc_qa_names: 'Esma',
      sc_qa_qadha: 'Kaza Takibi',
      sc_btn_yes: '✓ Evet, Kıldım',
      sc_btn_no: '✕ Hayır',
      sc_prompt_title: 'Namaz Vakti Kontrolü',
      sc_prompt_text: 'Bugünkü {prayer} namazınızı kıldınız mı?',
      p_sabah: 'Sabah',
      p_ogle: 'Öğle',
      p_ikindi: 'İkindi',
      p_aksam: 'Akşam',
      p_yatsi: 'Yatsı',

      // Modallar ve Paneller
      loc_modal_title: '📍 Konum Seç',
      loc_btn_cancel: 'İptal',
      loc_btn_apply: 'Uygula',
      ezan_popup_title: 'Namaz Vakti Girdi',
      ezan_popup_desc: 'Ezan okunuyor...',
      ezan_popup_accept: 'Kabul Et (Amin)',
      fb_modal_title: '💬 Geri Bildirim Gönder',
      notif_inbox_title: '🔔 Bildirimlerim',
      notif_inbox_desc: 'Duyurular ve geri bildirim cevapları burada saklanır.',
      notif_btn_clear: 'Geçmişi Temizle',
      support_modal_title: 'Hayır Yolculuğuna Destek',
      support_hadith: '“Hayra vesile olan, hayrı yapan gibidir.” (Hadis-i Şerif)',
      support_desc: 'Bu hizmetin daha fazla gönüle ulaşmasına vesile olmak isterseniz, dilediğiniz tutarda tamamen gönüllü olarak katkıda bulunabilir ve bu hayır yolculuğuna hissedar olabilirsiniz.',
      support_btn_donate: '💚 Evet, Katkıda Bulundum',

      // Ayarlar & Menü
      settings: 'Ayarlar',
      language: 'Dil / Language',
      theme: 'Tema',
      location: 'Konum',
      qibla: 'Kıble',
      quran: 'Kur\'an',
      hadith: 'Hadis',
      dhikr: 'Zikirmatik',
      religious_days: 'Günler',
      imsakiye: 'İmsakiye',
      close: 'Kapat',
      save: 'Kaydet',
      success: 'Başarılı',
      copied: 'Kopyalandı',
      home: 'Ana Sayfa',
      close_focus_mode: '✕ Odaktan Çık',
      setup_theme_islamic_dark: 'İslami Gece',
      setup_theme_islamic_dark_desc: 'Koyu zemin, altın tonları',
      setup_theme_islamic_light: 'İslami Aydınlık',
      setup_theme_islamic_light_desc: 'Açık zemin, altın tonları',
      setup_theme_blue: 'Mavi Işık',
      setup_theme_blue_desc: 'Aydınlık, modern tasarım',
      setup_theme_emerald: 'Kum Zümrütü',
      setup_theme_emerald_desc: 'Kum zemin, 24s vakit çarkı & zümrüt',
      setup_theme_simple: 'Basit Tema',
      setup_theme_simple_desc: 'Sade sayaç ve 2×3 menü'
    },

    en: {
      lang_name: 'English',
      app_title: 'KBEM YaHU',
      app_subtitle: 'Adhan & Holy Quran Assistant',
      
      // Setup Wizard
      setup_title: 'System Setup',
      setup_lang_select: 'Select Language / Dil',
      language_hero_title: '🌐 Select Language / Dil',
      language_hero_desc: 'Change application language instantly',
      setup_sub_1: 'Preparing your gateway to peace.',
      setup_welcome_badge: 'KBEM SOFTWARE • SECURE SETUP',
      setup_welcome_title: 'Welcome',
      setup_welcome_desc: 'KBEM YaHU is designed for simple, reliable access to prayer times, the Holy Quran, and spiritual content.',
      setup_welcome_card_title: 'Crafted carefully for you',
      setup_welcome_card_desc: 'We offer an ad-free, 100% free experience that respects your privacy. You can customize the app in just a few quick steps.',
      setup_welcome_pray: 'Your sincere prayers are precious to us.',
      setup_step1_badge: '100% Free & For Allah\'s Sake Only!',
      setup_step1_desc: 'This application has been developed by <span style="color:#fff; font-weight:bold;">KBEM Yazılım (Bilal Uslu)</span> without any commercial purpose, ads, or hidden revenue model, solely for the benefit of the Ummah.',
      setup_step1_pray: 'Our only expectation from this application is your sincere prayers. Thank you.',
      setup_step1_btn: 'Accept & Begin ▶',

      setup_step2_title: 'Required Permissions',
      setup_step2_desc: 'The app needs the following permissions to work at full performance:',
      setup_perm_loc_name: 'Location Access',
      setup_perm_loc_desc: 'For accurate calculation of prayer times.',
      setup_perm_notif_name: 'Notifications',
      setup_perm_notif_desc: 'To receive notifications at adhan times.',
      setup_perm_bat_name: 'Battery Optimization',
      setup_perm_bat_desc: 'Disable battery optimization for uninterrupted alarms.',
      setup_perm_dnd_name: 'Do Not Disturb',
      setup_perm_dnd_desc: 'To automatically silence device during prayer times.',
      setup_btn_grant: 'Grant',
      setup_step2_loc: 'Location (GPS)',
      setup_step2_loc_desc: 'Required for accurate local prayer times and Qibla compass direction.',
      setup_step2_notif: 'Notifications & Adhan',
      setup_step2_notif_desc: 'Required to play adhan audio and reminders at prayer times.',
      setup_step2_bat: 'Background & Battery',
      setup_step2_bat_desc: 'Required to play adhan precisely on time even when the screen is locked.',
      setup_step2_btn: 'Configure Permissions & Continue ▶',

      setup_step3_title: 'Location Selection',
      setup_step3_desc: 'Choose your location to calculate accurate local prayer times.',
      setup_loc_auto: 'Auto',
      setup_loc_manual: 'Manual',
      setup_loc_find: 'Find My Location',
      setup_loc_nogps: 'Location not obtained yet.',
      setup_loc_city_default: 'Select City',
      setup_loc_dist_default: 'Select City First',
      setup_step3_gps_btn: '📍 Auto Detect Location via GPS',
      setup_step3_city_lbl: 'City',
      setup_step3_dist_lbl: 'District / Area',
      setup_step3_apply_btn: 'Save & Apply Location',
      setup_step3_skip: 'Continue with Default ▶',

      setup_step4_title: 'Theme Selection',
      setup_step4_desc: 'Select your preferred interface theme.',
      setup_theme_islamic_dark: 'Islamic Night',
      setup_theme_islamic_dark_desc: 'Dark theme, gold accents',
      setup_theme_islamic_light: 'Islamic Light',
      setup_theme_islamic_light_desc: 'Light theme, gold accents',
      setup_theme_blue: 'Blue Light',
      setup_theme_blue_desc: 'Bright, modern design',
      setup_theme_emerald: 'Sand Emerald',
      setup_theme_emerald_desc: 'Sand tone, 24h dial & emerald',
      setup_theme_simple: 'Simple Theme',
      setup_theme_simple_desc: 'Minimal timer and clean menu',
      setup_step4_guest: 'Continue as Guest ▶',
      setup_step4_login: 'Login / Register',

      setup_step5_title: 'Installing Offline Packages',
      setup_step5_desc: 'Downloading Holy Quran text, translation and one month prayer times safely.',
      setup_dl_status: 'Preparing...',
      setup_dl_sub: '604 pages text Quran is being installed. Recitations can be downloaded from Quran screen.',
      setup_dl_retry: 'Retry',
      setup_dl_later: 'Download Later',
      setup_step5_download: 'Download Offline Data',
      setup_step5_skip: 'Skip for Now ▶',

      setup_step6_title: 'Prayer Alert Sounds',
      setup_step6_desc: 'Choose which alert sound should play for each prayer.',
      setup_step6_theme_gold: 'Gold Leaf (Classic)',
      setup_step6_theme_emerald: 'Emerald Green',
      setup_step6_theme_midnight: 'Midnight Blue',
      setup_step6_theme_dark: 'Dark Mode',
      setup_step6_next: 'Confirm Theme ▶',

      setup_step7_title: 'Home Screen Widgets',
      setup_step7_desc: 'Which widgets would you like on your home screen?',
      setup_widget_next: 'Next Prayer',
      setup_widget_next_desc: 'Countdown and prayer time info',
      setup_widget_quick: 'Quick Actions',
      setup_widget_quick_desc: 'Quran, Prayers, Tasbih shortcuts',
      setup_widget_daily: 'Daily Content',
      setup_widget_daily_desc: 'Verse, Hadith & wisdom on single widget',
      setup_step7_ezan: 'Full Adhan',
      setup_step7_beep: 'Short Tone',
      setup_step7_silent: 'Silent',
      setup_step7_next: 'Save Preferences ▶',

      setup_step8_title: 'Setup Complete!',
      setup_step8_desc: '<strong style="color:var(--primary);">KBEM YaHU</strong> is completely free, ad-free, and<br>distributed solely for <strong style="color:var(--primary);">Allah\'s sake</strong>.<br><br>Share this app with your friends to<br>share in the rewards.',
      setup_share_btn: 'Share via WhatsApp',
      setup_start_btn: 'Start Using App',
      setup_step8_finish: 'Start Using YaHU 🕌',
      setup_btn_back: 'Back',
      setup_btn_next: 'Next',
      
      // Prayer Times
      fajr: 'Fajr',
      sunrise: 'Sunrise',
      dhuhr: 'Dhuhr',
      asr: 'Asr',
      maghrib: 'Maghrib',
      isha: 'Isha',
      
      remaining_time: 'Time Remaining',
      time_until: 'Time until {prayer}:',
      prayer_entered: 'Prayer Time',
      loading: 'Loading...',
      connection_error: 'Connection Error',
      retry: 'Retry',

      // Bottom Nav
      nav_home: 'Home',
      nav_quran: 'Quran',
      nav_qibla: 'Qibla',
      nav_library: 'Library',
      nav_menu: 'Menu',

      // Menu Overlay & Grid Modules
      menu_all_features: 'All Features',
      menu_sec_worship: '📖 Islamic Modules & Worship',
      menu_sec_app: '⚙️ Account & App',
      menu_hatim: 'Hatim',
      menu_zikirmatik: 'Tasbih',
      menu_zikiryolu: 'Dhikr Path',
      menu_cuma: 'Friday Cards',
      menu_kaza: 'Qadha',
      menu_camiler: 'Mosques',
      menu_qibla: 'Qibla',
      menu_fav: 'Favorites',
      menu_sleep: 'Sleep Mode',
      menu_prayer_times: 'Prayers',
      menu_dua: 'Dua',
      menu_ilmihal: 'Fiqh',
      menu_elifba: 'Elifba',
      menu_zekat: 'Zakat',
      menu_ramazan: 'Ramadan',
      menu_games: 'Games',
      menu_profile: 'Account / Login',
      menu_notifications: 'Notifications',
      menu_feedback: 'Feedback',
      menu_location: 'Location',
      menu_themes: 'Themes',
      menu_update: 'Updates',
      menu_settings: 'Settings & About',

      // Screen Headers
      qibla_title: '🧭 Qibla Compass',
      qibla_desc: 'Precise magnetic and geographical Qibla finder',
      elifba_title: '📖 Quran Academy',
      elifba_desc: 'Learn Quran reading and Tajweed from scratch',
      dua_title: '🤲 Dua Corner',
      dua_desc: 'Prophetic supplications and heartfelt prayers',
      hadith_title: '📜 Hadith Library',
      hadith_desc: 'Search through authentic hadith collections',
      ilmihal_title: '📚 Islamic Fiqh',
      ilmihal_desc: 'Comprehensive Islamic jurisprudence across schools',
      gunler_title: '🗓️ Islamic Calendar',
      gunler_desc: 'Important Islamic days, holy nights and holidays',
      hatim_title: '📖 Hatim Tracker',
      hatim_desc: 'Track and manage your Quran reading and Juz progress',
      zikirmatik_title: '📿 Tasbih Counter',
      zikirmatik_desc: 'Count and track your daily dhikr with ease',
      sleep_title: '🌙 Sleep Mode',
      sleep_desc: 'Keep screen awake while reading or listening',
      zekat_title: '🪙 Zakat Calculator',
      zekat_desc: 'Calculate annual Zakat on wealth, gold and savings',
      ramadan_title: '🌙 Ramadan Tracker',
      ramadan_desc: 'Interactive calendar to track daily fasts and missed days',
      esma_title: '✨ Asma-ul Husna',
      esma_desc: '99 Names of Allah, meanings and spiritual virtues',
      zikiryolu_title: '🛣️ Dhikr Journey',
      zikiryolu_desc: 'Progress through spiritual milestones with daily dhikr',
      games_title: '🎮 Learn & Play',
      games_desc: 'Islamic knowledge games, quizzes and word puzzles',

      // Zikirmatik Modülü
      select_dhikr: 'Select Dhikr',
      dhikr_tap: 'Tap',
      reset_counter: 'Reset counter',
      add_custom_dhikr: '+ Add custom dhikr',
      save_dhikr: 'Save Dhikr',
      statistics: 'Statistics',
      today_count: 'Today',
      total_count: 'Total',
      dhikr_types: 'Dhikr Types',
      no_dhikr_recorded: 'No dhikr recorded yet.',
      custom_dhikr_name: 'Dhikr name',
      custom_dhikr_arabic: 'Arabic or pronunciation',
      custom_dhikr_meaning: 'English meaning',

      // Dua Modülü
      dua_arabic_text: 'Arabic Text',
      dua_reading: 'Transliteration',
      dua_meaning: 'English Meaning',
      dua_explanation: 'Explanation & Source',
      dua_search_ph: 'Search title, arabic, meaning or source...',
      dua_search_lbl: 'Search in Duas',
      dua_clear: 'Clear',
      dua_found: '{count} duas found',
      dua_showing: 'Showing {count} duas',
      dua_empty_title: 'No results found',
      dua_empty_desc: 'Try searching with different keywords.',

      // Zekat Modülü
      zk_nisap_amount: 'Nisab Threshold:',
      zk_gold_basis: '(Based on 80.18 grams of gold)',
      zk_cash_fx: 'Cash & Currencies',
      zk_tl: 'Turkish Lira (TL)',
      zk_usd: 'US Dollar (USD)',
      zk_eur: 'Euro (EUR)',
      zk_gbp: 'British Pound (GBP)',
      zk_gold_silver: 'Gold & Silver',
      zk_gram_gold: 'Gram Gold (24K)',
      zk_quarter_gold: 'Quarter Gold Coin',
      zk_half_gold: 'Half Gold Coin',
      zk_full_gold: 'Full Gold Coin',
      zk_total_wealth: 'Total Wealth:',
      zk_your_zakat: 'Your Payable Zakat:',
      zk_below_nisap: 'Your wealth is below the Nisab threshold. Zakat is not obligatory.',
      zk_required_nisap: 'Required Nisab: {amount} TL',

      // Ramazan Modülü
      rm_fasted: 'Fasted',
      rm_not_fasted: 'Missed',
      rm_qadha: 'Qadha',
      rm_info_text: 'Tap on any day cell to toggle Fasted, Missed or Qadha status.',
      rm_day_n: 'Ramadan Day {day}',
      rm_status_bos: 'Empty',
      rm_status_tuttum: 'Fasted',
      rm_status_tutmadim: 'Missed',
      rm_status_kaza: 'Qadha',

      // İlmihal Modülü
      ilmihal_cat_all: 'All Categories',
      ilmihal_cat_taharet: 'Purification (Taharah)',
      ilmihal_cat_namaz: 'Prayer (Salah)',
      ilmihal_cat_oruc: 'Fasting (Sawm)',
      ilmihal_cat_zekat: 'Zakat (Alms)',
      ilmihal_cat_hac: 'Pilgrimage (Hajj)',
      ilmihal_search_ph: 'Search fiqh rulings or topics...',
      ilmihal_btn_search: '🔍 Search',
      ilmihal_found: '<strong>{count}</strong> rulings found.',
      ilmihal_common_ruling: 'Consensus Ruling:',
      ilmihal_empty_title: 'No Results Found',
      ilmihal_empty_desc: 'Try different search keywords or categories.',

      // Zikir Yolu Modülü
      zy_today: 'Today:',
      zy_total: 'Total:',
      zy_garden: 'Dhikr Garden',
      zy_garden_desc: 'Your completed dhikr turns into trees here',
      zy_your_garden: 'Your Garden',
      zy_tree_count: '{count} trees',
      zy_tree_grows: 'Your trees grow as you continue dhikr',
      zy_wisdom_verse: '“O you who have believed, remember Allah with much remembrance.” (Al-Ahzab, 33/41)',
      zy_wisdom_hadith: '“Keep your tongue moist with the remembrance of Allah.” (Tirmidhi)',

      // Home Big Cards & Tabs
      card_spiritual_journey: 'SPIRITUAL JOURNEY',
      card_dhikr_step_desc: 'Progress step by step with daily dhikr',
      card_names_of_allah: '99 NAMES OF ALLAH',
      card_esma_title: 'Asma-ul Husna',
      card_esma_desc: 'The most beautiful names, meanings and virtues',
      card_greeting_msg: 'GREETINGS & MESSAGES',
      card_cuma_desc: 'Friday greeting cards and messages',
      card_tracker_count: 'TRACKER & LOG',
      card_kaza_desc: 'Track missed prayers and fasts',
      tab_ayet: '📖 Verse',
      tab_hadis: '📜 Hadith',
      tab_risale: 'Wisdom',
      title_daily_ayet: 'Verse of the Day',
      title_daily_hadis: 'Hadith of the Day',
      title_daily_risale: 'Wisdom of the Day',

      // Settings Screen & Headings
      settings_title: '⚙️ Settings',
      settings_desc: 'Customize application preferences',
      shortcut_adhan: '🕌 Adhan',
      shortcut_quran_offline: '📖 Offline Quran',
      shortcut_perms_notifs: '🛡️ Permissions & Alerts',
      shortcut_appearance: '🎨 Appearance & UI',
      shortcut_about: '🏢 About Us',
      panel_downloads: '📥 Downloads',
      panel_adhan: '🕌 Adhan Settings',
      panel_widgets: '🖼️ Home Screen Widgets',
      panel_system: '🛡️ System Permissions & Alerts',
      panel_appearance: '🎨 Appearance & Preferences',
      panel_location: '📍 Location Settings',
      panel_community: '💬 Account, Backup & Feedback',
      panel_about: '🏢 About Us',

      // Sand Emerald (SalahCircle) Dashboard
      sc_period_fajr: 'FAJR',
      sc_period_sunrise: 'DUHA',
      sc_period_dhuhr: 'DHUHR',
      sc_period_asr: 'ASR',
      sc_period_maghrib: 'MAGHRIB',
      sc_period_isha: 'ISHA',
      sc_kerahat_pill: 'KERAHAT',
      sc_kerahat_title: 'PROHIBITED TIME',
      sc_kerahat_remaining: 'Remaining: {min} min',
      sc_kerahat_sun: 'Sunrise kerahat time. Prayer is makruh.',
      sc_kerahat_mid: '45 min before Dhuhr. Prayer is makruh.',
      sc_kerahat_sunset: '45 min before Maghrib. Only today\'s Asr fard can be prayed.',
      sc_tracker_title: 'PRAYER · TODAY · {count}',
      sc_tracker_streak: '🔥 {count} day streak',
      sc_daily_wisdom_title: '✨ DAILY SPIRITUAL WISDOM',
      sc_daily_wisdom_badge: 'Verse · Hadith · Wisdom',
      sc_daily_ayet: '📖 Verse',
      sc_daily_hadis: '📜 Hadith',
      sc_daily_soz: '💡 Wisdom',
      sc_share_text: 'Text',
      sc_share_img: 'Card',
      sc_qa_quran: 'Quran',
      sc_qa_tasbih: 'Tasbih',
      sc_qa_path: 'Journey',
      sc_qa_names: 'Names',
      sc_qa_qadha: 'Qadha',
      sc_btn_yes: '✓ Yes, Prayed',
      sc_btn_no: '✕ Not yet',
      sc_prompt_title: 'Prayer Check',
      sc_prompt_text: 'Did you pray today\'s {prayer}?',
      p_sabah: 'Fajr',
      p_ogle: 'Dhuhr',
      p_ikindi: 'Asr',
      p_aksam: 'Maghrib',
      p_yatsi: 'Isha',

      // Modals & Panels
      loc_modal_title: '📍 Select Location',
      loc_btn_cancel: 'Cancel',
      loc_btn_apply: 'Apply',
      ezan_popup_title: 'Prayer Time Started',
      ezan_popup_desc: 'Adhan is being called...',
      ezan_popup_accept: 'Accept (Ameen)',
      fb_modal_title: '💬 Send Feedback',
      notif_inbox_title: '🔔 My Notifications',
      notif_inbox_desc: 'Announcements and replies are stored here.',
      notif_btn_clear: 'Clear History',
      support_modal_title: 'Support This Good Cause',
      support_hadith: '“Whoever guides someone to goodness will have a reward like one who did it.”',
      support_desc: 'If you would like to help this service reach more hearts, you may voluntarily contribute any amount and share in this good cause.',
      support_btn_donate: '💚 Yes, I Supported',

      // Settings & Menu
      settings: 'Settings',
      language: 'Language',
      theme: 'Theme',
      location: 'Location',
      qibla: 'Qibla',
      quran: 'Quran',
      hadith: 'Hadith',
      dhikr: 'Tasbih',
      religious_days: 'Calendar',
      imsakiye: 'Timetable',
      close: 'Close',
      save: 'Save',
      success: 'Success',
      copied: 'Copied',
      home: 'Home',
      close_focus_mode: '✕ Exit Focus',
      setup_theme_islamic_dark: 'Islamic Dark',
      setup_theme_islamic_dark_desc: 'Dark background, gold tones',
      setup_theme_islamic_light: 'Islamic Light',
      setup_theme_islamic_light_desc: 'Light background, gold tones',
      setup_theme_blue: 'Blue Light',
      setup_theme_blue_desc: 'Bright & modern design',
      setup_theme_emerald: 'Sand Emerald',
      setup_theme_emerald_desc: 'Sand background, 24h dial & emerald',
      setup_theme_simple: 'Simple Theme',
      setup_theme_simple_desc: 'Simple clock & 2×3 menu'
    },

    ar: {
      lang_name: 'العربية',
      app_title: 'KBEM YaHU',
      app_subtitle: 'مساعد الأذان والقرآن الكريم',
      
      // Setup Wizard
      setup_title: 'إعداد النظام',
      setup_lang_select: 'اختيار اللغة / Language',
      language_hero_title: '🌐 اختيار اللغة / Language',
      language_hero_desc: 'تغيير لغة التطبيق فورياً',
      setup_sub_1: 'نُجهّز بوابتكم نحو السكينة والطمأنينة.',
      setup_welcome_badge: 'برمجيات كبم • إعداد آمن',
      setup_welcome_title: 'أهلاً وسهلاً بكم',
      setup_welcome_desc: 'تم إعداد تطبيق ياهو للوصول الموثوق والسهل إلى مواقيت الصلاة والقرآن الكريم والمحتوى الإيماني.',
      setup_welcome_card_title: 'أُعِدّ بعناية من أجلكم',
      setup_welcome_card_desc: 'نقدم تجربة مجانية تماماً وبدون إعلانات تحترم خصوصيتكم بالكامل. يمكنكم ضبط التطبيق خلال خطوات بسيطة.',
      setup_welcome_pray: 'دعاؤكم الصالح هو أثمن ما نرجوه.',
      setup_step1_badge: 'مجاني 100% وخالص لوجه الله تعالى!',
      setup_step1_desc: 'تم تطوير هذا التطبيق بواسطة <span style="color:#fff; font-weight:bold;">KBEM Yazılım (بلال أوسلو)</span> دون أي هدف تجاري أو إعلانات، لوجه الله تعالى ولخدمة الأمة.',
      setup_step1_pray: 'رجاؤنا الوحيد منكم هو الدعاء الصالح بظهر الغيب. جزاكم الله خيراً.',
      setup_step1_btn: 'قبول والبدء ▶',

      setup_step2_title: 'الأذونات المطلوبة',
      setup_step2_desc: 'يحتاج التطبيق للأذونات التالية ليعمل بأعلى دقة وكفاءة:',
      setup_perm_loc_name: 'الوصول للموقع',
      setup_perm_loc_desc: 'لحساب مواقيت الصلاة واتجاه القبلة بدقة.',
      setup_perm_notif_name: 'الإشعارات',
      setup_perm_notif_desc: 'لتلقي التنبيهات والأذان عند دخول الأوقات.',
      setup_perm_bat_name: 'تحسين البطارية',
      setup_perm_bat_desc: 'إيقاف تحسين البطارية لضمان تشغيل الأذان في موعده.',
      setup_perm_dnd_name: 'عدم الإزعاج',
      setup_perm_dnd_desc: 'لكتم صوت الهاتف تلقائياً أثناء الصلاة.',
      setup_btn_grant: 'منح الإذن',
      setup_step2_loc: 'إذن الموقع (GPS)',
      setup_step2_loc_desc: 'ضروري لتحديد مواقيت الصلاة واتجاه القبلة بدقة متناهية.',
      setup_step2_notif: 'إذن الإشعارات والأذان',
      setup_step2_notif_desc: 'ضروري لسماع صوت الأذان والتنبيهات في أوقات الصلاة.',
      setup_step2_bat: 'إذن العمل في الخلفية والبطارية',
      setup_step2_bat_desc: 'ضروري لرفع الأذان في وقته حتى عند إغلاق شاشة الهاتف.',
      setup_step2_btn: 'ضبط الأذونات والمتابعة ▶',

      setup_step3_title: 'تحديد الموقع',
      setup_step3_desc: 'حدد موقعك لحساب مواقيت الصلاة الصحيحة لمدينتك.',
      setup_loc_auto: 'تلقائي',
      setup_loc_manual: 'يدوي',
      setup_loc_find: 'تحديد موقعي',
      setup_loc_nogps: 'لم يتم تحديد الموقع بعد.',
      setup_loc_city_default: 'اختر المدينة',
      setup_loc_dist_default: 'اختر المدينة أولاً',
      setup_step3_gps_btn: '📍 تحديد الموقع التلقائي عبر GPS',
      setup_step3_city_lbl: 'المدينة',
      setup_step3_dist_lbl: 'المنطقة / القضاء',
      setup_step3_apply_btn: 'حفظ وتطبيق الموقع',
      setup_step3_skip: 'المتابعة بالموقع الافتراضي ▶',

      setup_step4_title: 'اختيار المظهر',
      setup_step4_desc: 'اختر مظهر الواجهة الذي يناسب ذوقك.',
      setup_theme_islamic_dark: 'الليل الإسلامي',
      setup_theme_islamic_dark_desc: 'خلفية داكنة مع لمسات ذهبية',
      setup_theme_islamic_light: 'الضياء الإسلامي',
      setup_theme_islamic_light_desc: 'خلفية فاتحة مع لمسات ذهبية',
      setup_theme_blue: 'النور الأزرق',
      setup_theme_blue_desc: 'تصميم عصري ومشرق',
      setup_theme_emerald: 'زمرد الرمال',
      setup_theme_emerald_desc: 'قرص 24 ساعة تفاعلي ولون زمردي',
      setup_theme_simple: 'النمط البسيط',
      setup_theme_simple_desc: 'عداد أنيق وقائمة مبسطة',
      setup_step4_guest: 'المتابعة كضيف ▶',
      setup_step4_login: 'تسجيل الدخول / إنشاء حساب',

      setup_step5_title: 'تثبيت الحزم دون اتصال',
      setup_step5_desc: 'جاري تحميل نص المصحف الشريف والترجمة ومواقيت الصلاة لشهر كامل بأمان.',
      setup_dl_status: 'جاري التحضير...',
      setup_dl_sub: 'يتم تثبيت المصحف الشريف بـ 604 صفحات. الخط مدمج مع التطبيق ويمكن تنزيل التلاوات لاحقاً.',
      setup_dl_retry: 'إعادة المحاولة',
      setup_dl_later: 'تنزيل لاحقاً',
      setup_step5_download: 'تنزيل البيانات دون اتصال',
      setup_step5_skip: 'تخطي الآن والمتابعة ▶',

      setup_step6_title: 'أصوات الأذان والتنبيه',
      setup_step6_desc: 'اختر نوع التنبيه الصوتي لكل صلاة من الصلوات الخمس.',
      setup_step6_theme_gold: 'الذهب الكلاسيكي',
      setup_step6_theme_emerald: 'الأخضر الزمردي',
      setup_step6_theme_midnight: 'أزرق الليل',
      setup_step6_theme_dark: 'الوضع الداكن',
      setup_step6_next: 'تأكيد المظهر ▶',

      setup_step7_title: 'عناصر الشاشة الرئيسية (ودجت)',
      setup_step7_desc: 'أي العناصر تود إضافتها على شاشتك الرئيسية؟',
      setup_widget_next: 'الصلاة القادمة',
      setup_widget_next_desc: 'العد التنازلي ووقت الصلاة',
      setup_widget_quick: 'الوصول السريع',
      setup_widget_quick_desc: 'اختصارات للقرآن والمواقيت والتسبيح',
      setup_widget_daily: 'محتوى اليوم',
      setup_widget_daily_desc: 'الآية والحديث والحكمة في مكان واحد',
      setup_step7_ezan: 'أذان كامل',
      setup_step7_beep: 'نغمة قصيرة',
      setup_step7_silent: 'صامت',
      setup_step7_next: 'حفظ الإعدادات ▶',

      setup_step8_title: 'اكتمل الإعداد بنجاح!',
      setup_step8_desc: '<strong style="color:var(--primary);">تطبيق ياهو</strong> مجاني تماماً وبلا إعلانات،<br>صُمم ونُشر <strong style="color:var(--primary);">لوجه الله تعالى</strong>.<br><br>شارك التطبيق مع أحبابك لتشاركهم الأجر والثواب.',
      setup_share_btn: 'مشاركة عبر واتساب',
      setup_start_btn: 'بدء استخدام التطبيق',
      setup_step8_finish: 'ابدأ باستخدام ياهو 🕌',
      setup_btn_back: 'رجوع',
      setup_btn_next: 'التالي',
      
      // Prayer Times
      fajr: 'الفجر',
      sunrise: 'الشروق',
      dhuhr: 'الظهر',
      asr: 'العصر',
      maghrib: 'المغرب',
      isha: 'العشاء',
      
      remaining_time: 'الوقت المتبقي',
      time_until: 'المتبقي لصلاة {prayer}:',
      prayer_entered: 'حان وقت الصلاة',
      loading: 'جاري التحميل...',
      connection_error: 'خطأ في الاتصال',
      retry: 'إعادة المحاولة',

      // Bottom Nav
      nav_home: 'الرئيسية',
      nav_quran: 'القرآن',
      nav_qibla: 'القبلة',
      nav_library: 'المكتبة',
      nav_menu: 'القائمة',

      // Menu Overlay & Grid Modules
      menu_all_features: 'كافة الميزات',
      menu_sec_worship: '📖 الوحدات الدينية والعبادات',
      menu_sec_app: '⚙️ الحساب والتطبيق',
      menu_hatim: 'الختمة',
      menu_zikirmatik: 'المسبحة',
      menu_zikiryolu: 'المسار',
      menu_cuma: 'رسائل الجمعة',
      menu_kaza: 'القضاء',
      menu_camiler: 'المساجد',
      menu_qibla: 'القبلة',
      menu_fav: 'المفضلة',
      menu_sleep: 'وضع النوم',
      menu_prayer_times: 'المواقيت',
      menu_dua: 'الأدعية',
      menu_ilmihal: 'الفقه',
      menu_elifba: 'تعليم القرآن',
      menu_zekat: 'الزكاة',
      menu_ramazan: 'رمضان',
      menu_games: 'الألعاب',
      menu_profile: 'لوحة الحساب',
      menu_notifications: 'إشعاراتي',
      menu_feedback: 'الملاحظات',
      menu_location: 'الموقع',
      menu_themes: 'السمات',
      menu_update: 'التحديثات',
      menu_settings: 'الإعدادات',

      // Screen Headers
      qibla_title: '🧭 بوصلة القبلة',
      qibla_desc: 'تحديد دقيق لاتجاه القبلة المشرفة جغرافياً ومغناطيسياً',
      elifba_title: '📖 تعليم القرآن الكريم',
      elifba_desc: 'تعلم قراءة القرآن وأحكام التجويد خطوة بخطوة',
      dua_title: '🤲 ركن الأدعية والأذكار',
      dua_desc: 'أدعية نبوية مأثورة ومناجاة من جوامع الكلم',
      hadith_title: '📜 موسوعة الحديث الشريف',
      hadith_desc: 'البحث في أمهات كتب الحديث النبوي الشريف',
      ilmihal_title: '📚 موسوعة الفقه الإسلامي',
      ilmihal_desc: 'أحكام الفقه والعبادات على المذاهب الفقهية الأربعة',
      gunler_title: '🗓️ المناسبات الدينية',
      gunler_desc: 'تقويم الأيام والليالي المباركة والأعياد والمناسبات',
      hatim_title: '📖 متابعة الختمة القرآنية',
      hatim_desc: 'متابعة وإدارة تلاوة القرآن الكريم والأجزاء',
      zikirmatik_title: '📿 المسبحة الإلكترونية',
      zikirmatik_desc: 'عداد الأذكار اليومية والتسبيح بسهولة ويسر',
      sleep_title: '🌙 وضع النوم',
      sleep_desc: 'إبقاء الشاشة مفعلة أثناء القراءة والتسبيح',
      zekat_title: '🪙 حساب الزكاة',
      zekat_desc: 'حساب زكاة المال والذهب والمدخرات بحسب النصاب',
      ramadan_title: '🌙 متابعة شهر رمضان',
      ramadan_desc: 'جدول متابعة صيام وقضاء أيام شهر رمضان المبارك',
      esma_title: '✨ أسماء الله الحسنى',
      esma_desc: 'الأسماء الحسنى ومعانيها الجليلة وفضائل الذكر بها',
      zikiryolu_title: '🛣️ مسار الأذكار',
      zikiryolu_desc: 'محطات إيمانية وتدرج بالأذكار اليومية المباركة',
      games_title: '🎮 تعلم والعب',
      games_desc: 'ألعاب وأسئلة إسلامية نافعة لاختبار معلوماتك',

      // Zikirmatik Modülü
      select_dhikr: 'اختر الذكر',
      dhikr_tap: 'سبّح',
      reset_counter: 'إعادة ضبط العداد',
      add_custom_dhikr: '+ أضف ذكراً خاصاً',
      save_dhikr: 'حفظ الذكر',
      statistics: 'الإحصائيات',
      today_count: 'اليوم',
      total_count: 'المجموع',
      dhikr_types: 'أنواع الأذكار',
      no_dhikr_recorded: 'لا يوجد سجل أذكار بعد.',
      custom_dhikr_name: 'اسم الذكر',
      custom_dhikr_arabic: 'النص العربي أو النطق',
      custom_dhikr_meaning: 'المعنى والبيان',

      // Dua Modülü
      dua_arabic_text: 'نص الدعاء باللغة العربية',
      dua_reading: 'النطق والقراءة',
      dua_meaning: 'المعنى والترجمة',
      dua_explanation: 'الشرح والتخريج',
      dua_search_ph: 'ابحث في العنوان أو النص أو المصدر...',
      dua_search_lbl: 'البحث في الأدعية',
      dua_clear: 'مسح',
      dua_found: 'تم العثور على {count} أدعية',
      dua_showing: 'يتم عرض {count} أدعية',
      dua_empty_title: 'لم يتم العثور على نتائج',
      dua_empty_desc: 'يرجى تجربة البحث بكلمات أخرى.',

      // Zekat Modülü
      zk_nisap_amount: 'مقدار النصاب الشرعي:',
      zk_gold_basis: '(اعتماداً على 80.18 غراماً من الذهب)',
      zk_cash_fx: 'النقد والعملات',
      zk_tl: 'الليرة التركية (TL)',
      zk_usd: 'الدولار الأمريكي (USD)',
      zk_eur: 'اليورو (EUR)',
      zk_gbp: 'الجنيه الإسترليني (GBP)',
      zk_gold_silver: 'الذهب والفضة',
      zk_gram_gold: 'غرام ذهب (عيار 24)',
      zk_quarter_gold: 'ربع ليرة ذهبية',
      zk_half_gold: 'نصف ليرة ذهبية',
      zk_full_gold: 'ليرة ذهبية كاملة',
      zk_total_wealth: 'إجمالي الموجودات:',
      zk_your_zakat: 'مقدار الزكاة الواجبة:',
      zk_below_nisap: 'أموالكم لم تبلغ النصاب الشرعي، ولا تجب عليكم الزكاة حالياً.',
      zk_required_nisap: 'النصاب المطلوب: {amount} TL',

      // Ramazan Modülü
      rm_fasted: 'صمت',
      rm_not_fasted: 'لم أصم',
      rm_qadha: 'قضاء',
      rm_info_text: 'انقر على خانات الأيام لتحديد الحالة: صمت أو لم أصم أو قضاء.',
      rm_day_n: 'رمضان اليوم {day}',
      rm_status_bos: 'فارغ',
      rm_status_tuttum: 'صمت',
      rm_status_tutmadim: 'لم أصم',
      rm_status_kaza: 'قضاء',

      // İlmihal Modülü
      ilmihal_cat_all: 'جميع الفئات',
      ilmihal_cat_taharet: 'الطهارة والنظافة',
      ilmihal_cat_namaz: 'الصلاة وأحكامها',
      ilmihal_cat_oruc: 'الصيام وأحكامه',
      ilmihal_cat_zekat: 'الزكاة والصدقات',
      ilmihal_cat_hac: 'الحج والعمرة',
      ilmihal_search_ph: 'ابحث عن مسألة أو حكم فقهي...',
      ilmihal_btn_search: '🔍 بحث',
      ilmihal_found: 'تم العثور على <strong>{count}</strong> مسألة فقهية.',
      ilmihal_common_ruling: 'الحكم المتفق عليه:',
      ilmihal_empty_title: 'لم يتم العثور على نتائج',
      ilmihal_empty_desc: 'يرجى تعديل كلمات البحث أو تغيير الفئة.',

      // Zikir Yolu Modülü
      zy_today: 'اليوم:',
      zy_total: 'المجموع:',
      zy_garden: 'حديقة الأذكار',
      zy_garden_desc: 'تتحول أذكارك المكتملة هنا إلى أشجار يانعة',
      zy_your_garden: 'حديقتك',
      zy_tree_count: '{count} شجرة',
      zy_tree_grows: 'تنمو أشجارك بازدياد أذكارك واستمرارك',
      zy_wisdom_verse: '«يَا أَيُّهَا الَّذِينَ آمَنُوا اذْكُرُوا اللَّهَ ذِكْرًا كَثِيرًا» (الأحزاب، 33/41)',
      zy_wisdom_hadith: '«لَا يَزَالُ لِسَانُكَ رَطْبًا مِنْ ذِكْرِ اللَّهِ» (الترمذي)',

      // Home Big Cards & Tabs
      card_spiritual_journey: 'رحلة إيمانية',
      card_dhikr_step_desc: 'تدرج خطوة بخطوة مع الأذكار اليومية',
      card_names_of_allah: 'أسماء الله الحسنى',
      card_esma_title: 'أسماء الله الحسنى',
      card_esma_desc: 'الأسماء الحسنى ومعانيها وفضائل الذكر بها',
      card_greeting_msg: 'تهاني ورسائل',
      card_cuma_desc: 'تهاني وبطاقات يوم الجمعة المباركة',
      card_tracker_count: 'متابعة وسجل',
      card_kaza_desc: 'متابعة قضاء الصلوات والصيام الفائت',
      tab_ayet: '📖 آية',
      tab_hadis: '📜 حديث',
      tab_risale: 'حكمة',
      title_daily_ayet: 'آية اليوم',
      title_daily_hadis: 'حديث اليوم',
      title_daily_risale: 'حكمة اليوم',

      // Settings Screen & Headings
      settings_title: '⚙️ الإعدادات',
      settings_desc: 'تخصيص تفضيلات وخيارات التطبيق',
      shortcut_adhan: '🕌 الأذان',
      shortcut_quran_offline: '📖 القرآن دون اتصال',
      shortcut_perms_notifs: '🛡️ الأذونات والتنبيهات',
      shortcut_appearance: '🎨 المظهر والتطبيق',
      shortcut_about: '🏢 حول التطبيق',
      panel_downloads: '📥 التنزيلات',
      panel_adhan: '🕌 إعدادات الأذان',
      panel_widgets: '🖼️ ودجت الشاشة الرئيسية',
      panel_system: '🛡️ أذونات النظام والإشعارات',
      panel_appearance: '🎨 تفضيلات المظهر والتطبيق',
      panel_location: '📍 إعدادات الموقع',
      panel_community: '💬 الحساب والنسخ الاحتياطي',
      panel_about: '🏢 حول التطبيق',

      // Sand Emerald (SalahCircle) Dashboard
      sc_period_fajr: 'الفجر',
      sc_period_sunrise: 'الضحى',
      sc_period_dhuhr: 'الظهر',
      sc_period_asr: 'العصر',
      sc_period_maghrib: 'المغرب',
      sc_period_isha: 'العشاء',
      sc_kerahat_pill: 'كراهة',
      sc_kerahat_title: 'وقت الكراهة',
      sc_kerahat_remaining: 'المتبقي: {min} دقيقة',
      sc_kerahat_sun: 'وقت كراهة شروق الشمس. تكره فيه الصلاة.',
      sc_kerahat_mid: 'قبل الظهر بـ 45 دقيقة (الاستواء). تكره فيه الصلاة.',
      sc_kerahat_sunset: 'قبل المغرب بـ 45 دقيقة. لا يصلى إلا فرض العصر لليوم.',
      sc_tracker_title: 'الصلوات · اليوم · {count}',
      sc_tracker_streak: '🔥 سلسلة {count} أيام',
      sc_daily_wisdom_title: '✨ حِكَم ومواعظ يومية',
      sc_daily_wisdom_badge: 'آية · حديث · حكمة',
      sc_daily_ayet: '📖 آية',
      sc_daily_hadis: '📜 حديث',
      sc_daily_soz: '💡 حكمة',
      sc_share_text: 'نص',
      sc_share_img: 'بطاقة',
      sc_qa_quran: 'القرآن',
      sc_qa_tasbih: 'المسبحة',
      sc_qa_path: 'المسار',
      sc_qa_names: 'الأسماء',
      sc_qa_qadha: 'القضاء',
      sc_btn_yes: '✓ نعم، صليت',
      sc_btn_no: '✕ لا بعد',
      sc_prompt_title: 'متابعة الصلاة',
      sc_prompt_text: 'هل صليت صلاة {prayer} اليوم؟',
      p_sabah: 'الصبح',
      p_ogle: 'الظهر',
      p_ikindi: 'العصر',
      p_aksam: 'المغرب',
      p_yatsi: 'العشاء',

      // Modals & Panels
      loc_modal_title: '📍 اختيار الموقع',
      loc_btn_cancel: 'إلغاء',
      loc_btn_apply: 'تطبيق',
      ezan_popup_title: 'حان وقت الصلاة',
      ezan_popup_desc: 'يُرفع الأذان الآن...',
      ezan_popup_accept: 'تقبل الله (آمين)',
      fb_modal_title: '💬 إرسال ملاحظات',
      notif_inbox_title: '🔔 إشعاراتي',
      notif_inbox_desc: 'الإعلانات والردود تُحفظ هنا.',
      notif_btn_clear: 'مسح السجل',
      support_modal_title: 'دعم مسيرة الخير',
      support_hadith: '«الدَّالُّ عَلَى الخَيْرِ كَفَاعِلِهِ» (حديث شريف)',
      support_desc: 'إذا أردتم المساهمة في إيصال هذا الخير إلى المزيد من القلوب، يمكنكم المساهمة تطوعاً بأي مبلغ لتكونوا شركاء في الأجر.',
      support_btn_donate: '💚 نعم، ساهمت',

      // Settings & Menu
      settings: 'الإعدادات',
      language: 'اللغة',
      theme: 'المظهر',
      location: 'الموقع',
      qibla: 'القبلة',
      quran: 'القرآن',
      hadith: 'الحديث',
      dhikr: 'المسبحة',
      religious_days: 'المناسبات',
      imsakiye: 'الإمساكية',
      close: 'إغلاق',
      save: 'حفظ',
      success: 'تم بنجاح',
      copied: 'تم النسخ',
      home: 'الرئيسية',
      close_focus_mode: '✕ إنهاء التركيز',
      setup_theme_islamic_dark: 'ليلي إسلامي',
      setup_theme_islamic_dark_desc: 'خلفية داكنة، لمسات ذهبية',
      setup_theme_islamic_light: 'نهاري إسلامي',
      setup_theme_islamic_light_desc: 'خلفية فاتحة، لمسات ذهبية',
      setup_theme_blue: 'الضوء الأزرق',
      setup_theme_blue_desc: 'مظهر عصري ومريح',
      setup_theme_emerald: 'زمرد الرمال',
      setup_theme_emerald_desc: 'قرص 24 ساعة وزمرّد هادئ',
      setup_theme_simple: 'السمة البسيطة',
      setup_theme_simple_desc: 'أرقام واضحة وقائمة 2×3'
    }
  };

  /**
   * Cihazın sistem dilini algılar
   */
  function detectSystemLanguage() {
    var navLang = (navigator.language || navigator.userLanguage || 'tr').toLowerCase();
    if (navLang.indexOf('ar') === 0) return 'ar';
    if (navLang.indexOf('en') === 0) return 'en';
    return 'tr';
  }

  /**
   * Dil modülünü başlatır
   */
  function init() {
    var saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      saved = detectSystemLanguage();
      localStorage.setItem(STORAGE_KEY, saved);
    }
    setLanguage(saved, false);
  }

  /**
   * Dili değiştirir ve arayüzü günceller
   */
  function setLanguage(lang, syncUi) {
    if (!dictionary[lang]) lang = 'tr';
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);

    // RTL / LTR ayarlaması
    var htmlEl = document.documentElement;
    var bodyEl = document.body;
    if (lang === 'ar') {
      htmlEl.setAttribute('lang', 'ar');
      htmlEl.setAttribute('dir', 'rtl');
      if (bodyEl) bodyEl.classList.add('is-rtl');
    } else {
      htmlEl.setAttribute('lang', lang);
      htmlEl.setAttribute('dir', 'ltr');
      if (bodyEl) bodyEl.classList.remove('is-rtl');
    }

    // Arayüzdeki çevirileri uygula
    applyTranslations();

    // Dil seçici butonlarının aktiflik durumunu güncelle
    updateLangSwitcherUi();

    // Modülleri yenile
    if (typeof renderZikir === 'function') {
      try { renderZikir(); } catch(e) {}
    }
    if (typeof initDuaKosesi === 'function' && document.getElementById('duaScreen')?.classList.contains('active')) {
      try { initDuaKosesi(); } catch(e) {}
    }
    if (typeof hesaplaZekat === 'function' && document.getElementById('zekatScreen')?.classList.contains('active')) {
      try { hesaplaZekat(); } catch(e) {}
    }
    if (typeof initRamazanTakibi === 'function' && document.getElementById('ramazanScreen')?.classList.contains('active')) {
      try { initRamazanTakibi(); } catch(e) {}
    }
    if (typeof searchIlmihal === 'function' && document.getElementById('ilmihalScreen')?.classList.contains('active')) {
      try { searchIlmihal(); } catch(e) {}
    }
    if (typeof initZikirYolu === 'function' && document.getElementById('zikiryoluScreen')?.classList.contains('active')) {
      try { initZikirYolu(); } catch(e) {}
    }
    if (typeof initEsmaulHusna === 'function' && document.getElementById('esmaulhusnaScreen')?.classList.contains('active')) {
      try { initEsmaulHusna(); } catch(e) {}
    }

    // Dashboard ve Vakit bileşenlerini tazele
    if (typeof window.updateSalahCircleDashboard === 'function') {
      try { window.updateSalahCircleDashboard(); } catch(e) {}
    }
    if (typeof updateCountdowns === 'function') {
      try { updateCountdowns(); } catch(e) {}
    }
    if (typeof renderPrayerGrid === 'function' && typeof todayTimes !== 'undefined' && todayTimes.Fajr) {
      try { renderPrayerGrid(); } catch(e) {}
    }
  }

  /**
   * Anahtar kelime çevirisini döndürür
   */
  function t(key, params) {
    var langObj = dictionary[currentLang] || dictionary['tr'];
    var text = langObj[key] || dictionary['tr'][key] || key;
    if (params && typeof params === 'object') {
      Object.keys(params).forEach(function (p) {
        text = text.replace(new RegExp('\\{' + p + '\\}', 'g'), params[p]);
      });
    }
    return text;
  }

  /**
   * DOM içindeki data-i18n nitelikli elemanları günceller
   */
  function applyTranslations() {
    var elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      if (key) {
        var translated = t(key);
        if (translated.indexOf('<') !== -1) {
          el.innerHTML = translated;
        } else {
          el.textContent = translated;
        }
      }
    });

    var placeholders = document.querySelectorAll('[data-i18n-placeholder]');
    placeholders.forEach(function (el) {
      var key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', t(key));
      }
    });

    var titles = document.querySelectorAll('[data-i18n-title]');
    titles.forEach(function (el) {
      var key = el.getAttribute('data-i18n-title');
      if (key) {
        el.setAttribute('title', t(key));
      }
    });
  }

  /**
   * Dil seçici butonlarının durumunu günceller
   */
  function updateLangSwitcherUi() {
    var buttons = document.querySelectorAll('.lang-btn, [data-lang-btn], .btn-lang');
    buttons.forEach(function (btn) {
      var targetLang = btn.getAttribute('data-lang') || btn.getAttribute('data-lang-btn');
      if (targetLang === currentLang) {
        btn.classList.add('active');
        btn.style.borderColor = 'var(--primary, #b89047)';
        btn.style.background = 'rgba(184,144,71,0.25)';
        btn.style.fontWeight = 'bold';
      } else {
        btn.classList.remove('active');
        btn.style.borderColor = 'rgba(255,255,255,0.15)';
        btn.style.background = 'rgba(255,255,255,0.05)';
        btn.style.fontWeight = 'normal';
      }
    });

    var langSelectEl = document.getElementById('settingLanguageSelect');
    if (langSelectEl) {
      langSelectEl.value = currentLang;
    }
  }

  return {
    init: init,
    setLanguage: setLanguage,
    getCurrentLanguage: function () { return currentLang; },
    t: t,
    applyTranslations: applyTranslations,
    updateLangSwitcherUi: updateLangSwitcherUi,
    dictionary: dictionary
  };
})();

// Global erişim
window.i18n = i18n;
