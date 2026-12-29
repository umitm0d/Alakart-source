
    // ========================================================================
    // PWA GERİ TUŞU YÖNETİMİ
    // ------------------------------------------------------------------------
    // Sorun: PWA olarak (ana ekrana eklenmiş) çalışırken Android'in donanım/gesture
    // geri tuşuna basınca, açık bir modal/panel varsa bile tarayıcı geçmişinde geri
    // gidilecek bir sayfa olmadığından uygulama doğrudan kapanıyordu.
    // Çözüm: Bir modal her açıldığında sahte bir history girişi ekliyoruz
    // (history.pushState). Geri tuşuna basılınca tarayıcı bu girişi geri alır ve
    // 'popstate' olayı tetiklenir; biz de bu olayı yakalayıp o an açık olan
    // (en üstteki) modalı kapatıyoruz — sayfadan/uygulamadan çıkmadan.
    // Zorunlu/kaçılamaz ekranlar (bakım modu, ilk kurulum onboarding, takma ad
    // zorunluluğu, PWA yükleme uyarısı) bu listeye bilerek DAHİL EDİLMEDİ.
    // ========================================================================
    (function initPwaBackButtonHandler() {
      // [fix] "initPwaBackButtonHandler başladı" logu admin panelinde HİÇ
      // görünmüyordu — throttle limitine takılmış olabileceği ihtimaline
      // karşı (bkz. debugLogShouldThrottle highPriority parametresi), bu
      // IIFE'nin gerçekten çalıştığını throttle'dan TAMAMEN bağımsız iki
      // yolla da işaretliyoruz: console.log (admin panelinden ayrı, doğrudan
      // tarayıcı konsoluna yazar, hiçbir rate-limit'e tabi değil) ve DOM'a
      // yazılan bir flag (window.__umitPwaBackHandlerInitAt) — Debug panelinden
      // "Cihaz Bilgimi Gönder" gibi bir akışla ileride kontrol edilebilir.
      console.log('[UmitMod] initPwaBackButtonHandler çalıştı, t=' + Date.now());
      window.__umitPwaBackHandlerInitAt = Date.now();
      pushDebugLog('info', 'initPwaBackButtonHandler başladı (teşhis logu), historyLen(ilk)=' + history.length, null, true);

      // ----------------------------------------------------------------------
      // [fix] "historyLen=50 ile başlıyor" teşhisi: bazı Android/Chrome PWA
      // (standalone/WebAPK) kurulumlarında history.length, uygulamayı kapatıp
      // yeniden açsan bile o profildeki eski oturumlardan kalma yüksek bir
      // sayıdan başlayabiliyor. Bizim guard mantığımız (pwaBackGuardPushed)
      // buna karşı zaten dayanıklı — kendi state'ini sayar, history.length'e
      // güvenmez. Ama eğer sayfa DAHA ÖNCE bizim eklediğimiz bir
      // umitModalGuard state'i ÜZERİNDEYKEN yenilendiyse (ör. Chrome'un
      // sekmeyi öldürüp geri getirmesi), o eski guard hâlâ history stack'inde
      // durur ve bizim yeni pwaBackGuardPushed=false varsayımımızla çelişip
      // "bir geri tuşu tüketiliyor ama JS hiçbir şey yapmıyor" hissine yol
      // açabilir. Sayfa ilk yüklendiğinde, üzerinde durduğumuz state bizim
      // guard'ımızsa onu temiz bir (guard olmayan) state ile DEĞİŞTİRİYORUZ
      // (replaceState — yeni bir entry EKLEMİYORUZ) ki baştan bilinen/temiz
      // bir zeminde başlayalım.
      try {
        if (history.state && history.state.umitModalGuard) {
          history.replaceState(null, '');
          pushDebugLog('info', 'initPwaBackButtonHandler: sayfa açılışında eski umitModalGuard state bulundu ve temizlendi (replaceState)', null, true);
        }
      } catch (e) {
        pushDebugLog('error', 'initPwaBackButtonHandler: açılış replaceState BAŞARISIZ: ' + (e && e.message), e && e.stack);
      }

      // ----------------------------------------------------------------------
      // FIX: "Defalarca geri tuşuna basınca kapanıyor (bazen PWA, bazen APK)"
      // — asıl kaynak buradaydı. Ana ekranda (modal/forum yokken) geri tuşuna
      // basıldığında popstate handler'ı umitTryCloseApp()'i çağırıyordu, AMA
      // window.close()/native köprü çoğu ortamda gerçekten pencereyi kapatmıyor
      // (bkz. umitTryCloseApp yorumları). Bu ilk basışta tarayıcı YİNE DE bir
      // history girişini tüketiyordu (popstate zaten bunun sonucu olarak
      // ateşleniyor) — yani "gidecek yer" azalıyor ama pencere açık kalıyordu.
      // Sayfa, sahip olduğu az sayıdaki history girişini birkaç basışta
      // tüketince, artık geri gidecek HİÇBİR şey kalmayınca platformun kendisi
      // (JS'e hiç uğramadan) uygulamayı kapatıyordu — "birkaç basıştan sonra
      // aniden kapanma" hissi tam olarak buydu.
      //
      // Çözüm: sayfa açılışında TEK bir "kök" (sentinel) history girişi push
      // ediyoruz ve ana ekranda her popstate'te bunu YENİDEN kuruyoruz
      // (replaceState + pushState). Böylece history stack'i asla "gerçekten
      // boşalmıyor" — kullanıcı ana ekrandayken attığı HER geri tuşu daima
      // bizim popstate dinleyicimize düşüyor ve umitTryCloseApp() İLK basışta
      // çalışıyor. window.close()/native köprü yine de başarısız olabilir
      // (bu platform kısıtlaması, JS ile aşılamaz) ama artık en azından "ilk
      // basışta hiç tepki yok, birkaç basıştan sonra sessizce kapanıyor" akışı
      // yerine "her basışta gerçekten çıkış denemesi yapılıyor" garantisi var.
      // [istek: TV İzle'den dönünce 2 Geri'de çıkış] Kök sentinel girdisinin Navigation API anahtarını hatırla: TV İzle'den dönüşte
      // girdi SAYMAK yerine doğrudan bu girdiye traverseTo() ile dönülür (iframe'in eklediği "hayalet" girdiler sayılmak zorunda kalmaz).
      try {
        const __nav = window.navigation;
        if (__nav && !history.__umitRootKeyHook) {
          const __origPush = history.pushState;
          history.pushState = function (st) {
            const r = __origPush.apply(this, arguments);
            try { if (st && st.umitRootSentinel && __nav.currentEntry) window.__umitRootNavKey = __nav.currentEntry.key; } catch (e) {}
            return r;
          };
          history.__umitRootKeyHook = true;
          window.addEventListener('popstate', () => {
            try { if (history.state && history.state.umitRootSentinel && __nav.currentEntry) window.__umitRootNavKey = __nav.currentEntry.key; } catch (e) {}
          }, { capture: true });
        }
      } catch (e) {}
      try {
        history.pushState({ umitRootSentinel: true }, '');
        pushDebugLog('info', 'initPwaBackButtonHandler: kök sentinel history girişi eklendi, historyLen=' + history.length, null, true);
      } catch (e) {
        pushDebugLog('error', 'initPwaBackButtonHandler: kök sentinel pushState BAŞARISIZ: ' + (e && e.message), e && e.stack);
      }

      // ----------------------------------------------------------------------
      // [fix] "Geri tuşu hiçbir zaman ilk basışta tepki vermiyor, birkaç
      // basıştan sonra uygulama direkt kapanıyor" — ana teşhis: bazı Chrome/
      // WebAPK standalone ortamlarında donanım/gesture geri tuşu, JS'e HİÇ
      // 'popstate' olayı olarak ulaşmadan doğrudan platformun kendi
      // "uygulamayı arka plana at / son görevden çıkar" davranışını
      // tetikliyor. Bu durumda history.pushState ile eklediğimiz guard'lar
      // teknik olarak stack'te kalır ama popstate hiç ateşlenmediği için
      // closeBackClosableModal/umitTryCloseApp mantığımıza hiç sıra gelmez;
      // kullanıcı sadece "tepki yok" görür, birkaç basıştan sonra da
      // (platform kendi geçmişini tükettiğinde) uygulama gerçekten kapanır.
      //
      // Bunu ayırt etmek (ve mümkün olduğunca telafi etmek) için:
      //  1) Her popstate'te bir "son popstate zamanı" damgalıyoruz.
      //  2) pagehide/visibilitychange (gizlenme) olayında, hemen öncesinde
      //     (kısa bir pencere içinde) bir popstate GELMEMİŞSE ve o an
      //     kapatılabilir bir modal/guard durumu varsa, bunu ayrı bir
      //     teşhis logu olarak işaretliyoruz — "popstate tetiklenmedi,
      //     doğrudan gizlenme/kapanma oldu" sinyali. Bu, sorunun popstate
      //     mimarimizde değil, tarayıcının olayı hiç göndermemesinde
      //     olduğunu kanıtlar/çürütür.
      //  3) Sayfa tekrar görünür olduğunda (öne geldiğinde) hâlâ bir guard
      //     state'i üzerinde değilsek ama görünür bir modal/authGate varsa,
      //     guard'ı sessizce yeniden kuruyoruz — böylece bir sonraki geri
      //     tuşu denemesi en azından state'i doğru bulur.
      // ----------------------------------------------------------------------
      let pwaLastPopstateAt = 0;
      // [fix] "tekrar bas çıkmak için" onay penceresi zaman damgası (bkz.
      // popstate(ana) level===0 dalı) — kök ekranda tek geri tuşuyla anında
      // çıkışı önlemek için kullanılır.
      let pwaExitConfirmAt = 0;
      window.addEventListener('popstate', () => { pwaLastPopstateAt = Date.now(); }, { capture: true });

      function pwaDiagnoseSilentBackButton(reasonLabel) {
        try {
          const sinceLastPopstate = Date.now() - pwaLastPopstateAt;
          const hasGuardState = !!(history.state && history.state.umitModalGuard);
          const anyModal = !!findVisibleBackClosable();
          // Sadece anlamlı olduğunda logla: guard bekliyorduk ama son 1200ms'de
          // hiç popstate görmedik.
          if ((anyModal || hasGuardState) && sinceLastPopstate > 1200) {
            pushDebugLog('warn', '[geri-tuşu-teşhis] ' + reasonLabel + ': popstate son ' + sinceLastPopstate + 'ms içinde HİÇ tetiklenmedi (guardState=' + hasGuardState + ', anyModal=' + anyModal + ', historyLen=' + history.length + ') — platform geri tuşunu JS\'e iletmeden doğrudan işliyor olabilir.', null, true);
          }
        } catch (e) { /* teşhis kendi hatasında sessiz kalmalı */ }
      }

      // pagehide: sayfa/uygulama gerçekten kapanmaya ya da arka plana (bfcache
      // dahil) gitmeye başladığında tetiklenir. Bunu popstate ile karşılaştırarak
      // "geri tuşu JS'e hiç uğramadan kapanışa gitti mi" sorusuna kanıt topluyoruz.
      window.addEventListener('pagehide', () => { pwaDiagnoseSilentBackButton('pagehide'); });
      // [fix] "Geri tuşuna defalarca basınca bazen kapanmıyor" güvenlik ağı:
      // bazı Android WebView/WebAPK'lerde close() denemesi sayfayı bfcache'e
      // gönderip geri getirebiliyor; bu durumda visibilitychange her zaman
      // tetiklenmeyebilir ama pageshow (event.persisted=true) her zaman
      // tetiklenir. Kapanma denemesi başarısız olup sayfa geri geldiyse
      // appExitInProgress ve onay penceresini burada da sıfırlıyoruz.
      window.addEventListener('pageshow', (ev) => {
        if (ev.persisted && appExitInProgress) {
          pushDebugLog('warn', '[geri-tuşu-teşhis] pageshow(persisted) — appExitInProgress takılı kalmış bulundu, sıfırlanıyor', null, true);
          appExitInProgress = false;
          pwaExitConfirmAt = 0;
        }
      });
      // visibilitychange (hidden): bazı WebAPK sürümlerinde pagehide yerine/ek
      // olarak bunu kullanır (minimize/son-görevler ekranına atma).
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          pwaDiagnoseSilentBackButton('visibilitychange:hidden');
        } else if (document.visibilityState === 'visible') {
          // Uygulama öne döndü: hâlâ görünür bir modal/authGate varken guard
          // state'i düşmüşse (ör. platform popstate'i JS'e iletmeden state'i
          // tükettiyse), bir sonraki geri tuşu en azından bizim popstate
          // dinleyicimize düşsün diye guard'ı sessizce yeniden kuruyoruz.
          try {
            const hasGuardState = !!(history.state && history.state.umitModalGuard);
            const needsGuard = !!findVisibleBackClosable() || isAuthGateVisible();
            if (needsGuard && !hasGuardState) {
              pushDebugLog('warn', '[geri-tuşu-teşhis] visibilitychange:visible — modal/authGate açıkken guard state kayıp bulundu, yeniden kuruluyor (historyLen=' + history.length + ')', null, true);
              pwaBackGuardPushed = false; // yeniden push edilebilsin diye
              pushBackGuardState();
            }
          } catch (e) { /* sessiz geç */ }
          // [fix] "Geri tuşuna defalarca basınca bazen kapanmıyor" — KÖK NEDEN:
          // umitTryCloseApp() çağrıldıktan sonra appExitInProgress=true
          // yapılıyor ve bunu sıfırlayan tek yer 200ms'lik setTimeout'tu, O DA
          // sadece "sayfa hâlâ visible ise" sıfırlıyordu (bkz. umitTryCloseApp
          // tanımı). Bazı Android/WebAPK ortamlarında window.close()/native
          // köprü, sayfayı GERÇEKTEN kapatmıyor ama kısa süreliğine arka plana
          // atıyor (visibilitychange: hidden tetikleniyor) — bu durumda 200ms
          // timeout'u "hidden" olarak yakalıyor ve appExitInProgress'i SIFIRLAMADAN
          // bırakıyordu. Kullanıcı uygulamayı tekrar öne getirdiğinde
          // appExitInProgress hâlâ true olduğu için popstate(ana) artık HİÇBİR
          // geri tuşuna tepki vermiyordu (ne yeni bir çıkış denemesi, ne de
          // "tekrar bas" uyarısı) — "defalarca basınca bazen kapanmıyor" hissi
          // tam olarak buydu. Uygulama öne her döndüğünde (gerçekten kapanma
          // başarısız olduğunun kanıtı) bayrağı burada da sıfırlıyoruz.
          if (appExitInProgress) {
            pushDebugLog('warn', '[geri-tuşu-teşhis] visibilitychange:visible — appExitInProgress takılı kalmış bulundu, sıfırlanıyor', null, true);
            appExitInProgress = false;
          }
          // Aynı nedenle "tekrar bas çıkmak için" onay penceresi de öne
          // dönüldüğünde geçersiz kılınıyor — kapanma denemesi başarısız
          // olduysa kullanıcı yeniden 2 basışlık pencereden başlamalı,
          // arka plandan dönüşün kendisi ikinci basış gibi sayılmamalı.
          pwaExitConfirmAt = 0;
        }
      });
      // Kapatılabilir modal/overlay id'leri — her biri için "bu modalı kapat" butonunu
      // ya da fonksiyonunu bulup çağırıyoruz. Liste, en dışta/üstte olması muhtemel
      // olanlardan içeriye doğru öncelik sırasına göre DEĞİL, hepsi eşit kontrol edilir;
      // görünür olan (display !== none / .show veya .visible class'lı) ilk eşleşen kapatılır.
      const BACK_CLOSABLE_IDS = [
        'sgv', 'sohbetVideoViewer', 'sohbetImageLightbox',
        'sohbetReactionPicker', 'dmReactionPicker', 'forumReactionPicker',
        'cmConfirmOverlay', 'cmPromptOverlay', 'cmKickOverlay',
        'forumTopicPreviewOverlay',
        'reportContentModal',
        'forumUserMiniProfileModal',
        'findUserModal', 'followingModal', 'followersModal', 'forumLikersModal',
        'adminUsersPanel', 'adminPanel',
        'profileModal',
        'descriptionModal',
        'detailModal',
        'forumNewTopicModal',
        'forumRankInfoModal',
        'forumLinkWarnOverlay',
        'umitVideoOverlay',
        'perfModal',
        // [fix: "Tema modalı açıkken geri tuşu uygulamadan çıkıyor"] themePickerModal
        // bu listede yoktu; geri tuşu modalı değil uygulamayı kapatmaya çalışıyordu.
        'themePickerModal',
        // [fix: "TV izle kumandada geri tuşuna basılınca kapanmıyor, arka
        // planda hâlâ çalışıyor"] liveUpdateConfirmModal (TV İzle/Canlı yayın
        // izlerken çıkan mini güncelleme onayı) bu listede hiç yoktu —
        // findVisibleBackClosable() onu göremediği için geri tuşu doğrudan
        // "modal yok" varsayıp TV İzle'yi (closeTv) kapatıyordu; modal DOM'da
        // açık kalmaya, geri sayım/otomatik-kapanma zamanlayıcısı arka planda
        // çalışmaya devam ediyordu. Artık diğer d-pad modalleri gibi
        // findVisibleBackClosable tarafından bulunup geri tuşuyla kapatılabiliyor.
        'liveUpdateConfirmModal',
        'notificationPanel',
        'installGuideModal',
        'downloadProgressModal',
        'liveSummaryLowPerfModal',
        'liveManagePanel',
        'pollCreatePanel',
        'sohbetPollCreatePanel',
        'sohbetPollHistoryPanel',
        'liveViewersPanel',
        'liveChatPanel',
        // [fix: "Diğer sekmelerde açılan modal geri tuşuna basınca kapanmıyor,
        // uygulamadan çıkıyor"] Aşağıdaki modal/panel/sheet'ler listede yoktu;
        // findVisibleBackClosable() onları göremediği için geri tuşu "modal yok"
        // sanıp uygulamayı kapatıyordu.
        'dmMediaGalleryModal', 'dmUserPickerModal', 'dmCtxOverlay',
        'sohbetSearchPanel', 'chatLinkWarningModal',
        'csRepoAddModal', 'csLangSheet',
        'm3uAddModal', 'freeLinkModal',
        'forumVideoTrimModal',
        'deviceCodeModal', 'qrDownloadModal', 'tvQrScanModal',
        'vtReportModal',
        'teamPickerPanel', 'headerMorePanel', 'liveCloseChoiceOverlay',
        'futbolMatchDetailView'
        // [fix] 'liveSummaryClipOverlay', 'liveWatchOverlay' ve 'sohbetView'
        // buradan çıkarıldı — DM/forum'daki gibi GERÇEK 3 kademeli bir
        // navigasyon zinciri (Sohbet -> Canlı Yayın -> Özet Klip) olduğu
        // için artık kendi guard sayaçlarıyla (bkz. aşağıdaki "SOHBET İÇİ
        // NAVİGASYON" bloğu) ayrı yönetiliyorlar. Eskiden bu üçü de flat
        // listede tek-push modal gibi davranıyordu; bu da derinlik arttıkça
        // (özellikle sohbetin gömülü/tam ekran geçişlerinde) state'in DOM'dan
        // kopup geri tuşunun hiç tepki vermemesine yol açabiliyordu.
      ];

      function isElementVisible(el) {
        if (!el) return false;
        // [fix] '.live-chat-panel' gibi bazı paneller KAPALIYKEN bile
        // display:flex/position:absolute kalıyor — sadece transform:
        // translateY(100%) ile ekran dışına itiliyor ('.show' class'ı ile
        // içeri kayıyor). Böyle elementlerde offsetParent her zaman dolu
        // olduğu için eski kontrol bunları hep "açık" sanıyor, geri tuşu
        // aslında kapalı olan bu panele takılıp hiçbir görünür değişiklik
        // yapmadan guard'ı tüketiyordu (birkaç basışta login/splash'a
        // düşme bug'ının asıl sebebi). '.show'/'.visible'/'.open' class'lı
        // panellerde bu class kaldırıldığında transform ekrana geri
        // kaymalı; class YOKSA ve elementin translate ile taşınmış olma
        // ihtimali varsa (yani CSS'te .show ile açılan bir panel deseni
        // kullanılıyorsa) kapalı say.
        if (el.classList.contains('um-closing')) return false;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        const hasOpenClass = el.classList.contains('show') || el.classList.contains('visible') || el.classList.contains('open') || el.classList.contains('umitShowOverlay');
        // transform ile ekran dışına itilmiş mi kontrol et (translateX/Y ile
        // panel gizleme deseni) — açık class'ı YOKSA ve transform elementi
        // görünür alanın tamamen dışına taşımışsa, kapalı kabul et.
        if (!hasOpenClass && cs.transform && cs.transform !== 'none') {
          const rect = el.getBoundingClientRect();
          const offscreen = rect.right <= 0 || rect.bottom <= 0 ||
            rect.left >= (window.innerWidth || document.documentElement.clientWidth) ||
            rect.top >= (window.innerHeight || document.documentElement.clientHeight);
          if (offscreen) return false;
        }
        if (hasOpenClass) return true;
        // Kapalıyken display:flex + opacity:0 + pointer-events:none kalan overlay'ler
        // (ör. dmCtxOverlay) açık sanılıp geri tuşunu boşa tüketmesin.
        if (cs.pointerEvents === 'none' && cs.opacity === '0') return false;
        // display:flex/block inline style ile açılan modallar için offsetParent kontrolü
        return el.offsetParent !== null || cs.position === 'fixed';
      }

      function findVisibleBackClosable() {
        for (const id of BACK_CLOSABLE_IDS) {
          const el = document.getElementById(id);
          if (el && isElementVisible(el)) return el;
        }
        return null;
      }

      // Her modal tipi kendi özel kapatma fonksiyonuna sahip (bazıları Firebase
      // listener'larını da kapatıyor); mümkün olduğunca o fonksiyonları çağırıyoruz.
      // Bulunamazsa modal içindeki bir "kapat" butonuna tıklayarak fallback yapıyoruz.
      // [fix] Geri tuşuyla bir modal kapanınca (kumanda/d-pad) odak kayboluyordu; Store'a
      // dönüldüğünde odak doğrudan profil butonuna gelsin. Başka bir ekran (Forum, Sohbet,
      // TV İzle, DM...) açıksa ya da hâlâ modal varsa odağa dokunulmaz.
      function umitFocusProfileIfStore() {
        const run = () => {
          try {
            if (findVisibleBackClosable()) return;
            const views = ['forumView','dmView','sohbetView','studioView','tvView','radioView','m3uListView','futbolView','csRepoView'];
            for (const vid of views) {
              const v = document.getElementById(vid);
              if (v && getComputedStyle(v).display !== 'none') return;
            }
            const pb = document.getElementById('authProfileTrigger') || document.getElementById('storeNavBadge');
            if (pb && pb.offsetParent !== null) pb.focus({ preventScroll: true });
          } catch (e) {}
        };
        // Tek seferlik, kısa gecikmeli (zorunlu yerleşim hesabı tekrarlanmasın).
        if (window.__umitFocusProfileTimer) clearTimeout(window.__umitFocusProfileTimer);
        window.__umitFocusProfileTimer = setTimeout(run, 90);
      }
      window.umitFocusProfileIfStore = umitFocusProfileIfStore;

      function closeBackClosableModal(el) {
        const id = el.id;
        try {
          if (id === 'sohbetVideoViewer' && typeof closeSohbetVideoViewer === 'function') { closeSohbetVideoViewer(); return; }
          if (id === 'sohbetReactionPicker' && typeof closeSohbetReactionPicker === 'function') { closeSohbetReactionPicker(true); return; }
          if (id === 'dmReactionPicker' && typeof dmCloseReactionPicker === 'function') { dmCloseReactionPicker(true); return; }
          if (id === 'forumReactionPicker' && typeof closeForumReactionPicker === 'function') { closeForumReactionPicker(true); return; }
          if (id === 'adminPanel') { el.style.display = 'none'; return; }
          if (id === 'adminUsersPanel' && typeof closeAdminUsersPanel === 'function') { closeAdminUsersPanel(); return; }
          if (id === 'profileModal' && typeof closeProfileModal === 'function') { closeProfileModal(); return; }
          if (id === 'forumUserMiniProfileModal' && typeof closeForumUserMiniProfileModal === 'function') { closeForumUserMiniProfileModal(); return; }
          if (id === 'findUserModal' && typeof closeFindUserModal === 'function') { closeFindUserModal(); return; }
          if (id === 'followingModal' && typeof closeFollowingModal === 'function') { closeFollowingModal(); return; }
          if (id === 'followersModal' && typeof closeFollowersModal === 'function') { closeFollowersModal(); return; }
          if (id === 'forumLikersModal' && typeof closeForumLikersModal === 'function') { closeForumLikersModal(); return; }
          if (id === 'descriptionModal' && typeof closeDescriptionModal === 'function') { closeDescriptionModal(); return; }
          if (id === 'detailModal' && typeof closeAppDetail === 'function') { closeAppDetail(); return; }
          if (id === 'themePickerModal' && typeof umitCloseThemePicker === 'function') { umitCloseThemePicker(); return; }
          if (id === 'forumNewTopicModal' && typeof closeForumNewTopicModal === 'function') { closeForumNewTopicModal(); return; }
          if (id === 'forumRankInfoModal' && typeof closeForumRankInfoModal === 'function') { closeForumRankInfoModal(); return; }
          if (id === 'forumTopicPreviewOverlay' && typeof forumCloseTopicPreview === 'function') { forumCloseTopicPreview(); return; }
          if (id === 'umitVideoOverlay' && typeof closeUmitVideo === 'function') { closeUmitVideo(); return; }
          if (id === 'notificationPanel' && typeof closeNotificationPanel === 'function') { closeNotificationPanel(); return; }
          if (id === 'liveChatPanel' && typeof liveCloseChatPanel === 'function') { liveCloseChatPanel(); return; }
          if (id === 'liveManagePanel' && typeof liveCloseManagePanel === 'function') { liveCloseManagePanel(); return; }
          if (id === 'pollCreatePanel' && typeof pollCreateClosePanel === 'function') { pollCreateClosePanel(); return; }
          if (id === 'sohbetPollCreatePanel' && typeof sohbetPollCreateClosePanel === 'function') { sohbetPollCreateClosePanel(); return; }
          if (id === 'sohbetPollHistoryPanel' && typeof sohbetPollHistoryClosePanel === 'function') { sohbetPollHistoryClosePanel(); return; }
          if (id === 'liveViewersPanel' && typeof closeLiveViewersPanel === 'function') { closeLiveViewersPanel(); return; }
          if (id === 'futbolMatchDetailView' && typeof futbolCloseMatchDetail === 'function') { futbolCloseMatchDetail(); return; }
          if (id === 'liveSummaryLowPerfModal' && typeof closeSummaryLowPerfModal === 'function') { closeSummaryLowPerfModal(); return; }
          // Sekmelerdeki modallar: kendi kapatma fonksiyonu / butonu varsa onu kullan.
          if (id === 'dmMediaGalleryModal' && typeof dmCloseMediaGallery === 'function') { dmCloseMediaGallery(); return; }
          if (id === 'dmUserPickerModal' && typeof dmCloseUserPicker === 'function') { dmCloseUserPicker(); return; }
          if (id === 'dmCtxOverlay' && typeof dmCloseThreadContextMenu === 'function') { dmCloseThreadContextMenu(); return; }
          if (id === 'sohbetSearchPanel' && typeof sohbetSearchClose === 'function') { sohbetSearchClose(); return; }
          if (id === 'csLangSheet' && typeof csLangCloseSheet === 'function') { csLangCloseSheet(); return; }
          if (id === 'freeLinkModal' && typeof closeFreeLinkModal === 'function') { closeFreeLinkModal(); return; }
          if (id === 'vtReportModal' && typeof closeVtReportModal === 'function') { closeVtReportModal(); return; }
          if (id === 'tvQrScanModal' && typeof closeTvQrScanModal === 'function') { closeTvQrScanModal(); return; }
          if (id === 'teamPickerPanel' && typeof closeTeamPicker === 'function') { closeTeamPicker(); return; }
          if (id === 'headerMorePanel' && typeof headerMoreClosePanel === 'function') { headerMoreClosePanel(); return; }
          if (id === 'liveCloseChoiceOverlay' && typeof liveHideCloseChoice === 'function') { liveHideCloseChoice(); return; }
          {
            const btnMap = { csRepoAddModal: 'csRepoAddModalClose', m3uAddModal: 'm3uAddModalClose', chatLinkWarningModal: 'chatLinkWarningCancelBtn',
              deviceCodeModal: 'deviceCodeClose', qrDownloadModal: 'qrDownloadClose', forumVideoTrimModal: 'fvtCancelBtn' };
            const b = btnMap[id] && (document.getElementById(btnMap[id]) || (id === 'forumVideoTrimModal' && document.getElementById('fvtCloseBtn')));
            if (b) { b.click(); return; }
          }
          // [fix: "TV izle kumandada geri tuşuna basılınca kapanmıyor, arka
          // planda hâlâ çalışıyor"] hideLiveUpdateConfirm zaten 10sn'lik
          // otomatik-kapanma zamanlayıcısını (liveUpdateAutoDismissTimeoutId)
          // temizliyor — geri tuşuyla kapatmak da "Sonra" ile aynı şekilde
          // animasyonsuz kapanıp güncellemeyi (varsa) beklemede bırakır.
          if (id === 'liveUpdateConfirmModal' && typeof hideLiveUpdateConfirm === 'function') { hideLiveUpdateConfirm(false); return; }
        } catch (e) {
          dlog('Modal kapatma fonksiyonu çağrılamadı, fallback deneniyor:', e);
        }
        // Fallback: modal içindeki bir kapatma butonuna tıkla
        const closeBtn = el.querySelector(
          '[id$="Close"], [id$="close"], [id$="CloseBtn"], .forum-modal-close, .description-modal-close, .detail-close, .cm-btn-cancel'
        );
        if (closeBtn) { closeBtn.click(); return; }
        // Son çare: elementi doğrudan gizle
        el.style.display = 'none';
        el.classList.remove('show', 'visible', 'open');
      }

      // [fix] ESKİ MİMARİ: her modal görünür olduğunda pwaBackStackDepth'i
      // SONSUZA KADAR artırıp yeni bir history.pushState ekliyordu. İç içe
      // modaller (ör. canlı yayın açıkken sohbet paneli, üstüne admin paneli)
      // her biri ayrı bir push yaptığı için history stack'i zamanla onlarca
      // girişe kadar şişiyordu (log'larda historyLen=48 gibi). Bazı Chrome/
      // Android PWA (standalone) ortamlarında stack çok şiştiğinde geri tuşu
      // JS'e hiç popstate olarak ulaşmadan doğrudan uygulamayı arka plana
      // atıyor/kapatıyor — "geri tuşu hiçbir tepki vermiyor" bug'ının asıl
      // sebebi buydu.
      //
      // YENİ MİMARİ: derinlik SAYMIYORUZ, sadece "en az bir kapatılabilir
      // modal/panel görünür mü" (true/false) durumuna bakıyoruz. 0'dan 1'e
      // geçişte TEK bir pushState ekleniyor; 1'den 2'ye, 3'e... geçişlerde
      // (yani zaten açık bir modalın üstüne yenisi açıldığında) YENİ push
      // YAPILMIYOR — çünkü kapatma zaten popstate başına tek modal kapatıyor,
      // bir sonraki geri tuşu aynı guard state'e tekrar düşüp bir sonraki
      // modalı kapatabiliyor (findVisibleBackClosable her seferinde en
      // uygun görünürü tekrar bulur). Sadece "en az bir modal açık" durumu
      // tamamen kapandığında (0'a dönüldüğünde) guard tüketilmiş sayılır ve
      // pwaBackGuardPushed sıfırlanır — bir sonraki modal açılışında tekrar
      // tek bir push yapılabilsin diye.
      let pwaBackGuardPushed = false;

      function pushBackGuardState() {
        if (pwaBackGuardPushed) return; // zaten bir guard var, üstüne ekleme (stack şişmesin)
        pwaBackGuardPushed = true;
        try {
          history.pushState({ umitModalGuard: true }, '');
          pushDebugLog('info', 'pushBackGuardState: history girişi eklendi, historyLen=' + history.length);
        } catch (e) {
          dlog('history.pushState başarısız:', e);
          pushDebugLog('error', 'pushBackGuardState: pushState BAŞARISIZ: ' + (e && e.message), e && e.stack);
          pwaBackGuardPushed = false;
        }
      }

      // Tüm kapatılabilir modalları izleyip, "en az bir tanesi görünür mü"
      // durumu 0'dan 1'e her geçtiğinde TEK bir history guard'ı ekliyoruz.
      // (Yukarıdaki not: derinlik artık tutulmuyor, bkz. pushBackGuardState.)
      let pwaAnyModalWasVisible = false;
      // [perf] 35+ modal için ayrı MutationObserver var; her tetiklemede
      // findVisibleBackClosable() onlarca getComputedStyle/getBoundingClientRect
      // çağırıyor. Aynı mikro-görevde gelen tetiklemeler tek hesaplamaya iniyor.
      let pwaModalRecomputeQueued = false;
      function pwaRecomputeModalVisibilityBatched() {
        if (pwaModalRecomputeQueued) return;
        pwaModalRecomputeQueued = true;
        // [perf/TV] Eskiden mikro-görevde (açılış karesinin içinde) çalışıp ~58 elemanda
        // getComputedStyle/getBoundingClientRect ile ZORUNLU reflow yapıyordu; artık kare
        // çizildikten sonra çalışıyor (history guard 1 kare gecikir, fark edilmez).
        requestAnimationFrame(() => setTimeout(() => { pwaModalRecomputeQueued = false; pwaRecomputeModalVisibility(); }, 0));
      }
      function pwaRecomputeModalVisibility() {
        const anyVisible = !!findVisibleBackClosable();
        if (anyVisible && !pwaAnyModalWasVisible) {
          pushBackGuardState();
        } else if (!anyVisible && pwaAnyModalWasVisible) {
          // Son modal da kapandı: guard'ı tükettik sayıyoruz, bir sonraki
          // modal açılışında tekrar tek bir push yapılabilsin.
          pwaBackGuardPushed = false;
        }
        pwaAnyModalWasVisible = anyVisible;
      }
      BACK_CLOSABLE_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const mo = new MutationObserver(pwaRecomputeModalVisibilityBatched);
        mo.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
      });
      // İlk yüklemede (ör. sayfa bir modal açıkken yenilendiyse) durumu senkronize et.
      pwaRecomputeModalVisibility();
      // Dinamik oluşturulan paneller (ör. sohbet tepki seçici) geri-tuşu guard'ını
      // tetikleyebilsin diye dışarı açılıyor.
      window.pwaRecomputeModalVisibility = pwaRecomputeModalVisibilityBatched;
      // DM / Forum tepki seçicileri için ortak kumanda yardımcısı: ilk emojiye
      // odak, OK (keyCode 23/66) = tıkla, Geri/Esc/GoBack/Backspace = kapat.
      window.umitBindPickerNav = function(picker, closeFn) {
        const onKey = (e) => {
          const k = e.key;
          if (k === 'Escape' || k === 'GoBack' || k === 'BrowserBack' || k === 'Backspace' || e.keyCode === 4) {
            e.preventDefault(); e.stopImmediatePropagation();
            closeFn();
            return;
          }
          if ((e.keyCode === 23 || e.keyCode === 66) && k !== 'Enter') {
            const btn = e.target && e.target.closest && e.target.closest('button[data-emoji]');
            if (btn && picker.contains(btn)) { e.preventDefault(); e.stopPropagation(); btn.click(); }
          }
        };
        window.addEventListener('keydown', onKey, true);
        const first = picker.querySelector('button');
        if (first) { try { first.focus({ preventScroll: true }); } catch (err) { first.focus(); } }
        if (typeof window.pwaRecomputeModalVisibility === 'function') window.pwaRecomputeModalVisibility();
        return function() { window.removeEventListener('keydown', onKey, true); };
      };

      // ------------------------------------------------------------------------
      // FORUM İÇİ NAVİGASYON (mağaza -> forum listesi -> konu detayı)
      // ------------------------------------------------------------------------
      // Bunlar modal değil, tam sayfa görünüm değişimleri olduğu için ayrı ele
      // alınıyor. Üç kademe var:
      //   0 = mağaza (forumView gizli)
      //   1 = forum konu listesi (forumView açık, forumListScreen görünür)
      //   2 = forum konu detayı (forumView açık, forumTopicScreen görünür)
      // Her ileri gidişte (0->1, 1->2) bir history girişi ekleniyor; geri tuşu
      // bir kademe geriye indiriyor, modallar gibi uygulamadan çıkmıyor.
      // [fix] Forum'un kendi ayrı bir guard sayacı var (modallerden bağımsız)
      // çünkü burada GERÇEK bir derinlik (0/1/2) izlenmesi gerekiyor — tek
      // guard mantığı burada kullanılırsa liste->konu geçişinde ikinci push
      // atlanır ve konu detayından geri tuşuyla listeye dönülemez. Yine de
      // en fazla 2 seviye olduğu için (0/1/2) bu asla modallerdeki gibi
      // sınırsız birikmiyor, güvenli.
      let pwaForumGuardCount = 0;
      function pushBackGuardStateForForumLevel() {
        pwaForumGuardCount++;
        try {
          history.pushState({ umitModalGuard: true, forumLevel: pwaForumGuardCount }, '');
          pushDebugLog('info', 'pushBackGuardStateForForumLevel: history girişi eklendi, forumLevel=' + pwaForumGuardCount + ', historyLen=' + history.length);
        } catch (e) {
          dlog('history.pushState başarısız:', e);
          pushDebugLog('error', 'pushBackGuardStateForForumLevel: pushState BAŞARISIZ: ' + (e && e.message), e && e.stack);
          pwaForumGuardCount--;
        }
      }
      function getForumNavLevel() {
        const forumView = document.getElementById('forumView');
        if (!forumView || getComputedStyle(forumView).display === 'none') return 0;
        const topicScreen = document.getElementById('forumTopicScreen');
        if (topicScreen && getComputedStyle(topicScreen).display !== 'none') return 2;
        return 1;
      }

      let lastForumNavLevel = getForumNavLevel();
      const forumViewEl = document.getElementById('forumView');
      const forumListScreenEl = document.getElementById('forumListScreen');
      const forumTopicScreenEl = document.getElementById('forumTopicScreen');
      [forumViewEl, forumListScreenEl, forumTopicScreenEl].filter(Boolean).forEach(el => {
        const mo = new MutationObserver(() => {
          const level = getForumNavLevel();
          // [fix] Eskiden sayaç farka göre (level - lastLevel) artırılıp
          // azaltılıyordu — bir mutation batch'i kaçırılırsa (ör. art arda
          // hızlı geçişler tek callback'te birleşirse) sayaç gerçek DOM
          // seviyesinden kopup sınırsız birikebiliyordu (bkz. dmLevel:4 bug'ı,
          // burada da aynı risk vardı). Artık HER seferinde sayacı doğrudan
          // gerçek DOM seviyesine (0/1/2) senkronize/clamp ediyoruz: bu yapı
          // hem daha az push/pop çağrısı yapar hem de asla gerçek seviyeyi
          // aşamaz ya da onun altında sıkışıp kalamaz.
          while (pwaForumGuardCount < level) pushBackGuardStateForForumLevel();
          if (pwaForumGuardCount > level) pwaForumGuardCount = level;
          lastForumNavLevel = level;
        });
        mo.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
      });

      // ------------------------------------------------------------------------
      // DM İÇİ NAVİGASYON (mağaza -> DM konuşma listesi -> tekil konuşma)
      // ------------------------------------------------------------------------
      // Forum navigasyonuyla BİREBİR aynı desen (bkz. yukarısı) — kendi ayrı
      // guard sayacı var çünkü burada da GERÇEK bir derinlik (0/1/2) izlenmesi
      // gerekiyor. Forum ve DM sayaçları birbirinden bağımsız olsa da hiçbir
      // zaman aynı anda ikisi de >0 olmaz: openDm() içeride closeForum()'u,
      // openForum() da closeDm()'i çağırıyor (bkz. ilgili fonksiyonlar) —
      // yani ikisi karşılıklı dışlayıcı, guard sayaçlarının karışma riski yok.
      //   0 = mağaza (dmView gizli)
      //   1 = DM konuşma listesi (dmView açık, dmThreadListPane görünür)
      //   2 = DM tekil konuşma (dmView açık, dmConversationPane görünür)
      let pwaDmGuardCount = 0;
      function pushBackGuardStateForDmLevel() {
        pwaDmGuardCount++;
        try {
          history.pushState({ umitModalGuard: true, dmLevel: pwaDmGuardCount }, '');
          pushDebugLog('info', 'pushBackGuardStateForDmLevel: history girişi eklendi, dmLevel=' + pwaDmGuardCount + ', historyLen=' + history.length);
        } catch (e) {
          dlog('history.pushState başarısız:', e);
          pushDebugLog('error', 'pushBackGuardStateForDmLevel: pushState BAŞARISIZ: ' + (e && e.message), e && e.stack);
          pwaDmGuardCount--;
        }
      }
      function getDmNavLevel() {
        const dmView = document.getElementById('dmView');
        if (!dmView || getComputedStyle(dmView).display === 'none') return 0;
        const convPane = document.getElementById('dmConversationPane');
        if (convPane && getComputedStyle(convPane).display !== 'none') return 2;
        return 1;
      }

      let lastDmNavLevel = getDmNavLevel();
      const dmViewElNav = document.getElementById('dmView');
      const dmThreadListPaneElNav = document.getElementById('dmThreadListPane');
      const dmConversationPaneElNav = document.getElementById('dmConversationPane');
      [dmViewElNav, dmThreadListPaneElNav, dmConversationPaneElNav].filter(Boolean).forEach(el => {
        const mo = new MutationObserver(() => {
          const level = getDmNavLevel();
          // [fix] Forum'daki ile aynı düzeltme: sayacı farka göre değil,
          // doğrudan gerçek DOM seviyesine göre senkronize/clamp ediyoruz —
          // eskiden kaçırılan bir mutation batch'inde sayaç gerçek seviyeden
          // kopup sınırsız birikebiliyordu (bkz. "dmLevel:4" debug logu bug'ı,
          // olması gereken üst sınır 2'ydi).
          while (pwaDmGuardCount < level) pushBackGuardStateForDmLevel();
          if (pwaDmGuardCount > level) pwaDmGuardCount = level;
          lastDmNavLevel = level;
        });
        mo.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
      });
      // openDm() display:flex verdikten SONRA bu MutationObserver'ların henüz
      // kurulmamış olabileceği ilk yükleme anı (ör. ?dmUser= deep-link ile
      // doğrudan konuşma açılışı) için: openDm() bu fonksiyonu çağırıyor,
      // burada da mevcut seviyeyi elle senkronize ediyoruz.
      window.pwaNotifyDmOpened = function() {
        const level = getDmNavLevel();
        while (pwaDmGuardCount < level) pushBackGuardStateForDmLevel();
        if (pwaDmGuardCount > level) pwaDmGuardCount = level;
        lastDmNavLevel = level;
      };

      // ------------------------------------------------------------------------
      // TV İZLE NAVİGASYONU (mağaza -> TV İzle)
      // ------------------------------------------------------------------------
      // Forum/DM ile aynı desen, tek kademeli (0/1) hâli — TV İzle'nin kendi
      // içinde alt seviye yok, sadece açık/kapalı durumu var:
      //   0 = mağaza (tvView gizli)
      //   1 = TV İzle açık (tvView görünür)
      // [fix] "TV İzle'de geri tuşu uygulamadan çıkarıyor" — tvView hiçbir
      // guard/popstate mekanizmasına dahil değildi, bu yüzden TV açıkken geri
      // tuşu doğrudan umitTryCloseApp()'e düşüyordu (bkz. popstate(ana)).
      // Artık Sohbet/DM/Forum gibi: TV açıkken geri tuşu sadece TV'yi kapatıp
      // mağazaya döner, uygulamadan çıkmaz.
      let pwaTvGuardCount = 0;
      function umitTvRestoreGuard() {
        window.__umitTvFwdUntil = Date.now() + 1200;
        try { history.forward(); } catch (e) { window.__umitTvFwdUntil = 0; }
        setTimeout(function () {
          try {
            if (!history.state || !history.state.umitModalGuard) {
              window.__umitTvFwdUntil = 0;
              history.pushState({ umitModalGuard: true, tvLevel: pwaTvGuardCount }, '');
            }
          } catch (e) {}
        }, 500);
      }
      function pushBackGuardStateForTvLevel() {
        pwaTvGuardCount++;
        try {
          history.pushState({ umitModalGuard: true, tvLevel: pwaTvGuardCount }, '');
          pushDebugLog('info', 'pushBackGuardStateForTvLevel: history girişi eklendi, tvLevel=' + pwaTvGuardCount + ', historyLen=' + history.length);
        } catch (e) {
          dlog('history.pushState başarısız:', e);
          pushDebugLog('error', 'pushBackGuardStateForTvLevel: pushState BAŞARISIZ: ' + (e && e.message), e && e.stack);
          pwaTvGuardCount--;
        }
      }
      function getTvNavLevel() {
        const tvViewElNavLvl = document.getElementById('tvView');
        if (!tvViewElNavLvl || getComputedStyle(tvViewElNavLvl).display === 'none') return 0;
        return 1;
      }
      // [fix: "Radyo açıkken TV İzle'ye geçince ikisi de açık kalıyor / TV
      // İzle geri tuşuyla kapanmıyor"] KÖK NEDEN: openTv()/openRadio() birbirini
      // kapatırken (closeRadio()/closeTv() çağrısı) o view için daha önce
      // pushBackGuardStateFor*Level() ile history'ye eklenmiş olan "geri tuşu
      // guard" state'i STACK'TE KALIYORDU — aşağıdaki MutationObserver'lar
      // sadece kendi sayaçlarını (pwaTvGuardCount/pwaRadioGuardCount) 0'a
      // çekiyor, tarayıcı geçmişindeki gerçek state'i POP ETMİYORDU. Sonuç:
      // TV açılırken radyo kapatıldığında history'de "kullanılmamış" bir
      // radyo-guard state fazladan birikiyor; TV kendi guard'ını da üstüne
      // push edince kullanıcı geri tuşuna bastığında ilk basış bu boş/eski
      // state'i tüketiyor (hiçbir şey kapanmıyormış gibi görünüyor) ve TV
      // ekranda asılı kalabiliyor. Çözüm: view başka bir view yüzünden
      // kapandığında (guard sayacı gerçek seviyeden fazla), üstteki fazla
      // guard state'i history.back() ile GERÇEKTEN pop ediyoruz — bu bir
      // popstate tetikler ama popstate(ana) kendi state.umitModalGuard
      // içeriğine bakıp ilgili view zaten kapalı olduğundan (getTvNavLevel/
      // getRadioNavLevel 0 döner) hiçbir kapatma dalına girmeden sessizce
      // döner, sadece fazladan giriş temizlenmiş olur.
      function pwaDrainGuardStates(countGetter, countSetter, targetLevel) {
        const excess = countGetter() - targetLevel;
        if (excess <= 0) return;
        countSetter(targetLevel);
        // [fix] Radyo/TV'den başka sekmeye geçerken bu pop, geri tuşu sanılıp yeni açılan sekmeyi kapatmasın
        try {
          pwaSyncingNavHistory = true;
          pwaSyncingNavHistoryRemaining = excess;
          if (pwaSyncingNavHistoryTimer) clearTimeout(pwaSyncingNavHistoryTimer);
          pwaSyncingNavHistoryTimer = setTimeout(() => {
            pwaSyncingNavHistory = false;
            pwaSyncingNavHistoryRemaining = 0;
            pwaSyncingNavHistoryTimer = null;
          }, 1200);
          history.go(-excess);
        } catch (e) { pwaSyncingNavHistory = false; pwaSyncingNavHistoryRemaining = 0; }
      }

      let lastTvNavLevel = getTvNavLevel();
      const tvViewElNav = document.getElementById('tvView');
      if (tvViewElNav) {
        const mo = new MutationObserver(() => {
          const level = getTvNavLevel();
          while (pwaTvGuardCount < level) pushBackGuardStateForTvLevel();
          if (pwaTvGuardCount > level) pwaDrainGuardStates(() => pwaTvGuardCount, (v) => { pwaTvGuardCount = v; }, level);
          lastTvNavLevel = level;
        });
        mo.observe(tvViewElNav, { attributes: true, attributeFilter: ['style', 'class'] });
      }

      // [fix: "TV İzle ile Başla" — açılışta otomatik açılan TV'de geri tuşu] Hızlı/otomatik açılışta
      // TV, bu observer kurulmadan ya da stil değişimi gözlenmeden açılmış olabilir; o durumda guard
      // hiç eklenmiyor ve geri tuşu doğrudan uygulamadan çıkıyordu. Kurulum anında ve açılıştan sonra
      // birkaç kez, TV/Radyo açıkken üstteki history girişi guard değilse guard eklenir.
      function pwaEnsureTvRadioGuards() {
        try {
          if (pwaSyncingNavHistory) return;
          const st = history.state || {};
          const tvLv = getTvNavLevel();
          if (tvLv === 1 && pwaTvGuardCount < 1) { pushBackGuardStateForTvLevel(); }
          else if (tvLv === 1 && !st.umitModalGuard) { pwaTvGuardCount = Math.max(0, pwaTvGuardCount - 1); pushBackGuardStateForTvLevel(); }
        } catch (e) {}
      }
      // Mağazaya dönüldüğünde üstte kök sentinel yoksa yeniden kur (sonraki geri tuşu çıkış onayına düşsün).
      function pwaEnsureRootSentinel() {
        setTimeout(() => {
          try {
            if (pwaSyncingNavHistory) return;
            const st = history.state || {};
            if (!st.umitRootSentinel && !st.umitModalGuard) history.pushState({ umitRootSentinel: true }, '');
          } catch (e) {}
        }, 450);
      }
      // (pwaSyncingNavHistory daha aşağıda let ile tanımlı → ilk çağrı da zamanlayıcıyla, TDZ'ye düşmesin)
      [0, 400, 1500, 3500, 7000].forEach(t => setTimeout(pwaEnsureTvRadioGuards, t));

      // ------------------------------------------------------------------------
      // CS-ÜMİT / M3U LİSTELERİ NAVİGASYONU (mağaza -> sekme)
      // ------------------------------------------------------------------------
      // [fix] "CS-Ümit sekmesindeyken geri tuşu uygulamadan çıkıyor" — bu iki
      // sekme hiçbir guard/popstate mekanizmasına dahil değildi. TV İzle ile
      // aynı desen: sekme açıkken tek bir guard girişi tutulur, geri tuşu
      // sekmeyi kapatıp Store'a döner.
      const PWA_TAB_VIEW_IDS = ['csRepoView', 'm3uListView'];
      let pwaTabGuardCount = 0;
      function getTabViewNavLevel() {
        for (const id of PWA_TAB_VIEW_IDS) {
          const el = document.getElementById(id);
          if (el && getComputedStyle(el).display !== 'none') return 1;
        }
        return 0;
      }
      function pushBackGuardStateForTabLevel() {
        pwaTabGuardCount++;
        try {
          history.pushState({ umitModalGuard: true, tabLevel: pwaTabGuardCount }, '');
        } catch (e) { pwaTabGuardCount--; }
      }
      function pwaTabViewSync() {
        const level = getTabViewNavLevel();
        while (pwaTabGuardCount < level) pushBackGuardStateForTabLevel();
        if (pwaTabGuardCount > level) {
          // Sekme geri tuşu dışında (başka sekme/menü) kapandı: fazla girişi
          // popstate(ana) yanlış yorumlamasın diye senkronizasyon bayrağıyla tüket.
          const excess = pwaTabGuardCount - level;
          pwaTabGuardCount = level;
          try {
            pwaSyncingNavHistory = true;
            pwaSyncingNavHistoryRemaining = excess;
            if (pwaSyncingNavHistoryTimer) clearTimeout(pwaSyncingNavHistoryTimer);
            pwaSyncingNavHistoryTimer = setTimeout(() => {
              pwaSyncingNavHistory = false;
              pwaSyncingNavHistoryRemaining = 0;
              pwaSyncingNavHistoryTimer = null;
            }, 1200);
            history.go(-excess);
          } catch (e) { pwaSyncingNavHistory = false; pwaSyncingNavHistoryRemaining = 0; }
        }
      }
      PWA_TAB_VIEW_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        new MutationObserver(pwaTabViewSync).observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
      });
      // Son sekme olarak CS-Ümit/M3U açılışta otomatik geri yüklenirse guard'ı garanti et.
      [0, 400, 1500, 3500].forEach(t => setTimeout(() => {
        try { if (!pwaSyncingNavHistory && getTabViewNavLevel() === 1 && pwaTabGuardCount < 1) pushBackGuardStateForTabLevel(); } catch (e) {}
      }, t));

      // ------------------------------------------------------------------------
      // RADYO NAVİGASYONU (mağaza -> Radyo tam ekran)
      // ------------------------------------------------------------------------
      // TV İzle ile birebir aynı desen (tek kademeli, 0/1): geri tuşuyla tam
      // ekran radyodan çıkılınca closeRadio() (fullyStop OLMADAN) çağrılır —
      // ses arka planda çalmaya devam eder, sağ altta mini-player belirir.
      //   0 = mağaza/mini-player (radioView gizli)
      //   1 = Radyo tam ekran açık (radioView görünür)
      let pwaRadioGuardCount = 0;
      function pushBackGuardStateForRadioLevel() {
        pwaRadioGuardCount++;
        try {
          history.pushState({ umitModalGuard: true, radioLevel: pwaRadioGuardCount }, '');
        } catch (e) {
          pwaRadioGuardCount--;
        }
      }
      function getRadioNavLevel() {
        const radioViewElNavLvl = document.getElementById('radioView');
        if (!radioViewElNavLvl || getComputedStyle(radioViewElNavLvl).display === 'none') return 0;
        return 1;
      }
      let lastRadioNavLevel = getRadioNavLevel();
      const radioViewElNav = document.getElementById('radioView');
      if (radioViewElNav) {
        const moR = new MutationObserver(() => {
          const level = getRadioNavLevel();
          while (pwaRadioGuardCount < level) pushBackGuardStateForRadioLevel();
          if (pwaRadioGuardCount > level) pwaDrainGuardStates(() => pwaRadioGuardCount, (v) => { pwaRadioGuardCount = v; }, level);
          lastRadioNavLevel = level;
        });
        moR.observe(radioViewElNav, { attributes: true, attributeFilter: ['style', 'class'] });
      }

      // ------------------------------------------------------------------------
      // SOHBET İÇİ NAVİGASYON (mağaza -> sohbet -> canlı yayın -> maç özeti klibi)
      // ------------------------------------------------------------------------
      // Forum/DM navigasyonuyla BİREBİR aynı desen (bkz. yukarısı): gerçek bir
      // derinlik (0/1/2/3) izleniyor ve sayaç her mutation'da doğrudan DOM'dan
      // okunan gerçek seviyeye senkronize/clamp ediliyor (bkz. forum/DM'deki
      // "dmLevel:4" düzeltmesiyle aynı gerekçe — farka göre artır/azalt yerine
      // doğrudan hedef seviyeye kilitleme, kaçırılan bir mutation'da bile
      // sayacın sınırsız birikmesini engeller).
      //   0 = mağaza (sohbetView gizli)
      //   1 = sohbet ekranı (sohbetView açık, canlı yayın izleme kapalı)
      //   2 = canlı yayın tam ekran izleme (liveWatchOverlay açık)
      //   3 = canlı yayın üzerinde maç özeti listesi (liveSummaryPanel) VEYA
      //       bir özet klibi (liveSummaryClipOverlay) açık
      // Not: liveChatPanel/liveViewersPanel/liveManagePanel gibi canlı yayın
      // İÇİNDEKİ alt paneller kademeye dahil değil — onlar hâlâ yukarıdaki
      // flat BACK_CLOSABLE_IDS/pwaRecomputeModalVisibility sistemiyle (tek
      // guard, findVisibleBackClosable öncelik sırası) yönetiliyor; bu paneller
      // liveWatchOverlay'in ÜSTÜNDE açıldığı için findVisibleBackClosable onları
      // liveWatchOverlay'den önce bulup kapatıyor, kademeli sayaç bloklanmıyor.
      // [fix] liveSummaryPanel ("Maç Özetleri" bottom-sheet listesi) eskiden
      // HİÇBİR geri tuşu mekanizmasına dahil değildi — ne BACK_CLOSABLE_IDS'te
      // ne bu kademeli sistemde. Panel açıkken geri tuşu findVisibleBackClosable
      // ve getSohbetNavLevel'in her ikisinde de "hiçbir şey açık değil"
      // sonucuna varıp doğrudan umitTryCloseApp()'i tetikliyordu. liveChatPanel
      // gibi bu panel de '.show' class'ıyla açılıp transform ile kapanıyor
      // (display:none kullanmıyor), o yüzden burada doğrudan '.show' class'ına
      // bakıyoruz — computed display/offsetParent testine güvenmiyoruz.
      let pwaSohbetGuardCount = 0;
      // [fix] Sohbet/Forum/DM'deki UI "geri" butonu (openStoreHome) tetiklediği
      // history.go(-n) senkronizasyonu sırasında oluşan ARA popstate'lerde,
      // ana popstate dinleyicisinin bunu "gerçek kullanıcı geri tuşu, geri
      // gidecek yer kalmadı" sanıp umitTryCloseApp()'i (uygulamayı kapatma
      // denemesi) yanlışlıkla tetiklememesi için bu bayrağı kullanıyoruz
      // (bkz. pwaSyncNavHistoryToStore ve popstate(ana) içindeki kullanımı).
      let pwaSyncingNavHistory = false;
      let pwaSyncingNavHistoryRemaining = 0;
      let pwaSyncingNavHistoryTimer = null;
      function pushBackGuardStateForSohbetLevel() {
        pwaSohbetGuardCount++;
        try {
          history.pushState({ umitModalGuard: true, sohbetLevel: pwaSohbetGuardCount }, '');
          pushDebugLog('info', 'pushBackGuardStateForSohbetLevel: history girişi eklendi, sohbetLevel=' + pwaSohbetGuardCount + ', historyLen=' + history.length);
        } catch (e) {
          dlog('history.pushState başarısız:', e);
          pushDebugLog('error', 'pushBackGuardStateForSohbetLevel: pushState BAŞARISIZ: ' + (e && e.message), e && e.stack);
          pwaSohbetGuardCount--;
        }
      }
      function getSohbetNavLevel() {
        // [fix] Eskiden 'sohbetView kapalıysa direkt seviye 0' diye erken
        // dönülüyordu — ama zil ikonunun yanındaki "Canlı Yayın" topu
        // (liveBallBtnTop -> liveBallBtnClick -> liveOpenWatch) SOHBETE HİÇ
        // GİRMEDEN, Store'dan doğrudan tam ekran canlı yayını açabiliyor.
        // Bu durumda sohbetView kapalı ama liveWatchOverlay açık oluyordu ve
        // eski kod bunu hiç görmüyordu — geri tuşu panel/klibi hiç bulamayıp
        // doğrudan uygulamayı kapatmaya çalışıyordu (asıl bug buydu; önceki
        // "embedded mini player" teşhisi yanlıştı). Artık seviye SIRASIYLA
        // canlı yayın/embedded durumuna, sonra sohbete bakılarak kuruluyor;
        // sohbetin açık olması artık bir ÖN KOŞUL değil.
        const watchOverlayEl = document.getElementById('liveWatchOverlay');
        const watchOpen = (watchOverlayEl && watchOverlayEl.classList.contains('show')) ||
          (typeof sohbetEmbeddedActive !== 'undefined' && sohbetEmbeddedActive);
        if (watchOpen) {
          const clipOverlayEl = document.getElementById('liveSummaryClipOverlay');
          const clipOpen = clipOverlayEl && getComputedStyle(clipOverlayEl).display !== 'none';
          const summaryPanelEl = document.getElementById('liveSummaryPanel');
          const summaryPanelOpen = summaryPanelEl && summaryPanelEl.classList.contains('show');
          return (clipOpen || summaryPanelOpen) ? 3 : 2;
        }
        const sohbetViewEl = document.getElementById('sohbetView');
        if (sohbetViewEl && getComputedStyle(sohbetViewEl).display !== 'none') return 1;
        return 0;
      }

      let lastSohbetNavLevel = getSohbetNavLevel();
      const sohbetViewElNav = document.getElementById('sohbetView');
      const liveWatchOverlayElNav = document.getElementById('liveWatchOverlay');
      const liveSummaryClipOverlayElNav = document.getElementById('liveSummaryClipOverlay');
      const liveSummaryPanelElNav = document.getElementById('liveSummaryPanel');
      [sohbetViewElNav, liveWatchOverlayElNav, liveSummaryClipOverlayElNav, liveSummaryPanelElNav].filter(Boolean).forEach(el => {
        const mo = new MutationObserver(() => {
          const level = getSohbetNavLevel();
          while (pwaSohbetGuardCount < level) pushBackGuardStateForSohbetLevel();
          if (pwaSohbetGuardCount > level) pwaSohbetGuardCount = level;
          lastSohbetNavLevel = level;
        });
        mo.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
      });
      // liveOpenWatch()/openSummaryClip() gibi fonksiyonlar bazı senaryolarda
      // (ör. sohbetin gömülü mini oynatıcıdan tam ekrana geçiş) overlay'i
      // DOM'da taşıyabiliyor veya MutationObserver kurulumundan önce ilk
      // yüklemede zaten açık olabiliyor (ör. ?stream= deep-link) — DM'deki
      // pwaNotifyDmOpened ile aynı desen: dışarıdan elle senkronize edilebilir.
      window.pwaNotifySohbetNavChanged = function() {
        const level = getSohbetNavLevel();
        while (pwaSohbetGuardCount < level) pushBackGuardStateForSohbetLevel();
        if (pwaSohbetGuardCount > level) pwaSohbetGuardCount = level;
        lastSohbetNavLevel = level;
      };

      // Geri tuşu / gesture -> popstate. Açık bir modal varsa onu kapat ve
      // sayfadan/uygulamadan ÇIKMA. Modal yoksa varsayılan davranışa (geri
      // gitme / uygulamadan çıkma) izin ver.
      window.addEventListener('popstate', (e) => {
        if (Date.now() < (window.__umitTvFwdUntil || 0)) { window.__umitTvFwdUntil = 0; return; }   // TV İzle guard'ına kendi history.forward() dönüşümüz
        pushDebugLog('info', 'popstate(ana) tetiklendi, state=' + JSON.stringify(e.state) + ', historyLen=' + history.length, null, true);
        // [fix] Bu popstate, Sohbet/Forum/DM'deki UI "geri" butonunun tetiklediği
        // pwaSyncNavHistoryToStore() -> history.go(-n) senkronizasyonundan
        // geliyorsa, bu GERÇEK bir kullanıcı geri-tuşu basışı DEĞİLDİR — sadece
        // fazla history girişlerinin programatik olarak tüketilmesidir. DOM o an
        // zaten temiz (sohbet/forum/DM kapatılmış) olduğu için aşağıdaki mantık
        // "geri gidecek yer kalmadı" sanıp umitTryCloseApp()'i (uygulamayı kapatma
        // denemesi) yanlışlıkla tetikliyordu — bazı ortamlarda bu splash'e
        // düşme/sayfa yenilenmesi gibi görünüyordu. Senkronizasyon sürerken
        // burada hemen çıkıyoruz.
        if (pwaSyncingNavHistory) {
          pwaSyncingNavHistoryRemaining--;
          pushDebugLog('info', 'popstate(ana): pwaSyncNavHistoryToStore senkronizasyon popstate\'i, atlanıyor (kalan=' + pwaSyncingNavHistoryRemaining + ')');
          if (pwaSyncingNavHistoryRemaining <= 0) {
            pwaSyncingNavHistory = false;
            if (pwaSyncingNavHistoryTimer) { clearTimeout(pwaSyncingNavHistoryTimer); pwaSyncingNavHistoryTimer = null; }
          }
          pwaBackGuardPushed = false;
          return;
        }
        // Tarayıcı geri tuşu bir history entry'sini tükettiği için, bizim
        // eklediğimiz guard da (varsa) artık tarayıcı geçmişinden düşmüş
        // sayılır — bayrağı burada sıfırlıyoruz. Aşağıda hâlâ açık bir
        // modal kalmışsa (iç içe modaller) pwaRecomputeModalVisibility
        // yeni bir guard ekleyecek, kalmadıysa hiçbir şey eklemeyecek.
        pwaBackGuardPushed = false;
        const openModal = findVisibleBackClosable();
        if (openModal) {
          pushDebugLog('info', 'popstate(ana): kapatılacak modal bulundu -> #' + openModal.id);
          closeBackClosableModal(openModal);
          umitFocusProfileIfStore();
          // Modalı kapattık; hâlâ açık bir modal kaldıysa (iç içe modaller)
          // tekrar geri tuşuna basılabilsin diye yeni bir guard ekle.
          pwaRecomputeModalVisibility();
          return;
        }
        // Modal yoksa forum navigasyonunu bir kademe geri al.
        const level = getForumNavLevel();
        if (level === 2 && typeof showForumList === 'function') {
          pushDebugLog('info', 'popstate(ana): forum konu detayından listeye dönülüyor');
          showForumList();
          lastForumNavLevel = 1;
          return;
        }
        if (level === 1 && typeof closeForum === 'function') {
          pushDebugLog('info', 'popstate(ana): forum listesinden mağazaya dönülüyor');
          closeForum();
          lastForumNavLevel = 0;
          return;
        }
        // Forum da açık değilse DM navigasyonunu bir kademe geri al (aynı desen).
        const dmLevel = getDmNavLevel();
        if (dmLevel === 2) {
          pushDebugLog('info', 'popstate(ana): DM konuşmasından listeye dönülüyor');
          dmCloseConversation();
          dmShowThreadList();
          lastDmNavLevel = 1;
          return;
        }
        if (dmLevel === 1 && typeof closeDm === 'function') {
          pushDebugLog('info', 'popstate(ana): DM listesinden mağazaya dönülüyor');
          closeDm();
          lastDmNavLevel = 0;
          return;
        }
        // Forum/DM açık değilse TV İzle'yi bir kademe geri al (aynı desen).
        // TV İzle tek kademeli olduğu için doğrudan mağazaya döner.
        const tvLevel = getTvNavLevel();
        /* [fix: "Hızlı liste geçiş menüsü açıkken Geri'ye basınca menü kapansın"] Geri tuşu popstate olarak geldiğinde
           iframe içindeki hızlı liste menüsü açıksa SADECE o kapatılır (TV İzle/kanal listesi olduğu gibi kalır). */
        if (tvLevel === 1) {
          try {
            const fq = document.getElementById('tvIframe');
            const wq = fq && fq.contentWindow, dq = fq && fq.contentDocument;
            const qm = dq && dq.getElementById('fsQuickPlMenu');
            if (qm && qm.style.display === 'block' && wq && typeof wq.closeFsQuickPlMenu === 'function') {
              wq.closeFsQuickPlMenu();
              pushDebugLog('info', 'popstate(ana): TV İzle hızlı liste menüsü kapatıldı');
              try { history.pushState({ umitModalGuard: true, tvLevel: pwaTvGuardCount }, ''); } catch (e) {}
              try { fq.focus(); } catch (e) {}
              return;
            }
          } catch (e) {}
        }
        if (tvLevel === 1 && window.__tvVoiceBusy && window.__tvVoiceBusy(900)) {
          // [istek] Sesli komut açıkken (ya da hemen kapanırken) Geri: TV İzle'den ÇIKMA, sadece sesli komutu kapat.
          pushDebugLog('info', 'popstate(ana): sesli komut açık, TV İzle kapatılmıyor');
          try { if (Date.now() - (window.__tvBackT || 0) < 1500) { const f = document.getElementById('tvIframe'); f && f.contentWindow && f.contentWindow.postMessage({ source: 'umitmod-store', type: 'voice-stop', force: true }, '*'); } } catch (e) {}
          try { history.pushState({ umitModalGuard: true, tvLevel: pwaTvGuardCount }, ''); } catch (e) {}
          return;
        }
        // [istek: "kanal listesi açıkken Geri'ye basınca sadece liste kapansın, tam ekrandan/TV İzle'den çıkılmasın"]
        // Geri tuşu (Android/PWA/TV) klavye olayı değil popstate olarak geldiği için iframe içindeki Geri
        // mantığı (liveCtx) hiç çalışmıyordu; Store doğrudan TV İzle'yi kapatıyordu. Artık iframe'deki
        // kanal listesi açıksa sadece o kapatılır, TV İzle ve tam ekran olduğu gibi kalır; guard geri konur.
        if (tvLevel === 1) {
          let __chPanelClosed = false;
          try {
            const f = document.getElementById('tvIframe');
            const w = f && f.contentWindow, d = f && f.contentDocument;
            const cp = d && d.getElementById('chpanel');
            let __tvDevNormal = false; try { __tvDevNormal = !!cp && !(window.tvIframeIsFs && window.tvIframeIsFs()) && w.getComputedStyle(cp).position === 'static'; } catch (e1) {}
            if (cp && (cp.classList.contains('fs-open') || (cp.classList.contains('open') && !__tvDevNormal))) {
              try { const fw = d.getElementById('chFlipWrap'); if (fw && fw.classList.contains('flipped') && typeof w.closeChFlipEpg === 'function') w.closeChFlipEpg(); } catch (e1) {}
              try { if (cp.classList.contains('fs-open') && typeof w.closeFsChlist === 'function') w.closeFsChlist(); } catch (e2) {}
              try { if (typeof w.closeMobileMenu === 'function') w.closeMobileMenu(); } catch (e3) {}
              try { const a = d.activeElement; if (a && a !== d.body && a.blur) a.blur(); } catch (e4) {}
              __chPanelClosed = true;
            }
          } catch (e) {}
          if (__chPanelClosed) {
            pushDebugLog('info', 'popstate(ana): TV İzle kanal listesi kapatıldı, TV İzle/tam ekran korunuyor');
            try { history.pushState({ umitModalGuard: true, tvLevel: pwaTvGuardCount }, ''); } catch (e) {}
            try { const f2 = document.getElementById('tvIframe'); if (f2) f2.focus(); } catch (e) {}
            return;
          }
        }
        if (tvLevel === 1) {
          // (a) yayının üstünde TV İzle'nin kendi katmanı (ayarlar, modal, menü...) açıksa yalnızca onu kapat
          let __layerClosed = false;
          try {
            const fl = document.getElementById('tvIframe');
            const wl = fl && fl.contentWindow;
            if (wl && typeof wl.__umitUiLayerOpen === 'function' && wl.__umitUiLayerOpen() && typeof wl.__umitCloseTopLayer === 'function') {
              __layerClosed = !!wl.__umitCloseTopLayer();
            }
          } catch (e) {}
          if (__layerClosed) {
            pushDebugLog('info', 'popstate(ana): TV İzle katmanı kapatıldı, TV İzle/tam ekran korunuyor');
            try { history.pushState({ umitModalGuard: true, tvLevel: pwaTvGuardCount }, ''); } catch (e) {}
            try { const fl2 = document.getElementById('tvIframe'); if (fl2) fl2.focus(); } catch (e) {}
            return;
          }
          // (b) tam ekrandaysa (ya da tarayıcı Geri'yi tam ekran çıkışı diye az önce yuttuysa): sadece tam ekrandan çık
          const __fsNow = !!(window.tvIframeIsFs && window.tvIframeIsFs());
          const __fsJustLost = (Date.now() - (window.__tvFsLostT || 0)) < 900;
          if (__fsNow || __fsJustLost) {
            pushDebugLog('info', "popstate(ana): TV İzle tam ekrandan çıkılıyor, TV İzle kapatılmıyor");
            if (__fsNow && window.tvExitFullscreenFromBack) window.tvExitFullscreenFromBack();
            window.__tvFsLostT = 0;
            umitTvRestoreGuard();
            try { const fl3 = document.getElementById('tvIframe'); if (fl3) fl3.focus(); } catch (e) {}
            return;
          }
          /* [istek: "tv izlede yayın açıkken geri tuşu tam ekran <-> normal ekran arasında dönsün, Store'a dönmesin (çıkış için ev ikonu var)"]
             Tam ekran → normal (yukarıda), normal ekran → tam ekran (burada). Yayın yoksa (sadece liste/menü) eski davranış: mağazaya dön. */
          let __streamOpen = false;
          try {
            const fs1 = document.getElementById('tvIframe');
            const dv = fs1 && fs1.contentDocument && fs1.contentDocument.getElementById('vid');
            const src = dv && (dv.currentSrc || dv.getAttribute('src') || '');
            __streamOpen = !!(dv && src && src !== 'about:blank' && !dv.error);
          } catch (e) {}
          if (__streamOpen) {
            pushDebugLog('info', "popstate(ana): TV İzle normal ekrandan tam ekrana geçiliyor, TV İzle kapatılmıyor");
            try {
              const fs2 = document.getElementById('tvIframe');
              const w2 = fs2 && fs2.contentWindow;
              if (w2 && typeof w2.umitAnimFullscreen === 'function') w2.umitAnimFullscreen();
              else if (w2 && typeof w2.doFullscreen === 'function') w2.doFullscreen();
            } catch (e) {}
            umitTvRestoreGuard();
            try { const fl4 = document.getElementById('tvIframe'); if (fl4) fl4.focus(); } catch (e) {}
            return;
          }
        }
        if (tvLevel === 1 && typeof closeTv === 'function') {
          pushDebugLog('info', "popstate(ana): TV İzle'den mağazaya dönülüyor");
          // [fix: "geri tuşuna basınca çıkış yapılıyor ama arkada hâlâ
          // yayının sesi geliyor, UI donuyor"] Bu GERÇEK bir çıkış — sekme
          // değişimi değil, kullanıcı TV İzle'yi tamamen kapatıp mağazaya
          // dönüyor. fullyStop=true ile iframe içindeki video/ses/HLS akışı
          // postMessage'a güvenmeden anında sonlandırılır (bkz. closeTv
          // tanımındaki ayrıntılı açıklama).
          // [fix: "TV İzle ile Başla açıkken geri tuşu uygulamayı kapatıyor"] Bu popstate zaten TV'nin
          // guard girişini tüketti; sayacı burada düşmezsek openStoreHome() -> pwaSyncNavHistoryToStore()
          // (ve guard MutationObserver'ı) FAZLADAN history.go(-1)/back() yapıp kök sentinel'i de
          // tüketiyordu → mağazaya dönünce geçmiş boşalıyor, sonraki geri tuşu uygulamayı kapatıyordu.
          pwaTvGuardCount = Math.max(0, pwaTvGuardCount - 1);
          let __dep2 = 0;
          try { const f1 = document.getElementById('tvIframe'); const w1 = f1 && f1.contentWindow; if (w1 && typeof w1.__umitHistDepth === 'function') __dep2 = w1.__umitHistDepth() | 0; } catch (e) {}
          closeTv(true);
          if (typeof openStoreHome === 'function') openStoreHome();
          lastTvNavLevel = 0;
          // [istek] Geri ile Store'a dönüşte de iframe'in bıraktığı girdileri temizle (sonraki Geri'ler boşa gitmesin)
          if (typeof window.umitResetBackHistoryAfterTv === 'function') window.umitResetBackHistoryAfterTv(__dep2);
          else pwaEnsureRootSentinel();
          return;
        }
        // Forum/DM/TV açık değilse Radyo'yu bir kademe geri al (aynı desen).
        // [önemli] Burada closeRadio(true) DEĞİL, closeRadio() (fullyStop
        // olmadan) çağrılıyor — kullanıcı ✕'e basmadıkça geri tuşu radyoyu
        // TAM durdurmaz, sadece tam ekrandan mini-player'a düşürür (ses arka
        // planda çalmaya devam eder). Bu, kullanıcının onayladığı davranış.
        // CS-Ümit / M3U Listeleri açıksa: geri tuşu Store'a dönsün (uygulamadan çıkmasın).
        if (getTabViewNavLevel() === 1) {
          pushDebugLog('info', 'popstate(ana): CS-Ümit/M3U sekmesinden mağazaya dönülüyor');
          pwaTabGuardCount = Math.max(0, pwaTabGuardCount - 1);
          if (typeof openStoreHome === 'function') openStoreHome();
          else {
            if (typeof closeCsRepo === 'function') closeCsRepo();
            if (typeof closeM3uList === 'function') closeM3uList();
          }
          pwaEnsureRootSentinel();
          return;
        }
        const radioLevel = getRadioNavLevel();
        if (radioLevel === 1 && typeof closeRadio === 'function') {
          pushDebugLog('info', "popstate(ana): Radyo tam ekrandan mini-player'a dönülüyor");
          pwaRadioGuardCount = Math.max(0, pwaRadioGuardCount - 1); // TV ile aynı gerekçe: tüketilen guard sayaçtan düşülür
          closeRadio();
          if (typeof openStoreHome === 'function') openStoreHome();
          lastRadioNavLevel = 0;
          pwaEnsureRootSentinel();
          return;
        }
        // Modal/forum/DM/TV/Radyo açık değilse sohbet zincirini (özet -> canlı -> sohbet)
        // bir kademe geri al — DM/Forum ile birebir aynı desen.
        const sohbetLevel = getSohbetNavLevel();
        if (sohbetLevel === 3) {
          const clipOverlayForBack = document.getElementById('liveSummaryClipOverlay');
          const clipOpenForBack = clipOverlayForBack && getComputedStyle(clipOverlayForBack).display !== 'none';
          if (clipOpenForBack && typeof closeSummaryClip === 'function') {
            pushDebugLog('info', 'popstate(ana): maç özeti klibinden canlı yayına dönülüyor');
            closeSummaryClip();
          } else if (typeof window.liveCloseSummaryPanel === 'function') {
            pushDebugLog('info', 'popstate(ana): maç özetleri listesinden canlı yayına dönülüyor');
            window.liveCloseSummaryPanel();
          }
          lastSohbetNavLevel = 2;
          return;
        }
        if (sohbetLevel === 2) {
          // Embedded (gömülü mini oynatıcı) modda liveWatchOverlay hiç
          // açılmadığı için liveCloseWatch()'un yapacağı bir şey yok —
          // doğru kapatma fonksiyonu sohbetExitEmbeddedPlayer(false).
          if (typeof sohbetEmbeddedActive !== 'undefined' && sohbetEmbeddedActive && typeof sohbetExitEmbeddedPlayer === 'function') {
            pushDebugLog('info', 'popstate(ana): gömülü canlı yayın kutusundan sohbete dönülüyor');
            sohbetExitEmbeddedPlayer(false);
          } else if (typeof liveCloseWatch === 'function') {
            // [fix: "geri tuşuna basınca TV izleme kapanmıyor, arkaplanda maç
            // sesi/skor/gol sesi devam ediyor"] Önceden burada geri tuşu
            // yayını mini oynatıcıya/PIP'e KÜÇÜLTÜYORDU (liveEnterMiniPlayer)
            // — video ve ses TAMAMEN CANLI kalıyordu, sadece görsel olarak
            // küçük bir kutuya taşınıyordu. Kullanıcı ekranı kapalı sandığı
            // halde ses/skor/gol bildirimleri arkaplanda çalmaya devam
            // ediyordu; TVBox'ta ayrıca gereksiz GPU/CPU yükü demekti. Geri
            // tuşu artık DAİMA gerçek bir kapatma (liveCloseWatch ->
            // liveDestroyPlayer: hls.destroy() + video.pause()/removeAttribute
            // ('src')/video.load()) yapıyor; mini oynatıcıya küçültme SADECE
            // kullanıcı bunu elle isteyip livePipBtn'e bastığında olur.
            pushDebugLog('info', 'popstate(ana): canlı yayından dönülüyor');
            liveCloseWatch();
          }
          // [fix] Sabit '1' yazmak yanlış olabilir: canlı yayın Store'dan
          // liveBallBtnTop ile DOĞRUDAN (sohbete hiç girmeden) açılmış
          // olabilir — bu durumda liveCloseWatch() sonrası sohbetView de
          // kapalı olduğu için gerçek seviye 0'dır, 1 değil. Kapatma
          // sonrası DOM'dan gerçek seviyeyi yeniden okuyoruz.
          lastSohbetNavLevel = getSohbetNavLevel();
          return;
        }
        if (sohbetLevel === 1 && typeof closeSohbet === 'function') {
          pushDebugLog('info', 'popstate(ana): sohbetten mağazaya dönülüyor');
          closeSohbet();
          openStoreHome();
          lastSohbetNavLevel = 0;
          return;
        }
        // level === 0: modal da forum da DM de sohbet zinciri de açık değil, yani geri gidecek başka bir
        // ekran/panel kalmadı. authGate (giriş ekranı) görünürken kendi ayrı
        // "tekrar bas, çık" (toast) akışı devreye giriyor — burada ona karışmıyoruz.
        // Giriş yapılmış ana ekrandaysak (mağaza/forum kökü) artık onay modali
        // GÖSTERMİYORUZ — geri tuşu doğrudan uygulamadan çıkışı deniyor (istek
        // üzerine "Uygulamadan çık" onay modali kaldırıldı).
        if (!isAuthGateVisible() && !appExitInProgress) {
          // [fix] "Uygulamada uzun süre sekmeler arasında dolaşınca defalarca
          // geri tuşuna basınca uygulamadan/PWA'dan çıkılıyor" — kök ekranda
          // TEK geri tuşu artık doğrudan çıkış denemiyor. Sekmeler arasında
          // (Store/Forum/Sohbet/TV/M3U/CS-Ümit/Diğer) uzun süre dolaşıp kök
          // ekrana dönüldüğünde kullanıcı genelde son basılan geri tuşunun
          // "bir önceki sekmeye/duruma" döneceğini bekliyor, ama level===0
          // olduğu için doğrudan çıkışa düşüyordu — istemsiz kapanma buydu.
          // Çözüm: "tekrar bas çıkmak için" desenine dönüyoruz — kısa bir
          // pencere (2sn) içinde İKİNCİ kez geri tuşuna basılırsa gerçekten
          // çıkış deneniyor, tek basışta sadece bir uyarı (toast) gösterip
          // sentinel'i yeniden kuruyoruz ki uygulama açık kalsın.
          const nowTs = Date.now();
          if (pwaExitConfirmAt && (nowTs - pwaExitConfirmAt) < 2000) {
            pushDebugLog('info', 'popstate(ana): 2. geri tuşu (onay penceresi içinde) -> umitTryCloseApp() çağrılıyor');
            try { history.pushState({ umitRootSentinel: true }, ''); } catch (e) {}
            appExitInProgress = true;
            umitTryCloseApp();
          } else {
            pwaExitConfirmAt = nowTs;
            pushDebugLog('info', 'popstate(ana): 1. geri tuşu -> çıkış onayı bekleniyor, sentinel yeniden kuruldu');
            try { history.pushState({ umitRootSentinel: true }, ''); } catch (e) {}
            if (typeof showToast === 'function') {
              showToast('Çıkmak için tekrar geri tuşuna basın', 'success');
            }
          }
        } else {
          pushDebugLog('info', 'popstate(ana): hiçbir dal eşleşmedi (authGateVisible=' + isAuthGateVisible() + ', appExitInProgress=' + appExitInProgress + ')');
        }
      });

      // ------------------------------------------------------------------------
      // ANA EKRANDA GERİ TUŞU: DOĞRUDAN ÇIKIŞ
      // ------------------------------------------------------------------------
      // Geri gidecek başka bir ekran/panel kalmadığında (mağaza kök ekranı),
      // artık bir onay modali göstermeden doğrudan umitTryCloseApp() ile çıkış
      // deneniyor (istek üzerine "Uygulamadan çık" onay modali kaldırıldı).
      // appExitInProgress: umitTryCloseApp() içindeki history.back() tüketim
      // döngüsü sırasında tetiklenen ara popstate'lerde tekrar çıkış denemesi
      // BAŞLATMIYORUZ — aksi halde döngü yarıda kesilip uygulama kapanmıyordu.
      // [fix] "birkaç sekme (forum/DM/sohbet) dolaştıktan sonra birkaç geri
      // tuşuna basınca uygulamadan çıkıyor, mağaza sekmesinden sonra direkt
      // çıksın" bug'ı: openStoreHome() forum/DM/sohbet ekranlarını DOM'dan
      // kapatınca (ör. "Mağazaya Dön" butonuyla, geri tuşu KULLANILMADAN)
      // MutationObserver'lar pwaForumGuardCount/pwaDmGuardCount/
      // pwaSohbetGuardCount sayaçlarını 0'a çekiyor, AMA bu sayaçlar
      // düşerken history.back() hiç çağrılmıyor — yani o ekranlara girerken
      // pushState ile eklenen fazladan history girişleri tarayıcı
      // geçmişinde birikmiş halde kalıyor. Kullanıcı mağazadayken geri
      // tuşuna bastığında bu "boş" girişler bir bir tüketiliyor (ekranda
      // hiçbir değişiklik olmadan) ve gerçek çıkış ancak birkaç basıştan
      // sonra geliyor. Çözüm: mağazaya dönüşte, o an duran guard
      // sayaçlarının toplamı kadar history.go(-n) ile bu fazla girişleri
      // hemen tüket ve sayaçları sıfırla — böylece mağazadayken 1. geri
      // tuşu her zaman doğrudan umitTryCloseApp()'e düşer.
      window.pwaSyncNavHistoryToStore = function() {
        // [fix: "geri tuşuna defalarca basınca çıkış yapıyor, özellikle Radyo
        // sekmesinde dolanırken"] pwaRadioGuardCount bu senkronizasyona DAHİL
        // DEĞİLDİ. Radyo, geri tuşu KULLANILMADAN (radyo nav rozeti, "mağazaya
        // dön" butonu, başka bir openX() çağrısı vb.) kapatıldığında,
        // openRadio() sırasında pushState ile eklenen guard girişi tarayıcı
        // geçmişinde askıda kalıyor, ama pwaRadioGuardCount MutationObserver
        // tarafından sessizce 0'a çekiliyordu — yani bu fazla girişi tüketmek
        // için hiçbir history.go(-n) çağrısı yapılmıyordu. Sonuç: kullanıcı
        // sonraki geri tuşuna bastığında bu "hayalet" girişi hiçbir görünür
        // değişiklik olmadan tüketiliyor, birikince de birkaç basıştan sonra
        // gerçek çıkışa düşülüyordu. Diğer sekmelerle (forum/DM/sohbet/TV)
        // birebir aynı desene getirildi.
        // [istek: "TV İzle'den Store Dön → bütün geri geçmişi silinsin"] TV İzle iframe'i kendi history.pushState girdilerini
        // (tam ekran/katman/Geri koruması) üst sayfanın geçmişine ekler; bunlar yukarıdaki sayaçlarda YOKTU, bu yüzden
        // Store'a dönünce "boş" girişler birikip Geri tuşu birkaç basış hiçbir şey yapmıyordu. TV İzle bu sayıyı
        // (window.__umitPendingIframeDepth) bildirir; burada diğer guard'larla birlikte tüketilir.
        const __ifExtra = Math.max(0, Math.min(40, window.__umitPendingIframeDepth | 0));
        window.__umitPendingIframeDepth = 0;
        const total = pwaForumGuardCount + pwaDmGuardCount + pwaSohbetGuardCount + pwaTvGuardCount + pwaRadioGuardCount + pwaTabGuardCount + __ifExtra;
        pwaForumGuardCount = 0;
        pwaDmGuardCount = 0;
        pwaSohbetGuardCount = 0;
        pwaTvGuardCount = 0;
        pwaRadioGuardCount = 0;
        pwaTabGuardCount = 0;
        lastForumNavLevel = 0;
        lastDmNavLevel = 0;
        lastSohbetNavLevel = 0;
        lastTvNavLevel = 0;
        lastRadioNavLevel = 0;
        if (total > 0) {
          try {
            pushDebugLog('info', 'pwaSyncNavHistoryToStore: ' + total + ' fazla history girişi tüketiliyor (history.go(-' + total + '))');
            // [fix] Sohbet/Forum/DM ekranındaki "geri" BUTONUNA (history.back()
            // değil, doğrudan openStoreHome() çağıran UI butonu) basılınca burada
            // history.go(-total) ile fazla guard girişleri tüketiliyor. Ama
            // history.go() ASENKRONdur: gerçek popstate event'i(leri) bir sonraki
            // tick'te, DOM zaten temizlenmiş (sohbet/forum/DM kapalı) haldeyken
            // ana popstate(ana) dinleyicisine düşüyordu — o da "geri gidecek
            // başka ekran yok" sonucuna varıp YANLIŞLIKLA umitTryCloseApp()'i
            // (window.close()/native çıkış köprüsü) tetikliyordu. Bazı
            // WebView/Chrome ortamlarında bu, kullanıcıya "splash'e düşüp sayfa
            // yenileniyor" gibi görünüyordu — oysa kullanıcı sadece UI
            // butonuyla mağazaya dönmüştü, çıkmak istememişti. Çözüm: bu
            // programatik senkronizasyonun tetikleyeceği popstate(ler) boyunca
            // bir bayrak açık tutup, ana popstate dinleyicisinde bu bayrak
            // açıkken umitTryCloseApp() çağrısını atlıyoruz (bkz. popstate(ana)
            // içindeki pwaSyncingNavHistory kontrolü).
            pwaSyncingNavHistory = true;
            pwaSyncingNavHistoryRemaining = total;
            if (pwaSyncingNavHistoryTimer) clearTimeout(pwaSyncingNavHistoryTimer);
            pwaSyncingNavHistoryTimer = setTimeout(() => {
              pwaSyncingNavHistory = false;
              pwaSyncingNavHistoryRemaining = 0;
              pwaSyncingNavHistoryTimer = null;
            }, 1200);
            history.go(-total);
          } catch (e) {
            dlog('pwaSyncNavHistoryToStore: history.go başarısız:', e);
            pwaSyncingNavHistory = false;
            pwaSyncingNavHistoryRemaining = 0;
            if (pwaSyncingNavHistoryTimer) { clearTimeout(pwaSyncingNavHistoryTimer); pwaSyncingNavHistoryTimer = null; }
          }
        }
      };

      // [istek: "TV İzle'de logoya OK → Store Dön. Store'a dönünce bütün geri geçmişi silsin; Geri'ye basınca önce
      // 'çıkmak için tekrar bas' toast'ı, 2. Geri'de uygulamadan çıkış"]
      // Tarayıcı geçmişi JS ile gerçekten silinemez; bunun yerine bu oturumda eklenen TÜM girdiler (Store guard'ları +
      // TV İzle iframe girdileri) history.go(-n) ile tüketilip kök sentinel'de durulur ve çıkış onayı sıfırlanır.
      // Sonuç: Store kök ekranında 1. Geri → "Çıkmak için tekrar geri tuşuna basın" toast'ı, 2 sn içinde 2. Geri → çıkış.
      window.umitResetBackHistoryAfterTv = function(iframeDepth) {
        try {
          const depth = Math.max(0, Math.min(40, iframeDepth | 0));
          pwaExitConfirmAt = 0;
          appExitInProgress = false;
          pushDebugLog('info', 'umitResetBackHistoryAfterTv: iframeDepth=' + depth + ', historyLen=' + history.length + ', rootKey=' + (window.__umitRootNavKey || '-'), null, true);
          let viaNav = false;
          try {
            const nav = window.navigation, key = window.__umitRootNavKey;
            if (nav && key && nav.currentEntry && nav.currentEntry.key !== key && nav.entries().some(e => e.key === key)) {
              // Yöntem 1 (sayımdan bağımsız): kök sentinel girdisine doğrudan dön. Üstteki tüm guard + iframe girdileri ileri girdiye düşer,
              // sonraki herhangi bir pushState onları zaten siler.
              pwaForumGuardCount = 0; pwaDmGuardCount = 0; pwaSohbetGuardCount = 0; pwaTvGuardCount = 0; pwaRadioGuardCount = 0; pwaTabGuardCount = 0;
              lastForumNavLevel = 0; lastDmNavLevel = 0; lastSohbetNavLevel = 0; lastTvNavLevel = 0; lastRadioNavLevel = 0;
              pwaSyncingNavHistory = true;
              pwaSyncingNavHistoryRemaining = 1;
              if (pwaSyncingNavHistoryTimer) clearTimeout(pwaSyncingNavHistoryTimer);
              pwaSyncingNavHistoryTimer = setTimeout(() => {
                pwaSyncingNavHistory = false; pwaSyncingNavHistoryRemaining = 0; pwaSyncingNavHistoryTimer = null;
              }, 1200);
              const tr = nav.traverseTo(key);
              try { tr.committed.catch(() => {}); tr.finished.catch(() => {}); } catch (e) {}
              viaNav = true;
            }
          } catch (e) { viaNav = false; }
          if (!viaNav) {
            // Yöntem 2 (yedek): guard sayaçları + TV İzle'nin bildirdiği iframe derinliği kadar history.go(-n)
            window.__umitPendingIframeDepth = depth;
            window.pwaSyncNavHistoryToStore();
          }
          // Tüketim bittikten sonra üstteki girdi kök/guard değilse tek bir kök sentinel ekle; çıkış onayını sıfırla
          setTimeout(function() {
            try {
              if (pwaSyncingNavHistory) return;
              const st = history.state || {};
              if (!st.umitRootSentinel && !st.umitModalGuard) history.pushState({ umitRootSentinel: true }, '');
              pwaExitConfirmAt = 0;
            } catch (e) {}
          }, 1400);
        } catch (e) {}
      };

      let appExitInProgress = false;

      // [fix] "Evet" denince window.close() TEK BAŞINA çoğu ortamda hiçbir şey
      // yapmıyordu: Chrome, güvenlik gereği script tarafından açılmamış
      // (kullanıcının doğrudan açtığı) sekme/PWA pencerelerinde close()'u
      // sessizce yok sayıyor — bu da "Evet'e basınca uygulama kapanmıyor"
      // sorununa yol açıyordu. Burada sırayla birkaç yol deniyoruz:
      //  1) APK bir native WebView sarmalayıcısıysa (ör. kendi Android
      //     projesi) ve @JavascriptInterface ile bir köprü enjekte edilmişse
      //     (Android.exitApp / AndroidBridge.closeApp / benzeri yaygın
      //     isimler) onu doğrudan çağırıyoruz — bu %100 güvenilir yoldur.
      //  2) Eski Cordova/PhoneGap tabanlı sarmalayıcılar için navigator.app.exitApp().
      //  3) Düz tarayıcıda/PWA'da, "window.open('', '_self')" ile pencereyi
      //     script'in kendisi 'açmış' gibi işaretleyip hemen ardından
      //     close() çağırmak — bazı Chrome sürümlerinde bunu gerçekten
      //     kapatmaya ikna eden bilinen bir yöntem.
      //  4) Hiçbiri işe yaramazsa (ör. saf Chrome WebAPK modunda tarayıcı
      //     JS'in pencereyi kapatmasına kesinlikle izin vermiyor — bu bir
      //     platform kısıtlamasıdır, sitenin/JS'in aşabileceği bir şey
      //     değildir) son çare olarak kullanıcıyı bilgilendiriyoruz.
      function umitTryCloseApp() {
        try {
          const bridgeCandidates = [
            () => window.Android && typeof window.Android.exitApp === 'function' && window.Android.exitApp(),
            () => window.Android && typeof window.Android.closeApp === 'function' && window.Android.closeApp(),
            () => window.AndroidBridge && typeof window.AndroidBridge.closeApp === 'function' && window.AndroidBridge.closeApp(),
            () => window.AndroidBridge && typeof window.AndroidBridge.exitApp === 'function' && window.AndroidBridge.exitApp(),
            () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.exitApp && window.webkit.messageHandlers.exitApp.postMessage('exit'),
            () => window.navigator && window.navigator.app && typeof window.navigator.app.exitApp === 'function' && window.navigator.app.exitApp()
          ];
          for (const tryBridge of bridgeCandidates) {
            try { if (tryBridge()) return; } catch (e) {}
          }
        } catch (e) {}
        // Native köprü yoksa: standart tarayıcı/PWA kapatma denemesi.
        // [fix] window.open('', '_self') güncel Chrome sürümlerinde close()'u
        // "ikna etmek" yerine sayfayı fiilen yeniden gezinmeye/yenilemeye
        // sebep olabiliyordu — bu da script çalışmasını ortasından kesip
        // 150ms/450ms'lik zamanlayıcıların hiç tetiklenmemesine, dolayısıyla
        // ne kapanma ne de "kapatılamadı" uyarısının görünmemesine yol
        // açıyordu (kullanıcıya "Evet'e tepki vermiyor" gibi görünüyordu).
        // Artık doğrudan close() deneniyor, riskli navigasyon adımı kaldırıldı.
        try { window.close(); } catch (e) {}
        // [fix] history.go() ile geri yığını zorla tüketme denemesi kaldırıldı:
        // native bridge olmayan düz Chrome/WebAPK ortamında bu adım pencereyi
        // kapatmıyor, sadece beklenmedik bir sayfaya navigasyona yol açma
        // riski taşıyordu (ve bazı durumlarda script akışını kesip aşağıdaki
        // "kapatılamadı" uyarısının hiç görünmemesine sebep oluyordu). Native
        // bridge yoksa ve close() işe yaramadıysa artık doğrudan kullanıcıyı
        // bilgilendiriyoruz.
        // Bu da işe yaramadıysa (ör. saf Chrome sekmesi/WebAPK — platform
        // script'in pencereyi kapatmasına kesinlikle izin vermiyor), kısa bir
        // süre sonra hâlâ açıksa artık kullanıcıyı bilgilendiriyoruz ve normal
        // geri tuşu akışına dönebilmesi için bayrağı sıfırlıyoruz.
        setTimeout(() => {
          if (document.visibilityState !== 'hidden') {
            appExitInProgress = false;
          }
        }, 200);
      }

      // ------------------------------------------------------------------------
      // GİRİŞ (authGate) EKRANINDA "TEKRAR BAS, ÇIK" DAVRANIŞI
      // ------------------------------------------------------------------------
      // Ana sayfada, kullanıcı henüz giriş yapmamışsa #authGate ekranı (login)
      // gösterilir. Bu ekrandayken geri tuşuna/gestüre basınca (yukarıdaki
      // popstate handler'ı modal/forum bulamayıp hiçbir şey yapmadığında)
      // uygulamadan direkt çıkmak yerine, native Android uygulamalarındaki gibi
      // "Çıkmak için tekrar geri tuşuna bas" uyarısı gösterip 2 saniye içinde
      // ikinci kez basılırsa gerçekten çıkışa izin veriyoruz.
      let authGateExitArmed = false;
      let authGateExitArmedTimer = null;
      const AUTH_GATE_EXIT_WINDOW_MS = 2000;

      function isAuthGateVisible() {
        const gate = document.getElementById('authGate');
        if (!gate) return false;
        return getComputedStyle(gate).display !== 'none';
      }

      // Login ekranı görünürken her zaman bir history guard'ı olsun ki geri
      // tuşu doğrudan tarayıcı/uygulama geçmişine gitmeden bizim popstate
      // dinleyicimize düşsün. authGate görünürlüğü değiştikçe (giriş
      // yapılınca gizlenir, çıkış yapılınca tekrar gösterilir) buna göre
      // guard ekleyip kaldırıyoruz.
      let authGateGuardPushed = false;
      function syncAuthGateBackGuard() {
        const visible = isAuthGateVisible();
        if (visible && !authGateGuardPushed) {
          pushBackGuardState();
          authGateGuardPushed = true;
          // [fix: "gol/kart bildirimi TV login ekranlarında kapalı olsun"]
          // Login ekranı (yeniden) görünür hâle gelince — ör. oturum
          // sonlandı, otomatik giriş bekleniyor, kullanıcı çıkış yaptı —
          // kuyrukta bekleyen VEYA o an ekranda duran gol/kart toast'ları da
          // hemen temizlenir. queueMatchToast/showNextMatchToast girişte
          // kontrol ediyor olsa da, guard bu anda tetiklenmemiş bir toast
          // zaten kuyruğa alınmış olabilir; burası kesin/anlık temizliği
          // garanti eder.
          if (typeof matchToastQueue !== 'undefined') matchToastQueue.length = 0;
          document.getElementById('matchToastContainer')?.querySelectorAll('.match-toast').forEach(el => el.remove());
          if (typeof matchToastShowing !== 'undefined') matchToastShowing = false;
        } else if (!visible) {
          authGateGuardPushed = false;
          authGateExitArmed = false;
          if (authGateExitArmedTimer) { clearTimeout(authGateExitArmedTimer); authGateExitArmedTimer = null; }
        }
      }
      (function watchAuthGateVisibility() {
        const gate = document.getElementById('authGate');
        if (!gate) return;
        syncAuthGateBackGuard();
        const mo = new MutationObserver(syncAuthGateBackGuard);
        mo.observe(gate, { attributes: true, attributeFilter: ['style', 'class'] });
      })();

      window.addEventListener('popstate', () => {
        // [fix] pwaSyncNavHistoryToStore() senkronizasyon popstate'lerinde bu
        // dinleyici de devreye girmesin (bkz. ana popstate dinleyicisindeki
        // aynı kontrol).
        if (pwaSyncingNavHistory) return;
        // Üstteki ana popstate dinleyicisi zaten açık modal/forum varsa onu
        // kapatıp burada devam etmeyecek şekilde return ediyor; bu ikinci
        // dinleyici sadece login ekranı görünürken ve başka kapatılacak bir
        // şey yokken devreye girer.
        if (!isAuthGateVisible()) return;
        if (findVisibleBackClosable()) return; // başka bir modal zaten kapatıldı
        pushDebugLog('info', 'popstate(authGate) tetiklendi, authGateExitArmed=' + authGateExitArmed);

        if (!authGateExitArmed) {
          authGateExitArmed = true;
          // Tekrar basılabilmesi için history'ye yeniden bir guard ekle.
          pushBackGuardState();
          if (typeof showToast === 'function') {
            showToast('Çıkmak için tekrar geri tuşuna bas', 'info');
          }
          authGateExitArmedTimer = setTimeout(() => {
            authGateExitArmed = false;
            authGateExitArmedTimer = null;
          }, AUTH_GATE_EXIT_WINDOW_MS);
          return;
        }
        // İkinci basış: pencere içindeyiz. Bu popstate zaten bizim eklediğimiz
        // guard'ı tüketti (tarayıcı geçmişinde bir adım geri gitti); burada
        // TEKRAR pushBackGuardState() çağırmayarak bir sonraki geri
        // tuşunun/gestürün gerçekten uygulamadan çıkmasına izin veriyoruz.
        if (authGateExitArmedTimer) { clearTimeout(authGateExitArmedTimer); authGateExitArmedTimer = null; }
        authGateExitArmed = false;
      });
    })();
  