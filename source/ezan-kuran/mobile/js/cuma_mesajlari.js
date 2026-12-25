/* ===== KBEM YaHU - Cuma & Kandil Tebrik Mesajları Modülü ===== */

let DEFAULT_CUMA_MESSAGES = [
  {
    category: "cuma",
    title: "Nurlu Cuma Mesajı",
    text: "Ey Rabbimiz! Göğsümüzü genişlet, işimizi kolaylaştır. Kalplerimize huzur, evlerimize bereket, hastalarımıza şifa nasip eyle. Hayırlı Cumalar 🤲"
  },
  {
    category: "cuma",
    title: "Ayetli Cuma Mesajı",
    text: "Şüphesiz Allah ve melekleri Peygamber'e salât ederler. Ey iman edenler! Siz de ona salât edin ve içtenlikle selam verin. (Ahzâb, 56). Cumanız mübarek olsun."
  },
  {
    category: "cuma",
    title: "Dualı Cuma Mesajı",
    text: "Allah'ım! Bizi dünyada ve ahirette rızana eren, sevdikleriyle cennette buluşan kullarından eyle. Cuma geceniz ve gününüz mübarek olsun."
  },
  {
    category: "cuma",
    title: "Samimi Cuma Mesajı",
    text: "Gününüz aydın, kalbiniz nurlu, rızkınız bol, amelleriniz makbul olsun. Hayırlı, bereketli ve huzurlu Cuma'lar dilerim."
  },
  {
    category: "kandil",
    title: "Regaip Kandili Mesajı",
    text: "Rabbimizin rahmet kapılarını sonuna kadar açtığı üç ayların müjdecisi Regaip Kandilinizi tebrik eder, hayırlara vesile olmasını dilerim 🌙"
  },
  {
    category: "kandil",
    title: "Mirac Kandili Mesajı",
    text: "Peygamber Efendimiz'in (s.a.v.) ilahi huzura yükseldiği bu mübarek Mirac gecesinde dualarınız kabul, kandiliniz mübarek olsun."
  },
  {
    category: "kandil",
    title: "Berat Kandili Mesajı",
    text: "Günahların af olunduğu, kaderimizin tecelli ettiği Berat gecesinde dualarımız ümmet-i Muhammed'in huzuruna vesile olsun. Hayırlı Kandiller."
  },
  {
    category: "kandil",
    title: "Kadir Gecesi Mesajı",
    text: "\"Bin aydan daha hayırlı\" olan Kadir Geceniz mübarek olsun. Rabbim Kur'an nurlarıyla kalplerimizi aydınlatsın 📖"
  },
  {
    category: "kandil",
    title: "Mevlid Kandili Mesajı",
    text: "Alemlere rahmet olarak gönderilen Sevgili Peygamberimiz Hz. Muhammed'in (s.a.v.) dünyayı şereflendirdiği Mevlid Kandiliniz kutlu olsun."
  },
  {
    category: "kisa",
    title: "Kısa & Öz Cuma Mesajı",
    text: "Rabbim kalbinize huzur, ömrünüze bereket versin. Cumanız mübarek olsun 🌸"
  },
  {
    category: "kisa",
    title: "Kısa Dua Mesajı",
    text: "Dualarda buluşmak ümidiyle... Hayırlı Nurlu Cuma'lar 🤲"
  }
];

let activeCumaCategory = "tumu";
let cumaSearchQuery = "";
let cumaMessagesList = DEFAULT_CUMA_MESSAGES;
let currentFilteredCumaMessages = [];

function escapeCumaHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getActiveCumaMessages() {
  if (window.KBEM_MANAGED_CONTENT && window.KBEM_MANAGED_CONTENT.data && Array.isArray(window.KBEM_MANAGED_CONTENT.data.cuma_mesajlari) && window.KBEM_MANAGED_CONTENT.data.cuma_mesajlari.length > 0) {
    return window.KBEM_MANAGED_CONTENT.data.cuma_mesajlari.map(item => ({
      category: item.arabic_text || item.category || 'cuma',
      title: item.title || 'Cuma & Kandil Tebriği',
      text: item.meaning_text || item.text || ''
    }));
  }
  return DEFAULT_CUMA_MESSAGES;
}

function renderCumaMessages() {
  const container = document.getElementById("cumaMessagesList");
  if (!container) return;

  cumaMessagesList = getActiveCumaMessages();

  const filtered = cumaMessagesList.filter(m => {
    const matchCat = (activeCumaCategory === "tumu" || m.category === activeCumaCategory);
    const matchSearch = !cumaSearchQuery || m.text.toLowerCase().includes(cumaSearchQuery.toLowerCase()) || m.title.toLowerCase().includes(cumaSearchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  currentFilteredCumaMessages = filtered;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state"><div class="es-icon">🔍</div><h4>Mesaj Bulunamadı</h4><p>Arama kriterlerinize uygun tebrik mesajı bulunamadı.</p></div>`;
    return;
  }

  container.innerHTML = filtered.map((m, idx) => `
    <div class="cuma-card">
      <div class="cuma-card-title">${escapeCumaHtml(m.title)}</div>
      <div class="cuma-card-text">"${escapeCumaHtml(m.text)}"</div>
      <div class="cuma-card-actions">
        <button class="cuma-btn-copy" onclick="copyCumaMessageByIndex(${idx})">
          <span>📋</span> Metin Kopyala
        </button>
        <button class="cuma-btn-share" onclick="shareCumaWhatsAppByIndex(${idx})">
          <span>💬</span> Metin Paylaş
        </button>
        <button class="cuma-btn-card" onclick="shareCumaCardImageByIndex(${idx})">
          <span>🎨</span> Görsel Kart Yap
        </button>
      </div>
    </div>
  `).join('');
}

function filterCumaCategory(cat, btnEl) {
  activeCumaCategory = cat;
  document.querySelectorAll(".cuma-tab-btn").forEach(b => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  renderCumaMessages();
}

function searchCumaMessages(query) {
  cumaSearchQuery = query;
  renderCumaMessages();
}

function getCumaSenderName() {
  try {
    return localStorage.getItem("cuma_sender_signature") || "";
  } catch (_) {
    return "";
  }
}

function saveCumaSenderName(val) {
  try {
    localStorage.setItem("cuma_sender_signature", val ? val.trim() : "");
  } catch (_) {}
}

function initCumaSenderInput() {
  try {
    const input = document.getElementById("cumaSenderSignature");
    if (input) {
      input.value = getCumaSenderName();
    }
  } catch (_) {}
}

function formatCumaTextWithSignature(text) {
  const sig = getCumaSenderName();
  if (sig) {
    return `${text}\n\n— ${sig}`;
  }
  return text;
}

function copyCumaMessageByIndex(idx) {
  const item = currentFilteredCumaMessages[idx];
  if (!item) return;
  copyCumaMessageText(formatCumaTextWithSignature(item.text));
}

function shareCumaWhatsAppByIndex(idx) {
  const item = currentFilteredCumaMessages[idx];
  if (!item) return;
  shareCumaWhatsAppText(formatCumaTextWithSignature(item.text));
}

function shareCumaCardImageByIndex(idx) {
  const item = currentFilteredCumaMessages[idx];
  if (!item) return;
  const sig = getCumaSenderName();
  shareCumaCardImageText(item.title, item.text, sig ? `— ${sig}` : "");
}

function copyCumaMessageText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      if (typeof showToast === "function") showToast("Mesaj metni kopyalandı 📋");
      else alert("Mesaj metni kopyalandı 📋");
    }).catch(() => {
      fallbackCumaCopy(text);
    });
  } else {
    fallbackCumaCopy(text);
  }
}

function fallbackCumaCopy(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    if (typeof showToast === "function") showToast("Mesaj metni kopyalandı 📋");
    else alert("Mesaj metni kopyalandı 📋");
  } catch (_) {
    alert("Kopyalandı:\n" + text);
  }
}

function shareCumaWhatsAppText(text) {
  if (navigator.share) {
    navigator.share({ text: text }).catch(() => {
      const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank");
    });
  } else {
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  }
}

function shareCumaCardImageText(title, text, source) {
  if (typeof shareCardAsImage === "function") {
    shareCardAsImage(title, text, source || "");
  } else {
    alert("Görsel kart oluşturma desteklenmiyor.");
  }
}

function copyCumaMessage(encodedText) {
  copyCumaMessageText(decodeURIComponent(encodedText));
}

function shareCumaWhatsApp(encodedText) {
  shareCumaWhatsAppText(decodeURIComponent(encodedText));
}

function shareCumaCardImage(encodedTitle, encodedText) {
  shareCumaCardImageText(decodeURIComponent(encodedTitle), decodeURIComponent(encodedText));
}

window.addEventListener('kbem-managed-content-ready', () => {
  renderCumaMessages();
  initCumaSenderInput();
});

document.addEventListener("DOMContentLoaded", () => {
  renderCumaMessages();
  initCumaSenderInput();
});
