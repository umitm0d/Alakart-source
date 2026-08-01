/**
 * build-obfuscate.js
 * ------------------------------------------------------------
 * Kaynak HTML dosyasını okur, içindeki <style> içeriğini minify eder,
 * <script> içeriklerini obfuscate + minify eder, sonucu dist/index.html
 * olarak yazar.
 *
 * Bu script GitHub Actions üzerinde (internet erişimi olan bir ortamda)
 * çalışacak şekilde tasarlandı — Claude'un sandbox'ında internet
 * olmadığı için burada test edilemedi, ama kullanılan paketler
 * (terser, javascript-obfuscator, clean-css) standart ve stabil.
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

if (!fs.existsSync(srcPath)) {
  console.error(`HATA: kaynak dosya bulunamadı: ${srcPath}`);
  process.exit(1);
}

let html = fs.readFileSync(srcPath, 'utf8');

// ---- CSS'i minify et ----
html = html.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/i, (match, open, css, close) => {
  const result = new CleanCSS({ level: 2 }).minify(css);
  if (result.errors && result.errors.length) {
    console.warn('CSS minify uyarıları:', result.errors);
  }
  console.log(`CSS: ${css.length} -> ${result.styles.length} byte`);
  return open + result.styles + close;
});

// ---- Her <script> bloğunu obfuscate et ----
// NOT: src="..." ile dışarıdan yüklenen scriptlere (CDN'ler) dokunmuyoruz,
// sadece inline (içeriği olan) scriptleri işliyoruz.
let scriptIndex = 0;
html = html.replace(/(<script(?![^>]*\bsrc=)[^>]*>)([\s\S]*?)(<\/script>)/gi, (match, open, code, close) => {
  scriptIndex++;
  const trimmed = code.trim();
  if (!trimmed) return match; // boş script tag'ine dokunma

  try {
    const obfuscated = JavaScriptObfuscator.obfuscate(code, {
      compact: true,
      controlFlowFlattening: false, // performansı ciddi düşürebilir, kapalı tutuyoruz
      deadCodeInjection: false,     // dosya boyutunu şişirir, kapalı
      debugProtection: false,       // bazı ortamlarda sonsuz döngüye/konsol kilidine sebep olabilir, kapalı
      selfDefending: false,         // kodu kırılgan yapabilir (minify sonrası bozulma riski), kapalı
      disableConsoleOutput: false,
      identifierNamesGenerator: 'hexadecimal',
      renameGlobals: false,         // window.showDescription gibi global fonksiyonları BOZMAMAK için false
      stringArray: true,
      stringArrayEncoding: ['base64'],
      stringArrayThreshold: 0.75,
      numbersToExpressions: false,
      simplify: true,
      splitStrings: false,
      unicodeEscapeSequence: false
    }).getObfuscatedCode();

    console.log(`Script #${scriptIndex}: ${code.length} -> ${obfuscated.length} byte`);
    return open + obfuscated + close;
  } catch (err) {
    console.error(`Script #${scriptIndex} obfuscate edilemedi, orijinal haliyle bırakılıyor:`, err.message);
    return match; // hata olursa o bloğu olduğu gibi bırak, build'i çökertme
  }
});

// ---- Çıktıyı yaz ----
const outDir = path.dirname(outPath);
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, html, 'utf8');

console.log(`\n✅ Tamamlandı: ${outPath}`);
console.log(`Orijinal boyut: ${(fs.statSync(srcPath).size / 1024).toFixed(1)} KB`);
console.log(`Yeni boyut: ${(fs.statSync(outPath).size / 1024).toFixed(1)} KB`);
