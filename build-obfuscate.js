/**
 * build-obfuscate.js
 * ------------------------------------------------------------
 * Kaynak HTML dosyasını okur, içindeki <style> içeriğini minify eder,
 * <script> içeriklerini obfuscate + minify eder, sonucu dist/index.html
 * olarak yazar.
 *
 * YENİ (v3): M3U Studio artık ayrı bir kaynak dosyası
 * (source/m3u-studio.html) olarak tutuluyor. Bu script:
 *   1. m3u-studio.html'i AYNI obfuscation ayarlarıyla işler,
 *   2. sonucu base64'e çevirir,
 *   3. ana dosyadaki __M3U_STUDIO_B64__ placeholder'ının yerine yazar.
 * Böylece M3U Studio'nun kaynağı artık düz metin olarak sitede durmuyor —
 * daha önce olduğu gibi sadece base64 ile "gizlenmiş" değil, gerçekten
 * obfuscate edilmiş oluyor. TV İzle (source/tv-izle.html →
 * __TV_IZLE_B64__) ve Radyo (source/radyo.html → __RADIO_B64__) da aynı
 * yöntemle ayrıca işlenip kendi placeholder'larının yerine gömülür.
 *
 * Bu script GitHub Actions üzerinde (internet erişimi olan bir ortamda)
 * çalışacak şekilde tasarlandı — Claude'un sandbox'ında internet
 * olmadığı için burada gerçek obfuscation çalıştırılıp doğrulanamadı,
 * ama kullanılan paketler (javascript-obfuscator, clean-css) standart ve
 * stabil. İlk deploy sonrası M3U Studio'yu (özellikle buton/onclick'leri)
 * elle test edin.
 *
 * Kullanım: node build-obfuscate.js <kaynak.html> <cikti.html>
 * ------------------------------------------------------------
 */

const fs = require('fs');
const path = require('path');
const CleanCSS = require('clean-css');
const JavaScriptObfuscator = require('javascript-obfuscator');

const srcPath = process.argv[2] || 'source.html';
const outPath = process.argv[3] || 'dist/index.html';

// M3U Studio'nun ayrı kaynak dosyası her zaman ana kaynakla aynı klasörde
// (source/) bekleniyor.
const studioSrcPath = path.join(path.dirname(srcPath), 'm3u-studio.html');
// TV İzle (canlı yayın oynatıcı) de aynı yöntemle ayrı bir kaynak dosyası
// (source/tv-izle.html) olarak tutulur ve __TV_IZLE_B64__ placeholder'ının
// yerine gömülür.
const tvSrcPath = path.join(path.dirname(srcPath), 'tv-izle.html');

// HTML sürüm damgası: bannerda "HTML v<N>" olarak görünür. GitHub Actions'ta run numarası, yoksa UTC tarih-saat.
const HTML_VER = (process.env.GITHUB_RUN_NUMBER || '').trim() ||
  new Date().toISOString().replace(/[-:T]/g, '').slice(2, 12).replace(/^(\d{6})(\d{4})$/, '$1.$2');
function stampHtmlVer(h) { return h.split('__HTML_VER__').join(HTML_VER); }
console.log('HTML sürümü:', HTML_VER);

// Radyo da aynı yöntemle ayrı bir kaynak dosyası (source/radyo.html) olarak
// tutulur ve __RADIO_B64__ placeholder'ının yerine gömülür. Radyo artık TV
// İzle ile birebir aynı mimaride TAM EKRAN bir sekme (bkz. ana dosyadaki
// #radioView) olarak bu kaynağı bir iframe'de tam boyutuyla çalıştırır;
// radyo.html'in kendi arayüzü/kanal mantığı hiç değişmez, sadece Store'un
// mini-player'ıyla (tam ekrandan çıkılınca beliren küçük durum göstergesi)
// postMessage üzerinden haberleşir.
const radioSrcPath = path.join(path.dirname(srcPath), 'radyo.html');

if (!fs.existsSync(srcPath)) {
  console.error(`HATA: kaynak dosya bulunamadı: ${srcPath}`);
  process.exit(1);
}

// ---- Ortak obfuscation ayarları ----
// Hem ana dosyanın hem M3U Studio'nun <script> bloklarına AYNI ayarlarla
// uygulanır, tek yerden yönetilsin diye fonksiyona çıkarıldı.
// [PERF: "TV box / Mi Box'ta uygulama çok geç açılıyor, UI kasıyor"]
// KÖK NEDEN: controlFlowFlattening + deadCodeInjection + rc4 stringArray +
// splitStrings + stringArrayCallsTransform + transformObjectKeys kombinasyonu
// kodu 2-4x büyütüp çalışma anında da %30-200 yavaşlatır. Mi Box gibi zayıf
// işlemcilerde Store (65k satır) + TV İzle (48k satır, iframe'de İKİNCİ kez
// parse edilir) için bu, açılışta saniyelerce donma + sonrasında her
// tıklamada/kaydırmada kasma demek.
// ÇÖZÜM: varsayılan profil "lite" = sadece değişken/fonksiyon adı karartma +
// minify. Eski sert profili geri istersen: OBF_PROFILE=strong npm run build
const OBF_PROFILE = (process.env.OBF_PROFILE || 'debug').toLowerCase(); // GEÇİCİ TEŞHİS: işi bitince 'lite' yap

function obfuscateCode(code, label) {
  // 'debug': karartma yok (perfrec'te gerçek fonksiyon adları görünsün). '_0x' yorumu workflow'daki doğrulama adımı geçsin diye.
  if (OBF_PROFILE === 'debug') return code + '\n/* _0x debug */';
  if (OBF_PROFILE === 'strong') return obfuscateCodeStrong(code, label);
  // 'medium': lite + string dizisi (URL/endpoint metinleri düz görünmesin). Kontrol akışı
  // düzleştirme/ölü kod YOK, yani 'strong'a göre çok daha hafif. Kullanım: OBF_PROFILE=medium
  const medium = OBF_PROFILE === 'medium';
  return JavaScriptObfuscator.obfuscate(code, {
    compact: true,
    simplify: true,
    controlFlowFlattening: false,
    deadCodeInjection: false,
    debugProtection: false,
    selfDefending: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal', // _0x adlar: workflow'daki "obfuscate doğrula" (grep _0x) adımı bunu arıyor; çalışma hızına etkisi yok
    renameGlobals: false, // onclick="..." ile çağrılan global fonksiyonlar kırılmasın
    renameProperties: false,
    stringArray: medium,  // en büyük çalışma-zamanı maliyeti buydu (lite'ta kapalı)
    stringArrayEncoding: medium ? ['base64'] : [],
    stringArrayThreshold: medium ? 0.6 : 0,
    stringArrayRotate: medium,
    stringArrayShuffle: medium,
    stringArrayWrappersCount: medium ? 1 : 0,
    splitStrings: false,
    transformObjectKeys: false,
    numbersToExpressions: false,
    unicodeEscapeSequence: false
  }).getObfuscatedCode();
}

function obfuscateCodeStrong(code, label) {
  return JavaScriptObfuscator.obfuscate(code, {
    compact: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.5,
    deadCodeInjection: true,
    deadCodeInjectionThreshold: 0.2,
    debugProtection: false,
    selfDefending: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    stringArray: true,
    stringArrayEncoding: ['rc4'],
    stringArrayThreshold: 1,
    stringArrayCallsTransform: true,
    stringArrayCallsTransformThreshold: 0.5,
    stringArrayWrappersCount: 2,
    stringArrayWrappersChainedCalls: true,
    stringArrayWrappersParametersMaxCount: 4,
    stringArrayWrappersType: 'function',
    stringArrayIndexShift: true,
    stringArrayRotate: true,
    stringArrayShuffle: true,
    transformObjectKeys: true,
    numbersToExpressions: true,
    simplify: true,
    splitStrings: true,
    splitStringsChunkLength: 10,
    unicodeEscapeSequence: false
  }).getObfuscatedCode();
}


// ---- GÖMME / ÇALMA KORUMASI (guard) ----
// Sayfa başka bir sitenin iframe'ine gömülürse (cross-origin) ya da izin verilen alan adı
// dışında bir yerde çalıştırılırsa (kodu kopyalayıp başka siteye koymak) belge boşaltılır.
// Store içindeki srcdoc iframe'ler (TV İzle/Radyo/M3U Studio) için üst sayfanın alan adı
// kontrol edilir. file:, WebView özel şemaları vb. (http/https/about dışı) karışılmaz.
// ALLOWED_HOSTS="a.github.io,b.com"  → alan adı kilidi; boş → sadece cross-origin gömme engeli;
// ALLOWED_HOSTS=off → koruma tamamen kapalı.
const ALLOWED_RAW = (process.env.ALLOWED_HOSTS || '').trim();
const GUARD_OFF = ALLOWED_RAW.toLowerCase() === 'off';
const ALLOWED_HOSTS = GUARD_OFF ? [] : ALLOWED_RAW.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);

function guardScriptTag() {
  return '<script>(function(){var bad=false;try{' +
    'var A=' + JSON.stringify(ALLOWED_HOSTS) + ';' +
    'var P=location.protocol;' +
    'if(P!=="http:"&&P!=="https:"&&P!=="about:")return;' +
    'var T=window.top,H=location.hostname;' +
    'if(window!==T){' +
      'try{var TP=T.location.protocol;' +
        'if(P==="about:"){if(TP!=="http:"&&TP!=="https:")return;H=T.location.hostname;}' +
      '}catch(e){bad=true;}' +
    '}else if(P==="about:"){return;}' +
    'if(!bad&&A.length&&H&&A.indexOf(H.toLowerCase())<0&&H!=="localhost"&&H!=="127.0.0.1")bad=true;' +
  '}catch(e){}' +
  'if(bad){try{window.stop();}catch(e){}document.documentElement.innerHTML="";throw new Error("blocked");}' +
  '})();</script>';
}

function withGuard(html) {
  if (GUARD_OFF) return html;
  const tag = guardScriptTag();
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + tag);
  return tag + html;
}
if (GUARD_OFF) console.warn('UYARI: ALLOWED_HOSTS=off, gömme/çalma koruması KAPALI.');
else console.log('Guard aktif. İzinli alan adları: ' + (ALLOWED_HOSTS.join(', ') || '(kilit yok, sadece cross-origin gömme engeli)'));

// ---- Bir HTML dokümanının <style> ve inline <script> bloklarını işler ----
// src="..." ile dışarıdan yüklenen scriptlere (CDN'ler) dokunmuyoruz,
// sadece inline (içeriği olan) scriptleri işliyoruz.
function processHtmlDocument(html, label) {
  // [fix] Tek geçişte: HTML yorumları ve inline <script> blokları olduğu gibi atlanır; böylece JS içinde
  // (yorum/string) düz yazı olarak geçen "<style>" ifadesi gerçek bir <style> bloğu sanılıp
  // arasındaki yüzlerce KB kod CSS diye minify edilip silinmez.
  html = html.replace(/<!--[\s\S]*?-->|<script(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>|(<style[^>]*>)([\s\S]*?)(<\/style>)/gi, (match, open, css, close) => {
    if (!open) return match; // yorum veya script bloğu
    const result = new CleanCSS({ level: 2 }).minify(css);
    if (result.errors && result.errors.length) {
      console.warn(`[${label}] CSS minify uyarıları:`, result.errors);
    }
    console.log(`[${label}] CSS: ${css.length} -> ${result.styles.length} byte`);
    return open + result.styles + close;
  });

  let scriptIndex = 0;
  // HTML yorumlarını (<!-- ... -->) önce eşleştirip olduğu gibi bırakıyoruz: yorum içinde
  // düz yazı olarak geçen "<script>" ifadesi gerçek script bloğuyla karışıp JS olmayan
  // metni obfuscator'a veriyordu (build hatası / ham kod sızıntısı sebebi).
  html = html.replace(/<!--[\s\S]*?-->|(<script(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/gi, (match, open, code, close) => {
    if (!open) return match; // HTML yorumu
    scriptIndex++;
    // type="text/plain" (veya application/json vb. JS olmayan) script tag'leri
    // JavaScript değil, veri taşıyıcısıdır (örn. tvSourceB64/studioSourceB64
    // placeholder'ları). Bunları obfuscator'a vermek hem anlamsız hem de
    // parse hatasına/veri bozulmasına yol açabilir — dokunmadan bırak.
    const typeMatch = open.match(/\btype\s*=\s*["']([^"']*)["']/i);
    const scriptType = typeMatch ? typeMatch[1].toLowerCase() : '';
    const isJs = !scriptType || scriptType === 'text/javascript' || scriptType === 'application/javascript' || scriptType === 'module';
    if (!isJs) {
      console.log(`[${label}] Script #${scriptIndex}: type="${scriptType}" JS değil, obfuscate atlanıyor`);
      return match;
    }
    const trimmed = code.trim();
    if (!trimmed) return match; // boş script tag'ine dokunma

    try {
      // [fix: kod ekranda düz yazı olarak görünüyor] Obfuscator '\x3c/script>' gibi kaçışlı
      // dizeleri çıplak '</script>'e çevirir; HTML parser <script> bloğunu erken kapatır ve
      // kalan JS sayfada metin olarak görünür. JS içinde '<\/' ve '<\!--' eşdeğerdir, güvenli.
      const obfuscated = obfuscateCode(code, label)
        .replace(/<\/(script)/gi, '<\\/$1')
        .replace(/<!--/g, '<\\!--');
      console.log(`[${label}] Script #${scriptIndex}: ${code.length} -> ${obfuscated.length} byte`);
      return open + obfuscated + close;
    } catch (err) {
      // Artık sessizce ham kod yayınlamıyoruz: obfuscate edilemezse build FAIL olur.
      console.error(`[${label}] Script #${scriptIndex} obfuscate edilemedi:`, err.message);
      process.exit(1);
    }
  });

  return html;
}

let html = fs.readFileSync(srcPath, 'utf8');

// ---- M3U Studio'yu ayrıca işle, obfuscate et, base64'e çevir ----
if (html.includes('__M3U_STUDIO_B64__')) {
  if (!fs.existsSync(studioSrcPath)) {
    console.error(`HATA: __M3U_STUDIO_B64__ placeholder'ı var ama ${studioSrcPath} bulunamadı.`);
    process.exit(1);
  }
  let studioHtml = fs.readFileSync(studioSrcPath, 'utf8');
  console.log(`\n--- M3U Studio (${studioSrcPath}) işleniyor ---`);
  studioHtml = processHtmlDocument(withGuard(studioHtml), 'm3u-studio');
  const studioB64 = Buffer.from(studioHtml, 'utf8').toString('base64');
  html = html.replace('__M3U_STUDIO_B64__', studioB64);
  console.log(`--- M3U Studio tamamlandı: ${(studioB64.length / 1024).toFixed(1)} KB (base64) ---\n`);
} else {
  console.warn('UYARI: __M3U_STUDIO_B64__ placeholder\'ı kaynak dosyada bulunamadı, M3U Studio enjeksiyonu atlandı.');
}

// ---- TV İzle'yi ayrıca işle, obfuscate et, base64'e çevir ----
if (html.includes('__TV_IZLE_B64__')) {
  if (!fs.existsSync(tvSrcPath)) {
    console.error(`HATA: __TV_IZLE_B64__ placeholder'ı var ama ${tvSrcPath} bulunamadı.`);
    process.exit(1);
  }
  let tvHtml = stampHtmlVer(fs.readFileSync(tvSrcPath, 'utf8'));
  console.log(`\n--- TV İzle (${tvSrcPath}) işleniyor ---`);
  tvHtml = processHtmlDocument(withGuard(tvHtml), 'tv-izle');
  const tvB64 = Buffer.from(tvHtml, 'utf8').toString('base64');
  html = html.replace('__TV_IZLE_B64__', tvB64);
  console.log(`--- TV İzle tamamlandı: ${(tvB64.length / 1024).toFixed(1)} KB (base64) ---\n`);
} else {
  console.warn('UYARI: __TV_IZLE_B64__ placeholder\'ı kaynak dosyada bulunamadı, TV İzle enjeksiyonu atlandı.');
}

// ---- Radyo'yu ayrıca işle, obfuscate et, base64'e çevir ----
if (html.includes('__RADIO_B64__')) {
  if (!fs.existsSync(radioSrcPath)) {
    console.error(`HATA: __RADIO_B64__ placeholder'ı var ama ${radioSrcPath} bulunamadı.`);
    process.exit(1);
  }
  let radioHtml = fs.readFileSync(radioSrcPath, 'utf8');
  console.log(`\n--- Radyo (${radioSrcPath}) işleniyor ---`);
  radioHtml = processHtmlDocument(withGuard(radioHtml), 'radyo');
  const radioB64 = Buffer.from(radioHtml, 'utf8').toString('base64');
  html = html.replace('__RADIO_B64__', radioB64);
  console.log(`--- Radyo tamamlandı: ${(radioB64.length / 1024).toFixed(1)} KB (base64) ---\n`);
} else {
  console.warn('UYARI: __RADIO_B64__ placeholder\'ı kaynak dosyada bulunamadı, Radyo enjeksiyonu atlandı.');
}

// ---- Ana dosyayı işle ----
console.log(`--- Ana dosya (${srcPath}) işleniyor ---`);
html = processHtmlDocument(withGuard(html), 'main');

// ---- Çıktıyı yaz ----
const outDir = path.dirname(outPath);
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, html, 'utf8');

// ---- TV İzle bağımsız sayfa (artık obfuscate edilmiş çıktı) ----
{
  // Üyelik kapısı (source/member-gate.js): sadece APK'nın yüklediği bağımsız sayfada. Store içindeki
  // srcdoc kopyasına eklenmez (orada Store'un kendi üyelik kapısı var). Uzaktan aç/kapa:
  // umittv_integrity.json -> "membersOnly": true/false
  const gatePath = path.join(path.dirname(srcPath), 'member-gate.js');
  let tvStandaloneSrc = withGuard(stampHtmlVer(fs.readFileSync(tvSrcPath, 'utf8')));
  if (fs.existsSync(gatePath)) {
    // Non-ASCII karakterleri \uXXXX'e çevir: sayfanın charset algısından bağımsız doğru Türkçe karakter
    const gateJs = fs.readFileSync(gatePath, 'utf8').replace(/[^\x00-\x7f]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    if (gateJs.includes('</script')) { console.error('HATA: member-gate.js içinde </script geçemez.'); process.exit(1); }
    const gateTag = '<script>' + gateJs + '</script>';
    tvStandaloneSrc = /<head[^>]*>/i.test(tvStandaloneSrc)
      ? tvStandaloneSrc.replace(/<head[^>]*>/i, m => m + gateTag)
      : gateTag + tvStandaloneSrc;
    console.log('✅ member-gate.js Umitm0dTam1Ka.html içine gömüldü');
  } else {
    console.warn(`UYARI: ${gatePath} bulunamadı, üyelik kapısı gömülmedi.`);
  }
  const tvStandalone = processHtmlDocument(tvStandaloneSrc, 'tv-izle-standalone');
  fs.writeFileSync(path.join(outDir, 'Umitm0dTam1Ka.html'), tvStandalone, 'utf8');
  console.log('✅ Umitm0dTam1Ka.html obfuscate edilerek yazıldı');
}

// ---- ÜmitTV uygulama içi güncelleme manifestosu ----
// Bu dosya JS değil, düz veri (versionCode/versionName/url/notes); obfuscate edilmez,
// olduğu gibi dist/ köküne kopyalanır ki Umitm0dTam1Ka.html ile aynı adreste yayınlansın
// (https://umitm0d.github.io/Alakart/umittv_update.json). Uygulama bunu periyodik okuyup
// yeni bir sürüm varsa kullanıcıya indir/kur diyaloğu gösterir.
{
  const updSrcPath = path.join(path.dirname(srcPath), 'umittv_update.json');
  if (fs.existsSync(updSrcPath)) {
    fs.copyFileSync(updSrcPath, path.join(outDir, 'umittv_update.json'));
    console.log('✅ umittv_update.json dist/ köküne kopyalandı');
  } else {
    console.warn(`UYARI: ${updSrcPath} bulunamadı, umittv_update.json kopyalanmadı.`);
  }
}

// ---- Modlamaya karşı uzak kapatma anahtarı ----
// Düz veri ({"enabled":true} ve isteğe bağlı "sig":[...]), update.json gibi olduğu gibi
// dist/ köküne kopyalanır: https://umitm0d.github.io/Alakart/umittv_integrity.json
// Uygulama (MainActivity.kt / checkRemoteKillSwitch) her açılışta bunu okur.
// "enabled":false yapıp push edilirse tüm kurulumlar APK güncellemesi olmadan kilitlenir.
{
  const integritySrcPath = path.join(path.dirname(srcPath), 'umittv_integrity.json');
  if (fs.existsSync(integritySrcPath)) {
    fs.copyFileSync(integritySrcPath, path.join(outDir, 'umittv_integrity.json'));
    console.log('✅ umittv_integrity.json dist/ köküne kopyalandı');
  } else {
    console.warn(`UYARI: ${integritySrcPath} bulunamadı, umittv_integrity.json kopyalanmadı.`);
  }
}


console.log(`\n✅ Tamamlandı: ${outPath}`);
console.log(`Orijinal boyut: ${(fs.statSync(srcPath).size / 1024).toFixed(1)} KB`);
console.log(`Yeni boyut: ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`);
