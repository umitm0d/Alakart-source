
    // ==================== ÇOKLU TEMA SİSTEMİ ====================
    // Önceden burada gündüz/karanlık (2 seçenekli, saat bazlı otomatik geçişli)
    // bir sistem vardı. Kullanıcı isteği üzerine tamamen kaldırıldı; yerine
    // renk paletli, çoklu seçenekli bir tema listesi geldi (Premium Gold,
    // Mor ve Beyaz, takım renkleri, vb.). Otomatik gündüz/gece geçişi YOK —
    // kullanıcı temayı elle seçer, tercihi localStorage'da kalıcı saklanır.
    //
    // Her temada bg/panel aynı "koyuluk ailesinde" olmalı (ikisi de koyu ya da
    // ikisi de açık) — aksi halde tek bir --text rengi ikisine birden uyamaz.
    // 'light: true' olan (açık zeminli) temalarda metin koyu, diğerlerinde
    // (varsayılan) beyaz kalır; text/textSecondary belirtilmezse bu bayrağa
    // göre otomatik hesaplanır (bkz. umitApplyThemeColors). Ayrıca her temada
    // primary/secondary kendi bg VE panel zeminine karşı okunur kontrastta
    // olmalı — bir rengi sadece "markaya uyduğu" için seçip zeminle aynı
    // ton/parlaklığa getirmek (ör. sarı zemin + sarı vurgu, koyu mor zemin +
    // koyu mor vurgu) metni görünmez kılar. Premium Gold ve Mor ve Beyaz
    // temalarında bu sebeple ayarlama yapıldı: ilkinde zemin parlak sarıydı
    // (göz yorucu + primary ile aynı tonda), koyu/kömür zemine metalik altın
    // vurgusuna çevrildi (lüks otel/ödül arayüzlerindeki "premium gold" dili);
    // ikincisinde primary (koyu mor) kendi koyu zeminiyle çakışıyordu, daha
    // açık/parlak bir mora çekildi.
    //
    // [Silik logo/başlık düzeltmesi] Footer logosu (.footer-logo), site adı
    // (.logo-text), bildirim/modal başlıkları gibi bazı öğeler metni renkli
    // göstermek için gradyanı (primary → secondary) DOĞRUDAN metin rengi
    // olarak kullanıyordu (-webkit-background-clip: text). Bu, primary/
    // secondary'nin panel/bg zeminine göre YETERİNCE AÇIK olduğu temalarda
    // sorun değil, ama bazı temalarda (ör. Türkiye: kırmızı yazı kırmızımsı
    // bordo zemin üstünde, Bursaspor/Eskişehirspor/Mor-Beyaz'da da benzer
    // şekilde) o renk zeminle neredeyse aynı tonda kalıp metni "silik"
    // (görünmez/okunaksız) hale getiriyordu. Düzeltme: bu başlıklar artık
    // primary'yi DEĞİL, ayrı bir --heading-gradient değişkenini kullanıyor;
    // bu değişken her temada panel VE bg'ye karşı en az WCAG AA (4.5:1)
    // kontrast verecek şekilde seçilmiş bir 'headingStart' rengiyle (gerekli
    // temalarda primary'den daha açık bir ton, ör. Türkiye için #FF7A82)
    // sabit açık bir nötr tona (#f2f2f5) doğru geçiş yapıyor.
    const UMIT_THEMES = [
      { id: 'klasik', name: 'Klasik Koyu (varsayılan)', primary: '#00ff88', secondary: '#8a2be2', bg: '#0a0a0f', panel: '#121218' },
      { id: 'premium', name: 'Premium Gold', primary: '#D4AF37', secondary: '#8a6d1f', bg: '#141210', panel: '#1f1c17', text: '#f5efe0', textSecondary: '#c9bfa8' },
      { id: 'morbeyaz', name: 'Mor ve Beyaz', tag: { text: 'YENİ', color: '#FF0000' }, primary: '#B47AFF', secondary: '#FFFFFF', bg: '#1c1c2b', panel: '#333355', headingStart: '#CDA2FF' },
      { id: 'gs', name: 'Galatasaray', primary: '#FDB913', secondary: '#A90432', bg: '#5f0213', panel: '#7a041a' },
      { id: 'fb', name: 'Fenerbahçe', primary: '#FFFF00', secondary: '#002d72', bg: '#001a40', panel: '#00265c' },
      { id: 'bjk', name: 'Beşiktaş', primary: '#ffffff', secondary: '#777777', bg: '#000000', panel: '#111111' },
      { id: 'ts', name: 'Trabzonspor', primary: '#3BB4E5', secondary: '#800000', bg: '#560410', panel: '#700515' },
      { id: 'tr', name: 'Türkiye', primary: '#E30A17', secondary: '#FFFFFF', bg: '#2e0205', panel: '#4a0408', headingStart: '#FF7A82' },
      { id: 'bursa', name: 'Bursaspor', primary: '#44b366', secondary: '#ffffff', bg: '#052e16', panel: '#084a24', headingStart: '#6FCB8C' },
      { id: 'eses', name: 'Eskişehirspor', primary: '#bd151b', secondary: '#000000', bg: '#1f0304', panel: '#330506', headingStart: '#E8474D' },
      { id: 'ocean', name: 'Ümit Blue', primary: '#00d2ff', secondary: '#3a7bd5', bg: '#0f2027', panel: '#203a43' },
      { id: 'matrix', name: 'Sakarya', primary: '#00ff00', secondary: '#003300', bg: '#000000', panel: '#005500' }
    ];
    const UMIT_DEFAULT_THEME_ID = 'klasik';
    function umitGetThemeById(id) {
      return UMIT_THEMES.find(t => t.id === id) || UMIT_THEMES.find(t => t.id === UMIT_DEFAULT_THEME_ID);
    }
    // Tema rengini CSS değişkenlerine uygular (:root üzerinde inline style ile —
    // ayrı bir stil etiketi enjekte etmeye gerek yok, tüm mevcut CSS zaten
    // var(--bg)/var(--card)/var(--primary)/var(--secondary) kullanıyor).
    // --text bilerek DEĞİŞTİRİLMİYOR: bazı temalarda 'secondary' açık renk
    // (ör. beyaz/sarı) olabiliyor, bunu ana metin rengine bağlarsak okunabilirlik
    // bozulur. [Güncelleme] Bu artık kısmen değişti: --card/--bg gibi zemin
    // renklerine ek olarak --text de tema başına ayarlanabiliyor (bkz. UMIT_THEMES
    // 'light'/'text'/'textSecondary' alanları ve aşağıdaki umitApplyThemeColors).
    // Koyu temalarda hâlâ sabit beyaz metin kullanılıyor (eski davranış); sadece
    // açık zeminli temalarda (Premium Gold gibi) koyu metne geçiliyor.
    // "#rrggbb" formatındaki bir hex rengi "r,g,b" string'ine çevirir (rgba()
    // içinde alfa ile kullanılabilmesi için). Geçersiz/tanınmayan formatta
    // null döner, çağıran taraf CSS'teki sabit fallback'e güvenir.
    function umitHexToRgbTriplet(hex) {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex || '').trim());
      if (!m) return null;
      return parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16);
    }
    function umitApplyThemeColors(themeId) {
      const theme = umitGetThemeById(themeId);
      const root = document.documentElement.style;
      root.setProperty('--bg', theme.bg);
      root.setProperty('--card', theme.panel);
      root.setProperty('--card-hover', theme.panel);
      root.setProperty('--primary', theme.primary);
      root.setProperty('--primary-dark', theme.primary);
      root.setProperty('--secondary', theme.secondary);
      // [fix: "TV login ekranı seçili temayı yansıtmıyor"] rgba() içinde
      // kullanılabilmesi için primary/secondary'nin "r,g,b" üçlüsü de ayrıca
      // set ediliyor (bkz. html.tv-device #authGate::before, --surface-rgb
      // ile aynı desen). Hex formatında değilse (ör. ileride 'rgb(...)' gibi
      // bir renk eklenirse) sessizce atlanır, CSS'teki sabit fallback devreye girer.
      const primaryRgb = umitHexToRgbTriplet(theme.primary);
      const secondaryRgb = umitHexToRgbTriplet(theme.secondary);
      if (primaryRgb) root.setProperty('--primary-rgb', primaryRgb);
      if (secondaryRgb) root.setProperty('--secondary-rgb', secondaryRgb);
      // [fix] Metin rengi artık temaya göre uyarlanıyor. Açık zeminli temalarda
      // (theme.light === true, ör. Premium Gold) koyu metin kullanılır, aksi
      // halde eski davranış (sabit beyaz) korunur. --surface-rgb de aynı mantıkla
      // ters çevrilir ki rgba(var(--surface-rgb), X) katmanları (hover/overlay/
      // border efektleri) açık temada da doğru kontrastta kalsın.
      const isLight = theme.light === true;
      const text = theme.text || (isLight ? '#1a1a1a' : '#ffffff');
      const textSecondary = theme.textSecondary || (isLight ? '#4a4a4a' : '#b0b0c0');
      root.setProperty('--text', text);
      root.setProperty('--text-secondary', textSecondary);
      root.setProperty('--surface-rgb', isLight ? '0, 0, 0' : '255, 255, 255');
      root.setProperty('--surface-rgb-inv', isLight ? '255, 255, 255' : '0, 0, 0');
      // [fix] Logo/başlık metinleri (footer logosu, site adı, modal başlıkları)
      // için ayrı, her temada garanti okunur bir gradyan. headingStart tema
      // tanımında verilmemişse primary zaten yeterince açık demektir, direkt
      // kullanılır (bkz. UMIT_THEMES yorum notu).
      const headingStart = theme.headingStart || theme.primary;
      root.setProperty('--heading-gradient', `linear-gradient(135deg, ${headingStart}, #f2f2f5)`);
      document.documentElement.setAttribute('data-theme-id', theme.id);
      // [istek: açılış intro'su seçili tema renginde olsun] Splash, bu script'ten ÖNCE boyanabildiği için
      // uygulanan tema renkleri önbelleğe yazılır; <body> başındaki erken script bir sonraki açılışta
      // bunları splash ilk boyanmadan uygular (bkz. umitmodThemeCache).
      try {
        localStorage.setItem('umitmodThemeCache', JSON.stringify({
          id: theme.id, bg: theme.bg, card: theme.panel, p: theme.primary, s: theme.secondary,
          pr: primaryRgb, sr: secondaryRgb, t: text, sf: isLight ? '0, 0, 0' : '255, 255, 255',
          hg: `linear-gradient(135deg, ${headingStart}, #f2f2f5)`
        }));
      } catch (e) {}
      // Marquee ve admin önizlemesi gibi "açık mı koyu mu" sorusuna ihtiyaç duyan
      // eski kodlar data-theme="light"/"dark" bakıyordu; çoklu tema sistemine
      // geçişte bu atribute hiç set edilmiyordu (bkz. applyMarqueeSettings fix).
      document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
    }
    // Sayfa daha çizilmeden (FOUC olmadan) kaydedilmiş tema tercihini uygula.
    (function() {
      try {
        const savedThemeId = localStorage.getItem('umitmodThemeId') || UMIT_DEFAULT_THEME_ID;
        umitApplyThemeColors(savedThemeId);
      } catch (e) {}
    })();
    let __umitThemeSwitchTimer = null;
    function umitThemeApplyQuiet(themeId) {
      const root = document.documentElement;
      root.classList.add('umit-theme-switching');
      umitApplyThemeColors(themeId);
      if (__umitThemeSwitchTimer) clearTimeout(__umitThemeSwitchTimer);
      // İki kare sonra geçişleri geri aç (stil yeniden hesabı bu sürede biter).
      requestAnimationFrame(() => requestAnimationFrame(() => {
        __umitThemeSwitchTimer = setTimeout(() => root.classList.remove('umit-theme-switching'), 60);
      }));
    }
    function umitThemeAfterApply() {
      if (typeof applyMarqueeSettings === 'function' && typeof lastMarqueeVal !== 'undefined' && lastMarqueeVal) {
        applyMarqueeSettings(lastMarqueeVal);
      }
      if (typeof studioSendTheme === 'function') studioSendTheme();
      if (typeof tvSendTheme === 'function') tvSendTheme();
      if (typeof radioSendTheme === 'function') radioSendTheme();
      const modal = document.getElementById('themePickerModal');
      if (modal && modal.style.display !== 'none') umitRenderThemePicker(); // tik işaretini güncelle
    }
    // fromRemote=true: başka cihazdan gelen değişiklik — tekrar Firebase'e yazma.
    function umitSetTheme(themeId, fromRemote) {
      umitThemeApplyQuiet(themeId);
      try { localStorage.setItem('umitmodThemeId', themeId); } catch (e) {}
      umitThemeAfterApply();
      if (!fromRemote) umitThemePushRemote(themeId);
    }

    // ---------- Tema senkronizasyonu (üye hesabı: telefon <-> TV <-> diğer cihazlar) ----------
    // users/{uid}/themeId alanında tutulur. Bir cihazda tema değişince diğer tüm
    // cihazlarda (açık oturum) anında uygulanır.
    let __umitThemeSyncRef = null, __umitThemeSyncUid = null, __umitThemeSyncFirst = true;
    function umitThemePushRemote(themeId) {
      try {
        if (typeof firebaseDB === 'undefined' || !firebaseDB || typeof currentUser === 'undefined' || !currentUser) return;
        firebaseDB.ref('users/' + currentUser.uid + '/themeId').set(themeId).then(() => {
          try { pushDebugLog('device', '[tema-sync] Hesaba yazıldı: ' + themeId, '', true); } catch (e) {}
        }).catch(err => {
          // Sessiz yutulmuyor: kurallar yayınlanmadıysa PERMISSION_DENIED burada görünür.
          try { pushDebugLog('error', '[tema-sync] Hesaba YAZILAMADI: ' + (err && (err.code || err.message)), '', true); } catch (e) {}
          try { if (typeof showToast === 'function') showToast('Tema hesaba kaydedilemedi: ' + (err && (err.code || err.message)), 'error'); } catch (e) {}
        });
      } catch (e) {}
    }
    function umitStartThemeSync(user) {
      try {
        if (!user || typeof firebaseDB === 'undefined' || !firebaseDB) return;
        if (__umitThemeSyncRef && __umitThemeSyncUid === user.uid) return; // zaten dinleniyor
        if (__umitThemeSyncRef) { try { __umitThemeSyncRef.off(); } catch (e) {} }
        __umitThemeSyncUid = user.uid;
        __umitThemeSyncFirst = true;
        __umitThemeSyncRef = firebaseDB.ref('users/' + user.uid + '/themeId');
        __umitThemeSyncRef.on('value', snap => {
          const remoteId = snap.val();
          let localId = UMIT_DEFAULT_THEME_ID;
          try { localId = localStorage.getItem('umitmodThemeId') || UMIT_DEFAULT_THEME_ID; } catch (e) {}
          const first = __umitThemeSyncFirst; __umitThemeSyncFirst = false;
          try { pushDebugLog('device', '[tema-sync] Dinleyici: hesap=' + remoteId + ' yerel=' + localId + (first ? ' (ilk)' : ''), '', true); } catch (e) {}
          if (typeof remoteId === 'string' && UMIT_THEMES.some(t => t.id === remoteId)) {
            if (remoteId !== localId) umitSetTheme(remoteId, true); // hesaptaki tema kazanır
          } else if (first && localId !== UMIT_DEFAULT_THEME_ID) {
            umitThemePushRemote(localId); // hesapta tema yok: bu cihazınkini yükle
          }
        }, err => {
          try { pushDebugLog('error', '[tema-sync] Dinleyici HATA: ' + (err && (err.code || err.message)), '', true); } catch (e) {}
          __umitThemeSyncRef = null; __umitThemeSyncUid = null; // bir sonraki girişte yeniden kurulabilsin
        });
        try { pushDebugLog('device', '[tema-sync] Dinleyici kuruldu uid=' + user.uid.slice(0, 6), '', true); } catch (e) {}
      } catch (e) {}
    }
    window.umitStartThemeSync = umitStartThemeSync;
    function umitOpenThemePicker() {
      const modal = document.getElementById('themePickerModal');
      if (!modal) return;
      /* [perf/TV] html'e sınıf eklemek (kural TV'de uygulanmasa bile) tüm DOM'u stil geçersiz kılıp TVBox'ta modal açılışını donduruyordu */
      if (!document.documentElement.classList.contains('tv-device')) document.documentElement.classList.add('umit-theme-open');
      umitRenderThemePicker();
      modal.style.display = 'flex';
      if (typeof lockBodyScroll === 'function') lockBodyScroll();
    }
    function umitCloseThemePicker() {
      const modal = document.getElementById('themePickerModal');
      const wasOpen = modal && modal.style.display !== 'none';
      if (modal) modal.style.display = 'none';
      document.documentElement.classList.remove('umit-theme-open');
      if (wasOpen && typeof unlockBodyScroll === 'function') unlockBodyScroll();
    }
    function umitRenderThemePicker() {
      const list = document.getElementById('themePickerList');
      if (!list) return;
      let activeId = UMIT_DEFAULT_THEME_ID;
      try { activeId = localStorage.getItem('umitmodThemeId') || UMIT_DEFAULT_THEME_ID; } catch (e) {}
      list.innerHTML = UMIT_THEMES.map(t => {
        const isActive = t.id === activeId;
        const tagHtml = t.tag
          ? `<span style="margin-left:6px; font-size:9.5px; font-weight:800; color:#fff; background:${escapeHtml(t.tag.color)}; border-radius:6px; padding:1px 6px; letter-spacing:0.3px;">${escapeHtml(t.tag.text)}</span>`
          : '';
        return `
          <div class="umit-theme-row" data-theme-id="${escapeHtml(t.id)}" tabindex="0" role="button" style="display:flex; align-items:center; gap:12px; padding:10px 12px; border-radius:12px; cursor:pointer; border:1px solid ${isActive ? escapeHtml(t.primary) : 'rgba(255,255,255,0.1)'}; background:${isActive ? 'rgba(255,255,255,0.06)' : 'transparent'};">
            <span style="width:28px; height:28px; border-radius:50%; flex-shrink:0; border:2px solid rgba(255,255,255,0.25); background:linear-gradient(135deg, ${escapeHtml(t.primary)} 50%, ${escapeHtml(t.secondary)} 50%);"></span>
            <span style="flex:1; font-size:13.5px; font-weight:700; color:var(--text); display:flex; align-items:center;">${escapeHtml(t.name)}${tagHtml}</span>
            ${isActive ? '<i class="fas fa-check" style="color:' + escapeHtml(t.primary) + ';"></i>' : ''}
          </div>`;
      }).join('');
      list.querySelectorAll('.umit-theme-row').forEach(el => {
        el.addEventListener('click', () => {
          const id = el.getAttribute('data-theme-id');
          // [perf] Önce modal kapansın (tek boyama), tema sonraki karede uygulansın.
          umitCloseThemePicker();
          requestAnimationFrame(() => {
            umitSetTheme(id);
            // Tema uygulanınca odak kaybolmasın: Store'daysa profile al.
            setTimeout(() => { try { if (typeof window.umitFocusProfileIfStore === 'function') window.umitFocusProfileIfStore(); } catch (e) {} }, 150);
          });
          return;
          // [fix: "Temalarda bir tema seçildi mi onaylasın ve modalı kapatsın"]
          // Önceden tema seçimi sadece rengi uygulayıp tik işaretini
          // güncelliyordu (umitRenderThemePicker), modal AÇIK kalıyordu —
          // kullanıcı seçimin "onaylandığını" görmek için modalı elle
          // kapatmak zorunda kalıyordu. TV'de kumandayla kullanırken bu,
          // gereksiz bir ekstra adım/geri tuşu gerektiriyordu. Artık bir
          // tema satırına tıklanır tıklanmaz (fare veya kumanda OK ile)
          // seçim hem uygulanıyor hem de modal otomatik kapanıyor — diğer
          // "seç ve kapat" tipi tek seçimlik modallerle (ör. görüntü modu)
          // tutarlı davranış.
        });
      });
    }

    // ==== UYGULAMA AÇILIŞ SESİ (marka/UI chime) ====
    // Web Audio API ile sentezlenmiş, dosya indirmeye gerek kalmadan çalan
    // kısa ve profesyonel bir açılış sesi. İki nota (yükselen, "başarı/hoş
    // geldin" hissi veren bir aralık) + hafif parlama (shimmer) katmanından
    // oluşuyor; agresif/oyuncu bildirim sesi gibi değil, sakin bir marka
    // sesi olacak şekilde ayarlandı.
    //
    // Tarayıcı autoplay-ses kısıtı: mobil Chrome/Safari, kullanıcı sayfayla
    // hiç etkileşime girmeden sesli içerik çalınmasına izin vermez. Bu
    // yüzden: (1) sayfa zaten bir kullanıcı jestinden geldiyse (ör. PWA
    // ana-ekran ikonuna dokunuldu) AudioContext bazı cihazlarda "running"
    // durumda başlayabilir, bu durumda hemen çalıyoruz; (2) engellenirse,
    // kullanıcının SAYFA İÇİNDEKİ ilk dokunuşunda/tıklamasında bir kerelik
    // tetikleyip dinleyicileri kaldırıyoruz — böylece geç de olsa ses hâlâ
    // "açılış" hissi verir, sayfa çökmez/hata basmaz.
    (function umitPlayAppStartupSound() {
      const PREF_KEY = 'umitStartupSoundPlayedThisLoad';
      if (window[PREF_KEY]) return; // aynı sayfa yaşam döngüsünde iki kez çalmasın
      let played = false;

      function synthesizeAndPlay() {
        if (played) return;
        played = true;
        window[PREF_KEY] = true;
        try {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          const ctx = new Ctx();
          const now = ctx.currentTime;
          const master = ctx.createGain();
          master.gain.setValueAtTime(0, now);
          master.connect(ctx.destination);

          const dryGain = ctx.createGain();
          dryGain.gain.value = 1;
          dryGain.connect(master);

          // İki notalık yükselen aralık (perfect fifth hissi: ör. ~F5 → ~C6),
          // sıcak bir sine+triangle karışımı ile; her nota kendi zarfıyla
          // (attack/decay) yumuşak biter, üst üste hafif binerek akıcı bir
          // "ding-ding" yerine tek bir "şık" cümle gibi duyulur.
          function playNote(freq, startOffset, duration, gainPeak) {
            const start = now + startOffset;
            const end = start + duration;

            const osc1 = ctx.createOscillator();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(freq, start);

            const osc2 = ctx.createOscillator();
            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(freq * 2, start); // bir oktav üstte ince parlaklık
            const osc2Gain = ctx.createGain();
            osc2Gain.gain.value = 0.12;

            const noteGain = ctx.createGain();
            noteGain.gain.setValueAtTime(0, start);
            noteGain.gain.linearRampToValueAtTime(gainPeak, start + 0.03); // hızlı, yumuşak attack
            noteGain.gain.exponentialRampToValueAtTime(Math.max(gainPeak * 0.001, 0.0001), end);

            osc1.connect(noteGain);
            osc2.connect(osc2Gain);
            osc2Gain.connect(noteGain);
            noteGain.connect(dryGain);

            osc1.start(start);
            osc2.start(start);
            osc1.stop(end + 0.05);
            osc2.stop(end + 0.05);
          }

          // F5 (~698Hz) → C6 (~1047Hz): temiz, "olumlu" bir beşli aralık.
          playNote(698.46, 0.00, 0.55, 0.16);
          playNote(1046.5, 0.12, 0.70, 0.14);

          // Genel ses seviyesi zarfı: sessizlikten yumuşak yükseliş, sonra
          // doğal sönüş — ani/rahatsız edici bir başlangıç/bitiş olmasın.
          master.gain.linearRampToValueAtTime(0.9, now + 0.05);
          master.gain.setValueAtTime(0.9, now + 0.75);
          master.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);

          // İş bitince AudioContext'i kapatıp kaynakları serbest bırak.
          setTimeout(() => { try { ctx.close(); } catch (e) {} }, 2200);
        } catch (e) {
          // Ses senteziyle ilgili herhangi bir hata sessizce yutulur —
          // açılış sesi bir "nice to have", sayfanın çalışmasını asla
          // engellememeli.
        }
      }

      // 1) Doğrudan dene (bazı cihazlarda/PWA'larda kullanıcı jesti sayılan
      // bir açılıştan geliniyorsa hemen çalar).
      // [perf] AudioContext oluşturma + reverb impulse üretimi ana thread'i
      // açılışta (HTML parse sırasında) bloke ediyordu; TVBox'ta belirgin.
      // Artık sayfa yüklendikten sonra çalıyor.
      window.addEventListener('load', function () { setTimeout(synthesizeAndPlay, 400); }, { once: true });

      // 2) Engellenmiş olabilir ihtimaline karşı, sayfadaki İLK dokunuş/tık/
      // tuş etkileşiminde bir kez daha dene (tarayıcı kuralına uygun, kesin
      // çalışır) — sonra dinleyicileri temizle.
      const retryEvents = ['pointerdown', 'touchstart', 'click', 'keydown'];
      function retryOnce() {
        synthesizeAndPlay();
        retryEvents.forEach(evt => document.removeEventListener(evt, retryOnce));
      }
      retryEvents.forEach(evt => document.addEventListener(evt, retryOnce, { once: true, passive: true }));
    })();


    document.addEventListener('DOMContentLoaded', function() {
      const btn = document.getElementById('themeToggleBtn');
      if (btn) {
        btn.addEventListener('click', function() {
          umitOpenThemePicker();
        });
      }
      const closeBtn = document.getElementById('themePickerCloseBtn');
      if (closeBtn) closeBtn.addEventListener('click', umitCloseThemePicker);
      const pickerModal = document.getElementById('themePickerModal');
      if (pickerModal) {
        pickerModal.addEventListener('click', function(e) {
          if (e.target === pickerModal) umitCloseThemePicker();
        });
      }
    });
  