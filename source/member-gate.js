/* ÜmitTV üyelik kapısı (sadece Umitm0dTam1Ka bağımsız sayfasına build sırasında gömülür).
 * - Uzaktan açma/kapama: umittv_integrity.json içindeki "membersOnly": true/false (false/yok → kapı pasif).
 * - Sayfa izinli adres dışında açılmışsa (kopya/mod) → boş ekran + "modlanmış" mesajı.
 * - Oturum yoksa → kendi giriş ekranı: QR ile giriş + TV PIN ile giriş (ÜmitMod Store sunucusu).
 *   Giriş hatırlanır (refreshToken localStorage'da); sonraki açılışlarda otomatik girer.
 * - Oturum varsa RTDB users/{uid}: approved===true, banned/accessBlocked değil, kick süresi dolmuş olmalı.
 *   Kesin "üye değil" → oturum silinir, giriş ekranı mesajla açılır.
 * - Ağ hatası / zaman aşımı → kilitlemez (sayfa açılır). */
(function () {
  var STORE_URL = 'https://umitm0d.github.io/Alakart/';
  var ALLOWED_HOST = 'umitm0d.github.io';
  var DB = 'https://umitstore-4ed52-default-rtdb.europe-west1.firebasedatabase.app';
  var API_KEY = 'AIzaSyDoG6Y9hYmPs97jJEuhGpUU58q4eycTvZ0';
  var WORKER = 'https://store.umitm0d.workers.dev';
  var TV_AUTH_URL = 'https://tr.umitm0d.workers.dev';
  var ADMIN_EMAIL = 'umitm0d1@gmail.com';
  var MSG = 'Bu uygulama modlanmış olduğu için çalışmamaktadır.';
  var OK_KEY = 'umitGateOkUntil', MODE_KEY = 'umitGateMode', NOTE_KEY = 'umitGateMsg';
  var AUTH_KEY = 'umitTvAuth', MO_KEY = 'umitGateMO', DEV_KEY = 'umitGateDeviceId';
  var GATE_VER = 'g4';   // giriş ekranında görünür: hangi sürümün çalıştığını ayırt etmek için
  var OK_TTL = 10 * 60 * 1000;
  var TIMEOUT = 6000;

  try {
    if (window !== window.top) return;                       // Store içindeki iframe: Store zaten üyelik kapısı
    var P = location.protocol;
    if (P !== 'http:' && P !== 'https:') return;             // file:/about: vb. ellenmez
    var H = (location.hostname || '').toLowerCase();
    if (H === 'localhost' || H === '127.0.0.1') return;
  } catch (e) { return; }

  var doc = document.documentElement;
  var done = false;

  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function sdel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }
  // [fix: "PIN girince giriş olmuyor, ekran aynen kalıyor"] localStorage yazımı sessizce başarısız olabiliyordu
  // (IPTV listeleriyle dolan ~5MB kota, WebView kısıtı). Oturum kaydedilemeyince sayfa yenilenip tekrar giriş
  // ekranı çıkıyordu ve hiçbir hata görünmüyordu. Artık yazım doğrulanır, olmazsa küçük bir çerez yedeği kullanılır.
  function cget(k) {
    try { var m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; }
  }
  function cset(k, v) {
    try { document.cookie = k + '=' + encodeURIComponent(v) + '; max-age=31536000; path=/; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : ''); } catch (e) {}
  }
  function cdel(k) { try { document.cookie = k + '=; max-age=0; path=/'; } catch (e) {} }
  function lget(k) {
    var v = null;
    try { v = localStorage.getItem(k); } catch (e) {}
    return v != null ? v : cget(k);
  }
  function lset(k, v) {
    var ok = false;
    try { localStorage.setItem(k, v); ok = localStorage.getItem(k) === v; } catch (e) {}
    if (ok) { cdel(k); return true; }
    if (k === AUTH_KEY) {            // çerez ~4KB sınırlı: idToken'siz kompakt kayıt (açılışta refreshToken ile yenilenir)
      try { var o = JSON.parse(v); v = JSON.stringify({ uid: o.uid, refreshToken: o.refreshToken }); } catch (e) {}
    }
    cset(k, v);
    return cget(k) === v;
  }
  function ldel(k) { try { localStorage.removeItem(k); } catch (e) {} cdel(k); }

  function hide() {
    try {
      var st = document.createElement('style');
      st.id = 'umitGateHide';
      st.textContent = 'html{visibility:hidden!important}';
      doc.appendChild(st);
    } catch (e) {}
  }
  function reveal() {
    done = true;
    try { var s = document.getElementById('umitGateHide'); if (s) s.parentNode.removeChild(s); } catch (e) {}
  }
  function blockScreen() {
    done = true;
    try { window.stop(); } catch (e) {}
    try {
      doc.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
        '<body style="margin:0;background:#000;color:#fff;font:18px sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;padding:0 32px">' +
        MSG + '</body>';
    } catch (e) {}
    throw new Error('blocked');
  }
  function allow() {
    sset(OK_KEY, String(Date.now() + OK_TTL));
    sdel(MODE_KEY); sdel(NOTE_KEY);
    reveal();
  }
  // Giriş ekranını göstermek için sayfayı yeniden yükler (uygulama arkada hiç çalışmasın)
  function goLogin(note) {
    done = true;
    sdel(OK_KEY);
    sset(MODE_KEY, 'login');
    if (note) sset(NOTE_KEY, note);
    try { window.stop(); } catch (e) {}
    location.reload();
  }

  function tfetch(url, opt, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(new Error('timeout')); }, ms || TIMEOUT);
      fetch(url, opt).then(function (r) { clearTimeout(t); res(r); }, function (e) { clearTimeout(t); rej(e); });
    });
  }

  // ───────── Oturum (kendi kaydımız + Store'un Firebase oturumu) ─────────
  function ownRecord() {
    try { var o = JSON.parse(lget(AUTH_KEY) || 'null'); return o && o.uid && o.refreshToken ? o : null; } catch (e) { return null; }
  }
  function hasLocalSession() {
    if (ownRecord()) return true;
    return !!(lget('firebase:authUser:' + API_KEY + ':[DEFAULT]') || lget('umitmodAuthBackup'));
  }
  function readSession() {
    return new Promise(function (resolve) {
      var o = ownRecord();
      if (o) return resolve({ uid: o.uid, own: true, stsTokenManager: { accessToken: o.idToken, refreshToken: o.refreshToken, expirationTime: o.exp || 0 } });
      try {
        var raw = lget('firebase:authUser:' + API_KEY + ':[DEFAULT]') || lget('umitmodAuthBackup');
        if (raw) { var u = JSON.parse(raw); if (u && u.uid) return resolve(u); }
      } catch (e) {}
      try {
        var rq = indexedDB.open('firebaseLocalStorageDb');
        rq.onerror = function () { resolve(null); };
        rq.onsuccess = function () {
          try {
            var db = rq.result;
            if (!db.objectStoreNames.contains('firebaseLocalStorage')) { db.close(); return resolve(null); }
            var g = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage')
              .get('firebase:authUser:' + API_KEY + ':[DEFAULT]');
            g.onsuccess = function () { db.close(); var v = g.result && g.result.value; resolve(v && v.uid ? v : null); };
            g.onerror = function () { db.close(); resolve(null); };
          } catch (e) { resolve(null); }
        };
      } catch (e) { resolve(null); }
    });
  }
  function getToken(user) {
    var stm = user.stsTokenManager || {};
    if (stm.accessToken && Number(stm.expirationTime || 0) > Date.now() + 60000) return Promise.resolve(stm.accessToken);
    if (!stm.refreshToken) return Promise.resolve(null);
    return tfetch('https://securetoken.googleapis.com/v1/token?key=' + API_KEY, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(stm.refreshToken)
    }).then(function (r) {
      if (r.status >= 400 && r.status < 500) return null;    // iptal/silinmiş/devre dışı hesap: kesin negatif
      if (!r.ok) throw new Error('refresh ' + r.status);
      return r.json().then(function (j) {
        var tok = j.id_token || j.access_token || null;
        if (tok && user.own) {
          lset(AUTH_KEY, JSON.stringify({ uid: user.uid, idToken: tok, refreshToken: j.refresh_token || stm.refreshToken,
            exp: Date.now() + (Number(j.expires_in || 3600) * 1000) }));
        }
        return tok;
      });
    });
  }
  // 'ok' | 'deny' ; ağ hatasında throw (→ kilitlemez)
  function checkMember(user, token) {
    function f(field) {
      return tfetch(DB + '/users/' + encodeURIComponent(user.uid) + '/' + field + '.json?auth=' + encodeURIComponent(token), { cache: 'no-store' })
        .then(function (r) {
          if (r.status === 401 || r.status === 403) return { denied: true };
          if (!r.ok) throw new Error('db ' + r.status);
          return r.json().then(function (v) { return { v: v }; });
        });
    }
    return Promise.all([f('approved'), f('banned'), f('accessBlocked'), f('kickedUntil')]).then(function (a) {
      for (var i = 0; i < a.length; i++) if (a[i].denied) return 'deny';
      var approved = a[0].v === true || (user.email === ADMIN_EMAIL);   // token geçerli (DB 200 verdi) → admin e-postası güvenilir
      if (!approved) return 'deny';
      if (a[1].v === true || a[2].v === true) return 'deny';
      if (Number(a[3].v || 0) > Date.now()) return 'deny';
      return 'ok';
    });
  }

  // ───────── Giriş ekranı (QR + TV PIN) ─────────
  function deviceId() {
    var id = lget(DEV_KEY);
    if (!id) { id = 'dev_' + Math.random().toString(36).slice(2) + Date.now().toString(36); lset(DEV_KEY, id); }
    return id;
  }
  function deviceName() {
    var ua = navigator.userAgent || '', m = ua.match(/Android [\d.]+;\s*([^;)]+?)(?:\sBuild\/|[;)])/i);
    var model = m && m[1] && m[1].trim().length > 1 && !/^(K|Mobile|Linux|wv)$/i.test(m[1].trim()) ? m[1].trim().slice(0, 24) : '';
    return (model ? model + ' · ' : '') + 'ÜmitTV APK';
  }
  function post(body, ms) {
    return tfetch(WORKER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, ms);
  }
  function errText(code) {
    var t = {
      DEVICE_LIMIT: 'Bu hesabın cihaz limiti doldu. Başka bir cihazdan bir cihazı kaldır.',
      DEVICE_LIMIT_RETRY_FAILED: 'Sunucu şu an yoğun, birkaç saniye sonra tekrar dene.',
      NOT_FOUND: 'Bu PIN ile eşleşen bir üyelik bulunamadı.',
      NOT_APPROVED: 'Bu hesap henüz onaylanmamış.',
      BANNED: 'Bu hesap engellenmiş.',
      ACCESS_BLOCKED: 'Bu hesabın erişimi engellenmiş.',
      MISSING_FIELDS: 'Eksik bilgi gönderildi, uygulamayı yeniden aç.',
      DEVICE_BLOCKED: 'Bu cihazdan erişim engellendi.',
      NO_PIN: 'Önce telefonundan profilinde "TV PIN Oluştur"a bas.',
      PIN_EXPIRED: 'PIN\'in süresi doldu, telefonundan yeni bir PIN oluştur.',
      WRONG_PIN: 'PIN yanlış. Telefonundaki en güncel PIN\'i gir.',
      TOO_MANY_ATTEMPTS: 'Çok fazla hatalı deneme, 1 dakika sonra tekrar dene.'
    };
    return t[code] || 'Giriş yapılamadı, bilgileri kontrol et.';
  }
  // Worker'dan gelen custom token → Firebase oturumu (REST) → kaydet (hatırla) → uygulamaya geç
  // signInWithCustomToken REST cevabında localId YOK (sadece idToken/refreshToken): uid'yi JWT'den al.
  function uidFromJwt(t) {
    try {
      var b = String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      var p = JSON.parse(decodeURIComponent(escape(atob(b))));
      return p.user_id || p.sub || p.uid || null;
    } catch (e) { return null; }
  }
  function finishLogin(customToken) {
    return tfetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' + API_KEY, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true })
    }, 15000).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) {
        if (!r.ok || !j || !j.idToken || !j.refreshToken) throw new Error('Oturum açılamadı, tekrar dene.');
        var uid = j.localId || uidFromJwt(j.idToken);
        if (!uid) throw new Error('Oturum açılamadı (kullanıcı kimliği okunamadı), tekrar dene.');
        lset(AUTH_KEY, JSON.stringify({ uid: uid, idToken: j.idToken, refreshToken: j.refreshToken,
          exp: Date.now() + (Number(j.expiresIn || 3600) * 1000) }));
        if (!ownRecord()) {
          var lsOk = 'hata', ckOk = 'hata', raw = null;
          try { localStorage.setItem('umitGateT', '1'); lsOk = localStorage.getItem('umitGateT') === '1' ? 'ok' : 'okunamadi'; localStorage.removeItem('umitGateT'); } catch (e) { lsOk = 'hata:' + (e && e.name); }
          try { cset('umitGateT', '1'); ckOk = cget('umitGateT') === '1' ? 'ok' : 'okunamadi'; cdel('umitGateT'); } catch (e) { ckOk = 'hata'; }
          try { raw = lget(AUTH_KEY); } catch (e) {}
          throw new Error('Oturum cihaza kaydedilemedi [' + GATE_VER + ' ls=' + lsOk + ' ck=' + ckOk + ' uid=' + (uid ? 'var' : 'yok') +
            ' rt=' + (j.refreshToken ? 'var' : 'yok') + ' kayit=' + (raw ? raw.length : 0) + ']. Uygulama verilerini temizleyip tekrar dene.');
        }
        sset('umitGateJL', '1');
        sdel(MODE_KEY); sdel(NOTE_KEY); sdel(OK_KEY);   // önbellek yok: giriş sonrası üyelik kontrolü mutlaka çalışsın
        location.reload();
      });
    });
  }

  function showLogin() {
    done = true;
    try { window.stop(); } catch (e) {}
    var note = sget(NOTE_KEY) || '';
    doc.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ÜmitTV</title><style>' +
      '*{box-sizing:border-box}body{margin:0;min-height:100vh;background:#09090b;color:#fff;font-family:sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px}' +
      '.hd{display:flex;flex-direction:column;align-items:center;margin-bottom:18px}' +
      '.orb{position:relative;width:84px;height:84px;margin-bottom:12px;display:flex;align-items:center;justify-content:center}' +
      '.orb:before{content:"";position:absolute;left:-18px;top:-18px;right:-18px;bottom:-18px;border-radius:50%;background:radial-gradient(circle,rgba(0,255,136,.50),rgba(0,179,255,.18) 45%,transparent 68%);animation:ugpulse 2.6s ease-in-out infinite}' +
      '.rg{position:absolute;border-radius:50%;background:linear-gradient(135deg,#00ff88,#00b3ff);background:conic-gradient(from 0deg,#00ff88,#00b3ff,#a855f7,#ff3d9a,#00ff88);animation:ugspin 3.2s linear infinite}' +
      '.rg.a{left:0;top:0;right:0;bottom:0}.rg.b{left:13px;top:13px;right:13px;bottom:13px;animation-duration:5.2s;animation-direction:reverse;opacity:.85}' +
      '.cr{position:absolute;border-radius:50%;background:#09090b}.cr.a{left:4px;top:4px;right:4px;bottom:4px}.cr.b{left:17px;top:17px;right:17px;bottom:17px}' +
      '.pl{position:relative;width:0;height:0;margin-left:5px;border-style:solid;border-width:11px 0 11px 18px;border-color:transparent transparent transparent #00ff88;filter:drop-shadow(0 0 6px rgba(0,255,136,.9));animation:ugbeat 1.6s ease-in-out infinite}' +
      'h1{margin:0 0 8px;font-size:36px;font-weight:800;letter-spacing:1.5px;color:#fff;background:linear-gradient(90deg,#ffffff,#00ff88,#00b3ff,#ffffff);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;animation:ugshine 4.5s linear infinite;filter:drop-shadow(0 0 12px rgba(0,255,136,.45))}' +
      '.bar{width:140px;height:3px;border-radius:3px;margin-bottom:10px;background:linear-gradient(90deg,transparent,#00ff88,#00b3ff,transparent);background-size:200% 100%;animation:ugslide 2.2s ease-in-out infinite}' +
      '.s{margin:0;color:#a1a1aa;font-size:14px;text-align:center;animation:ugfade .9s ease-out both}.v{position:fixed;right:8px;bottom:6px;opacity:.35;font-size:10px;color:#a1a1aa}' +
      '@keyframes ugspin{to{transform:rotate(360deg)}}@keyframes ugpulse{0%,100%{opacity:.55;transform:scale(.92)}50%{opacity:1;transform:scale(1.08)}}' +
      '@keyframes ugbeat{0%,100%{transform:scale(1)}50%{transform:scale(1.18)}}@keyframes ugshine{to{background-position:300% 0}}' +
      '@keyframes ugslide{0%{background-position:200% 0}100%{background-position:-200% 0}}@keyframes ugfade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){.orb:before,.rg,.pl,h1,.bar,.s{animation:none}}' +
      '.c{display:flex;flex-wrap:wrap;gap:16px;justify-content:center;width:100%;max-width:760px}' +
      '.k{flex:1 1 300px;max-width:360px;background:#16161a;border:1px solid #2a2a31;border-radius:14px;padding:16px;display:flex;flex-direction:column;align-items:center;gap:10px}' +
      '.k h2{margin:0;font-size:16px;color:#00ff88}#ug-qr{background:#fff;padding:10px;border-radius:10px;min-width:170px;min-height:170px;display:flex;align-items:center;justify-content:center;color:#09090b;font-size:12px;text-align:center}' +
      '#ug-qr img,#ug-qr canvas{display:block;max-width:100%;height:auto}.h{margin:0;color:#a1a1aa;font-size:12px;text-align:center}' +
      'input{width:100%;font-size:26px;letter-spacing:6px;text-align:center;padding:12px;border-radius:10px;border:2px solid #2a2a31;background:#0d0d10;color:#fff;outline:none}' +
      'input:focus,button:focus{border-color:#00ff88;box-shadow:0 0 0 3px rgba(0,255,136,.35)}' +
      'button{width:100%;font-size:16px;padding:12px;border-radius:10px;border:2px solid #2a2a31;background:#1f1f25;color:#fff;cursor:pointer}' +
      '#ug-go{background:#00ff88;color:#04140c;font-weight:700;border-color:#00ff88}.e{min-height:18px;color:#ff6b6b;font-size:13px;text-align:center}.n{color:#ffb020;font-size:13px;margin-bottom:12px;text-align:center;max-width:560px}' +
      '</style></head><body><div class="hd"><div class="orb"><i class="rg a"></i><i class="cr a"></i><i class="rg b"></i><i class="cr b"></i><span class="pl"></span></div>' +
      '<h1>ÜmitTV</h1><div class="bar"></div><p class="s">Devam etmek için ÜmitMod Store hesabınla giriş yap.</p></div><div class="v">' + GATE_VER + '</div>' +
      (note ? '<div class="n" id="ug-note"></div>' : '') +
      '<div class="c"><div class="k"><h2>QR ile Giriş</h2><div id="ug-qr">Yükleniyor…</div><div class="h" id="ug-qs"></div>' +
      '<button id="ug-qref" type="button">Yenile</button><p class="h">Telefonunla QR\'ı okut ve girişi onayla.</p></div>' +
      '<div class="k"><h2>TV PIN ile Giriş</h2><p class="h">Telefonundaki profilinden "TV PIN Oluştur" ile aldığın 6 haneli PIN\'i yaz.</p>' +
      '<input id="ug-pin" type="tel" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="PIN">' +
      '<button id="ug-go" type="button">Giriş Yap</button><div class="e" id="ug-err"></div></div></div></body>';
    var $ = function (id) { return document.getElementById(id); };
    if (note && $('ug-note')) $('ug-note').textContent = note;
    var busy = false, pollT = null, curSession = null, backoff = 0;
    // Kapı uzaktan kapatıldıysa (membersOnly:false) giriş ekranında takılı kalma
    tfetch(STORE_URL + 'umittv_integrity.json?_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (f) { if (f && f.membersOnly !== true) { lset(MO_KEY, '0'); sdel(MODE_KEY); sdel(NOTE_KEY); location.reload(); } })
      .catch(function () {});

    // PIN ile giriş
    function pinLogin() {
      if (busy) return;
      var pin = ($('ug-pin').value || '').trim(), err = $('ug-err');
      if (!pin) { err.textContent = 'Lütfen TV PIN\'ini gir.'; return; }
      busy = true; err.style.color = '#a1a1aa'; err.textContent = 'Giriş yapılıyor…';
      post({ action: 'codeLogin', pin: pin, deviceId: deviceId(), deviceName: deviceName() }, 20000).then(function (r) {
        if (r.status === 429) {
          return r.json().catch(function () { return null; }).then(function (b) {
            throw new Error(b && b.error === 'TOO_MANY_ATTEMPTS' ? errText('TOO_MANY_ATTEMPTS') : 'Çok fazla istek, 10-15 sn bekleyip tekrar dene.');
          });
        }
        // Worker WRONG_PIN / PIN_EXPIRED / NO_PIN / BANNED gibi normal hataları 403 ile döner: gövdeyi oku.
        return r.json().catch(function () { return null; }).then(function (b) {
          if (!r.ok && !(b && b.error)) throw new Error('Sunucu şu an yanıt vermiyor (HTTP ' + r.status + ').');
          return b;
        });
      }).then(function (d) {
        if (!d || !d.ok || !d.token) throw new Error(errText(d && d.error));
        stopPoll();
        return finishLogin(d.token);
      }).catch(function (e) {
        busy = false; err.style.color = '#ff6b6b';
        err.textContent = (e && e.message === 'timeout') ? 'Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.' :
          (e && e.message && !/Failed to fetch/i.test(e.message) ? e.message : 'Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.');
      });
    }
    $('ug-go').addEventListener('click', pinLogin);
    $('ug-pin').addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.keyCode === 13) pinLogin(); });

    // QR ile giriş
    function stopPoll() { if (pollT) { clearInterval(pollT); pollT = null; } }
    function qrStatus(t, bad) { var s = $('ug-qs'); if (s) { s.textContent = t; s.style.color = bad ? '#ff6b6b' : '#a1a1aa'; } }
    function loadQrLib(cb) {
      if (window.QRCode) return cb(true);
      var urls = ['https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js', 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js'], i = 0;
      (function next() {
        if (i >= urls.length) return cb(false);
        var s = document.createElement('script');
        s.src = urls[i++];
        s.onload = function () { cb(!!window.QRCode); };
        s.onerror = function () { next(); };
        document.head.appendChild(s);
      })();
    }
    function startQr() {
      stopPoll(); curSession = null;
      var box = $('ug-qr'); box.textContent = 'Yükleniyor…'; qrStatus('Kod oluşturuluyor…');
      loadQrLib(function (ok) {
        if (!ok) { box.textContent = 'QR kütüphanesi yüklenemedi'; qrStatus('PIN ile giriş yapabilirsin.', true); return; }
        post({ action: 'createTvSession', deviceId: deviceId(), deviceName: deviceName() }).then(function (r) {
          return r.json().catch(function () { return null; });
        }).then(function (d) {
          if (!d || !d.ok || !d.sessionId) { box.textContent = 'QR oluşturulamadı'; qrStatus('QR şu an oluşturulamıyor, PIN ile gir.', true); return; }
          curSession = d.sessionId;
          var size = Math.max(150, Math.min(240, Math.floor(window.innerHeight * 0.34)));
          box.textContent = '';
          try {
            new window.QRCode(box, { text: TV_AUTH_URL + '?session=' + encodeURIComponent(d.sessionId), width: size, height: size,
              colorDark: '#000000', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.H });
          } catch (e) { box.textContent = 'QR çizilemedi'; qrStatus('PIN ile giriş yapabilirsin.', true); return; }
          qrStatus('Bekleniyor…');
          var expires = d.expiresAt || (Date.now() + 5 * 60 * 1000), mySession = d.sessionId;
          pollT = setInterval(function () {
            if (document.hidden || busy || Date.now() < backoff || mySession !== curSession) return;
            if (Date.now() > expires) { stopPoll(); qrStatus('Kodun süresi doldu, yenile.', true); return; }
            post({ action: 'checkTvSession', sessionId: mySession, deviceId: deviceId(), deviceName: deviceName() }).then(function (r) {
              if (r.status === 429) { var ra = parseInt(r.headers.get('Retry-After') || '', 10); backoff = Date.now() + (ra > 0 ? ra * 1000 : 10000); return null; }
              return r.json().catch(function () { return null; });
            }).then(function (c) {
              if (!c || mySession !== curSession) return;
              if (c.ok && c.status === 'approved' && c.token) {
                stopPoll(); busy = true; qrStatus('Onaylandı, giriş yapılıyor…');
                finishLogin(c.token).catch(function (e) { busy = false; qrStatus((e && e.message) || 'Giriş yapılamadı, tekrar dene.', true); });
              } else if (c.status === 'expired' || (c.ok === false && c.error === 'NOT_FOUND')) {
                stopPoll(); qrStatus('Kodun süresi doldu, yenile.', true);
              } else if (c.ok === false && c.code) {
                stopPoll(); qrStatus(errText(c.code), true);
              }
            }).catch(function () { /* ağ hatası: sessizce yeniden dener */ });
          }, 2000);
        }).catch(function () { box.textContent = 'QR oluşturulamadı'; qrStatus('Sunucuya ulaşılamadı, PIN ile dene.', true); });
      });
    }
    $('ug-qref').addEventListener('click', startQr);
    startQr();
    try { $('ug-pin').focus(); } catch (e) {}
  }

  // ───────── Akış ─────────
  var cachedMO = lget(MO_KEY) === '1';
  if (cachedMO) {
    // Önceki açılıştan biliniyor: kapı açık → ağ beklemeden karar ver (uygulama hiç yüklenmesin)
    if (H !== ALLOWED_HOST) return blockScreen();
    if (sget(MODE_KEY) === 'login' || !hasLocalSession()) { sset(MODE_KEY, 'login'); return showLogin(); }
  } else if (sget(MODE_KEY) === 'login') {
    sdel(MODE_KEY);
  }
  try { if (Number(sget(OK_KEY) || 0) > Date.now()) return; } catch (e) {}

  hide();
  // Hiçbir şey cevap vermezse sayfa kilitli kalmasın
  setTimeout(function () { if (!done) reveal(); }, TIMEOUT + 2000);

  tfetch(STORE_URL + 'umittv_integrity.json?_=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('flag'); return r.json(); })
    .then(function (flag) {
      if (!flag || flag.membersOnly !== true) { lset(MO_KEY, '0'); return allow(); }   // kapı kapalı
      lset(MO_KEY, '1');
      if (H !== ALLOWED_HOST) return blockScreen();                                    // adres kilidi
      return readSession().then(function (user) {
        if (!user) return goLogin(sget('umitGateJL') ? 'Giriş kaydedilemedi, tekrar dene. Sürekliyse uygulama verilerini temizle.' : undefined);
        return getToken(user).then(function (token) {
          if (!token) { if (user.own) ldel(AUTH_KEY); return goLogin('Oturum süresi doldu, tekrar giriş yap.'); }
          return checkMember(user, token).then(function (v) {
            if (v === 'ok') return allow();
            if (user.own) ldel(AUTH_KEY);
            goLogin('Bu hesap onaylı değil, engelli ya da askıya alınmış.');
          });
        });
      });
    })
    .catch(function (e) {
      if (e && e.message === 'blocked') throw e;
      if (!done) reveal();                                       // ağ yok / dosya yok / JSON bozuk: kilitleme
    });
})();
