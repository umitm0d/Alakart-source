/* ===== KBEM YaHU - Canvas Tabanlı Görsel Kart Oluşturucu ===== */
/* Arka Plan: images/Gorsel_arkaplan.jpeg (1034 x 1520 px, İslami Kemer, Hat ve Cami Silüeti) */

let _cardBgImageCache = null;

function loadCardBgImage(callback) {
  if (_cardBgImageCache && _cardBgImageCache.complete && _cardBgImageCache.naturalWidth > 0) {
    callback(_cardBgImageCache);
    return;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = function() {
    _cardBgImageCache = img;
    callback(img);
  };
  img.onerror = function() {
    console.warn("Gorsel_arkaplan.jpeg yuklenemedi, yedek cizim kullanilacak.");
    callback(null);
  };
  img.src = 'images/Gorsel_arkaplan.jpeg';
}

function wrapCanvasTextLines(ctx, text, maxWidth) {
  if (!text) return [];
  const lines = [];
  const words = String(text).replace(/[\r\n]+/g, ' ').split(/\s+/).filter(Boolean);
  let line = '';
  for (let n = 0; n < words.length; n++) {
    const testLine = line ? (line + ' ' + words[n]) : words[n];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      lines.push(line);
      line = words[n];
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function shareCardAsImage(title, text, source) {
  // Eğer imza belirtilmemişse ve Cuma ekranındaysak kayıtlı imzayı al
  let finalSource = (source && String(source).trim()) ? String(source).trim() : '';
  if (!finalSource && typeof getCumaSenderName === 'function') {
    finalSource = getCumaSenderName();
  }

  loadCardBgImage(function(bgImg) {
    const canvas = document.createElement('canvas');
    canvas.width = 1034;
    canvas.height = 1520;
    const ctx = canvas.getContext('2d');

    if (bgImg) {
      // 1. Orijinal İslami Arka Plan (Kemer + Cami)
      ctx.drawImage(bgImg, 0, 0, 1034, 1520);
    } else {
      // Yedek Parşömen Çizimi
      const grad = ctx.createLinearGradient(0, 0, 1034, 1520);
      grad.addColorStop(0, '#fffdf7');
      grad.addColorStop(0.7, '#f7efdd');
      grad.addColorStop(1, '#f4ead4');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1034, 1520);

      ctx.strokeStyle = '#0d6b59';
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, 962, 1448);

      ctx.strokeStyle = '#c59a3e';
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 48, 938, 1424);
    }

    ctx.textAlign = 'center';

    // 2. Başlık (Kemerin hemen altındaki orta alan: Y=430)
    ctx.fillStyle = '#0d6655';
    ctx.font = 'bold 34px Georgia, "Times New Roman", serif';
    const cardTitle = (title || 'CUMA & KANDİL TEBRİĞİ').toUpperCase();
    ctx.fillText(cardTitle, 517, 430);

    // 3. Altın Ayırıcı Çizgi & Baklava Süsü
    ctx.strokeStyle = 'rgba(197, 154, 62, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(330, 460);
    ctx.lineTo(704, 460);
    ctx.stroke();

    ctx.fillStyle = '#c59a3e';
    ctx.save();
    ctx.translate(517, 460);
    ctx.rotate(45 * Math.PI / 180);
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();

    // 4. Ana Metin (Parşömen Boşluğu: Y=490 - Y=1060)
    ctx.fillStyle = '#1a2522';
    ctx.font = 'italic 36px Georgia, "Palatino Linotype", "Times New Roman", serif';

    const cleanText = (text || '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
    const maxWidth = 780;
    const lines = wrapCanvasTextLines(ctx, cleanText, maxWidth);
    
    // Satır sayısına göre dinamik font & satır aralığı
    let lineHeight = 54;
    if (lines.length > 8) {
      ctx.font = 'italic 30px Georgia, "Palatino Linotype", serif';
      lineHeight = 44;
    } else if (lines.length > 5) {
      ctx.font = 'italic 34px Georgia, "Palatino Linotype", serif';
      lineHeight = 50;
    }

    const totalTextHeight = lines.length * lineHeight;
    // Y=750 merkezli dikey hizalama
    let startY = 740 - (totalTextHeight / 2);
    if (startY < 510) startY = 510;

    for (let i = 0; i < lines.length; i++) {
      const prefix = (i === 0) ? '“' : '';
      const suffix = (i === lines.length - 1) ? '”' : '';
      ctx.fillText(prefix + lines[i].trim() + suffix, 517, startY + (i * lineHeight));
    }

    // 5. Kişisel İmza / Kaynak (Metnin hemen altına)
    if (finalSource) {
      const displaySig = finalSource.startsWith('—') ? finalSource : ('— ' + finalSource);
      ctx.fillStyle = '#b8860b'; // Zengin Kehribar / Altın Sarısı
      ctx.font = 'bold 30px Georgia, "Inter", sans-serif';
      ctx.fillText(displaySig, 517, startY + totalTextHeight + 46);
    }

    // Canvas'ı PNG çıktısına dönüştür
    const dataUrl = canvas.toDataURL('image/png');
    deliverCardImage(dataUrl, title || 'Cuma_Mesaji');
  });
}

/* Dua Köşesi İçin Görsel Oluşturucu (Yeni Arka Plan Uyarlamalı) */
function shareDuaCardAsImage(dua) {
  if (!dua) return;
  const fullText = (dua.arabic_text ? dua.arabic_text + '\n\n' : '') + (dua.meaning_text || '');
  shareCardAsImage(dua.title || 'Dua Köşesi', fullText, dua.explanation_text || '');
}

function deliverCardImage(dataUrl, title) {
  const safeName = (title || 'kart').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const bridge = (typeof window.AndroidWidget !== 'undefined' && window.AndroidWidget) ? window.AndroidWidget :
                 (typeof window.Android !== 'undefined' && window.Android) ? window.Android : null;

  if (bridge && typeof bridge.shareImage === 'function') {
    try {
      bridge.shareImage(dataUrl, safeName + '.png');
      return;
    } catch(e1) {
      try {
        bridge.shareImage(dataUrl, title || 'KBEM YaHU', title || 'Paylaşım Kartı');
        return;
      } catch(e2) {
        console.warn('Native shareImage failed, falling back:', e2);
      }
    }
  }

  fallbackShare(dataUrl, title);
}

function fallbackShare(dataUrl, title) {
  const safeName = (title || 'kart').replace(/[^a-zA-Z0-9_-]+/g, '_');
  if (navigator.share && navigator.canShare) {
    fetch(dataUrl)
      .then(res => res.blob())
      .then(blob => {
        const file = new File([blob], safeName + '.png', { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          navigator.share({
            files: [file],
            title: title || 'Paylaşım Kartı',
            text: 'KBEM YaHU'
          }).catch(() => downloadImageFallback(dataUrl, title));
        } else {
          downloadImageFallback(dataUrl, title);
        }
      })
      .catch(() => downloadImageFallback(dataUrl, title));
  } else {
    downloadImageFallback(dataUrl, title);
  }
}

function downloadImageFallback(dataUrl, title) {
  const safeName = (title || 'kart').replace(/[^a-zA-Z0-9_-]+/g, '_');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = safeName + '.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (typeof showToast === 'function') showToast('Görsel kart indirildi 📥');
}

// Sayfa yüklendiğinde arka plan görselini önbelleğe al
document.addEventListener("DOMContentLoaded", () => {
  loadCardBgImage(() => {});
});
