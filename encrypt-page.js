#!/usr/bin/env node
/**
 * ÜmitTV sayfa şifreleyici (build sonrası, Pages'e gitmeden ÖNCE çalışır).
 *   node encrypt-page.js dist/Umitm0dTam1Ka.html dist/Umitm0dTam1Ka.dat
 *
 * Ortam: PAGE_MASTER_KEY = 64 hex karakter (32 bayt) — GitHub secret + Worker secret'ı AYNI olmalı.
 *
 * Biçim:  "UTV1"(4) | buildId(16) | iv(12) | AES-256-GCM( gzip(html) ) + tag(16)
 * Anahtar: HMAC-SHA256(MASTER, "utv-page|" + buildIdHex)  → her build'de farklı anahtar.
 * Master anahtar ve türetilmiş anahtar Pages'e / APK'ya GİRMEZ; sadece Worker türetir.
 */
const fs = require('fs');
const zlib = require('zlib');
const crypto = require('crypto');

const [, , inPath, outPath] = process.argv;
if (!inPath || !outPath) { console.error('Kullanım: node encrypt-page.js <giriş.html> <çıkış.dat>'); process.exit(1); }
const master = (process.env.PAGE_MASTER_KEY || '').trim();
if (!/^[0-9a-fA-F]{64}$/.test(master)) {
  console.error('HATA: PAGE_MASTER_KEY secret\'ı 64 hex karakter olmalı (örn: openssl rand -hex 32).');
  process.exit(1);
}

const html = fs.readFileSync(inPath);
const buildId = crypto.randomBytes(16);
const key = crypto.createHmac('sha256', Buffer.from(master, 'hex'))
  .update('utv-page|' + buildId.toString('hex')).digest();
const iv = crypto.randomBytes(12);
const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
const ct = Buffer.concat([cipher.update(zlib.gzipSync(html, { level: 9 })), cipher.final()]);
const tag = cipher.getAuthTag();
fs.writeFileSync(outPath, Buffer.concat([Buffer.from('UTV1'), buildId, iv, ct, tag]));
console.log(`✅ ${inPath} (${html.length} B) → ${outPath} (şifreli, buildId=${buildId.toString('hex').slice(0, 8)}…)`);
