// ne yapiyor: APK (file://) ve PWA (https://) icin dogru API URL'sini belirler
// neden boyle: file:// protokolunde goreceli yol calismaz, mutlak HTTPS URL gerekir
const COMMUNITY_API = (location.protocol === 'file:' || (typeof window.AndroidWidget !== 'undefined'))
  ? 'https://yahu.kbemyazilim.com.tr/api/account.php'
  : '../api/account.php';

function setNativeCommunitySetting(key, value) {
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.setSetting === 'function') {
      window.AndroidWidget.setSetting(key, String(value || ''));
    }
  } catch(e) {}
}

function getNativeCommunityNumber(key) {
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.getSetting === 'function') {
      return parseInt(window.AndroidWidget.getSetting(key) || '0', 10) || 0;
    }
  } catch(e) {}
  return 0;
}

// ===== UYGULAMA İÇİ BİLDİRİM KUTUSU =====
const NOTIFICATION_INBOX_KEY = 'kbemNotificationInbox';
const NOTIFICATION_INBOX_LIMIT = 100;

function notificationInboxReadLocal() {
  try {
    const items = JSON.parse(localStorage.getItem(NOTIFICATION_INBOX_KEY) || '[]');
    return Array.isArray(items) ? items : [];
  } catch(e) {
    return [];
  }
}

function notificationInboxReadNative() {
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.getNotificationInbox === 'function') {
      const items = JSON.parse(window.AndroidWidget.getNotificationInbox() || '[]');
      return Array.isArray(items) ? items : [];
    }
  } catch(e) {}
  return [];
}

function notificationInboxItems() {
  const merged = new Map();
  notificationInboxReadLocal().forEach(item => {
    if (item && item.id !== undefined) merged.set(String(item.id), item);
  });
  // Android kaydı aynı kimliğe sahipse okunma durumu için esas kaynaktır.
  notificationInboxReadNative().forEach(item => {
    if (item && item.id !== undefined) merged.set(String(item.id), item);
  });
  return Array.from(merged.values())
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
    .slice(0, NOTIFICATION_INBOX_LIMIT);
}

function storeNotificationInboxItem(id, message, createdAt, title) {
  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) return;
  const wantedId = String(id);
  const oldItems = notificationInboxReadLocal().filter(item => String(item.id) !== wantedId);
  oldItems.unshift({
    id: wantedId,
    title: title || 'YaHU Duyurusu',
    message: cleanMessage,
    createdAt: createdAt ? (Date.parse(createdAt) || Number(createdAt) || Date.now()) : Date.now(),
    read: false
  });
  localStorage.setItem(NOTIFICATION_INBOX_KEY, JSON.stringify(oldItems.slice(0, NOTIFICATION_INBOX_LIMIT)));
  refreshNotificationInboxBadge();
}

function refreshNotificationInboxBadge() {
  const badge = document.getElementById('notificationUnreadBadge');
  if (!badge) return;
  const unread = notificationInboxItems().filter(item => item.read !== true).length;
  badge.textContent = unread > 99 ? '99+' : String(unread);
  badge.hidden = unread === 0;
}

function notificationInboxFormatDate(value) {
  const date = new Date(Number(value) || value || Date.now());
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleString('tr-TR', {
      day: '2-digit', month: 'long', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  } catch(e) {
    return '';
  }
}

async function shareNotificationInboxItem(item) {
  const title = String(item.title || 'YaHU Bildirimi');
  const date = notificationInboxFormatDate(item.createdAt);
  const text = [title, date, String(item.message || '')].filter(Boolean).join('\n\n');
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.shareText === 'function') {
      window.AndroidWidget.shareText(title, text);
      return;
    }
    if (navigator.share) {
      await navigator.share({title, text});
      return;
    }
    await navigator.clipboard.writeText(text);
    alert('Duyuru panoya kopyalandı.');
  } catch(e) {
    if (e && e.name !== 'AbortError') alert('Duyuru paylaşılamadı.');
  }
}

function renderNotificationInbox(focusId) {
  const list = document.getElementById('notificationInboxList');
  if (!list) return;
  list.textContent = '';
  const items = notificationInboxItems();
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'notification-inbox-empty';
    empty.innerHTML = '<div class="notification-inbox-empty-icon">🔔</div><strong>Henüz bildirim yok</strong><span>Yeni duyuru ve geri bildirim cevapları burada saklanacak.</span>';
    list.appendChild(empty);
    return;
  }
  items.forEach(item => {
    const card = document.createElement('article');
    card.className = 'notification-inbox-item' + (item.read === true ? '' : ' unread');
    card.id = 'notification-item-' + String(item.id).replace(/[^a-zA-Z0-9_-]/g, '');
    if (focusId && String(item.id) === String(focusId)) card.classList.add('selected');

    const top = document.createElement('div');
    top.className = 'notification-inbox-item-top';
    const title = document.createElement('strong');
    title.textContent = String(item.title || 'YaHU Bildirimi');
    const date = document.createElement('time');
    date.textContent = notificationInboxFormatDate(item.createdAt);
    top.append(title, date);

    const message = document.createElement('p');
    message.textContent = String(item.message || '');
    const actions = document.createElement('div');
    actions.className = 'notification-inbox-item-actions';
    const share = document.createElement('button');
    share.type = 'button';
    share.className = 'notification-inbox-share';
    share.setAttribute('aria-label', (item.title || 'Duyuru') + ' duyurusunu paylaş');
    share.textContent = '↗ Paylaş';
    share.addEventListener('click', () => shareNotificationInboxItem(item));
    actions.appendChild(share);
    card.append(top, message, actions);
    list.appendChild(card);
  });
}

function markNotificationInboxRead() {
  const localItems = notificationInboxReadLocal().map(item => ({...item, read: true}));
  localStorage.setItem(NOTIFICATION_INBOX_KEY, JSON.stringify(localItems));
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.markAllNotificationsRead === 'function') {
      window.AndroidWidget.markAllNotificationsRead();
    }
  } catch(e) {}
  refreshNotificationInboxBadge();
}

window.openNotificationInbox = function(focusId) {
  try { if (typeof closeMenu === 'function') closeMenu(); } catch(e) {}
  const modal = document.getElementById('notificationInboxModal');
  if (!modal) return;
  renderNotificationInbox(focusId);
  modal.classList.add('active');
  requestAnimationFrame(() => {
    const selected = modal.querySelector('.notification-inbox-item.selected');
    if (selected) selected.scrollIntoView({behavior: 'smooth', block: 'center'});
  });
  markNotificationInboxRead();
};

window.closeNotificationInbox = function() {
  const modal = document.getElementById('notificationInboxModal');
  if (modal) modal.classList.remove('active');
};

window.clearNotificationInbox = function() {
  if (!confirm('Bildirim geçmişinin tamamı silinsin mi?')) return;
  localStorage.removeItem(NOTIFICATION_INBOX_KEY);
  try {
    if (window.AndroidWidget && typeof window.AndroidWidget.clearNotificationInbox === 'function') {
      window.AndroidWidget.clearNotificationInbox();
    }
  } catch(e) {}
  renderNotificationInbox();
  refreshNotificationInboxBadge();
};

function autoOpenNewestUnreadNotification() {
  const unread = notificationInboxItems().find(item => item.read !== true);
  if (!unread) return;
  const key = 'kbemLastAutoOpenedNotificationId';
  if (localStorage.getItem(key) === String(unread.id)) return;
  localStorage.setItem(key, String(unread.id));
  window.setTimeout(() => openNotificationInbox(unread.id), 350);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', autoOpenNewestUnreadNotification, {once: true});
} else {
  autoOpenNewestUnreadNotification();
}

// ===== KURULUM PİNGİ =====
// ne yapiyor: Uygulama her acildiginda sunucuya anonim bir ping atarak kac cihazda kurulu oldugunu olcer
// neden boyle: Uye girisi yapmayan kullanicilari da sayabilmek icin
(function sendInstallPing() {
  try {
    let installId = localStorage.getItem('kbemInstallId');
    if (!installId) {
      installId = 'inst_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
      localStorage.setItem('kbemInstallId', installId);
    }
    setNativeCommunitySetting('kbemInstallId', installId);
    const appVersion = (typeof window.AndroidWidget !== 'undefined' && typeof window.AndroidWidget.getAppVersion === 'function')
      ? window.AndroidWidget.getAppVersion() : 'pwa';
    fetch(COMMUNITY_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'install_ping',
        install_id: installId,
        app_version: appVersion,
        platform: (typeof window.AndroidWidget !== 'undefined') ? 'android' : 'pwa'
      })
    }).then(response => {
      if (response.ok) checkInstallMessages(installId);
    }).catch(() => {}); // Sessizce yoksay
  } catch(e) {}
})();

async function checkInstallMessages(installId) {
  try {
    const localLastId = parseInt(localStorage.getItem('kbemLastInstallMessageId') || '0', 10) || 0;
    const lastId = Math.max(localLastId, getNativeCommunityNumber('kbemLastInstallMessageId'));
    const response = await fetch(COMMUNITY_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'get_install_messages', install_id: installId, after_id: lastId })
    });
    const result = communityParseResponse(await response.text());
    if (!response.ok || !result.ok || !Array.isArray(result.messages)) return;
    for (const item of result.messages) {
      const messageId = Number(item.id) || 0;
      const message = String(item.message || '').trim();
      if (!message) continue;
      storeNotificationInboxItem(messageId, message, item.created_at, 'YaHU Duyurusu');
      if (window.AndroidWidget && typeof window.AndroidWidget.showAdminMessage === 'function') {
        const shown = window.AndroidWidget.showAdminMessage(message, messageId);
        if (!shown) alert('📣 YaHU Duyurusu:\n\n' + message);
      } else {
        alert('📣 YaHU Duyurusu:\n\n' + message);
      }
      localStorage.setItem('kbemLastInstallMessageId', String(messageId));
      setNativeCommunitySetting('kbemLastInstallMessageId', messageId);
    }
  } catch(e) {
    console.log('Kurulum duyuruları alınamadı:', e.message);
  }
}


function communityToken(){return localStorage.getItem('yahuCommunityToken')||''}
function communityStatus(message,type){const el=document.getElementById('communityStatus');if(el){el.textContent=message;el.className='community-status '+(type||'')}}

function communityParseResponse(text){
  // ne yapiyor: Sunucu yanitini JSON'a donusturur, basinda PHP uyarisi varsa temizler
  // neden boyle: Sunucu ciktisinda PHP notice/warning olabilir, bunlari atlayarak JSON kismini bulur
  if (!text || text.trim() === '') {
    return {ok:false,message:'Sunucu bos yanit dondurdu. Internet baglantisinizi kontrol edin.'};
  }
  try{return JSON.parse(text)}catch(e){}
  const start=text.indexOf('{'),end=text.lastIndexOf('}');
  if(start!==-1&&end>start){
    try{return JSON.parse(text.slice(start,end+1))}catch(e){}
  }
  const snippet=(text||'').replace(/\s+/g,' ').trim().slice(0,180);
  return {ok:false,message:snippet?('Sunucu gecerli JSON donmedi: '+snippet):'Sunucu yaniti okunamadi. Lutfen internet baglantisinizi kontrol edin.'};
}

async function communityRequest(action,data){
  let response;
  try {
    response=await fetch(COMMUNITY_API,{
      method:'POST',
      headers:{
        'Content-Type':'application/json',
        ...(communityToken()?{'Authorization':'Bearer '+communityToken()}:{})
      },
      body:JSON.stringify({action,...(data||{})})
    });
  } catch(e){
    throw new Error('Sunucuya ulasilamadi. Internet baglantisinizi kontrol edin. ('+e.message+')');
  }
  const text=await response.text();
  const json=communityParseResponse(text);
  if(response.status===401&&action!=='login'&&action!=='register'){
    localStorage.removeItem('yahuCommunityToken');
    localStorage.removeItem('yahuCommunityName');
    communityRender();
    throw new Error('Oturumunuz sona erdi. Lutfen yeniden giris yapin.');
  }
  if(!response.ok||!json.ok) throw new Error(json.message||'Islem basarisiz.');
  return json;
}

function communityRender(){
  // ne yapiyor: Kullanici giris durumuna gore arayuzu sekillendirir
  // neden boyle: Giris durumunda yedekleme panelinin ve ust bardaki geri bildirim butonunun gosterilmesi icin
  const logged=!!communityToken();
  if (!localStorage.getItem('kbemLastUserMessageId')) {
    try {
      const legacyIds = JSON.parse(localStorage.getItem('yahuReadMessages') || '[]')
        .map(Number).filter(Number.isFinite);
      if (legacyIds.length) {
        localStorage.setItem('kbemLastUserMessageId', String(Math.max(...legacyIds)));
      }
    } catch(e) {}
  }
  setNativeCommunitySetting('kbemInstallId', localStorage.getItem('kbemInstallId') || '');
  setNativeCommunitySetting('yahuCommunityToken', communityToken());
  const syncedLastUserMessageId = Math.max(
    parseInt(localStorage.getItem('kbemLastUserMessageId') || '0', 10) || 0,
    getNativeCommunityNumber('kbemLastUserMessageId')
  );
  localStorage.setItem('kbemLastUserMessageId', String(syncedLastUserMessageId));
  setNativeCommunitySetting('kbemLastUserMessageId', syncedLastUserMessageId);
  const a=document.getElementById('communityLoggedOut');
  const b=document.getElementById('communityLoggedIn');
  if(a)a.hidden=logged;
  if(b)b.hidden=!logged;
  const n=document.getElementById('communityUserName');
  if(n)n.textContent=localStorage.getItem('yahuCommunityName')||'Kullanıcı';
  
  // Ust bar ikonlarinin gorunurlugu
  const fbBtn = document.getElementById('headerFeedbackBtn');
  const pBtn = document.getElementById('headerProfileBtn');
  if (fbBtn) {
    fbBtn.style.display = logged ? 'inline-flex' : 'none';
  }
  if (pBtn) {
    if (logged) {
      pBtn.style.borderColor = 'var(--primary)';
      pBtn.style.color = 'var(--primary)';
    } else {
      pBtn.style.borderColor = 'var(--border)';
      pBtn.style.color = 'var(--text)';
    }
  }

  // Admin girisi yapilip yapilmadigini kontrol et
  const adminBtn = document.getElementById('adminPanelEntryBtn');
  if (adminBtn) {
    const isAdmin = logged && localStorage.getItem('yahuCommunityIsAdmin') === 'true';
    adminBtn.style.display = isAdmin ? 'block' : 'none';
  }
}

function setCommunityMode(mode) {
  const nameWrapper = document.getElementById('communityNameWrapper');
  const submitBtn = document.getElementById('communitySubmitBtn');
  const tabLogin = document.getElementById('btnTabLogin');
  const tabRegister = document.getElementById('btnTabRegister');
  
  if (!submitBtn || !tabLogin || !tabRegister) return;
  
  if (mode === 'register') {
    if (nameWrapper) nameWrapper.style.display = 'block';
    submitBtn.textContent = 'Kayıt Ol ve Başla';
    submitBtn.setAttribute('onclick', 'communityRegister()');
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
  } else {
    if (nameWrapper) nameWrapper.style.display = 'none';
    submitBtn.textContent = 'Giriş Yap';
    submitBtn.setAttribute('onclick', 'communityLogin()');
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
  }
}

function openProfileSection() {
  // ne yapiyor: Ayarlar sayfasina gidip Topluluk/Profil panelini acar
  // neden boyle: Tek tusla hesaba gecis saglamak icin
  navigateTo('ayarlar');
  setTimeout(()=>{
    document.querySelectorAll('.settings-panel').forEach(p=>p.classList.remove('active'));
    const panel=document.getElementById('panelCommunity');
    if(panel){
      panel.style.display='block';
      panel.classList.add('active');
      panel.scrollIntoView({behavior:'smooth',block:'start'});
    }
    communityRender();
  }, 180);
}

function openCommunityFeedback(){
  // ne yapiyor: Geri bildirim modalini acar veya giris paneline yonlendirir
  // neden boyle: Giris durumuna gore dogru akisi baslatmak icin
  closeMenu();
  const hasToken = !!communityToken();
  if (hasToken) {
    openFeedbackModal();
  } else {
    openProfileSection();
    setTimeout(() => {
      communityStatus('💬 Geri bildirim göndermek için lütfen giriş yapın veya ücretsiz üye olun.','');
      setCommunityMode('register');
    }, 250);
  }
}

function openFeedbackModal() {
  // ne yapiyor: Geri bildirim modalini acar ve formu temizler
  const modal = document.getElementById('feedbackModal');
  if (modal) {
    modal.classList.add('active');
    const subj = document.getElementById('modalFeedbackSubject');
    const msg = document.getElementById('modalFeedbackMessage');
    if (subj) subj.value = '';
    if (msg) msg.value = '';
    const status = document.getElementById('modalFeedbackStatus');
    if (status) {
      status.textContent = '';
      status.className = 'community-status';
    }
  }
}

function closeFeedbackModal() {
  // ne yapiyor: Geri bildirim modalini kapatir
  const modal = document.getElementById('feedbackModal');
  if (modal) {
    modal.classList.remove('active');
  }
}

async function submitModalFeedback() {
  // ne yapiyor: Geri bildirim verilerini API'ye gonderir
  const categoryEl = document.getElementById('modalFeedbackCategory');
  const subjectEl = document.getElementById('modalFeedbackSubject');
  const messageEl = document.getElementById('modalFeedbackMessage');
  const statusEl = document.getElementById('modalFeedbackStatus');
  
  if (!categoryEl || !subjectEl || !messageEl) return;
  
  const category = categoryEl.value;
  const subject = subjectEl.value.trim();
  const message = messageEl.value.trim();
  
  const setStatus = (msg, type) => {
    if (statusEl) {
      statusEl.textContent = msg;
      statusEl.className = 'community-status ' + (type || '');
    }
  };
  
  if (subject.length < 3 || message.length < 10) {
    setStatus('Lütfen en az 3 karakter konu ve en az 10 karakter açıklama yazın.', 'error');
    return;
  }
  
  try {
    setStatus('Gönderiliyor...', '');
    const r = await communityRequest('feedback', { category, subject, message });
    setStatus(r.message || 'Geri bildiriminiz alındı. Teşekkür ederiz.', 'ok');
    setTimeout(() => {
      closeFeedbackModal();
    }, 1500);
  } catch(e) {
    setStatus(e.message || 'Geri bildirim gönderilemedi. Lütfen tekrar deneyin.', 'error');
  }
}

async function communityLogin(){try{communityStatus('Giriş yapılıyor...');const emailVal=document.getElementById('communityEmail').value.trim();const r=await communityRequest('login',{email:emailVal,password:document.getElementById('communityPassword').value});localStorage.setItem('yahuCommunityToken',r.token);localStorage.setItem('yahuCommunityName',r.name);localStorage.setItem('yahuCommunityEmail',emailVal);localStorage.setItem('yahuCommunityIsAdmin',r.is_admin===true?'true':'false');communityRender();communityStatus('Giriş başarılı.','ok')}catch(e){communityStatus(e.message,'error')}}
async function communityRegister(){try{communityStatus('Hesabınız oluşturuluyor...');const emailVal=document.getElementById('communityEmail').value.trim();const r=await communityRequest('register',{name:document.getElementById('communityName').value.trim(),email:emailVal,password:document.getElementById('communityPassword').value});localStorage.setItem('yahuCommunityToken',r.token);localStorage.setItem('yahuCommunityName',r.name);localStorage.setItem('yahuCommunityEmail',emailVal);localStorage.setItem('yahuCommunityIsAdmin',r.is_admin===true?'true':'false');communityRender();communityStatus('Üyeliğiniz oluşturuldu.','ok')}catch(e){communityStatus(e.message,'error')}}
async function communityLogout(){try{await communityRequest('logout')}catch(e){}localStorage.removeItem('yahuCommunityToken');localStorage.removeItem('yahuCommunityName');localStorage.removeItem('yahuCommunityEmail');localStorage.removeItem('yahuCommunityIsAdmin');communityRender();communityStatus('Çıkış yapıldı.','ok')}
function collectCommunitySettings(){const data={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if((k.startsWith('kbem')||k.startsWith('yahu'))&&!k.startsWith('yahuCommunity'))data[k]=localStorage.getItem(k)}return data}
async function communityBackup(){try{communityStatus('Ayarlar yedekleniyor...');const r=await communityRequest('backup',{settings:collectCommunitySettings()});communityStatus(r.message,'ok')}catch(e){communityStatus(e.message,'error')}}
async function communityRestore(){if(!confirm('Cihazdaki mevcut uygulama ayarlari hesabinizda yedekle degistirilsin mi?'))return;try{communityStatus('Yedek aliniyor...');const r=await communityRequest('restore');if(!r.settings)throw new Error('Hesabinizda henuz bir ayar yedegi yok.');Object.keys(r.settings).forEach(k=>{localStorage.setItem(k,String(r.settings[k]));if(window.AndroidWidget&&typeof window.AndroidWidget.setSetting==='function'&&k.startsWith('kbem')){try{window.AndroidWidget.setSetting(k,String(r.settings[k]))}catch(e){}}});communityStatus('Ayarlar geri yuklendi. Uygulama yenileniyor...','ok');setTimeout(()=>location.reload(),900)}catch(e){communityStatus(e.message,'error')}}

// ===== SMARTADMIN YÖNETİCİ PANELİ İŞLEVLERİ =====

window.openAdminPanel = async function() {
  // ne yapiyor: Yonetici panelini acar ve veritabani istatistiklerini, geri bildirimleri, kullanicilari ceker
  // neden boyle: Yoneticinin anlik durum bilgilerini panel uzerinde tutarli gormesi icin
  navigateTo('admin');
  const countBadge = document.getElementById('adminUserCountBadge');
  const fbCount = document.getElementById('adminFeedbackCount');
  const fbList = document.getElementById('adminFeedbacksList');
  const userSelect = document.getElementById('adminMsgUserSelect');
  // Yeni: kurulum sayisi rozeti
  const installBadge = document.getElementById('adminInstallCountBadge');
  const activeInstallBadge = document.getElementById('adminActiveInstallBadge');

  if (countBadge) countBadge.textContent = '...';
  if (fbCount) fbCount.textContent = '...';
  if (installBadge) installBadge.textContent = '...';
  if (activeInstallBadge) activeInstallBadge.textContent = '...';
  if (fbList) fbList.innerHTML = '<div style="text-align: center; color: #94a3b8; font-size: 11px; padding: 12px;">Yükleniyor...</div>';

  try {
    const r = await communityRequest('admin_get_data');
    if (countBadge) countBadge.textContent = r.user_count ?? '0';
    if (installBadge) installBadge.textContent = r.install_count ?? '0';
    if (activeInstallBadge) activeInstallBadge.textContent = r.active_installs ?? '0';
    if (fbCount) fbCount.textContent = Array.isArray(r.feedbacks) ? r.feedbacks.length : '0';

    // Geri bildirimlerin listelenmesi (SmartAdmin Tarzi Kart yapisi)
    if (fbList) {
      fbList.innerHTML = '';
      if (Array.isArray(r.feedbacks) && r.feedbacks.length > 0) {
        r.feedbacks.forEach(fb => {
          const card = document.createElement('div');
          card.style.background = 'rgba(255,255,255,0.02)';
          card.style.border = '1px solid rgba(255,255,255,0.05)';
          card.style.borderRadius = '8px';
          card.style.padding = '10px';
          card.style.fontSize = '11px';
          card.innerHTML = `
            <div style="display:flex; justify-content:space-between; margin-bottom:6px; color:#b89047; font-weight:bold;">
              <span>👤 ${fb.user_name || 'İsimsiz'} (${fb.category === 'hata' ? '🚨 Hata' : '💡 Talep'})</span>
              <span style="color:#94a3b8; font-size:9px;">${(fb.created_at||'').slice(0, 16).replace('T', ' ')}</span>
            </div>
            <div style="font-size:9px; color:#64748b; margin-bottom:4px;">${fb.user_email || ''}</div>
            <div style="font-weight:bold; color:#e2e8f0; margin-bottom:4px;">Konu: ${fb.subject}</div>
            <div style="color:#cbd5e1; white-space:pre-wrap; line-height:1.4; margin-bottom:8px;">${fb.message}</div>
            <div style="text-align:right;">
              <button onclick="selectAdminMsgUser(${fb.user_id}, '${fb.user_name}')" style="background:rgba(184,144,71,0.15); color:#b89047; border:1px solid #b89047; padding:3px 8px; border-radius:4px; font-size:9px; cursor:pointer; font-weight:bold;">✉️ Cevap Yaz / Seç</button>
            </div>
          `;
          fbList.appendChild(card);
        });
      } else {
        fbList.innerHTML = '<div style="text-align: center; color: #94a3b8; font-size: 11px; padding: 12px;">Geri bildirim bulunamadı.</div>';
      }
    }

    // Kullanici listesi panelini doldur
    const userListEl = document.getElementById('adminUserList');
    if (userListEl && Array.isArray(r.users)) {
      userListEl.innerHTML = '';
      if (r.users.length === 0) {
        userListEl.innerHTML = '<div style="color:#94a3b8; font-size:10px; text-align:center; padding:8px;">Kayıtlı kullanıcı yok.</div>';
      } else {
        r.users.forEach(u => {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex; justify-content:space-between; align-items:center; padding:6px 8px; border-bottom:1px solid rgba(255,255,255,0.04); font-size:10px;';
          row.innerHTML = `<div><div style="color:#e2e8f0; font-weight:600;">${u.name}</div><div style="color:#64748b; font-size:9px;">${u.email}</div></div><div style="color:#94a3b8; font-size:9px;">${(u.created_at||'').slice(0,10)}</div>`;
          userListEl.appendChild(row);
        });
      }
    }

    // Alici secim dropdown'ini doldur
    if (userSelect) {
      userSelect.innerHTML = '<option value="0">Tüm Kullanıcılar (Toplu Duyuru)</option>';
      if (Array.isArray(r.users)) {
        r.users.forEach(u => {
          const opt = document.createElement('option');
          opt.value = u.id;
          opt.textContent = u.name + ' (' + u.email + ')';
          userSelect.appendChild(opt);
        });
      }
    }

  } catch (e) {
    if (fbList) fbList.innerHTML = '<div style="text-align: center; color: #ef4444; font-size: 11px; padding: 12px;">Hata: ' + e.message + '</div>';
  }
};


window.selectAdminMsgUser = function(userId, userName) {
  // ne yapiyor: Geri bildirim kartindan "Cevap Yaz" butonuna basildiginda mesaj alicisini o kisi olarak ayarlar
  // neden boyle: Yoneticinin pratik bir sekilde mesaja donus yapabilmesi icin
  const userSelect = document.getElementById('adminMsgUserSelect');
  if (userSelect) {
    userSelect.value = userId;
  }
  window.toggleAdminPanel('adminPanelMessage', true);
  const textEl = document.getElementById('adminMsgText');
  if (textEl) {
    textEl.focus();
    textEl.placeholder = userName + ' kullanıcısına yazıyorsunuz...';
  }
};

window.toggleAdminPanel = function(panelId, forceOpen) {
  // ne yapiyor: SmartAdmin panellerinin (akordeon) acilip kapanmasini yonetir
  // neden boyle: Temiz ve anlasilir bir yonetici panel yerlesimi saglamak icin
  const body = document.getElementById(panelId + 'Body');
  const icon = document.getElementById(panelId + 'Icon');
  if (body) {
    const isHidden = (body.style.display === 'none');
    const toOpen = (forceOpen !== undefined) ? forceOpen : isHidden;
    body.style.display = toOpen ? 'block' : 'none';
    if (icon) icon.textContent = toOpen ? '▲' : '▼';
  }
};

window.sendAdminMessageToUser = async function() {
  // ne yapiyor: Yazilan yonetici duyurusunu/mesajini API uzerinden gonderir
  // neden boyle: Yoneticinin tekil veya toplu mesaj gonderim taleplerini gerceklestirmek icin
  const userSelect = document.getElementById('adminMsgUserSelect');
  const textEl = document.getElementById('adminMsgText');
  const statusEl = document.getElementById('adminSendMsgStatus');
  
  if (!userSelect || !textEl || !statusEl) return;
  
  const targetId = parseInt(userSelect.value);
  const msgText = textEl.value.trim();
  
  if (msgText.length < 1) {
    statusEl.textContent = 'Mesaj içeriği boş olamaz!';
    statusEl.style.color = '#ef4444';
    return;
  }
  
  statusEl.textContent = 'Gönderiliyor...';
  statusEl.style.color = '#cbd5e1';
  
  try {
    const result = await communityRequest('admin_send_msg', { target_user_id: targetId, message: msgText });
    if (result.message) statusEl.textContent = result.message;
    statusEl.textContent = 'Mesaj başarıyla gönderildi!';
    statusEl.style.color = '#22c55e';
    textEl.value = '';
    textEl.placeholder = 'İletilecek duyuru veya özel mesajı yazın...';
  } catch (e) {
    statusEl.textContent = 'Hata: ' + e.message;
    statusEl.style.color = '#ef4444';
  }
};

async function checkUserMessages() {
  // Uygulama açıkken yeni mesajı Android bildirimi olarak gösterir.
  // Arka plan kontrolüyle aynı son-id değerini kullanmak çift bildirimi önler.
  if (!communityToken()) return;
  try {
    const localLastId = parseInt(localStorage.getItem('kbemLastUserMessageId') || '0', 10) || 0;
    const lastId = Math.max(localLastId, getNativeCommunityNumber('kbemLastUserMessageId'));
    const r = await communityRequest('get_user_messages', { after_id: lastId });
    if (r.ok && Array.isArray(r.messages)) {
      let newestId = lastId;
      r.messages.forEach(msg => {
        const messageId = Number(msg.id) || 0;
        if (messageId > newestId) {
          const message = String(msg.message || '').trim();
          let shown = false;
          storeNotificationInboxItem(
            100000 + messageId,
            message,
            msg.created_at,
            message.startsWith('💬') ? 'Geri Bildirim Yanıtı' : 'YaHU Bildirimi'
          );
          if (message && window.AndroidWidget && typeof window.AndroidWidget.showAdminMessage === 'function') {
            shown = window.AndroidWidget.showAdminMessage(message, 100000 + messageId);
          }
          if (message && !shown) alert('📣 Yeni Bildirim:\n\n' + message);
          newestId = messageId;
        }
      });
      if (newestId > lastId) {
        localStorage.setItem('kbemLastUserMessageId', String(newestId));
        setNativeCommunitySetting('kbemLastUserMessageId', newestId);
      }
    }
  } catch(e) {
    console.log('Mesajlar alinamadi:', e.message);
  }
}

// ===== SETUP ÜYELİK VE GİRİŞ İŞLEVLERİ =====

let setupAuthMode = 'login';

window.setSetupAuthMode = function(mode) {
  // ne yapiyor: Kurulum sihirbazindaki üyelik ekraninda Giris Yap / Kayit Ol sekmeleri arasinda gecis yapar
  // neden boyle: Form alanlarinin (Ad Soyad) aktif moda gore gosterilip gizlenmesi ve buton tasarimi icin
  setupAuthMode = mode;
  const loginBtn = document.getElementById('setupBtnTabLogin');
  const registerBtn = document.getElementById('setupBtnTabRegister');
  const nameWrapper = document.getElementById('setupAuthNameWrapper');
  
  if (mode === 'login') {
    if (loginBtn) {
      loginBtn.style.background = '#b89047';
      loginBtn.style.color = '#000';
    }
    if (registerBtn) {
      registerBtn.style.background = 'transparent';
      registerBtn.style.color = '#94a3b8';
    }
    if (nameWrapper) nameWrapper.style.display = 'none';
  } else {
    if (loginBtn) {
      loginBtn.style.background = 'transparent';
      loginBtn.style.color = '#94a3b8';
    }
    if (registerBtn) {
      registerBtn.style.background = '#b89047';
      registerBtn.style.color = '#000';
    }
    if (nameWrapper) nameWrapper.style.display = 'block';
  }
};

window.submitSetupAuth = async function() {
  // ne yapiyor: Kurulum sihirbazi icindeki Giriş/Kayıt formunu sunucu API'sine ileterek kaydeder/giris yapar
  // neden boyle: Kurulum esnasinda kullanicinin hizlica bulut hesabi edinmesi ve basarili giriste otomatik sonraki adima gecmesi icin
  const statusEl = document.getElementById('setupAuthStatus');
  const emailEl = document.getElementById('setupAuthEmail');
  const passEl = document.getElementById('setupAuthPassword');
  const nameEl = document.getElementById('setupAuthName');
  
  if (!statusEl || !emailEl || !passEl) return;
  
  const email = emailEl.value.trim();
  const password = passEl.value;
  const name = nameEl ? nameEl.value.trim() : '';
  
  if (!email || !password) {
    statusEl.textContent = 'E-posta ve şifre gereklidir.';
    statusEl.style.color = '#ef4444';
    return;
  }
  if (password.length < 8) {
    statusEl.textContent = 'Şifre en az 8 karakter olmalıdır.';
    statusEl.style.color = '#ef4444';
    return;
  }
  
  statusEl.textContent = 'Lütfen bekleyin...';
  statusEl.style.color = '#cbd5e1';
  
  try {
    let r;
    if (setupAuthMode === 'login') {
      r = await communityRequest('login', { email, password });
    } else {
      if (!name) {
        statusEl.textContent = 'Ad Soyad alanı gereklidir.';
        statusEl.style.color = '#ef4444';
        return;
      }
      r = await communityRequest('register', { name, email, password });
    }
    
    // Oturum verilerini kaydet
    localStorage.setItem('yahuCommunityToken', r.token);
    localStorage.setItem('yahuCommunityName', r.name);
    localStorage.setItem('yahuCommunityEmail', email);
    localStorage.setItem('yahuCommunityIsAdmin', r.is_admin === true ? 'true' : 'false');
    
    communityRender();
    
    statusEl.textContent = setupAuthMode === 'login' ? 'Giriş Başarılı!' : 'Kayıt Başarılı!';
    statusEl.style.color = '#22c55e';
    
    // 1.2 saniye sonra otomatik olarak Konum adimina gec (Adım 3)
    setTimeout(() => {
      if (typeof window.changeSetupStep === 'function') {
        window.changeSetupStep(1);
      }
    }, 1200);
    
  } catch(e) {
    statusEl.textContent = 'Hata: ' + e.message;
    statusEl.style.color = '#ef4444';
  }
};

document.addEventListener('DOMContentLoaded', () => {
  communityRender();
  refreshNotificationInboxBadge();
  checkUserMessages();
});
