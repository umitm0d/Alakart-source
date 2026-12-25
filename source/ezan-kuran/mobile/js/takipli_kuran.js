// Takipli Kuran-ı Kerim JS

// Sure Listesi (Türkçe)
const surahList = [
    {id: 1, ar: "الفاتحة", tr: "Fâtiha"}, {id: 2, ar: "البقرة", tr: "Bakara"}, {id: 3, ar: "آل عمران", tr: "Âl-i İmrân"},
    {id: 4, ar: "النساء", tr: "Nisâ"}, {id: 5, ar: "المائدة", tr: "Mâide"}, {id: 6, ar: "الأنعام", tr: "En'âm"},
    {id: 7, ar: "الأعراف", tr: "A'râf"}, {id: 8, ar: "الأنفال", tr: "Enfâl"}, {id: 9, ar: "التوبة", tr: "Tevbe"},
    {id: 10, ar: "يونس", tr: "Yûnus"}, {id: 11, ar: "هود", tr: "Hûd"}, {id: 12, ar: "يوسف", tr: "Yûsuf"},
    {id: 13, ar: "الرعد", tr: "Ra'd"}, {id: 14, ar: "ابراهيم", tr: "İbrâhîm"}, {id: 15, ar: "الحجر", tr: "Hicr"},
    {id: 16, ar: "النحل", tr: "Nahl"}, {id: 17, ar: "الإسراء", tr: "İsrâ"}, {id: 18, ar: "الكهف", tr: "Kehf"},
    {id: 19, ar: "مريم", tr: "Meryem"}, {id: 20, ar: "طه", tr: "Tâhâ"}, {id: 21, ar: "الأنبياء", tr: "Enbiyâ"},
    {id: 22, ar: "الحج", tr: "Hac"}, {id: 23, ar: "المؤمنون", tr: "Mü'minûn"}, {id: 24, ar: "النور", tr: "Nûr"},
    {id: 25, ar: "الفرقان", tr: "Furkân"}, {id: 26, ar: "الشعراء", tr: "Şuarâ"}, {id: 27, ar: "النمل", tr: "Neml"},
    {id: 28, ar: "القصص", tr: "Kasas"}, {id: 29, ar: "العنكبوت", tr: "Ankebût"}, {id: 30, ar: "الروم", tr: "Rûm"},
    {id: 31, ar: "لقمان", tr: "Lokmân"}, {id: 32, ar: "السجدة", tr: "Secde"}, {id: 33, ar: "الأحزاب", tr: "Ahzâb"},
    {id: 34, ar: "سبأ", tr: "Sebe'"}, {id: 35, ar: "فاطر", tr: "Fâtır"}, {id: 36, ar: "يس", tr: "Yâsîn"},
    {id: 37, ar: "الصافات", tr: "Sâffât"}, {id: 38, ar: "ص", tr: "Sâd"}, {id: 39, ar: "الزمر", tr: "Zümer"},
    {id: 40, ar: "غافر", tr: "Mü'min (Gâfir)"}, {id: 41, ar: "فصلت", tr: "Fussilet"}, {id: 42, ar: "الشورى", tr: "Şûrâ"},
    {id: 43, ar: "الزخرف", tr: "Zuhruf"}, {id: 44, ar: "الدخان", tr: "Duhân"}, {id: 45, ar: "الجاثية", tr: "Câsiye"},
    {id: 46, ar: "الأحقاف", tr: "Ahkâf"}, {id: 47, ar: "محمد", tr: "Muhammed"}, {id: 48, ar: "الفتح", tr: "Fetih"},
    {id: 49, ar: "الحجرات", tr: "Hucurât"}, {id: 50, ar: "ق", tr: "Kâf"}, {id: 51, ar: "الذاريات", tr: "Zâriyât"},
    {id: 52, ar: "الطور", tr: "Tûr"}, {id: 53, ar: "النجم", tr: "Necm"}, {id: 54, ar: "القمر", tr: "Kamer"},
    {id: 55, ar: "الرحمن", tr: "Rahmân"}, {id: 56, ar: "الواقعة", tr: "Vâkıa"}, {id: 57, ar: "الحديد", tr: "Hadîd"},
    {id: 58, ar: "المجادلة", tr: "Mücâdele"}, {id: 59, ar: "الحشر", tr: "Haşr"}, {id: 60, ar: "الممتحنة", tr: "Mümtehine"},
    {id: 61, ar: "الصف", tr: "Saff"}, {id: 62, ar: "الجمعة", tr: "Cuma"}, {id: 63, ar: "المنافقون", tr: "Münâfikûn"},
    {id: 64, ar: "التغابن", tr: "Tegâbün"}, {id: 65, ar: "الطلاق", tr: "Talâk"}, {id: 66, ar: "التحريم", tr: "Tahrîm"},
    {id: 67, ar: "الملك", tr: "Mülk"}, {id: 68, ar: "القلم", tr: "Kalem"}, {id: 69, ar: "الحاقة", tr: "Hâkka"},
    {id: 70, ar: "المعارج", tr: "Meâric"}, {id: 71, ar: "نوح", tr: "Nûh"}, {id: 72, ar: "الجن", tr: "Cin"},
    {id: 73, ar: "المزمل", tr: "Müzzemmil"}, {id: 74, ar: "المدثر", tr: "Müddessir"}, {id: 75, ar: "القيامة", tr: "Kıyâmet"},
    {id: 76, ar: "الانسان", tr: "İnsân"}, {id: 77, ar: "المرسلات", tr: "Mürselât"}, {id: 78, ar: "النبأ", tr: "Nebe'"},
    {id: 79, ar: "النازعات", tr: "Nâziât"}, {id: 80, ar: "عبس", tr: "Abese"}, {id: 81, ar: "التكوير", tr: "Tekvîr"},
    {id: 82, ar: "الإنفطار", tr: "İnfitâr"}, {id: 83, ar: "المطففين", tr: "Mutaffifîn"}, {id: 84, ar: "الانشقاق", tr: "İnşikâk"},
    {id: 85, ar: "البروج", tr: "Bürûc"}, {id: 86, ar: "الطارق", tr: "Târık"}, {id: 87, ar: "الأعلى", tr: "A'lâ"},
    {id: 88, ar: "الغاشية", tr: "Gâşiye"}, {id: 89, ar: "الفجر", tr: "Fecr"}, {id: 90, ar: "البلد", tr: "Beled"},
    {id: 91, ar: "الشمس", tr: "Şems"}, {id: 92, ar: "الليل", tr: "Leyl"}, {id: 93, ar: "الضحى", tr: "Duhâ"},
    {id: 94, ar: "الشرح", tr: "İnşirâh"}, {id: 95, ar: "التين", tr: "Tîn"}, {id: 96, ar: "العلق", tr: "Alak"},
    {id: 97, ar: "القدر", tr: "Kadir"}, {id: 98, ar: "البينة", tr: "Beyyine"}, {id: 99, ar: "الزلزلة", tr: "Zilzâl"},
    {id: 100, ar: "العاديات", tr: "Âdiyât"}, {id: 101, ar: "القارعة", tr: "Kâria"}, {id: 102, ar: "التكاثر", tr: "Tekâsür"},
    {id: 103, ar: "العصر", tr: "Asr"}, {id: 104, ar: "الهمزة", tr: "Hümeze"}, {id: 105, ar: "الفيل", tr: "Fîl"},
    {id: 106, ar: "قريش", tr: "Kureyş"}, {id: 107, ar: "الماعون", tr: "Mâûn"}, {id: 108, ar: "الكوثر", tr: "Kevser"},
    {id: 109, ar: "الكافرون", tr: "Kâfirûn"}, {id: 110, ar: "النصر", tr: "Nasr"}, {id: 111, ar: "المسد", tr: "Tebbet (Mesed)"},
    {id: 112, ar: "الإخلاص", tr: "İhlâs"}, {id: 113, ar: "الفلق", tr: "Felak"}, {id: 114, ar: "الناس", tr: "Nâs"}
];

let currentMode = 'mushaf';
let currentAudio = null;
let activeAyah = null;
let currentVerses = [];
let currentSurahInfo = null;
let currentAudioSurahId = null;

// Başlangıç Yüklemesi
document.addEventListener("DOMContentLoaded", () => {
    renderSurahList(surahList);
});

// Arama Filtresi
function filterSurahs() {
    const q = document.getElementById("surahSearch").value.toLowerCase();
    const filtered = surahList.filter(s => 
        s.tr.toLowerCase().includes(q) || 
        s.id.toString().includes(q)
    );
    renderSurahList(filtered);
}

// Sure Listesini Ekrana Bas
function renderSurahList(list) {
    const container = document.getElementById("quranIndex");
    container.innerHTML = "";
    list.forEach(s => {
        const div = document.createElement("div");
        div.className = "surah-item";
        div.onclick = () => openSurah(s.id, s.tr);
        div.innerHTML = `
            <div class="surah-number">${s.id}</div>
            <div class="surah-details">
                <div class="surah-tr-name">${s.tr} Suresi</div>
                <div class="surah-info">Kur'an-ı Kerim ${s.id}. Sure</div>
            </div>
            <div class="surah-ar-name">${s.ar}</div>
        `;
        container.appendChild(div);
    });
}

// Okuma Modu Değiştirme
function setReadingMode(mode) {
    currentMode = mode;
    document.getElementById("btnMushafMode").classList.remove("active");
    document.getElementById("btnMealMode").classList.remove("active");
    
    if(mode === 'mushaf') {
        document.getElementById("btnMushafMode").classList.add("active");
        document.getElementById("versesContainer").className = "mushaf-mode";
    } else {
        document.getElementById("btnMealMode").classList.add("active");
        document.getElementById("versesContainer").className = "meal-mode";
    }
    
    // Eğer halihazırda okunuyorsa yeniden renderla
    if(currentVerses.length > 0) {
        renderVerses();
    }
}

// Sureyi Getir (AlQuran Cloud API)
async function openSurah(id, trName) {
    if (currentAudio) { currentAudio.onended = null; currentAudio.onerror = null; currentAudio.pause(); currentAudio = null; }
    currentAudioSurahId = id;
    document.getElementById("quranIndex").style.display = "none";
    document.querySelector(".surah-filter-container").style.display = "none";
    document.getElementById("readingContainer").style.display = "block";
    document.getElementById("readingTitle").innerText = trName + " Suresi";
    document.getElementById("versesContainer").innerHTML = "<div style='text-align:center; padding:50px;'><div class='spinner'>Yükleniyor...</div></div>";
    
    const reciter = document.getElementById("reciterSelect").value;
    const translation = document.getElementById("translationSelect").value;
    
    // 3'lü İstek: Arapça (Uthmani), Meal, Ses
    const url = `https://api.alquran.cloud/v1/surah/${id}/editions/quran-uthmani,${translation},${reciter}`;
    
    try {
        const response = await fetch(url);
        const data = await response.json();
        
        if(data.code === 200) {
            const arData = data.data[0].ayahs;
            const trData = data.data[1].ayahs;
            const audioData = data.data[2].ayahs;
            
            currentSurahInfo = { id: id, name: trName };
            currentVerses = [];
            
            for(let i=0; i<arData.length; i++) {
                currentVerses.push({
                    numberInSurah: arData[i].numberInSurah,
                    globalNumber: arData[i].number,
                    ar: arData[i].text,
                    tr: trData[i].text,
                    audio: audioData[i].audio
                });
            }
            
            renderVerses();
        } else {
            throw new Error(data.status || 'Ayet verisi alınamadı');
        }
    } catch(err) {
        Swal.fire("Hata", "Ayetler yüklenirken hata oluştu. İnternet bağlantınızı kontrol edin.", "error");
    }
}

function renderVerses() {
    const container = document.getElementById("versesContainer");
    container.innerHTML = "";
    
    // Besmele (Eğer 1. sure değilse ve 9. sure değilse genelde 1. ayetin içindedir veya ayrıca eklenir)
    // AlQuran Cloud zaten 1. ayetin başında besmeleyi getirir, Fatiha hariç.
    
    currentVerses.forEach(v => {
        const verseEl = document.createElement("div");
        verseEl.className = "verse-block";
        verseEl.id = `verse-${v.numberInSurah}`;
        verseEl.onclick = () => openAyahActionPanel(v);
        
        if(currentMode === 'mushaf') {
            // Mushaf Modu (Yanyana)
            verseEl.innerHTML = `
                 <span class="v-arabic">${v.ar}</span> <span class="verse-end">${convertToArabicNumber(v.numberInSurah)}</span>
            `;
        } else {
            // Meal Modu (Alt Alta)
            verseEl.innerHTML = `
                <div class="verse-end">${convertToArabicNumber(v.numberInSurah)}</div>
                <div class="v-arabic">${v.ar}</div>
                <div class="v-translation">${v.tr}</div>
            `;
        }
        
        container.appendChild(verseEl);
    });
}

function convertToArabicNumber(n) {
    const arabicNumbers = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
    return n.toString().split('').map(d => arabicNumbers[d]).join('');
}

// Ayet Paneli
function openAyahActionPanel(verse) {
    activeAyah = verse;
    document.getElementById("panelAyahTitle").innerText = `${currentSurahInfo ? currentSurahInfo.name : ''} Suresi, ${verse ? verse.numberInSurah : ''}. Ayet`;
    document.querySelector("#panelAyahPreview .arabic-preview").innerText = verse ? verse.ar : '';
    document.querySelector("#panelAyahPreview .meal-preview").innerText = verse ? verse.tr : '';
    
    document.getElementById("ayahActionPanel").classList.add("open");
    
    // Highlight efekti
    document.querySelectorAll(".verse-block").forEach(e => e.classList.remove("playing"));
    const vEl = document.getElementById(`verse-${verse ? verse.numberInSurah : ''}`);
    if (vEl) vEl.classList.add("playing");
}

function closeAyahPanel() {
    document.getElementById("ayahActionPanel").classList.remove("open");
    document.querySelectorAll(".verse-block").forEach(e => e.classList.remove("playing"));
}

// Ses Çalma
function playAyahAudio() {
    if (!activeAyah?.audio) return;
    if(currentAudio) {
        currentAudio.onended = null;
        currentAudio.onerror = null;
        currentAudio.pause();
    }
    currentAudioSurahId = currentSurahInfo?.id;
    playTrackedVerse(activeAyah.numberInSurah);
    
    Swal.fire({
        toast: true,
        position: 'bottom',
        icon: 'info',
        title: 'Ayet oynatılıyor...',
        showConfirmButton: false,
        timer: 2000
    });
}

function playTrackedVerse(numberInSurah) {
    if (currentAudioSurahId !== currentSurahInfo?.id) return;
    const index = currentVerses.findIndex(v => v.numberInSurah === numberInSurah);
    if (index < 0) return clearLiveAyah();
    const verse = currentVerses[index];
    document.querySelectorAll('.verse-block').forEach(e => e.classList.toggle('playing', e.id === `verse-${verse.numberInSurah}`));
    document.getElementById(`verse-${verse.numberInSurah}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    currentAudio = new Audio(verse.audio);
    currentAudio.onended = () => index + 1 < currentVerses.length ? playTrackedVerse(currentVerses[index + 1].numberInSurah) : clearLiveAyah();
    currentAudio.onerror = () => { clearLiveAyah(); Swal.fire('Hata', 'Tilavet dosyası yüklenemedi.', 'error'); };
    currentAudio.play().catch(() => { clearLiveAyah(); Swal.fire('Hata', 'Tilavet başlatılamadı. Bağlantınızı kontrol edin.', 'error'); });
}

function clearLiveAyah() {
    document.querySelectorAll('.verse-block.playing').forEach(e => e.classList.remove('playing'));
    if (currentAudio) { currentAudio.onended = null; currentAudio.onerror = null; currentAudio.pause(); }
    currentAudio = null;
}

// İndirme
function downloadAyahAudio() {
    if(!activeAyah?.audio) return;
    const a = document.createElement('a');
    a.href = activeAyah.audio;
    a.download = `${currentSurahInfo?.name || 'Sure'}_${activeAyah.numberInSurah}.mp3`;
    a.target = "_blank"; // Tarayıcı doğrudan indirmeyi başlatır.
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function downloadCurrentSurahAudio() {
    if(!currentSurahInfo || currentVerses.length === 0) {
        Swal.fire("Uyarı", "Lütfen önce bir sure açın.", "warning");
        return;
    }
    // Tüm linkleri listele veya zip olarak sun (Basitçe bilgilendirme yapalım, çünkü JS ile çoklu dosya indirmek zordur)
    Swal.fire({
        title: "Tüm Sureyi İndir",
        text: `${currentSurahInfo ? currentSurahInfo.name : ''} suresine ait ${currentVerses ? currentVerses.length : 0} ses dosyası sırayla indirilecek. Onaylıyor musunuz? (Tarayıcınız izin vermelidir)`,
        icon: "question",
        showCancelButton: true
    }).then(res => {
        if(res.isConfirmed) {
            let i = 0;
            let interval = setInterval(() => {
                if(i >= currentVerses.length) {
                    clearInterval(interval);
                    return;
                }
                const a = document.createElement('a');
                a.href = currentVerses[i].audio;
                a.download = `${currentSurahInfo.name}_${currentVerses[i].numberInSurah}.mp3`;
                a.target = "_blank";
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                i++;
            }, 1000); // 1 saniye arayla
        }
    });
}

function downloadAllQuranAudio() {
    Swal.fire("Bilgi", "Tüm Kur'an ses dosyaları yaklaşık 1GB'ın üzerindedir. Toplu indirme için EveryAyah.com'dan cihazınıza uygun zip paketini indirebilirsiniz. Bu özellik yakında doğrudan eklenecektir.", "info");
}

// Paylaşım (Metin)
function shareAyahText() {
    const text = `${activeAyah ? activeAyah.ar : ''}\n\n${activeAyah ? activeAyah.tr : ''}\n\n(${currentSurahInfo ? currentSurahInfo.name : ''} Suresi, ${activeAyah ? activeAyah.numberInSurah : ''}. Ayet)`;
    if(navigator.share) {
        navigator.share({
            title: 'Ayet Paylaş',
            text: text
        });
    } else {
        navigator.clipboard.writeText(text);
        Swal.fire("Kopyalandı", "Ayet metni panoya kopyalandı.", "success");
    }
}

// Paylaşım (Görsel - html2canvas)
function shareAyahImage() {
    if(typeof html2canvas === 'undefined') {
        Swal.fire("Hata", "Görsel oluşturma aracı yüklenemedi. Lütfen internetinizi kontrol edin.", "error");
        return;
    }
    
    Swal.fire({ title: 'Görsel Hazırlanıyor...', allowOutsideClick: false, didOpen: () => { Swal.showLoading(); } });
    
    if (!activeAyah) return;
    document.getElementById("capArabic").innerText = activeAyah.ar;
    document.getElementById("capMeal").innerText = activeAyah ? activeAyah.tr : '';
    document.getElementById("capInfo").innerText = `${currentSurahInfo ? currentSurahInfo.name : ''} Suresi, ${activeAyah ? activeAyah.numberInSurah : ''}. Ayet`;
    
    const captureArea = document.getElementById("captureArea");
    captureArea.style.left = "0px";
    captureArea.style.zIndex = "-10";
    
    setTimeout(() => {
        html2canvas(captureArea, { scale: 2, backgroundColor: null, useCORS: true }).then(canvas => {
            captureArea.style.left = "-9999px";
            const imgData = canvas.toDataURL('image/png');
            Swal.close();
            
            Swal.fire({
                title: 'Ayet Görseli',
                html: `<img src="${imgData}" style="width:100%; border-radius:10px; margin-bottom:10px;">
                       <a href="${imgData}" download="Ayet_${currentSurahInfo?.id || ''}_${activeAyah.numberInSurah}.png" class="p-btn p-download" style="text-decoration:none; display:inline-block;">Görseli İndir</a>`,
                showConfirmButton: false,
                showCloseButton: true
            });
        });
    }, 500);
}

// Ayarlar Paneli
function toggleSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if(modal.classList.contains("open")) {
        modal.classList.remove("open");
    } else {
        modal.classList.add("open");
    }
}
