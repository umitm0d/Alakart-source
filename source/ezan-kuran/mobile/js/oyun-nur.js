/* Nur Harfleri - mobil dokunmatik düşen harf oyunu */
const NUR_HIKMET_KELIMELERI = [
  { kelime: 'SELAM', anlam: 'Esenlik ve barış' },
  { kelime: 'SABIR', anlam: 'Zorluk karşısında metanet' },
  { kelime: 'ŞÜKÜR', anlam: 'Nimetin kıymetini bilmek' },
  { kelime: 'MERHAMET', anlam: 'Şefkat ve bağışlayıcılık' },
  { kelime: 'TEVEKKÜL', anlam: 'Tedbirden sonra Allah’a güvenmek' },
  { kelime: 'İHLAS', anlam: 'Samimiyet ve içtenlik' },
  { kelime: 'ADALET', anlam: 'Hakkı gözetmek' },
  { kelime: 'BEREKET', anlam: 'Hayrın artması' },
  { kelime: 'DUA', anlam: 'Kulun Rabbine yönelişi' },
  { kelime: 'EMANET', anlam: 'Korunması gereken değer' },
  { kelime: 'HİKMET', anlam: 'Doğru ve faydalı bilgi' },
  { kelime: 'İYİLİK', anlam: 'Güzel ve faydalı davranış' },
  { kelime: 'AFFET', anlam: 'Bağışlamayı seçmek' },
  { kelime: 'HUZUR', anlam: 'Kalbin sükûneti' },
  { kelime: 'NAMAZ', anlam: 'Kulun Rabbiyle buluşması' }
];

const NUR_HARF_HAVUZU = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ'.split('');
let nurCanvas = null;
let nurCtx = null;
let nurFrameId = 0;
let nurMessageTimer = 0;
let nurGame = {
  running: false,
  paused: false,
  score: 0,
  lives: 3,
  remaining: 60,
  word: NUR_HIKMET_KELIMELERI[0],
  progress: 0,
  playerX: 0,
  targetX: 0,
  playerY: 0,
  controlDirection: 0,
  width: 0,
  height: 0,
  lastFrame: 0,
  spawnElapsed: 0,
  wordTransition: false,
  objects: [],
  particles: [],
  stars: []
};

function acNurHarfleriOyunu() {
  const modal = document.getElementById('modal_nur_harfleri');
  if (!modal) return;
  // Modal oyun ekranının içinde kalırsa .screen animasyonundaki transform,
  // position:fixed alanını daraltır; başlık ve alt menü oyunun üstüne biner.
  // Doğrudan body altına taşımak gerçek WebView tam ekran katmanı sağlar.
  if (modal.parentElement !== document.body) document.body.appendChild(modal);
  document.documentElement.classList.add('nur-game-open');
  document.body.classList.add('nur-game-open');
  modal.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  guncelleNurViewport();
  requestAnimationFrame(() => {
    hazirlaNurCanvas();
    gosterNurBaslangicEkrani();
    cizNurSahnesi();
  });
}

function kapatNurHarfleriOyunu() {
  nurGame.running = false;
  nurGame.paused = false;
  cancelAnimationFrame(nurFrameId);
  const modal = document.getElementById('modal_nur_harfleri');
  if (modal) modal.style.display = 'none';
  nurGame.controlDirection = 0;
  document.documentElement.classList.remove('nur-game-open');
  document.body.classList.remove('nur-game-open');
  document.body.style.overflow = '';
}

function gosterNurBaslangicEkrani() {
  const best = parseInt(localStorage.getItem('kbem_nur_best') || '0', 10);
  const overlay = document.getElementById('nurGameOverlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="nur-overlay-emblem">☾</div>' +
    '<h3>Nur Harfleri</h3>' +
    '<p>Feneri parmağınla sağa-sola taşı. Hedef kelimenin sıradaki harfini yakala, yanlış harflerden uzak dur.</p>' +
    '<div class="nur-best-line">En yüksek skor: <strong>' + best + '</strong></div>' +
    '<button type="button" onclick="baslatNurHarfleriOyunu()">Başla</button>';
}

function baslatNurHarfleriOyunu() {
  hazirlaNurCanvas();
  nurGame.running = true;
  nurGame.paused = false;
  nurGame.score = 0;
  nurGame.lives = 3;
  nurGame.remaining = 60;
  nurGame.progress = 0;
  nurGame.objects = [];
  nurGame.particles = [];
  nurGame.spawnElapsed = 0;
  nurGame.wordTransition = false;
  nurGame.lastFrame = performance.now();
  nurGame.playerX = nurGame.width / 2;
  nurGame.targetX = nurGame.playerX;
  siradakiNurKelimesi();
  document.getElementById('nurGameOverlay').classList.add('hidden');
  document.getElementById('nurPauseBtn').textContent = 'Ⅱ';
  guncelleNurArayuzu();
  cancelAnimationFrame(nurFrameId);
  nurFrameId = requestAnimationFrame(nurOyunDongusu);
}

function duraklatNurHarfleriOyunu() {
  if (!nurGame.running) return;
  nurGame.paused = !nurGame.paused;
  const btn = document.getElementById('nurPauseBtn');
  if (btn) btn.textContent = nurGame.paused ? '▶' : 'Ⅱ';
  if (nurGame.paused) {
    cancelAnimationFrame(nurFrameId);
    const overlay = document.getElementById('nurGameOverlay');
    overlay.classList.remove('hidden');
    overlay.innerHTML =
      '<div class="nur-overlay-emblem">☾</div>' +
      '<h3>Oyun Duraklatıldı</h3>' +
      '<p>Hazır olduğunda kaldığın yerden devam edebilirsin.</p>' +
      '<button type="button" onclick="duraklatNurHarfleriOyunu()">Devam Et</button>';
  } else {
    document.getElementById('nurGameOverlay').classList.add('hidden');
    nurGame.lastFrame = performance.now();
    nurFrameId = requestAnimationFrame(nurOyunDongusu);
  }
}

function siradakiNurKelimesi() {
  let bag = [];
  try {
    bag = JSON.parse(localStorage.getItem('kbem_nur_word_bag') || '[]');
  } catch(e) {}
  bag = Array.isArray(bag)
    ? bag.filter(i => Number.isInteger(i) && i >= 0 && i < NUR_HIKMET_KELIMELERI.length)
    : [];
  const last = parseInt(localStorage.getItem('kbem_nur_last_word') || '-1', 10);
  if (!bag.length) {
    bag = NUR_HIKMET_KELIMELERI.map((_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[bag.length - 1] === last) {
      [bag[bag.length - 1], bag[bag.length - 2]] = [bag[bag.length - 2], bag[bag.length - 1]];
    }
  }
  const index = bag.pop();
  localStorage.setItem('kbem_nur_word_bag', JSON.stringify(bag));
  localStorage.setItem('kbem_nur_last_word', String(index));
  nurGame.word = NUR_HIKMET_KELIMELERI[index];
  nurGame.progress = 0;
  nurGame.wordTransition = false;
  guncelleNurKelimeGorunumu();
}

function guncelleNurKelimeGorunumu() {
  const wordEl = document.getElementById('nurTargetWord');
  const meaningEl = document.getElementById('nurWordMeaning');
  const row = document.getElementById('nurProgressRow');
  if (wordEl) wordEl.textContent = nurGame.word.kelime;
  if (meaningEl) meaningEl.textContent = nurGame.word.anlam;
  if (!row) return;
  row.innerHTML = '';
  [...nurGame.word.kelime].forEach((letter, index) => {
    const slot = document.createElement('span');
    slot.className = 'nur-letter-slot';
    if (index < nurGame.progress) {
      slot.classList.add('done');
      slot.textContent = letter;
    } else {
      slot.textContent = '•';
      if (index === nurGame.progress) slot.classList.add('next');
    }
    row.appendChild(slot);
  });
}

function hazirlaNurCanvas() {
  nurCanvas = document.getElementById('nurGameCanvas');
  if (!nurCanvas) return;
  const rect = nurCanvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  nurGame.width = Math.max(280, rect.width);
  // Küçük ekranlarda sahneyi görünür CSS yüksekliğinden büyük tutmak,
  // feneri görünmeyen alt bölgeye çizer. Gerçek kullanılabilir alanı esas al.
  nurGame.height = Math.max(180, rect.height);
  nurCanvas.width = Math.round(nurGame.width * ratio);
  nurCanvas.height = Math.round(nurGame.height * ratio);
  nurCtx = nurCanvas.getContext('2d');
  nurCtx.setTransform(ratio, 0, 0, ratio, 0, 0);
  // Feneri alt kontrol şeridinin üzerinde, bütünüyle görünür tut.
  nurGame.playerY = Math.max(76, nurGame.height - 112);
  if (!nurGame.playerX) nurGame.playerX = nurGame.width / 2;
  if (!nurGame.targetX) nurGame.targetX = nurGame.playerX;
  nurGame.playerX = Math.max(42, Math.min(nurGame.width - 42, nurGame.playerX));
  nurGame.targetX = Math.max(42, Math.min(nurGame.width - 42, nurGame.targetX));
  nurGame.stars = Array.from({length: 42}, (_, i) => ({
    x: ((i * 73) % 101) / 101 * nurGame.width,
    y: ((i * 47) % 97) / 97 * nurGame.height * .68,
    r: .5 + (i % 3) * .45,
    a: .25 + (i % 5) * .12
  }));
  baglaNurKontrolleri();
}

let nurKontrollerBagli = false;
function baglaNurKontrolleri() {
  if (nurKontrollerBagli || !nurCanvas) return;
  nurKontrollerBagli = true;
  const move = event => {
    if (!nurGame.running || nurGame.paused) return;
    const rect = nurCanvas.getBoundingClientRect();
    nurGame.targetX = Math.max(42, Math.min(nurGame.width - 42, event.clientX - rect.left));
    event.preventDefault();
  };
  nurCanvas.addEventListener('pointerdown', event => {
    nurCanvas.setPointerCapture(event.pointerId);
    move(event);
  });
  nurCanvas.addEventListener('pointermove', move);
  nurCanvas.addEventListener('pointerup', event => {
    if (nurCanvas.hasPointerCapture(event.pointerId)) nurCanvas.releasePointerCapture(event.pointerId);
  });
  window.addEventListener('keydown', event => {
    if (!nurGame.running || nurGame.paused) return;
    if (event.key === 'ArrowLeft') nurGame.targetX = Math.max(42, nurGame.targetX - 42);
    if (event.key === 'ArrowRight') nurGame.targetX = Math.min(nurGame.width - 42, nurGame.targetX + 42);
  });
  window.addEventListener('resize', () => {
    const modal = document.getElementById('modal_nur_harfleri');
    if (modal && modal.style.display !== 'none') {
      hazirlaNurCanvas();
      cizNurSahnesi();
    }
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', guncelleNurViewport);
  }
}

function guncelleNurViewport() {
  const modal = document.getElementById('modal_nur_harfleri');
  if (!modal || modal.style.display === 'none') return;
  const viewportHeight = window.visualViewport
    ? window.visualViewport.height : window.innerHeight;
  modal.style.height = Math.round(viewportHeight) + 'px';
  requestAnimationFrame(() => {
    hazirlaNurCanvas();
    cizNurSahnesi();
  });
}

function nurKontrolBaslat(direction, event) {
  if (event) event.preventDefault();
  if (!nurGame.running || nurGame.paused) return;
  nurGame.controlDirection = direction < 0 ? -1 : 1;
  if (navigator.vibrate) navigator.vibrate(12);
}

function nurKontrolBitir(event) {
  if (event) event.preventDefault();
  nurGame.controlDirection = 0;
}

function nurOyunDongusu(timestamp) {
  if (!nurGame.running || nurGame.paused) return;
  const dt = Math.min(.034, Math.max(0, (timestamp - nurGame.lastFrame) / 1000));
  nurGame.lastFrame = timestamp;
  nurGame.remaining -= dt;
  nurGame.spawnElapsed += dt;

  if (nurGame.controlDirection) {
    nurGame.targetX += nurGame.controlDirection * 285 * dt;
  }
  nurGame.targetX = Math.max(42, Math.min(nurGame.width - 42, nurGame.targetX));
  const follow = 1 - Math.exp(-18 * dt);
  nurGame.playerX += (nurGame.targetX - nurGame.playerX) * follow;

  const spawnRate = Math.max(.43, .82 - nurGame.score / 2400);
  if (nurGame.spawnElapsed >= spawnRate) {
    nurGame.spawnElapsed = 0;
    olusturNurHarfi();
  }

  guncelleNurNesneleri(dt);
  guncelleNurParcaciklari(dt);
  cizNurSahnesi();
  guncelleNurArayuzu();

  if (nurGame.remaining <= 0 || nurGame.lives <= 0) {
    bitirNurHarfleriOyunu();
    return;
  }
  nurFrameId = requestAnimationFrame(nurOyunDongusu);
}

function olusturNurHarfi() {
  if (nurGame.wordTransition) return;
  const needed = [...nurGame.word.kelime][nurGame.progress];
  let letter = needed;
  const correct = Math.random() < .58;
  if (!correct) {
    do {
      letter = NUR_HARF_HAVUZU[Math.floor(Math.random() * NUR_HARF_HAVUZU.length)];
    } while (letter === needed);
  }
  const radius = 18 + Math.random() * 3;
  nurGame.objects.push({
    x: radius + Math.random() * (nurGame.width - radius * 2),
    y: -radius - 4,
    r: radius,
    letter,
    speed: 92 + Math.random() * 38 + Math.min(75, nurGame.score * .04),
    phase: Math.random() * Math.PI * 2,
    glow: correct
  });
}

function guncelleNurNesneleri(dt) {
  const collectorHalf = 42;
  for (let i = nurGame.objects.length - 1; i >= 0; i--) {
    const obj = nurGame.objects[i];
    // Kelime tamamlandığında yakalaNurHarfi nesne dizisini temizler. Aynı animasyon
    // karesindeki eski indeks artık mevcut olmayabilir; undefined.y çökmesini önle.
    if (!obj) continue;
    obj.y += obj.speed * dt;
    obj.x += Math.sin(obj.phase + obj.y * .018) * 9 * dt;
    const caught = obj.y + obj.r >= nurGame.playerY - 17 &&
      obj.y - obj.r <= nurGame.playerY + 18 &&
      Math.abs(obj.x - nurGame.playerX) <= collectorHalf + obj.r * .55;
    if (caught) {
      yakalaNurHarfi(obj);
      if (nurGame.wordTransition) break;
      nurGame.objects.splice(i, 1);
    } else if (obj.y - obj.r > nurGame.height + 8) {
      nurGame.objects.splice(i, 1);
    }
  }
}

function yakalaNurHarfi(obj) {
  if (nurGame.wordTransition) return;
  const letters = [...nurGame.word.kelime];
  const needed = letters[nurGame.progress];
  if (obj.letter === needed) {
    nurGame.score += 15;
    nurGame.progress++;
    olusturNurParcaciklari(obj.x, obj.y, '#f6d979');
    gosterNurMesaji('Doğru harf: ' + obj.letter + '  +15', 'good');
    if (navigator.vibrate) navigator.vibrate(24);
    guncelleNurKelimeGorunumu();
    if (nurGame.progress >= letters.length) {
      nurGame.wordTransition = true;
      nurGame.objects = [];
      nurGame.score += 75;
      nurGame.remaining = Math.min(75, nurGame.remaining + 4);
      gosterNurMesaji('Maşallah! Kelime tamamlandı  +75', 'good');
      if (navigator.vibrate) navigator.vibrate([35, 45, 70]);
      setTimeout(() => {
        if (nurGame.running) siradakiNurKelimesi();
      }, 520);
    }
  } else {
    nurGame.lives--;
    olusturNurParcaciklari(obj.x, obj.y, '#fb7185');
    gosterNurMesaji('Sıradaki harf ' + needed, 'bad');
    if (navigator.vibrate) navigator.vibrate([55, 35, 55]);
  }
}

function olusturNurParcaciklari(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const angle = Math.PI * 2 * i / 12;
    nurGame.particles.push({
      x, y, color, life: .55,
      vx: Math.cos(angle) * (35 + Math.random() * 45),
      vy: Math.sin(angle) * (35 + Math.random() * 45)
    });
  }
}

function guncelleNurParcaciklari(dt) {
  for (let i = nurGame.particles.length - 1; i >= 0; i--) {
    const p = nurGame.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 45 * dt;
    if (p.life <= 0) nurGame.particles.splice(i, 1);
  }
}

function cizNurSahnesi() {
  if (!nurCtx || !nurGame.width || !nurGame.height) return;
  const ctx = nurCtx;
  const w = nurGame.width;
  const h = nurGame.height;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#07142d');
  sky.addColorStop(.55, '#0b2342');
  sky.addColorStop(1, '#102e45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  nurGame.stars.forEach(star => {
    ctx.globalAlpha = star.a + Math.sin(Date.now() * .002 + star.x) * .13;
    ctx.fillStyle = '#fff5c9';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  cizNurAy(ctx, w - 48, 48);
  cizNurCamiSilueti(ctx, w, h);
  cizNurIsikHuzmesi(ctx, nurGame.playerX, nurGame.playerY);
  nurGame.objects.forEach(obj => cizNurHarfi(ctx, obj));
  nurGame.particles.forEach(p => {
    ctx.globalAlpha = Math.max(0, p.life / .55);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  cizNurFeneri(ctx, nurGame.playerX, nurGame.playerY);
}

function cizNurAy(ctx, x, y) {
  ctx.save();
  ctx.shadowColor = 'rgba(246,218,126,.6)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#f6da7e';
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#07142d';
  ctx.beginPath();
  ctx.arc(x + 8, y - 5, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function cizNurCamiSilueti(ctx, w, h) {
  ctx.fillStyle = 'rgba(3, 13, 28, .82)';
  ctx.fillRect(0, h - 56, w, 56);
  const centers = [w * .18, w * .5, w * .82];
  centers.forEach((x, index) => {
    const width = index === 1 ? 88 : 58;
    const y = h - 56;
    ctx.beginPath();
    ctx.arc(x, y, width / 2, Math.PI, 0);
    ctx.lineTo(x + width / 2, h);
    ctx.lineTo(x - width / 2, h);
    ctx.closePath();
    ctx.fill();
  });
  [w * .07, w * .93].forEach(x => {
    ctx.fillRect(x - 5, h - 105, 10, 50);
    ctx.beginPath();
    ctx.moveTo(x, h - 125);
    ctx.lineTo(x + 8, h - 105);
    ctx.lineTo(x - 8, h - 105);
    ctx.closePath();
    ctx.fill();
  });
}

function cizNurHarfi(ctx, obj) {
  ctx.save();
  ctx.shadowColor = obj.glow ? 'rgba(246,216,121,.8)' : 'rgba(90,165,210,.48)';
  ctx.shadowBlur = obj.glow ? 18 : 10;
  const grad = ctx.createRadialGradient(obj.x - 6, obj.y - 7, 2, obj.x, obj.y, obj.r);
  if (obj.glow) {
    grad.addColorStop(0, '#fff5c6');
    grad.addColorStop(1, '#d9a941');
  } else {
    grad.addColorStop(0, '#b9e6f1');
    grad.addColorStop(1, '#286687');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#10213a';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(obj.letter, obj.x, obj.y + .5);
  ctx.restore();
}

function cizNurFeneri(ctx, x, y) {
  ctx.save();
  const bob = Math.sin(Date.now() * .006) * 1.6;
  ctx.translate(x, y + bob);
  ctx.shadowColor = 'rgba(255,220,112,.95)';
  ctx.shadowBlur = 30;
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 48);
  aura.addColorStop(0, 'rgba(255,244,179,.5)');
  aura.addColorStop(1, 'rgba(255,205,71,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Büyük ve belirgin asma halkası
  ctx.strokeStyle = '#f8dc82';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -22, 18, Math.PI, 0);
  ctx.stroke();

  const frame = ctx.createLinearGradient(-30, -20, 30, 30);
  frame.addColorStop(0, '#fff0a3');
  frame.addColorStop(.45, '#e9b94f');
  frame.addColorStop(1, '#9c641d');
  ctx.fillStyle = frame;
  ctx.shadowColor = 'rgba(255,214,89,.9)';
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.moveTo(-31, -18);
  ctx.lineTo(31, -18);
  ctx.lineTo(26, 27);
  ctx.quadraticCurveTo(0, 38, -26, 27);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6f471b';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#152c48';
  ctx.fillRect(-20, -10, 40, 28);
  const light = ctx.createRadialGradient(0, 4, 2, 0, 4, 20);
  light.addColorStop(0, '#fffde1');
  light.addColorStop(.45, '#ffe47b');
  light.addColorStop(1, '#d99522');
  ctx.fillStyle = light;
  ctx.fillRect(-15, -7, 30, 22);
  ctx.strokeStyle = 'rgba(255,255,255,.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-15, -7, 30, 22);
  ctx.fillStyle = '#7b4b16';
  ctx.fillRect(-35, -22, 70, 6);
  ctx.fillRect(-29, 27, 58, 6);
  ctx.restore();
}

function cizNurIsikHuzmesi(ctx, x, y) {
  ctx.save();
  const beam = ctx.createLinearGradient(0, y, 0, Math.max(0, y - 180));
  beam.addColorStop(0, 'rgba(255,226,116,.22)');
  beam.addColorStop(1, 'rgba(255,226,116,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 38, y - 22);
  ctx.lineTo(x - 92, Math.max(0, y - 190));
  ctx.lineTo(x + 92, Math.max(0, y - 190));
  ctx.lineTo(x + 38, y - 22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function gosterNurMesaji(text, type) {
  const el = document.getElementById('nurGameMessage');
  if (!el) return;
  clearTimeout(nurMessageTimer);
  el.textContent = text;
  el.className = 'nur-game-message show ' + type;
  nurMessageTimer = setTimeout(() => { el.className = 'nur-game-message'; }, 850);
}

function guncelleNurArayuzu() {
  const score = document.getElementById('nurScore');
  const time = document.getElementById('nurTime');
  const lives = document.getElementById('nurLives');
  if (score) score.textContent = String(nurGame.score);
  if (time) time.textContent = String(Math.max(0, Math.ceil(nurGame.remaining)));
  if (lives) lives.textContent = Array.from({length: 3}, (_, i) => i < nurGame.lives ? '♥' : '♡').join(' ');
}

function bitirNurHarfleriOyunu() {
  nurGame.running = false;
  cancelAnimationFrame(nurFrameId);
  const previousBest = parseInt(localStorage.getItem('kbem_nur_best') || '0', 10);
  const best = Math.max(previousBest, nurGame.score);
  localStorage.setItem('kbem_nur_best', String(best));
  const appPoints = Math.floor(nurGame.score / 10);
  if (appPoints > 0 && typeof ekleOyunPuani === 'function') ekleOyunPuani(appPoints);
  const overlay = document.getElementById('nurGameOverlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML =
    '<div class="nur-overlay-emblem">✦</div>' +
    '<h3>Tur Tamamlandı</h3>' +
    '<p>Skorun <strong>' + nurGame.score + '</strong>. Toplam oyun puanına +' + appPoints + ' eklendi.</p>' +
    '<div class="nur-best-line">En yüksek skor: <strong>' + best + '</strong></div>' +
    '<button type="button" onclick="baslatNurHarfleriOyunu()">Tekrar Oyna</button>';
}
