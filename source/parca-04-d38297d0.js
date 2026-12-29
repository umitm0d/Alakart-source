
(function(){
  'use strict';
  // ====== VARSAYILAN AYARLAR ======
  // Admin panelindeki "Bayram" sekmesinden kaydedilen ayarlar (system/bayramIntro) bunların üstüne yazılır.
  // Sekme kullanılmazsa aşağıdaki değerler geçerlidir.
  var BAYRAM_CFG = {
    enabled: true,
    src: 'https://github.com/umitm0d/Alakart/raw/refs/heads/main/29ekim_2026.mp4',
    from: '2026-10-25',        // gösterim başlangıcı (dahil)
    to: '2026-10-29',          // gösterim sonu (dahil — gün sonuna kadar)
    eventDate: '2026-10-29',   // bayram günü (geri sayım için)
    oncePerDay: true,          // günde bir kez göster
    num: '29', month: 'EKİM', l2: 'Cumhuriyet Bayramımız', l3: 'Kutlu Olsun',
    cd: 'Cumhuriyetimizin 103. yılına {n} gün kaldı',
    today: 'Bugün Cumhuriyetimizin 103. yılı',
    greet: true,               // giriş yapmış üyeye adıyla selam
    hi: '{ad}, bayramın kutlu olsun!',
    endMsg: 'Ne Mutlu Türküm Diyene!',   // video bitince gösterilir (boş = gösterme)
    music: '',                 // isteğe bağlı arka plan müziği adresi (yazı bölümünde çalar, video başlayınca kısılır)
    stats: true,               // gösterim/izlenme/geçme sayaçları (Firebase)
    endMs: 2800,               // bitiş mesajı süresi
    heroMs: 2800,              // kutlama yazısı süresi, sonra video kartı açılır
    skipAfterMs: 3000,         // "Geç" düğmesi kaç ms sonra görünsün
    stallMs: 10000             // video bu sürede başlamazsa katman kendiliğinden kalkar
  };
  window.bayramIntroDefaults = BAYRAM_CFG;

  var DBROOT = 'https://umitstore-4ed52-default-rtdb.europe-west1.firebasedatabase.app/system/';
  var LS_CFG = 'bayramIntroCfg', LS_SEEN = 'bayramIntroSeen', LS_NAME = 'bayramIntroName', CACHE = 'bayram-intro-v1';
  var REQUIRED = ['src','from','to','num','month','l2','l3'];

  function merge(base, over){
    var o = {}, k;
    for (k in base) o[k] = base[k];
    if (over && typeof over === 'object') {
      for (k in over) {
        if (over[k] === undefined || over[k] === null) continue;
        if (REQUIRED.indexOf(k) >= 0 && over[k] === '') continue;
        o[k] = over[k];
      }
    }
    return o;
  }
  function loadCfg(){
    var c = null;
    try { c = JSON.parse(localStorage.getItem(LS_CFG) || 'null'); } catch(e) {}
    return merge(BAYRAM_CFG, c);
  }
  function dkey(str){ var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str || ''); return m ? (+m[1])*10000 + (+m[2])*100 + (+m[3]) : 0; }
  function dnum(key){ return Math.floor(Date.UTC(Math.floor(key/10000), Math.floor(key/100)%100 - 1, key%100) / 864e5); }
  function todayTR(){
    try {
      var p = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Istanbul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).split('-');
      return (+p[0])*10000 + (+p[1])*100 + (+p[2]);
    } catch(e) {
      var d = new Date(Date.now() + 3*3600*1000); // UTC+3
      return d.getUTCFullYear()*10000 + (d.getUTCMonth()+1)*100 + d.getUTCDate();
    }
  }
  function isLite(){
    try {
      var h = document.documentElement;
      if (h.classList.contains('tv-device') || h.classList.contains('perf-lite')) return true;
      if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
      if (navigator.deviceMemory && navigator.deviceMemory <= 2) return true;
    } catch(e) {}
    return false;
  }
  function upTR(s){ try { return String(s).toLocaleUpperCase('tr-TR'); } catch(e) { return String(s).toUpperCase(); } }

  // ====== Uzak ayarı arka planda güncelle (bir sonraki açılışta geçerli olur) ======
  function syncCfg(){
    function save(v){
      try {
        if (v && typeof v === 'object') localStorage.setItem(LS_CFG, JSON.stringify(v));
        else if (v === null) localStorage.removeItem(LS_CFG);
      } catch(e) {}
    }
    function viaSdk(){
      var n = 0, iv = setInterval(function(){
        n++;
        try {
          if (typeof firebaseDB !== 'undefined' && firebaseDB && typeof firebaseReady !== 'undefined' && firebaseReady) {
            clearInterval(iv);
            firebaseDB.ref('system/bayramIntro').once('value').then(function(s){ save(s.val()); }).catch(function(){});
          }
        } catch(e) {}
        if (n > 30) clearInterval(iv);
      }, 1000);
    }
    try {
      fetch(DBROOT + 'bayramIntro.json', {cache:'no-store'})
        .then(function(r){ if (!r.ok) throw 0; return r.json(); })
        .then(save)
        .catch(viaSdk);
    } catch(e) { viaSdk(); }
  }

  // ====== Sayaçlar (Firebase'e artırma isteği; kurallar izin vermezse sessizce yok sayılır) ======
  function stat(C, ev){
    if (!C.stats) return;
    try {
      var body = {}; body[ev] = {'.sv': {increment: 1}};
      fetch(DBROOT + 'bayramIntroStats/' + todayTR() + '.json', {
        method: 'PATCH', body: JSON.stringify(body), keepalive: true, headers: {'Content-Type': 'application/json'}
      }).catch(function(){});
    } catch(e) {}
  }

  // ====== Videoyu önceden indir (bayramdan 3 gün önce başlar, Wi-Fi'da; Cache API) ======
  function prefetch(){
    try {
      var C = loadCfg();
      if (C.enabled === false || !window.caches || !window.fetch) return;
      var n = dnum(todayTR()), a = dnum(dkey(C.from)) - 3, b = dnum(dkey(C.to));
      if (n < a || n > b) return;
      var cn = navigator.connection || navigator.mozConnection || {};
      if (cn.saveData || cn.type === 'cellular' || /(^|-)2g|3g/.test(cn.effectiveType || '')) return;
      caches.open(CACHE).then(function(c){
        return c.keys().then(function(ks){
          var abs = new URL(C.src, location.href).href, have = false;
          ks.forEach(function(r){ if (r.url === abs) have = true; else c.delete(r); });
          if (have) return;
          return fetch(C.src, {mode:'cors', credentials:'omit'}).then(function(res){
            if (!res.ok) return;
            var len = +res.headers.get('content-length') || 0;
            if (len > 60*1048576) return;
            return c.put(C.src, res);
          });
        });
      }).catch(function(){});
    } catch(e) {}
  }

  // ====== Bayrak (ölçüler Türk Bayrağı Tüzüğü'ne göre: ay = iki çemberin kesişimi, yıldızın bir ucu aya bakar) ======
  var flagOff = null;
  function buildFlag(){
    if (flagOff) return flagOff;
    var c = document.createElement('canvas'); c.width = 300; c.height = 200;
    var x = c.getContext('2d');
    x.fillStyle = '#e30a17'; x.fillRect(0,0,300,200);
    x.fillStyle = '#fff'; x.beginPath(); x.arc(100,100,50,0,Math.PI*2); x.fill();
    x.fillStyle = '#e30a17'; x.beginPath(); x.arc(112.5,100,40,0,Math.PI*2); x.fill();
    x.fillStyle = '#fff'; x.beginPath();
    for (var k = 0; k < 10; k++) {
      var ang = Math.PI + k*Math.PI/5, r = (k%2===0) ? 25 : 9.55;
      var px = 167.25 + r*Math.cos(ang), py = 100 + r*Math.sin(ang);
      if (k===0) x.moveTo(px,py); else x.lineTo(px,py);
    }
    x.closePath(); x.fill();
    flagOff = c; return c;
  }

  // ====== Ana akış ======
  function run(opts){
    opts = opts || {};
    var force = !!opts.force;
    var C = opts.cfg ? merge(BAYRAM_CFG, opts.cfg) : loadCfg();
    if (document.getElementById('bayramIntro')) return;
    var tk = todayTR();
    if (!force) {
      if (C.enabled === false) return;
      if (tk < dkey(C.from) || tk > dkey(C.to)) return;
      var seen = ''; try { seen = localStorage.getItem(LS_SEEN) || ''; } catch(e) {}
      if (C.oncePerDay && seen === String(tk)) return;
    }
    var tpl = document.getElementById('bayramIntroTpl');
    if (!tpl || !document.body) return;
    var holder = document.createElement('div');
    holder.innerHTML = tpl.innerHTML;
    var el = holder.firstElementChild;
    if (!el) return;
    document.body.appendChild(el);

    var v = el.querySelector('.bi-video');
    var skip = el.querySelector('.bi-skip');
    var snd = el.querySelector('.bi-sound');
    var bar = el.querySelector('.bi-barfill');
    var fx = el.querySelector('.bi-fx');
    var fl = el.querySelector('.bi-flag');
    var closed = false, started = false, played = false, ending = false;
    var mutedByUs = [], watch = null, timers = [], raf = 0, blobUrl = '', aud = null, lite = isLite();
    el.style.display = 'block';
    if (lite) el.classList.add('bi-lite');

    // --- Metinleri doldur ---
    var name = '';
    try { if (typeof currentUserDbName !== 'undefined' && currentUserDbName) name = currentUserDbName; } catch(e) {}
    if (!name) { try { name = localStorage.getItem(LS_NAME) || ''; } catch(e) {} }
    name = String(name).replace(/\s+/g,' ').trim().slice(0,24);
    var hi = (C.greet && name) ? String(C.hi || '').replace('{ad}', name) : '';
    var cd = '';
    var ev = dkey(C.eventDate);
    if (ev) {
      var dn = dnum(ev) - dnum(tk);
      if (dn > 0) cd = String(C.cd || '').replace('{n}', dn);
      else if (dn === 0) cd = String(C.today || '');
    }
    var map = {num: C.num, month: C.month, l2: C.l2, l3: C.l3, hi: hi, cd: cd, endMsg: C.endMsg || ''};
    var nodes = el.querySelectorAll('[data-f]'), i;
    for (i = 0; i < nodes.length; i++) nodes[i].textContent = map[nodes[i].getAttribute('data-f')] || '';
    if (!hi && !cd) { var ov = el.querySelector('.bi-over'); if (ov) ov.remove(); }
    var ca = el.querySelector('[data-c="a"]'), cb = el.querySelector('[data-c="b"]');
    if (ca) ca.textContent = upTR((C.num + ' ' + C.month + ' ' + C.l2).replace(/\s+/g,' ').trim());
    if (cb) cb.textContent = upTR(C.l3);
    el.setAttribute('aria-label', (C.num + ' ' + C.month + ' ' + C.l2 + ' ' + C.l3).replace(/\s+/g,' ').trim());

    if (!force) stat(C, 'shown');

    // --- Arka plan müziği (isteğe bağlı) ---
    if (C.music) {
      try {
        aud = new Audio(C.music); aud.loop = true; aud.volume = 0.6;
        var ap = aud.play(); if (ap && ap.catch) ap.catch(function(){ aud = null; });
      } catch(e) { aud = null; }
    }
    function fadeMusic(){
      if (!aud) return;
      var a = aud, vol = a.volume; aud = null;
      var iv = setInterval(function(){
        vol -= 0.08;
        if (vol <= 0) { clearInterval(iv); try { a.pause(); } catch(e) {} }
        else { try { a.volume = vol; } catch(e) {} }
      }, 60);
    }

    // --- Video açıkken uygulamanın arkada başlattığı medyayı sustur ---
    function quietOthers(){
      try {
        var list = document.querySelectorAll('video,audio');
        for (var j = 0; j < list.length; j++) {
          var m = list[j];
          if (m === v) continue;
          if (!m.muted) { m.muted = true; if (mutedByUs.indexOf(m) < 0) mutedByUs.push(m); }
        }
      } catch(e) {}
    }
    quietOthers();
    watch = setInterval(quietOthers, 250);

    // --- Kapanış ---
    function onWinScroll(){ if (!closed) { try { window.scrollTo(0,0); } catch(e) {} } }
    function lock(){ try { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } } catch(e) {} }
    function close(reason){
      if (closed) return; closed = true;
      if (reason === 'skip' && !ending && !force) stat(C, 'skipped');
      clearInterval(watch);
      if (raf) cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrient);
      window.removeEventListener('scroll', onWinScroll);
      fadeMusic();
      try { v.pause(); } catch(e) {}
      try { mutedByUs.forEach(function(m){ try { m.muted = false; } catch(e) {} }); } catch(e) {}
      el.classList.add('bi-closing');
      setTimeout(function(){ el.classList.add('bi-out'); }, 420);
      setTimeout(function(){
        try { v.removeAttribute('src'); v.load(); } catch(e) {}
        if (blobUrl) { try { URL.revokeObjectURL(blobUrl); } catch(e) {} }
        el.remove();
      }, 1500);
    }

    // --- Kart boyutu: piksel olarak hesaplanır (eski WebView'lerde min()/aspect-ratio güvenilmez) ---
    function sizeCard(){
      var ar = parseFloat(el.style.getPropertyValue('--ar')) || 1.7778;
      var Wi = window.innerWidth || document.documentElement.clientWidth;
      var Hi = window.innerHeight || document.documentElement.clientHeight;
      // Yatay ekran + dikey (portre) video: video ortada, yazı iki yanda.
      var side = Wi > Hi && ar < 1.25 && Wi >= 480;
      var w, h;
      if (side) {
        h = Hi * 0.86; w = h * ar;
        if (w > Wi * 0.42) { w = Wi * 0.42; h = w / ar; }
      } else {
        var res = Hi < 520 ? 96 : 170;
        w = Math.min(Wi * 0.92, (Hi - res) * ar); h = w / ar;
      }
      w = Math.max(120, w);
      if (side) el.classList.add('bi-sidem'); else el.classList.remove('bi-sidem');
      el.style.setProperty('--cw', Math.round(w) + 'px');
      el.style.setProperty('--ch', Math.round(h) + 'px');
    }
    function fitAR(){
      if (v.videoWidth && v.videoHeight) {
        var ar = Math.max(.45, Math.min(2.4, v.videoWidth / v.videoHeight));
        el.style.setProperty('--ar', ar.toFixed(4));
      }
      sizeCard();
    }
    var fxW = 0, fxH = 0, parts = [];
    function sizeFx(){
      if (!fx || lite) return;
      fxW = fx.width = window.innerWidth || 800; fxH = fx.height = window.innerHeight || 600;
      var n = Math.min(44, Math.round(fxW / 24)), cols = ['#e30a17','#ff6670','#ffffff','#ffe9a8'];
      while (parts.length < n) parts.push({x:Math.random()*fxW, y:Math.random()*fxH, r:1.2+Math.random()*2.6, vy:14+Math.random()*34, ph:Math.random()*6.28, sp:.6+Math.random()*1.2, c:cols[(Math.random()*cols.length)|0], a:.25+Math.random()*.45, star:Math.random()<.2});
      parts.length = n;
    }
    function onResize(){ sizeCard(); sizeFx(); }
    function onOrient(){ setTimeout(onResize, 200); }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onOrient);
    window.addEventListener('scroll', onWinScroll);
    el.addEventListener('scroll', lock);
    sizeCard(); sizeFx();

    // --- Tek animasyon döngüsü: bayrak dalgası + parçacıklar + ilerleme çubuğu (~30 kare/sn) ---
    var fxc = (fx && !lite && fx.getContext) ? fx.getContext('2d') : null;
    var flc = (fl && fl.getContext) ? fl.getContext('2d') : null;
    var last = 0;
    function drawFlag(t){
      var off = buildFlag(), W = 300, amp = 12;
      flc.clearRect(0,0,300,224);
      for (var x = 0; x < W; x += 2) {
        var ph = x*0.045 - t*4.2, dy = Math.sin(ph)*amp*(0.2 + 0.8*x/W);
        flc.drawImage(off, x, 0, 2, 200, x, 12 + dy, 2, 200);
        var sh = 0.17 * Math.max(0, Math.cos(ph)) * (x/W);
        if (sh > 0.01) { flc.fillStyle = 'rgba(0,0,0,' + sh.toFixed(3) + ')'; flc.fillRect(x, 12 + dy, 2, 200); }
      }
    }
    function drawFx(dt, t){
      fxc.clearRect(0,0,fxW,fxH);
      for (var k = 0; k < parts.length; k++) {
        var p = parts[k];
        p.y -= p.vy*dt; p.x += Math.sin(p.ph + t*p.sp)*0.35;
        if (p.y < -10) { p.y = fxH + 10; p.x = Math.random()*fxW; }
        fxc.globalAlpha = p.a; fxc.fillStyle = p.c; fxc.beginPath();
        if (p.star) {
          var s = p.r*2.2;
          fxc.moveTo(p.x, p.y - s); fxc.lineTo(p.x + s*.28, p.y - s*.28); fxc.lineTo(p.x + s, p.y); fxc.lineTo(p.x + s*.28, p.y + s*.28);
          fxc.lineTo(p.x, p.y + s); fxc.lineTo(p.x - s*.28, p.y + s*.28); fxc.lineTo(p.x - s, p.y); fxc.lineTo(p.x - s*.28, p.y - s*.28);
        } else fxc.arc(p.x, p.y, p.r, 0, 6.2832);
        fxc.fill();
      }
      fxc.globalAlpha = 1;
    }
    if (flc) { try { drawFlag(0); } catch(e) { flc = null; } }
    function frame(ts){
      if (closed) return;
      raf = requestAnimationFrame(frame);
      if (ts - last < 32) return;
      var dt = Math.min(.08, (ts - last)/1000); last = ts;
      var t = ts/1000;
      try {
        if (flc && !lite && !played) drawFlag(t);
        if (fxc) drawFx(dt, t);
        if (started && v.duration > 0) bar.style.transform = 'scaleX(' + Math.min(1, v.currentTime / v.duration).toFixed(4) + ')';
      } catch(e) {}
    }
    raf = requestAnimationFrame(frame);

    // --- Tuşlar (kumanda): Geri/Escape kapatır; ok tuşları düğmelere odaklanır; Enter/OK geçer ---
    function onKey(e){
      var k = e.key, shown = skip.classList.contains('bi-show');
      // Herhangi bir tuş: sessiz başladıysa sesi aç (Geri/Escape hariç — onlar kapatır)
      var isBack = (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack');
      if (!isBack && snd.classList.contains('bi-show')) {
        autoUnmute();
        if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); return; } // ilk Enter sadece sesi açsın
      }
      if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack') {
        if (shown) { e.preventDefault(); e.stopPropagation(); close('skip'); }
        return;
      }
      if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
        var sndOn = snd.classList.contains('bi-show');
        var tgt = sndOn ? (document.activeElement === snd ? skip : snd) : skip;
        if ((tgt === skip && shown) || tgt === snd) {
          try { tgt.focus({preventScroll:true}); } catch(x) {}
          e.preventDefault();
        }
        return;
      }
      if (k === 'Enter' || k === ' ') {
        if (document.activeElement === snd) return;   // "Sesi aç" kendi tıklamasını yapsın
        if (shown) { e.preventDefault(); e.stopPropagation(); close('skip'); }
      }
    }
    document.addEventListener('keydown', onKey, true);

    // --- Video ---
    function startPlay(){
      if (played || closed) return; played = true;
      fitAR();
      el.classList.add('bi-play');
      fadeMusic();
      // Tek play() çağrısı: önce SESSİZ başlat (otomatik oynatma her zaman izinli), sonra sesi açmayı dene.
      // Eskiden sesli play() reddedilince ikinci play() çağrılıyordu; bu bazı WebView'larda videoyu baştan başlatıyordu.
      v.muted = true;
      var pr; try { pr = v.play(); } catch(e) {}
      if (pr && pr.catch) pr.catch(function(){ close('error'); });
      var onFirstPlaying = function(){
        v.removeEventListener('playing', onFirstPlaying);
        try { v.muted = false; } catch(e) {}
        timers.push(setTimeout(function(){
          if (closed) return;
          if (v.paused && !v.ended) {            // tarayıcı sesli devamı engelledi: sessize al, kaldığı yerden sürdür
            v.muted = true;
            try { v.play(); } catch(e) {}
            snd.classList.add('bi-show');
          } else if (v.muted) { snd.classList.add('bi-show'); }
        }, 300));
      };
      v.addEventListener('playing', onFirstPlaying);
    }
    function finish(){
      if (closed || ending) return;
      if (!force) stat(C, 'watched');
      if (C.endMsg || hi) {
        ending = true;
        el.classList.add('bi-ending');
        timers.push(setTimeout(function(){ close('done'); }, C.endMs));
      } else close('done');
    }
    // Koruma: video beklenmedik şekilde başa sarılırsa (kaynak yeniden yüklenmesi vb.) kaldığı yere dön.
    var lastT = 0;
    v.addEventListener('timeupdate', function(){
      var t = v.currentTime;
      if (!ending && !v.ended && lastT > 1 && t < lastT - 1) { try { v.currentTime = lastT; } catch(e) {} return; }
      if (t > lastT) lastT = t;
    });
    v.addEventListener('loadedmetadata', fitAR);
    v.addEventListener('ended', finish);
    v.addEventListener('error', function(){ close('error'); });
    v.addEventListener('playing', function(){
      started = true; fitAR();
      if (!force) { try { localStorage.setItem(LS_SEEN, String(tk)); } catch(e) {} }
    });
    skip.addEventListener('click', function(){ close('skip'); });
    function autoUnmute(){
      if (closed || !snd.classList.contains('bi-show')) return;
      v.muted = false; snd.classList.remove('bi-show');
      if (v.paused && !v.ended) {   // sadece durmuşsa devam ettir (oynuyorsa play() çağırma)
        try { var pp = v.play(); if (pp && pp.catch) pp.catch(function(){ v.muted = true; snd.classList.add('bi-show'); }); } catch(e) {}
      }
    }
    snd.addEventListener('click', autoUnmute);
    // Ekrana dokunma / tıklama: sesi aç (Geç düğmesi yine kendi işini yapar)
    ['touchend','pointerup','click'].forEach(function(t){ el.addEventListener(t, autoUnmute, true); });

    timers.push(setTimeout(startPlay, C.heroMs));
    timers.push(setTimeout(function(){ skip.classList.add('bi-show'); }, C.skipAfterMs));
    timers.push(setTimeout(function(){ if (!started) close('error'); }, C.stallMs));

    // Kaynak: önbellekte varsa yerelden (anında), yoksa ağdan. Yazı animasyonu sürerken arkada yüklenir.
    (function pick(){
      var done = false;
      function go(u, b){ if (done || closed) return; done = true; blobUrl = b || ''; if (v.getAttribute('src') === u) return; v.src = u; try { v.load(); } catch(e) {} }
      var to = setTimeout(function(){ go(C.src); }, 350);
      try {
        if (window.caches && caches.open) {
          caches.open(CACHE).then(function(c){ return c.match(C.src); })
            .then(function(r){ return r ? r.blob() : null; })
            .then(function(b){ clearTimeout(to); if (b && b.size > 1000) { var u = URL.createObjectURL(b); go(u, u); } else go(C.src); })
            .catch(function(){ clearTimeout(to); go(C.src); });
        } else { clearTimeout(to); go(C.src); }
      } catch(e) { clearTimeout(to); go(C.src); }
    })();
  }

  // Admin panelindeki "Önizle" düğmesi: ayarları kaydetmeden, tarih/günde-bir-kez kuralını yok sayarak gösterir.
  window.bayramIntroPreview = function(cfg){ run({force:true, cfg:cfg}); };

  syncCfg();
  run();
  window.addEventListener('load', function(){ setTimeout(prefetch, 5000); });
})();
