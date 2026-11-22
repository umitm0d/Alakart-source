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
  var GATE_VER = 'g6';
  var LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAPAAAADwCAMAAAAJixmgAAACWFBMVEXhXlXqsqCgLyeurpetoyPjlWG1s1rhJCt2dlnb1F7d0yS4RjGXXlT9SyQ9Rx90JSdrZC/b04wbIik/REK2xED3O0DtaIHQ1MMHAAAAAAAtBABNAgD1AgduAQH81wxNGAD5twSPAQL6xwYzFAKuAgT4pwNuJwHPAgX1lwPvhwKONwH85Sv95RHseAKuRwFSJgPTZwLLWAFxNgP2FwaORwOxVgPSdgP3JwUxJQrwaAT52ilpGgIZFQutZwSPVgYAAABwRgVPNgb0Vwb1RwewdgbOlwfQhwT3NweyhgiKKgKsOQEAAADKSALSpwuQZgcAAAD05bfq2K7++W0AAABwVgf76Uz+91CSdgouKST+9S/MNwHxxyvYtgpWRQfSFwIAAADNJgL++ZC0lQpRRTUAAABJOSyuFgL+9hU3NTF1ZQz12UvOpy/OuZL9+qv++cqQFwOxKATStyz36cI4NAhuVTZtWUSWhwxrSC32py3452+Md1ny1m+tl3LwuS64pg/NmC6xeS6TaCuQdy3Stk3wyFFKSER4ZUyZhGXvuFC2mC325o6sZizwym6xhy7QqUzw2JK1pnTVx03zhynXxhCul0zTxZWGbE2tiEvDq4bRuG3WwyvLiS3XxnfVyKb6eCn3mCu4p0v7/fJuOieuVy/rqVHizaOLViuTe2Kkimu4p4fNm1HJqXGsdka3pC7Jikvmp2rtyI5YWEyZhix7cgySglL6ZyYdIBJdVAZ0ZCyLRSTJOC3FdyfV17P0NSrut2r02MuZlFbIbCf3AyL+WybzzNAYGiNIKSNdYVFAmjL8AAAAyHRSTlP////////////////////////////////+AP/////////////////////////////////////////////////O//////////////8y////jf///0///////////////63/////bP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////WjbogAAFVCSURBVHja1b2FY9toujfq5T308b1XI9mWLFkyM8dQO7EdaOK2abBJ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';   // giriş ekranında görünür: hangi sürümün çalıştığını ayırt etmek için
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

  // ───────── Ses efektleri (WebAudio ile üretilir; dosya/ağ gerekmez) ─────────
  // Cam zil (FM çan) + gerçek yankı (konvolüsyon) + yumuşak pad. Her ses stereo yayılır, sıkıştırıcıdan geçer.
  // tick(n): PIN rakamı (n. hane, pentatonik merdiven) · del: silme · tap: buton · ok: onay · err: hata · warn: uyarı
  /*SND-START*/
  var AC = null, BUS = null, OUT = null, NB = null;
  function mkIR(c) {                                  // sentetik oda yankısı: karanlıklaşan, sönen stereo gürültü
    var sr = c.sampleRate, len = Math.floor(sr * 1.5), buf = c.createBuffer(2, len, sr), ch, i, d, lp, t, a, att = Math.floor(sr * 0.008);
    for (ch = 0; ch < 2; ch++) {
      d = buf.getChannelData(ch); lp = 0;
      for (i = 0; i < len; i++) {
        t = i / len; a = 0.5 + 0.42 * t;               // zamanla alçak geçiren: kuyruk tiz kaybeder (doğal oda)
        lp = lp * a + (Math.random() * 2 - 1) * (1 - a);
        d[i] = lp * Math.pow(1 - t, 2.4) * (i < att ? i / att : 1);
      }
    }
    return buf;
  }
  function actx() {
    try {
      if (!AC) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        AC = new C();
        var comp = AC.createDynamicsCompressor(), send = AC.createGain(), hp = AC.createBiquadFilter(), pre = AC.createDelay(0.1),
          cv = AC.createConvolver(), wet = AC.createGain();
        comp.threshold.value = -16; comp.knee.value = 20; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.25;
        OUT = AC.createGain(); OUT.gain.value = 0.9;
        BUS = AC.createGain();
        send.gain.value = 0.42; wet.gain.value = 0.85; pre.delayTime.value = 0.022;
        hp.type = 'highpass'; hp.frequency.value = 220;  // yankıda çamurlaşma olmasın
        cv.buffer = mkIR(AC);
        BUS.connect(comp); BUS.connect(send); send.connect(hp); hp.connect(pre); pre.connect(cv); cv.connect(wet); wet.connect(comp);
        comp.connect(OUT); OUT.connect(AC.destination);
      }
      if (AC.state === 'suspended') { var p = AC.resume(); if (p && p.catch) p.catch(function () {}); }
      return AC;
    } catch (e) { return null; }
  }
  function route(node, o) {
    var out = node, f, p;
    if (o && o.lp) { f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; out.connect(f); out = f; }
    if (o && o.pan && AC.createStereoPanner) { p = AC.createStereoPanner(); p.pan.value = o.pan; out.connect(p); out = p; }
    out.connect(BUS);
  }
  // FM çan: taşıyıcı sinüs + 3.5 oranlı modülatör. Modülasyon çabuk söner → "tın" atağı, ardından saf cam tonu.
  function bell(f, t, dur, vol, o) {
    try {
      o = o || {};
      var c = AC, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = c.createGain(),
        ratio = o.ratio || 3.5, dev = (o.index == null ? 0.7 : o.index) * f * ratio, end = t + dur + 0.05;
      car.type = 'sine'; car.frequency.value = f;
      mod.type = 'sine'; mod.frequency.value = f * ratio;
      mg.gain.setValueAtTime(Math.max(dev, 1), t);
      mg.gain.exponentialRampToValueAtTime(Math.max(dev * 0.015, 0.5), t + (o.md || 0.25));
      mod.connect(mg); mg.connect(car.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + (o.atk || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      car.connect(g); route(g, o);
      car.start(t); mod.start(t); car.stop(end); mod.stop(end);
      if (!o.plain) {                                  // oktav parıltısı: daha kısa ömürlü cam parlaklığı
        var h = c.createOscillator(), hg = c.createGain(), he = t + dur * 0.45;
        h.type = 'sine'; h.frequency.value = f * 2;
        hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(vol * 0.22, t + 0.004); hg.gain.exponentialRampToValueAtTime(0.0001, he);
        h.connect(hg); route(hg, o); h.start(t); h.stop(he + 0.05);
      }
    } catch (e) {}
  }
  function pad(fs, t, dur, vol) {                      // yumuşak akor: yavaş atak, filtre açılıp kapanır
    try {
      var c = AC, g = c.createGain(), lp = c.createBiquadFilter(), end = t + dur + 0.05;
      lp.type = 'lowpass'; lp.Q.value = 0.6;
      lp.frequency.setValueAtTime(420, t); lp.frequency.linearRampToValueAtTime(2400, t + 0.55); lp.frequency.exponentialRampToValueAtTime(700, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      fs.forEach(function (f) {
        [-4, 4].forEach(function (cents) {
          var o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents;
          o.connect(lp); o.start(t); o.stop(end);
        });
      });
      lp.connect(g); g.connect(BUS);
    } catch (e) {}
  }
  function whoosh(t, dur, vol) {                       // girişte hafif "hava" süpürmesi
    try {
      var c = AC, i, d, s, bp, g;
      if (!NB) { NB = c.createBuffer(1, c.sampleRate, c.sampleRate); d = NB.getChannelData(0); for (i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      s = c.createBufferSource(); s.buffer = NB; s.loop = true;
      bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(500, t); bp.frequency.exponentialRampToValueAtTime(5200, t + dur);
      g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      s.connect(bp); bp.connect(g); g.connect(BUS); s.start(t); s.stop(t + dur + 0.05);
    } catch (e) {}
  }
  function sub(f, t, dur, vol) {                       // alt gövde: TV hoparlöründe hissedilen yumuşak vuruş
    try {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.09);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(BUS); o.start(t); o.stop(t + dur + 0.05);
    } catch (e) {}
  }
  function snd(kind, n, at) {
    var c = actx(); if (!c) return;
    try { OUT.gain.cancelScheduledValues(c.currentTime); OUT.gain.setValueAtTime(0.9, c.currentTime); } catch (e) {}
    var t = c.currentTime + 0.012 + (at || 0), i, s;
    if (kind === 'tick') {
      i = Math.min(Math.max(n | 0, 0), 5);
      bell([784, 880, 987.77, 1174.66, 1318.51, 1567.98][i], t, 0.24, 0.15, { index: 0.5, md: 0.05, pan: (i - 2.5) * 0.12 });
    }
    else if (kind === 'del') { bell(523.25, t, 0.14, 0.10, { index: 0.3, md: 0.04, plain: true }); }
    else if (kind === 'tap') { bell(1318.51, t, 0.22, 0.14, { index: 0.5, md: 0.05 }); }
    else if (kind === 'ok') {
      whoosh(t, 0.3, 0.035);
      s = t + 0.05;                                    // C majör yükselen arpej: C5-G5-C6-E6, son nota uzun
      [[523.25, 0, -0.35, 0.20, 1.1], [783.99, 0.085, -0.12, 0.20, 1.1], [1046.5, 0.17, 0.12, 0.20, 1.3], [1318.51, 0.28, 0.35, 0.22, 1.9]].forEach(function (a) {
        bell(a[0], s + a[1], a[4], a[3], { pan: a[2], index: 0.8, md: 0.3 });
      });
      bell(1567.98, s + 0.42, 1.3, 0.06, { pan: 0.2, index: 0.6, md: 0.3 });      // parıltı
      pad([130.81, 196, 329.63, 493.88], s, 1.9, 0.02);                            // Cmaj7 pad
      sub(65.41, s, 0.5, 0.12);
      OUT.gain.setValueAtTime(0.9, t + 1.5); OUT.gain.linearRampToValueAtTime(0.0001, t + 1.8);   // sayfa yenilenmeden yumuşakça sön
    }
    else if (kind === 'err') {                         // alçalan iki yumuşak "bong": sert değil, net
      bell(440, t, 0.6, 0.20, { ratio: 2, index: 0.5, md: 0.18, lp: 2600, pan: -0.1 });
      bell(349.23, t + 0.14, 0.85, 0.20, { ratio: 2, index: 0.5, md: 0.18, lp: 2200, pan: 0.1 });
      sub(87.31, t + 0.14, 0.4, 0.08);
    }
    else if (kind === 'warn') {
      bell(783.99, t, 0.4, 0.22, { index: 0.5, md: 0.1, pan: -0.15 });
      bell(587.33, t + 0.1, 0.55, 0.22, { index: 0.5, md: 0.1, pan: 0.15 });
    }
  }
  /*SND-END*/
  // Tarayıcı/WebView ilk dokunuşta sesi açar (otomatik oynatma kuralı)
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    try { window.addEventListener(ev, function () { actx(); }, { once: true, capture: true }); } catch (e) {}
  });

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
      PIN_EXPIRED: 'PIN’in süresi doldu, telefonundan yeni bir PIN oluştur.',
      WRONG_PIN: 'PIN yanlış. Telefonundaki en güncel PIN’i gir.',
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
        // Onay: ses + görsel (tam ekran onay animasyonu), ses sönene kadar bekleyip sayfayı yenile
        snd('ok');
        try { document.body.classList.add('okk'); var ov = document.getElementById('ug-ok'); if (ov) ov.className = 'ok on'; } catch (e) {}
        setTimeout(function () { location.reload(); }, 1850);
      });
    });
  }

  var UG_CSS =
      '*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}' +
      'html{font-size:14px;font-size:clamp(14px,2.1vmin,22px);background:#07070a}' +
      'body{margin:0;min-height:100vh;padding:1.6rem 1.2rem;display:flex;align-items:center;justify-content:center;color:#f4f4f6;background:#07070a;font-family:Inter,"SF Pro Display","Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}' +
      'button,input{font-family:inherit}' +
      '.amb{position:fixed;left:0;top:0;right:0;bottom:0;overflow:hidden;z-index:0;pointer-events:none}' +
      '.amb i{position:absolute;border-radius:50%}' +
      '.amb i:nth-child(1){width:50rem;height:50rem;left:-18rem;top:-22rem;background:radial-gradient(circle,rgba(253,185,19,.30),rgba(253,185,19,0) 66%);animation:ugd1 20s ease-in-out infinite alternate}' +
      '.amb i:nth-child(2){width:48rem;height:48rem;right:-20rem;bottom:-24rem;background:radial-gradient(circle,rgba(227,10,23,.34),rgba(227,10,23,0) 66%);animation:ugd2 24s ease-in-out infinite alternate}' +
      '.wrap{position:relative;z-index:1;width:100%;max-width:28rem;display:flex;flex-direction:column;align-items:center}' +
      '.hd{display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:1.4rem}' +
      '.orb{position:relative;width:6.6rem;height:6.6rem;margin-bottom:1.1rem;display:flex;align-items:center;justify-content:center}' +
      '.orb:before{content:"";position:absolute;left:-1.8rem;top:-1.8rem;right:-1.8rem;bottom:-1.8rem;border-radius:50%;background:radial-gradient(circle,rgba(253,185,19,.42),rgba(227,10,23,.18) 48%,transparent 70%);animation:ugpulse 3s ease-in-out infinite}' +
      '.rg{position:absolute;left:0;top:0;right:0;bottom:0;border-radius:50%;background:linear-gradient(135deg,#FDB913,#E30A17);background:conic-gradient(from 0deg,#FDB913,#E30A17,#7d0420,#FDB913,#E30A17,#FDB913);animation:ugspin 6s linear infinite}' +
      '.cr{position:absolute;left:3px;top:3px;right:3px;bottom:3px;border-radius:50%;background:#07070a}' +
      '.lg{position:relative;width:5.9rem;height:5.9rem;border-radius:50%;display:block;box-shadow:0 0 1.6rem rgba(253,185,19,.3)}' +
      'h1{margin:0;font-size:3rem;line-height:1.05;font-weight:800;letter-spacing:-.02em;color:#fff;background:linear-gradient(95deg,#fff 0%,#FFE08A 40%,#FDB913 66%,#F2542D 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-filter:drop-shadow(0 0 1rem rgba(253,185,19,.25));filter:drop-shadow(0 0 1rem rgba(253,185,19,.25))}' +
      '.s{margin:.75rem 0 0;max-width:20rem;color:#9a9aa6;font-size:1rem;line-height:1.5}' +
      '.n{display:none;margin:1rem 0 0;max-width:22rem;padding:.7rem 1rem;border-radius:.9rem;background:rgba(253,185,19,.09);border:1px solid rgba(253,185,19,.3);color:#ffd36b;font-size:.9rem;line-height:1.4;text-align:center}' +
      '.tabs{display:flex;width:100%;margin:0 0 .9rem;padding:.28rem;border-radius:999px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.08)}' +
      '.tb{flex:1 1 0;padding:.7rem .5rem;border:0;border-radius:999px;background:transparent;color:#9a9aa6;font-size:.95rem;font-weight:600;cursor:pointer;outline:none;transition:background .2s,color .2s}' +
      '.tb.on{background:rgba(253,185,19,.15);color:#FDB913;box-shadow:inset 0 0 0 1px rgba(253,185,19,.38)}' +
      '.tb:focus{box-shadow:0 0 0 .18rem #0b0b0f,0 0 0 .34rem #FDB913}' +
      '.panel{position:relative;width:100%;display:flex;flex-direction:column;border-radius:1.6rem;overflow:hidden;background:rgba(24,24,30,.82);border:1px solid rgba(255,255,255,.09);box-shadow:0 1.5rem 4rem rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.07)}' +
      '@supports ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px))){.panel{background:rgba(24,24,30,.6);-webkit-backdrop-filter:blur(22px) saturate(1.3);backdrop-filter:blur(22px) saturate(1.3)}}' +
      '.panel:before{content:"";position:absolute;left:12%;right:12%;top:0;height:1px;background:linear-gradient(90deg,transparent,rgba(253,185,19,.85),rgba(227,10,23,.75),transparent)}' +
      '.panel[data-t=qr] .kp{display:none}' +
      '.panel[data-t=pin] .kq{display:none}' +
      '.dv{display:none}' +
      '.k{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:1.5rem 1.3rem 1.4rem;text-align:center}' +
      '.k h2{display:none;margin:0 0 .35rem;font-size:1.15rem;font-weight:700;letter-spacing:-.01em;color:#fff}' +
      '.hint{margin:.1rem 0 0;max-width:19rem;color:#9a9aa6;font-size:.9rem;line-height:1.45}' +
      '.qw{position:relative;margin:1rem 0 .85rem;padding:.8rem;background:#fff;border-radius:1.1rem;overflow:hidden;display:flex;align-items:center;justify-content:center;min-width:11rem;min-height:11rem;box-shadow:0 0 0 1px rgba(255,255,255,.22),0 .8rem 2.4rem rgba(253,185,19,.15)}' +
      '#ug-qr{display:flex;align-items:center;justify-content:center;color:#52525b;font-size:.85rem;text-align:center;transition:opacity .3s}' +
      '#ug-qr img,#ug-qr canvas{display:block;max-width:100%;height:auto}' +
      '.qw.dead #ug-qr{opacity:.14}' +
      '.sl{position:absolute;left:.8rem;right:.8rem;top:6%;height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,#E30A17,#FDB913,#E30A17,transparent);box-shadow:0 0 .8rem rgba(253,185,19,.9);opacity:0;pointer-events:none}' +
      '.qw.live .sl{opacity:1;animation:ugscan 3s ease-in-out infinite}' +
      '.pill{display:inline-flex;align-items:center;max-width:100%;min-height:2rem;margin-bottom:.85rem;padding:.35rem .9rem;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);color:#c9c9d2;font-size:.86rem}' +
      '.pill i{flex:none;width:.5rem;height:.5rem;margin-right:.55rem;border-radius:50%;background:#FDB913;animation:ugdot 1.6s ease-in-out infinite}' +
      '.pill b{margin-left:.65rem;color:#8d8d99;font-weight:500;font-variant-numeric:tabular-nums}' +
      '.pill b:empty{display:none}' +
      '.pill.bad{color:#ff8f8f;background:rgba(227,10,23,.1);border-color:rgba(227,10,23,.4)}' +
      '.pill.bad i{background:#E30A17;animation:none}' +
      '.btn{width:100%;max-width:21rem;display:flex;align-items:center;justify-content:center;padding:.85rem 1rem;border-radius:.95rem;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#fff;font-size:1rem;font-weight:600;cursor:pointer;outline:none;transition:transform .15s,background .2s,box-shadow .2s}' +
      '.btn svg{width:1.05rem;height:1.05rem;margin-right:.55rem}' +
      '.btn:hover{background:rgba(255,255,255,.1)}' +
      '.btn:active{transform:scale(.98)}' +
      '.btn:focus{box-shadow:0 0 0 .18rem #0b0b0f,0 0 0 .34rem #FDB913}' +
      '.btn.pr{border:0;color:#241400;font-weight:800;background:linear-gradient(135deg,#FFD24D 0%,#FDB913 48%,#F59A0B 100%);box-shadow:0 .6rem 1.6rem rgba(253,185,19,.26),inset 0 1px 0 rgba(255,255,255,.5)}' +
      '.btn.pr:hover{background:linear-gradient(135deg,#FFDB6E 0%,#FDB913 48%,#F59A0B 100%)}' +
      '.btn.pr:focus{box-shadow:0 0 0 .18rem #0b0b0f,0 0 0 .34rem #FDB913,0 .6rem 1.6rem rgba(253,185,19,.3)}' +
      '.btn.ld{pointer-events:none}' +
      '.btn.ld:before{content:"";width:1rem;height:1rem;margin-right:.6rem;border-radius:50%;border:2px solid rgba(36,20,0,.25);border-top-color:#241400;animation:ugspin .7s linear infinite}' +
      '.otp{position:relative;display:flex;justify-content:center;width:100%;max-width:21rem;margin:1.1rem 0}' +
      '.otp b{position:relative;flex:1 1 0;max-width:3.1rem;height:3.7rem;margin:0 .2rem;display:flex;align-items:center;justify-content:center;border-radius:.9rem;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#fff;font-size:1.7rem;font-weight:700;font-variant-numeric:tabular-nums;transition:border-color .15s,background .15s}' +
      '.otp b.f{background:rgba(253,185,19,.09);border-color:rgba(253,185,19,.45)}' +
      '.otp b.pp{animation:ugpop .18s ease-out}' +
      '.otp.foc b.a{border-color:#FDB913;box-shadow:0 0 0 .18rem rgba(253,185,19,.25)}' +
      '.otp.foc b.a:not(.f):after{content:"";width:2px;height:1.6rem;border-radius:2px;background:#FDB913;animation:ugblink 1s steps(1) infinite}' +
      '.otp.er b{border-color:rgba(227,10,23,.7);background:rgba(227,10,23,.09)}' +
      '.otp.sh{animation:ugshake .42s}' +
      '.otp input{position:absolute;left:0;top:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;background:transparent;color:transparent;caret-color:transparent;font-size:16px;cursor:text;outline:none}' +
      '.e{min-height:2.8rem;margin-top:.8rem;color:#ff7a7a;font-size:.9rem;line-height:1.4;text-align:center}' +
      '.e.nt{color:#9a9aa6}' +
      '.e.ok{color:#FDB913}' +
      '.v{position:fixed;right:.6rem;bottom:.4rem;z-index:2;color:#fff;opacity:.28;font-size:.7rem}' +
      '.ok{position:fixed;left:0;top:0;right:0;bottom:0;z-index:20;display:flex;align-items:center;justify-content:center;background:rgba(7,7,10,.86);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);opacity:0;visibility:hidden;transition:opacity .35s,visibility 0s .35s}' +
      '.ok.on{opacity:1;visibility:visible;transition:opacity .35s}' +
      '.okc{text-align:center}' +
      '.okr{position:relative;width:7rem;height:7rem;margin:0 auto 1.3rem}' +
      '.okr:before{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border-radius:50%;border:2px solid #FDB913;opacity:0}' +
      '.ok.on .okr:before{animation:ugburst 1.2s ease-out .2s both}' +
      '.okr svg{display:block;width:100%;height:100%;overflow:visible;fill:none;stroke-linecap:round;stroke-linejoin:round}' +
      '.okr .c0{fill:rgba(253,185,19,.1)}' +
      '.okr .c1{stroke:url(#ugg);stroke-width:3;stroke-dasharray:227;stroke-dashoffset:227}' +
      '.okr .c2{stroke:#FDB913;stroke-width:5;stroke-dasharray:50;stroke-dashoffset:50}' +
      '.ok.on .c1{animation:ugdraw .6s ease-out forwards}' +
      '.ok.on .c2{animation:ugdraw .4s ease-out .3s forwards}' +
      '.okt{color:#fff;font-size:2rem;font-weight:800;letter-spacing:-.01em;opacity:0}' +
      '.oks{margin-top:.35rem;color:#9a9aa6;font-size:1rem;opacity:0}' +
      '.ok.on .okt{animation:ugrise .5s ease-out .45s forwards}' +
      '.ok.on .oks{animation:ugrise .5s ease-out .6s forwards}' +
      '.okk .rg{animation-duration:1s}' +
      '@media (min-width:860px){' +
      '.wrap{max-width:68rem;flex-direction:row;align-items:center;justify-content:space-between}' +
      '.hd{align-items:flex-start;text-align:left;flex:1 1 16rem;margin:0 2.6rem 0 0}' +
      '.orb{width:8.4rem;height:8.4rem;margin-bottom:1.4rem}' +
      '.lg{width:7.7rem;height:7.7rem}' +
      'h1{font-size:3.6rem}' +
      '.tabs{display:none}' +
      '.panel{flex:0 0 auto;width:42rem;flex-direction:row}' +
      '.panel .kq,.panel .kp{display:flex!important}' +
      '.k{padding:1.7rem 2.1rem}' +
      '.k h2{display:block}' +
      '.dv{position:relative;display:block;flex:0 0 1px;margin:1.5rem 0;background:linear-gradient(180deg,transparent,rgba(255,255,255,.14) 18%,rgba(255,255,255,.14) 82%,transparent)}' +
      '.dv span{position:absolute;left:50%;top:50%;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);padding:.3rem .5rem;border-radius:999px;background:#17171d;border:1px solid rgba(255,255,255,.1);color:#7d7d89;font-size:.72rem}' +
      '}' +
      '@keyframes ugspin{to{-webkit-transform:rotate(360deg);transform:rotate(360deg)}}' +
      '@keyframes ugpulse{0%,100%{opacity:.55;transform:scale(.93)}50%{opacity:1;transform:scale(1.07)}}' +
      '@keyframes ugd1{from{transform:translate(0,0)}to{transform:translate(7rem,5rem)}}' +
      '@keyframes ugd2{from{transform:translate(0,0)}to{transform:translate(-8rem,-4rem)}}' +
      '@keyframes ugdot{0%,100%{opacity:.35}50%{opacity:1}}' +
      '@keyframes ugscan{0%,100%{top:6%}50%{top:92%}}' +
      '@keyframes ugblink{0%,100%{opacity:1}50%{opacity:0}}' +
      '@keyframes ugshake{0%,100%{transform:translateX(0)}20%{transform:translateX(-.6rem)}40%{transform:translateX(.5rem)}60%{transform:translateX(-.35rem)}80%{transform:translateX(.2rem)}}' +
      '@keyframes ugpop{0%{transform:scale(.86)}100%{transform:scale(1)}}' +
      '@keyframes ugdraw{to{stroke-dashoffset:0}}' +
      '@keyframes ugburst{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(1.8)}}' +
      '@keyframes ugrise{from{opacity:0;transform:translateY(.6rem)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){*{animation-duration:.001s!important;animation-iteration-count:1!important}.amb i{animation:none!important}}';
  var UG_HTML =
      '<div class="amb"><i></i><i></i></div>' +
      '<div class="wrap">' +
      '<div class="hd">' +
      '<div class="orb"><i class="rg"></i><i class="cr"></i><img class="lg" alt="" src="{{LOGO}}"></div>' +
      '<h1>ÜmitTV</h1>' +
      '<p class="s">Devam etmek için ÜmitMod Store hesabınla giriş yap.</p>' +
      '<div class="n" id="ug-note"></div>' +
      '</div>' +
      '<div class="tabs" role="tablist">' +
      '<button class="tb on" id="ug-tq" type="button" role="tab">QR ile giriş</button>' +
      '<button class="tb" id="ug-tp" type="button" role="tab">TV PIN ile giriş</button>' +
      '</div>' +
      '<div class="panel" id="ug-panel" data-t="qr">' +
      '<div class="k kq">' +
      '<h2>QR ile giriş</h2>' +
      '<p class="hint">Telefonunla QR’ı okut ve girişi onayla.</p>' +
      '<div class="qw" id="ug-qw"><div id="ug-qr">Yükleniyor…</div><i class="sl"></i></div>' +
      '<div class="pill" id="ug-pill"><i></i><span id="ug-qs"></span><b id="ug-qt"></b></div>' +
      '<button class="btn" id="ug-qref" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>Yenile</button>' +
      '</div>' +
      '<div class="dv"><span>veya</span></div>' +
      '<div class="k kp">' +
      '<h2>TV PIN ile giriş</h2>' +
      '<p class="hint">Telefonundaki profilinden “TV PIN Oluştur” ile aldığın 6 haneli PIN’i yaz.</p>' +
      '<div class="otp" id="ug-otp"><input id="ug-pin" type="tel" inputmode="numeric" autocomplete="off" maxlength="6" aria-label="TV PIN"><b></b><b></b><b></b><b></b><b></b><b></b></div>' +
      '<button class="btn pr" id="ug-go" type="button">Giriş yap</button>' +
      '<div class="e" id="ug-err"></div>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div class="v">{{VER}}</div>' +
      '<div class="ok" id="ug-ok"><div class="okc"><div class="okr"><svg viewBox="0 0 80 80"><defs><linearGradient id="ugg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FDB913"/><stop offset="1" stop-color="#E30A17"/></linearGradient></defs><circle class="c0" cx="40" cy="40" r="36"/><circle class="c1" cx="40" cy="40" r="36"/><path class="c2" d="M24 41l11 11 21-24"/></svg></div><div class="okt">Hoş geldin</div><div class="oks">Giriş başarılı</div></div></div>';

  function showLogin() {
    done = true;
    try { window.stop(); } catch (e) {}
    var note = sget(NOTE_KEY) || '';
    doc.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#07070a"><title>ÜmitTV</title><style>' +
      UG_CSS + '</style></head><body>' + UG_HTML.split('{{LOGO}}').join(LOGO).split('{{VER}}').join(GATE_VER) + '</body>';
    var $ = function (id) { return document.getElementById(id); };
    if (note && $('ug-note')) { $('ug-note').style.display = 'block'; $('ug-note').textContent = note; }
    var busy = false, pollT = null, cdT = null, curSession = null, backoff = 0, pinBad = false, pinFoc = false, prevLen = 0;
    // Kapı uzaktan kapatıldıysa (membersOnly:false) giriş ekranında takılı kalma
    tfetch(STORE_URL + 'umittv_integrity.json?_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (f) { if (f && f.membersOnly !== true) { lset(MO_KEY, '0'); sdel(MODE_KEY); sdel(NOTE_KEY); location.reload(); } })
      .catch(function () {});

    // Sekmeler (dar ekran): QR / PIN. Geniş ekranda (TV) ikisi yan yana görünür, sekme çubuğu gizli.
    var narrow = window.innerWidth < 860;
    function setTab(t) {
      $('ug-panel').setAttribute('data-t', t);
      $('ug-tq').className = 'tb' + (t === 'qr' ? ' on' : '');
      $('ug-tp').className = 'tb' + (t === 'pin' ? ' on' : '');
      $('ug-tq').setAttribute('aria-selected', t === 'qr' ? 'true' : 'false');
      $('ug-tp').setAttribute('aria-selected', t === 'pin' ? 'true' : 'false');
    }
    $('ug-tq').addEventListener('click', function () { snd('tap'); setTab('qr'); try { this.blur(); } catch (e) {} });
    $('ug-tp').addEventListener('click', function () { snd('tap'); setTab('pin'); try { pin.focus(); } catch (e) {} });
    setTab(narrow ? 'pin' : 'qr');                     // telefon kendi QR'ını okuyamaz → dar ekranda PIN önde

    // PIN: gerçek <input> görünmez, 6 kutu onun değerini gösterir
    var pin = $('ug-pin'), otp = $('ug-otp'), cells = otp.getElementsByTagName('b');
    function otpCls(sh) { otp.className = 'otp' + (pinFoc ? ' foc' : '') + (pinBad ? ' er' : '') + (sh ? ' sh' : ''); }
    function renderOtp() {
      var v = pin.value, a = Math.min(v.length, cells.length - 1), i;
      for (i = 0; i < cells.length; i++) { cells[i].textContent = v.charAt(i); cells[i].className = (v.charAt(i) ? 'f' : '') + (i === a ? ' a' : ''); }
    }
    function msg(t, kind) { var e = $('ug-err'); e.className = 'e' + (kind ? ' ' + kind : ''); e.textContent = t; }
    function setBusy(on) { busy = on; $('ug-go').className = 'btn pr' + (on ? ' ld' : ''); }
    function shake() { otpCls(true); setTimeout(function () { otpCls(false); }, 450); }
    function failPin(clear) {
      pinBad = true; shake();
      if (clear) setTimeout(function () { pin.value = ''; prevLen = 0; pinBad = false; renderOtp(); otpCls(false); }, 550);
    }
    pin.addEventListener('focus', function () { pinFoc = true; otpCls(false); renderOtp(); });
    pin.addEventListener('blur', function () { pinFoc = false; otpCls(false); renderOtp(); });
    pin.addEventListener('input', function () {
      var v = pin.value.replace(/\D/g, '').slice(0, 6), n = v.length;
      if (v !== pin.value) pin.value = v;
      if (n > prevLen) snd('tick', n - 1); else if (n < prevLen) snd('del');
      prevLen = n; pinBad = false; otpCls(false); renderOtp();
      if (n) { var c = cells[n - 1]; c.className += ' pp'; }
      if (!busy && $('ug-err').className.indexOf('nt') < 0) msg('');
      if (n === 6) setTimeout(function () { if (pin.value.length === 6) pinLogin(); }, 280);   // 6. rakamda otomatik gönder
    });
    pin.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.keyCode === 13) pinLogin(); });

    // PIN ile giriş
    function pinLogin() {
      if (busy) return;
      var v = (pin.value || '').trim();
      if (!v) { msg('Lütfen TV PIN’ini gir.'); snd('warn'); shake(); return; }
      if (v.length < 6) { msg('PIN 6 haneli olmalı.'); snd('warn'); shake(); return; }
      snd('tap');
      setBusy(true); msg('Giriş yapılıyor…', 'nt');
      post({ action: 'codeLogin', pin: v, deviceId: deviceId(), deviceName: deviceName() }, 20000).then(function (r) {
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
        var net = !e || !e.message || e.message === 'timeout' || /Failed to fetch/i.test(e.message);
        setBusy(false); snd('err');
        msg(net ? 'Sunucuya ulaşılamadı. İnternetini kontrol edip tekrar dene.' : e.message);
        failPin(!net);                                   // yanlış PIN: kutuları temizle, ağ hatasında PIN kalsın
      });
    }
    $('ug-go').addEventListener('click', pinLogin);
    $('ug-qref').addEventListener('click', function () { snd('tap'); });

    // QR ile giriş
    function stopPoll() {
      if (pollT) { clearInterval(pollT); pollT = null; }
      if (cdT) { clearInterval(cdT); cdT = null; }
      var q = $('ug-qt'); if (q) q.textContent = '';
    }
    // mode: 'live' (bekleniyor, tarama çizgisi) · 'dead' (süre doldu, QR sönük) · 'bad' (hata) · '' (nötr)
    function qrStatus(t, mode) {
      var s = $('ug-qs'), p = $('ug-pill'), w = $('ug-qw'); if (!s) return;
      s.textContent = t;
      if (p) p.className = 'pill' + (mode === 'bad' || mode === 'dead' ? ' bad' : '');
      if (w) w.className = 'qw' + (mode === 'live' ? ' live' : (mode === 'dead' ? ' dead' : ''));
    }
    function startCd(expires) {
      var q = $('ug-qt');
      function u() { var s = Math.max(0, Math.round((expires - Date.now()) / 1000)); if (q) q.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
      u(); cdT = setInterval(u, 1000);
    }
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
      var box = $('ug-qr'); box.textContent = 'Yükleniyor…'; qrStatus('Kod oluşturuluyor…', '');
      loadQrLib(function (ok) {
        if (!ok) { box.textContent = 'QR kütüphanesi yüklenemedi'; qrStatus('PIN ile giriş yapabilirsin.', 'bad'); return; }
        post({ action: 'createTvSession', deviceId: deviceId(), deviceName: deviceName() }).then(function (r) {
          return r.json().catch(function () { return null; });
        }).then(function (d) {
          if (!d || !d.ok || !d.sessionId) { box.textContent = 'QR oluşturulamadı'; qrStatus('QR şu an oluşturulamıyor, PIN ile gir.', 'bad'); return; }
          curSession = d.sessionId;
          var sc = (parseFloat(window.getComputedStyle(doc).fontSize) || 14) / 14;
          var size = Math.round(Math.max(140 * sc, Math.min((window.innerWidth < 860 ? 210 : 240) * sc, window.innerHeight * 0.34)));
          box.textContent = '';
          try {
            new window.QRCode(box, { text: TV_AUTH_URL + '?session=' + encodeURIComponent(d.sessionId), width: size, height: size,
              colorDark: '#000000', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.H });
          } catch (e) { box.textContent = 'QR çizilemedi'; qrStatus('PIN ile giriş yapabilirsin.', 'bad'); return; }
          var expires = d.expiresAt || (Date.now() + 5 * 60 * 1000), mySession = d.sessionId;
          qrStatus('Bekleniyor', 'live'); startCd(expires);
          pollT = setInterval(function () {
            if (document.hidden || busy || Date.now() < backoff || mySession !== curSession) return;
            if (Date.now() > expires) { stopPoll(); qrStatus('Kodun süresi doldu', 'dead'); snd('warn'); return; }
            post({ action: 'checkTvSession', sessionId: mySession, deviceId: deviceId(), deviceName: deviceName() }).then(function (r) {
              if (r.status === 429) { var ra = parseInt(r.headers.get('Retry-After') || '', 10); backoff = Date.now() + (ra > 0 ? ra * 1000 : 10000); return null; }
              return r.json().catch(function () { return null; });
            }).then(function (c) {
              if (!c || mySession !== curSession) return;
              if (c.ok && c.status === 'approved' && c.token) {
                stopPoll(); setBusy(true); qrStatus('Onaylandı, giriş yapılıyor…', '');
                finishLogin(c.token).catch(function (e) { setBusy(false); snd('err'); qrStatus((e && e.message) || 'Giriş yapılamadı, tekrar dene.', 'bad'); });
              } else if (c.status === 'expired' || (c.ok === false && c.error === 'NOT_FOUND')) {
                stopPoll(); qrStatus('Kodun süresi doldu', 'dead'); snd('warn');
              } else if (c.ok === false && c.code) {
                stopPoll(); qrStatus(errText(c.code), 'bad'); snd('err');
              }
            }).catch(function () { /* ağ hatası: sessizce yeniden dener */ });
          }, 2000);
        }).catch(function () { box.textContent = 'QR oluşturulamadı'; qrStatus('Sunucuya ulaşılamadı, PIN ile dene.', 'bad'); });
      });
    }
    $('ug-qref').addEventListener('click', startQr);
    renderOtp();
    startQr();
    try { pin.focus(); } catch (e) {}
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
