const fetch = require('node-fetch');
const fs = require('fs');
const crypto = require('crypto');

// YEDEK KEY DESTEĞİ: VT_API_KEY virgülle ayrılmış birden fazla anahtar içerebilir
// (ör. "anahtar1,anahtar2,anahtar3"). Ücretsiz VT anahtarları dakikada 4 / günde 500
// istekle sınırlı; büyük bir mod listesinde tek anahtar günlük kotayı bitirip build'i
// sürekli hataya düşürebiliyordu. Artık bir anahtar kota/rate-limit hatası (429 veya
// "quota" içeren mesaj) verirse otomatik olarak sıradaki anahtara geçilip aynı istek
// tekrar deneniyor — build sadece TÜM anahtarlar tükendiğinde hata veriyor.
const VT_API_KEYS = (process.env.VT_API_KEY || '')
  .split(',')
  .map(k => k.trim())
  .filter(Boolean);
let vtKeyIndex = 0;
let allVtKeysExhausted = false;
function currentVtKey() {
  return VT_API_KEYS[vtKeyIndex];
}
function hasNextVtKey() {
  return vtKeyIndex < VT_API_KEYS.length - 1;
}
function advanceVtKey(reason) {
  if (!hasNextVtKey()) {
    allVtKeysExhausted = true;
    return false;
  }
  vtKeyIndex += 1;
  console.log(`  🔁 VT anahtarı değiştirildi (${reason}) — anahtar ${vtKeyIndex + 1}/${VT_API_KEYS.length} kullanılıyor.`);
  return true;
}
// Bir VT isteğinin kota/rate-limit yüzünden mi başarısız olduğunu anlar.
function isQuotaError(status, bodyText) {
  if (status === 429) return true;
  const t = (bodyText || '').toLowerCase();
  return t.includes('quota') || t.includes('rate limit') || t.includes('rate_limit');
}
// fetch'i VT anahtarıyla çağırır; kota hatası alırsa sıradaki anahtarla otomatik
// tekrar dener (sıradaki anahtar kalmayana kadar). headerBuilder, geçerli anahtarı
// alıp o istek için header objesini üretir (endpoint'ten endpoint'e header farklı
// olabildiği için — ör. form-data'da Content-Type de var).
async function vtFetch(url, buildOptions) {
  for (;;) {
    const key = currentVtKey();
    const res = await fetch(url, buildOptions(key));
    if (res.ok || res.status === 404) return res;
    const bodyText = await res.clone().text().catch(() => '');
    if (isQuotaError(res.status, bodyText) && advanceVtKey(`HTTP ${res.status}`)) {
      continue; // sıradaki anahtarla aynı isteği tekrar dene
    }
    return res; // kota hatası değil, ya da denenecek anahtar kalmadı — olduğu gibi döndür
  }
}

// DÜZELTME: Artık deploy pipeline'ından (build sırasında) çalıştırıldığı için
// uygulama listesi ağdan bir URL ile değil, doğrudan repo'daki dosyadan (source/umitm0d.json)
// okunabiliyor — APPS_JSON_URL_OVERRIDE bir dosya yoluysa onu, yoksa (elle/lokal
// çalıştırmada olduğu gibi) APPS_JSON_URL'i bir ağ adresi olarak kullanır.
const APPS_JSON_URL = process.env.APPS_JSON_URL; // artık koda gömülü değil, secret'tan geliyor
const APPS_JSON_FILE = process.env.APPS_JSON_FILE || ''; // ör. source/umitm0d.json — verilirse ağ yerine bu dosya okunur
// Verilirse, tarama sonuçları her uygulamaya 'vtVerdict' alanı olarak işlenip
// bu dosyaya (genelde APPS_JSON_FILE ile aynı yol) geri yazılır — böylece
// deploy pipeline'ı ekstra bir birleştirme adımına gerek kalmadan sonucu
// doğrudan dist/umitm0d.json içine taşıyabilir.
const WRITE_BACK_TO = process.env.VT_WRITE_BACK_TO || '';
// GÜVENLİK DÜZELTMESİ: OUTPUT_FILE artık public repoya (Alakart, main) push
// edilen dosyanın TA KENDİSİ değil. Öncesinde bu dosyaya appUrl (gerçek APK
// indirme linki, ör. mth.tc/..., catbox.moe/..., hatta private GitHub release
// adresleri) ve appVersion de yazılıyordu; dosya olduğu gibi public repoya
// push edildiği için raw.githubusercontent.com üzerinden HERKES tüm modların
// gerçek kaynak linklerini görebiliyordu. Artık iki ayrı dosya var:
//   - INTERNAL_CACHE_FILE: appUrl/appVersion dahil TÜM alanları içerir, sadece
//     bu script'in "aynı url daha önce tarandı mı / içerik hash'i değişti mi"
//     karşılaştırması için kullanılır, hiçbir yere push edilmez.
//   - OUTPUT_FILE (vt-scan-results.json): sadece client'ın (Umitm0dstore.html
//     içindeki fetchAndMergeVtResults) ihtiyaç duyduğu alanları içerir
//     (verdict/malicious/suspicious/harmless/undetected/total/scanDate/
//     permalink/hash) — appUrl ve appVersion buraya HİÇ yazılmaz. Bu dosya
//     public repoya push edilen dosyadır.
const INTERNAL_CACHE_FILE = process.env.VT_INTERNAL_CACHE_FILE || 'vt-scan-internal-cache.json';
const OUTPUT_FILE = process.env.VT_OUTPUT_FILE || 'vt-scan-results.json';
const DELAY_MS = 16000; // dakikada 4 istek limiti için ~16sn ara (ücretsiz key)


const TEST_LIMIT = process.env.TEST_LIMIT ? parseInt(process.env.TEST_LIMIT, 10) : null;

if (!APPS_JSON_URL && !APPS_JSON_FILE) {
  console.error('HATA: APPS_JSON_URL veya APPS_JSON_FILE ortam değişkenlerinden biri tanımlı olmalı.');
  console.error('Kullanım: APPS_JSON_URL=https://... VT_API_KEY=xxx node vt-scan-apks.js');
  console.error('   ya da: APPS_JSON_FILE=source/umitm0d.json VT_API_KEY=xxx node vt-scan-apks.js');
  process.exit(1);
}

if (VT_API_KEYS.length === 0) {
  console.error('HATA: VT_API_KEY ortam değişkeni tanımlı değil.');
  console.error('Kullanım: VT_API_KEY=anahtar1 node vt-scan-apks.js');
  console.error('Birden fazla (yedek) anahtar için virgülle ayırın: VT_API_KEY=anahtar1,anahtar2');
  process.exit(1);
}
if (VT_API_KEYS.length > 1) {
  console.log(`ℹ️ ${VT_API_KEYS.length} VT anahtarı tanımlı, ilk anahtar kota/rate-limit hatası verirse otomatik sıradakine geçilecek.`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function downloadFile(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`İndirme başarısız (${res.status}): ${url}`);
  const buffer = await res.buffer();
  return buffer;
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// VT'nin motor-bazlı detay objesini ({ "Kaspersky": { category, result }, ... })
// kompakt bir diziye çevirir: her motor için isim + kategori her zaman tutulur,
// ama "result" (ör. "Trojan.APK.Generic" gibi tespit adı) sadece işaretleyen
// (malicious/suspicious) motorlar için eklenir — temiz diyen 60-70 motorun
// hepsine gereksiz "result: null" alanı eklemeyip dosyayı şişirmemek için.
function extractEngines(engineResults) {
  if (!engineResults || typeof engineResults !== 'object') return undefined;
  const engines = {};
  for (const [name, info] of Object.entries(engineResults)) {
    if (!info) continue;
    const entry = { category: info.category };
    if (info.category === 'malicious' || info.category === 'suspicious') {
      entry.result = info.result || null;
    }
    engines[name] = entry;
  }
  return engines;
}

// Önce hash ile VT'de daha önce taranmış mı diye bak (yükleme yapmadan, kota harcamadan)
async function checkExistingReport(hash) {
  const res = await vtFetch(`https://www.virustotal.com/api/v3/files/${hash}`, (key) => ({
    headers: { 'x-apikey': key },
  }));
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`VT rapor sorgusu başarısız: ${res.status}`);
  const json = await res.json();
  return summarize(json.data);
}

const LARGE_FILE_THRESHOLD = 32 * 1024 * 1024; // 32MB — VT üstü için özel upload URL istiyor

async function getUploadUrl() {
  const res = await vtFetch('https://www.virustotal.com/api/v3/files/upload_url', (key) => ({
    headers: { 'x-apikey': key },
  }));
  if (!res.ok) throw new Error(`VT upload_url alınamadı: ${res.status}`);
  const json = await res.json();
  return json.data; // özel yükleme URL'si
}

async function uploadAndScan(buffer, filename) {
  const FormData = require('form-data');

  // 32MB'den büyük dosyalar standart /files endpoint'ini kabul etmiyor (413 hatası verir),
  // bunlar için önce özel bir yükleme URL'si almamız gerekiyor.
  const targetUrl = buffer.length > LARGE_FILE_THRESHOLD
    ? await getUploadUrl()
    : 'https://www.virustotal.com/api/v3/files';

  if (buffer.length > LARGE_FILE_THRESHOLD) {
    console.log(`  dosya ${(buffer.length / 1024 / 1024).toFixed(1)}MB, büyük dosya yükleme URL'si kullanılıyor...`);
  }

  // NOT: form-data akışları tek kullanımlıktır — anahtar değişip isteği tekrar
  // denememiz gerekirse (kota hatası), her denemede TAZE bir FormData nesnesi
  // oluşturmamız gerekiyor, aksi halde ikinci deneme boş gövde gönderir.
  const uploadRes = await vtFetch(targetUrl, (key) => {
    const form = new FormData();
    form.append('file', buffer, filename);
    return { method: 'POST', headers: { 'x-apikey': key }, body: form };
  });
  if (!uploadRes.ok) throw new Error(`VT yükleme başarısız: ${uploadRes.status}`);
  const uploadJson = await uploadRes.json();
  const analysisId = uploadJson.data.id;

  // Analiz tamamlanana kadar bekleyip sorgula
  let status = 'queued';
  let analysisData;
  while (status !== 'completed') {
    await sleep(15000);
    const analysisRes = await vtFetch(`https://www.virustotal.com/api/v3/analyses/${analysisId}`, (key) => ({
      headers: { 'x-apikey': key },
    }));
    analysisData = await analysisRes.json();
    status = analysisData.data.attributes.status;
    console.log(`  ...analiz durumu: ${status}`);
  }

  const stats = analysisData.data.attributes.stats;
  // NOT: /analyses/{id} endpoint'i motor detaylarını last_analysis_results değil,
  // attributes.results altında verir — aynı { engine: { category, result } } şeklinde.
  const engines = extractEngines(analysisData.data.attributes.results);
  return {
    malicious: stats.malicious,
    suspicious: stats.suspicious,
    harmless: stats.harmless,
    undetected: stats.undetected,
    total: stats.malicious + stats.suspicious + stats.harmless + stats.undetected,
    scanDate: new Date().toISOString(),
    ...(engines ? { engines } : {}),
  };
}

function summarize(fileData) {
  const stats = fileData.attributes.last_analysis_stats;
  const engines = extractEngines(fileData.attributes.last_analysis_results);
  return {
    malicious: stats.malicious,
    suspicious: stats.suspicious,
    harmless: stats.harmless,
    undetected: stats.undetected,
    total: stats.malicious + stats.suspicious + stats.harmless + stats.undetected,
    scanDate: new Date(fileData.attributes.last_analysis_date * 1000).toISOString(),
    permalink: `https://www.virustotal.com/gui/file/${fileData.id}`,
    ...(engines ? { engines } : {}),
  };
}

// results (id -> tam kayıt, appUrl/appVersion dahil) alır:
//  - INTERNAL_CACHE_FILE'a olduğu gibi (tam) yazar — bir sonraki çalıştırmada
//    karşılaştırma için appUrl/appVersion burada saklı kalmaya devam eder.
//  - OUTPUT_FILE'a ise appUrl ve appVersion ÇIKARILMIŞ halini yazar — bu dosya
//    public repoya push edildiği için gerçek APK linkleri asla buraya gitmez.
function writeOutputs(results) {
  fs.writeFileSync(INTERNAL_CACHE_FILE, JSON.stringify(results, null, 2));
  const publicResults = {};
  for (const [id, r] of Object.entries(results)) {
    const { appUrl, appVersion, ...publicFields } = r;
    publicResults[id] = publicFields;
  }
  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(publicResults, null, 2));
}

async function main() {
  console.log('Uygulama listesi çekiliyor...');
  let apps;
  if (APPS_JSON_FILE) {
    apps = JSON.parse(fs.readFileSync(APPS_JSON_FILE, 'utf8'));
  } else {
    const appsRes = await fetch(APPS_JSON_URL);
    apps = await appsRes.json();
  }

  // LOG GİZLEME: gerçek APK indirme linkleri (ve hata mesajlarında geçebilecek
  // halleri) GitHub Actions loglarında görünmesin diye ::add-mask:: ile maskele.
  for (const a of apps) {
    if (a && typeof a.url === 'string' && a.url.length > 8) {
      console.log('::add-mask::' + a.url);
    }
  }

  if (TEST_LIMIT) {
    apps = apps.slice(0, TEST_LIMIT);
    console.log(`TEST MODU: sadece ilk ${TEST_LIMIT} uygulama taranacak.`);
  }

  // Karşılaştırma/cache kaynağı artık INTERNAL_CACHE_FILE — appUrl/appVersion
  // içeren tam kayıtlar burada tutulur, OUTPUT_FILE (public) değil. Eski bir
  // kurulumdan (bu düzeltmeden önce) kalma OUTPUT_FILE varsa ve INTERNAL_CACHE_FILE
  // henüz yoksa, tek seferlik göç olarak OUTPUT_FILE'dan okunur — böylece appUrl
  // eşleşmesi sıfırdan başlamaz ve tüm modlar gereksiz yere yeniden taranmaz.
  const results = {};
  let existing;
  if (fs.existsSync(INTERNAL_CACHE_FILE)) {
    existing = JSON.parse(fs.readFileSync(INTERNAL_CACHE_FILE, 'utf8'));
  } else if (fs.existsSync(OUTPUT_FILE)) {
    console.log(`ℹ️ ${INTERNAL_CACHE_FILE} bulunamadı, tek seferlik göç için ${OUTPUT_FILE} okunuyor.`);
    existing = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf8'));
  } else {
    existing = {};
  }

  for (const app of apps) {
    // DÜZELTME: "aynı uygulama, daha önce taranmış" kararı artık ÖNCE
    // id + version eşleşmesine bakıyor (dosya hiç indirilmeden). Önceki
    // sürüm sadece id+url'e bakıyordu — url her deploy'da (CDN linki
    // rotasyonu, mirror değişimi vb.) değişebildiğinden, içerik/versiyon
    // aslında aynı olsa bile APK her seferinde gereksiz yere yeniden
    // indirilip taranıyordu (2-3 dakikaya varan build süresi buradan
    // geliyordu). version alanı değişmediyse indirmeye hiç gerek yok.
    const prev = existing[app.id];
    const prevVersion = prev && prev.appVersion;
    const versionUnchanged = prev && prev.scanDate && prevVersion && prevVersion === (app.version || '');
    if (versionUnchanged && prev.appUrl === app.url) {
      console.log(`[atlanıyor] ${app.name} bu sürüm zaten taranmış (${prev.scanDate})`);
      results[app.id] = prev;
      continue;
    }
    if (versionUnchanged && prev.appUrl !== app.url) {
      // Versiyon aynı ama link değişmiş (CDN/mirror rotasyonu) — dosyayı
      // indirip hash'i doğrulamamız gerekiyor, ama VT'ye tekrar YÜKLEMEMİZ
      // gerekmiyor: hash daha önceki taramayla eşleşirse aşağıdaki
      // "prev.hash === hash" kısayolu zaten devreye girip yüklemeyi atlar.
      console.log(`[kontrol ediliyor] ${app.name}: versiyon aynı (${app.version}) ama link değişmiş, hash doğrulanacak.`);
    } else if (prev && prev.scanDate && prev.appUrl && prev.appUrl !== app.url) {
      console.log(`[yeniden taranıyor] ${app.name}: url değişmiş (yeni sürüm), önceki tarama geçersiz.`);
    }

    // TÜM anahtarlar kota/rate-limit yüzünden tükendiyse: bu ve kalan tüm
    // uygulamaları taramaya ÇALIŞMADAN atlıyoruz (build'i kilitlemek yerine).
    // Zaten var olan bir sonuç varsa onu koruyoruz, yoksa "atlandı" olarak işaretliyoruz —
    // her iki durumda da bir sonraki build'de (kota yenilendiğinde) otomatik yeniden denenir.
    if (allVtKeysExhausted) {
      console.log(`[atlanıyor] ${app.name}: tüm VT anahtarları tükendi, bir sonraki build'de tekrar denenecek.`);
      if (prev) results[app.id] = prev;
      continue;
    }

    try {
      console.log(`[${app.name}] indiriliyor...`);
      const buffer = await downloadFile(app.url);
      const hash = sha256(buffer);
      console.log(`  sha256: ${hash}`);

      // Aynı id için önceki taramadaki hash ile şimdi indirilen dosyanın hash'i
      // aynıysa (url değişmiş ama içerik aynıysa, ör. CDN linki değişmiş) tekrar
      // VT'ye yüklemeye gerek yok — doğrudan önceki sonucu (url'i güncelleyerek) kullan.
      if (prev && prev.hash === hash) {
        console.log('  İçerik önceki taramayla aynı (hash eşleşti), yeniden yükleme atlandı.');
        results[app.id] = { ...prev, appUrl: app.url };
        writeOutputs(results);
        // [fix: "tarama çok uzun sürüyor"] Hash eşleştiği için VT'ye hiçbir
        // istek gitmedi (ne upload ne rapor sorgusu) — rate-limit'e karşı
        // beklemeye hiç gerek yok, doğrudan bir sonraki uygulamaya geç.
        continue;
      }

      let report = await checkExistingReport(hash);
      let didUpload = false;
      if (report) {
        console.log('  VT\'de mevcut rapor bulundu, yükleme atlandı.');
        report.permalink = `https://www.virustotal.com/gui/file/${hash}`;
      } else {
        console.log('  VT\'de kayıt yok, yükleniyor ve taranıyor...');
        report = await uploadAndScan(buffer, `${app.name}.apk`);
        report.permalink = `https://www.virustotal.com/gui/file/${hash}`;
        didUpload = true;
      }

      results[app.id] = {
        ...report,
        hash,
        appUrl: app.url,
        appVersion: app.version || '',
        verdict: report.malicious > 0 ? 'malicious'
          : report.suspicious > 0 ? 'suspicious'
          : 'clean',
      };

      writeOutputs(results);
      console.log(`  ✅ Sonuç: ${results[app.id].verdict} (${report.malicious}/${report.total} motor işaretledi)`);

      // [fix: "tarama çok uzun sürüyor, hash aynıysa/rapor zaten varsa bile
      // bekletiyor"] Ücretsiz VT anahtarının dakikada-4-istek limiti sadece
      // GERÇEK bir dosya yükleme+analiz isteği (uploadAndScan) için anlamlı —
      // checkExistingReport tek başlı hafif bir GET sorgusu ve dakikalık
      // limite göre çok daha yüksek bir kotaya (günde 500) tabi. Rapor VT'de
      // zaten hazır bulunduğunda (didUpload=false) 16sn'lik bekleme atlanıp
      // doğrudan bir sonraki uygulamaya geçilir.
      if (didUpload) {
        console.log(`  ${DELAY_MS / 1000}sn bekleniyor (rate limit)...`);
        await sleep(DELAY_MS);
      }
    } catch (err) {
      console.error(`  ❌ Hata (${app.name}): ${err.message}`);
      results[app.id] = { error: err.message, scanDate: new Date().toISOString(), appUrl: app.url };
      writeOutputs(results);
    }
  }

  console.log(`\nTamamlandı. Sonuçlar ${OUTPUT_FILE} dosyasına yazıldı.`);
  if (allVtKeysExhausted) {
    console.log('⚠️ Tüm VT anahtarları kota/rate-limit yüzünden tükendi — taranamayan modlar bir sonraki build\'de tekrar denenecek.');
  }

  if (WRITE_BACK_TO) {
    // Her uygulamaya kendi tarama sonucunu 'vtVerdict' alanı olarak işleyip
    // hedef dosyaya geri yazıyoruz. Böylece client (Umitm0dstore.html) apps
    // listesini çekince her modun yanında güncel VT sonucunu da görebilir.
    const merged = apps.map(app => {
      const r = results[app.id];
      if (!r) return app;
      const { vtVerdict, ...rest } = app; // eski vtVerdict varsa üzerine yazılacak
      return {
        ...rest,
        vtVerdict: r.error
          ? { error: r.error, scanDate: r.scanDate }
          : {
              verdict: r.verdict,
              malicious: r.malicious,
              suspicious: r.suspicious,
              total: r.total,
              scanDate: r.scanDate,
              permalink: r.permalink,
              ...(r.engines ? { engines: r.engines } : {}),
            },
      };
    });
    fs.writeFileSync(WRITE_BACK_TO, JSON.stringify(merged, null, 2));
    console.log(`✅ vtVerdict alanları ${WRITE_BACK_TO} içine işlendi.`);
  } else {
    console.log(`Bu dosya (${OUTPUT_FILE}), Umitm0dstore.html içindeki fetchAndMergeVtResults()`);
    console.log('tarafından beklenen adrese (public Alakart reposu, main dalı, kök dizin)');
    console.log('push edilecek — deploy-pages.yml içindeki bir sonraki adım bunu yapıyor.');
  }
}

main().catch((err) => {
  console.error('Beklenmeyen hata:', err);
  process.exit(1);
});
