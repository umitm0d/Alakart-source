(function () {
  'use strict';
  const DUAS = [
    {c:'Sabah',t:'Güne Başlarken',a:'اَلْحَمْدُ لِلّٰهِ الَّذ۪ي اَحْيَانَا بَعْدَ مَا اَمَاتَنَا وَاِلَيْهِ النُّشُورُ',m:'Bizi öldürdükten sonra dirilten Allah’a hamdolsun. Dönüş O’nadır.',s:'Buhârî, Deavât 7'},
    {c:'Akşam',t:'Akşam Duası',a:'اَمْسَيْنَا وَاَمْسَى الْمُلْكُ لِلّٰهِ',m:'Biz de bütün mülk de Allah’a ait olarak akşama eriştik.',s:'Müslim, Zikir 75'},
    {c:'Korunma',t:'Her Türlü Kötülükten',a:'اَعُوذُ بِكَلِمَاتِ اللّٰهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',m:'Yarattıklarının şerrinden Allah’ın eksiksiz kelimelerine sığınırım.',s:'Müslim, Zikir 54'},
    {c:'Şükür',t:'Şükür Duası',a:'رَبِّ اَوْزِعْن۪ٓي اَنْ اَشْكُرَ نِعْمَتَكَ',m:'Rabbim, bana verdiğin nimetine şükretmemi ilham et.',s:'Neml 27/19'},
    {c:'Sıkıntı',t:'Ferahlık Duası',a:'حَسْبُنَا اللّٰهُ وَنِعْمَ الْوَك۪يلُ',m:'Allah bize yeter; O ne güzel vekildir.',s:'Âl-i İmrân 3/173'},
    {c:'Yolculuk',t:'Yola Çıkarken',a:'سُبْحَانَ الَّذ۪ي سَخَّرَ لَنَا هٰذَا',m:'Bunu bizim hizmetimize veren Allah’ı tesbih ederiz.',s:'Zuhruf 43/13'},
    {c:'Aile',t:'Huzurlu Aile',a:'رَبَّنَا هَبْ لَنَا مِنْ اَزْوَاجِنَا وَذُرِّيَّاتِنَا قُرَّةَ اَعْيُنٍ',m:'Rabbimiz, eşlerimizi ve çocuklarımızı bize göz aydınlığı kıl.',s:'Furkân 25/74'},
    {c:'İlim',t:'İlim Duası',a:'رَبِّ زِدْن۪ي عِلْمًا',m:'Rabbim, ilmimi artır.',s:'Tâhâ 20/114'}
  ];
  let activeCategory = 'Tümü', sleepTimer;
  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch (_) { return []; } };
  const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
  const esc = value => String(value || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  window.setDuaCategory = c => { activeCategory=c; renderDuaCorner(document.getElementById('duaSearch')?.value||''); };
  window.renderDuaCorner = function(query='') {
    const list=document.getElementById('duaList'),chips=document.getElementById('duaCategories'); if(!list||!chips)return;
    const cats=['Tümü',...new Set(DUAS.map(x=>x.c))], q=String(query).toLocaleLowerCase('tr'), saved=read('kbemSavedDuas');
    chips.innerHTML=cats.map(c=>`<button class="spiritual-chip ${c===activeCategory?'active':''}" onclick="setDuaCategory('${c}')">${c}</button>`).join('');
    const filtered=DUAS.map((d,i)=>({...d,i})).filter(d=>(activeCategory==='Tümü'||d.c===activeCategory)&&`${d.t} ${d.m} ${d.c}`.toLocaleLowerCase('tr').includes(q));
    list.innerHTML=filtered.length?filtered.map(d=>`<article class="spiritual-card"><div class="spiritual-card-top"><div><small>${esc(d.c)}</small><h3>${esc(d.t)}</h3></div><button class="spiritual-chip" onclick="toggleDuaFavorite(${d.i})">${saved.some(x=>x.id===d.i)?'★':'☆'}</button></div><div class="dua-arabic" dir="rtl">${d.a}</div><p>${esc(d.m)}</p><small>${esc(d.s)}</small><div class="spiritual-actions"><button onclick="shareSpiritual('${esc(d.t)}','${esc(d.m)}')">Paylaş</button><button onclick="toggleDuaFavorite(${d.i})">Favoriye ekle</button></div></article>`).join(''):'<div class="empty-spiritual">Aramanızla eşleşen dua bulunamadı.</div>';
  };
  window.toggleDuaFavorite=function(id){let a=read('kbemSavedDuas');a=a.some(x=>x.id===id)?a.filter(x=>x.id!==id):[...a,{id,...DUAS[id],savedAt:Date.now()}];write('kbemSavedDuas',a);renderDuaCorner(document.getElementById('duaSearch')?.value||'');};
  window.shareSpiritual=function(title,body){const text=`${title}\n\n${body}\n\nYaHU Ezan Asistanı`;if(navigator.share)navigator.share({title,text}).catch(()=>{});else navigator.clipboard?.writeText(text);};
  window.removeFavorite=function(type,key){write(type==='dua'?'kbemSavedDuas':'kbemSavedVerses',read(type==='dua'?'kbemSavedDuas':'kbemSavedVerses').filter(x=>String(type==='dua'?x.id:x.key)!==String(key)));renderFavorites();};
  window.renderFavorites=function(){const el=document.getElementById('favoritesList');if(!el)return;const items=[...read('kbemSavedVerses').map(x=>({type:'ayet',key:x.key,title:x.source||'Günün Ayeti',text:x.text,source:x.source,icon:'📖'})),...read('kbemSavedDuas').map(x=>({type:'dua',key:x.id,title:x.t,text:x.m,source:x.s,icon:'🤲'}))];el.innerHTML=items.length?items.map(x=>`<article class="spiritual-card"><div class="spiritual-card-top"><h3>${x.icon} ${esc(x.title)}</h3><small>${x.type==='ayet'?'Ayet':'Dua'}</small></div><p>${esc(x.text)}</p><small>${esc(x.source)}</small><div class="spiritual-actions"><button onclick="shareSpiritual('${esc(x.title)}','${esc(x.text)}')">Paylaş</button><button onclick="removeFavorite('${x.type}','${esc(x.key)}')">Kaldır</button></div></article>`).join(''):'<div class="empty-spiritual">Henüz favoriniz yok.<br>Dualardaki yıldız veya Günün Ayeti’ndeki kaydet düğmesini kullanın.</div>';};
  window.renderSleepMode=function(){const t=document.getElementById('sleepModeTitle'),s=document.getElementById('sleepModeStatus');if(!t||!s)return;const left=Number(localStorage.getItem('kbemSleepModeUntil')||0)-Date.now();if(left>0){t.textContent='Uyku modu açık';s.textContent=`${Math.ceil(left/60000)} dakika sonra otomatik kapanacak.`;}else{t.textContent='Uyku modu kapalı';s.textContent='Bir süre seçerek cihazı sessize alabilirsiniz.';localStorage.removeItem('kbemSleepModeUntil');}clearTimeout(sleepTimer);sleepTimer=setTimeout(renderSleepMode,30000);};
  window.startSleepMode=function(minutes){const n=window.AndroidWidget;if(n?.hasDndPermission&&!n.hasDndPermission()){n.requestDndPermission();return;}if((n?.startSleepMode?n.startSleepMode(minutes):true)!==false){localStorage.setItem('kbemSleepModeUntil',Date.now()+minutes*60000);renderSleepMode();}};
  window.stopSleepMode=function(){window.AndroidWidget?.stopSleepMode?.();localStorage.removeItem('kbemSleepModeUntil');renderSleepMode();};
  const PERMS=[['🔔','Bildirim izni','Ezan ve hatırlatmalar','hasNotificationPermission','requestNotificationPermission'],['🌙','Rahatsız Etmeyin','Uyku ve namaz sessizliği','hasDndPermission','requestDndPermission'],['⏰','Kesin alarm','Vakitlerin zamanında çalışması','hasExactAlarmPermission','requestExactAlarmPermission'],['🔋','Pil kısıtlaması','Arka planda kesintisiz çalışma','hasBatteryOptimizationPermission','requestBatteryOptimizationPermission'],['📍','Konum','Vakit ve kıble hesabı','hasLocationPermission','requestLocationPermission']];
  window.requestPermissionAgain=method=>{try{window.AndroidWidget?.[method]?.();setTimeout(refreshPermissionAudit,800)}catch(_){}};
  window.refreshPermissionAudit=function(){const el=document.getElementById('permissionAuditList');if(!el)return;const bridge=window.AndroidWidget;el.innerHTML=PERMS.map(p=>{let ok=false;try{ok=!bridge||!bridge[p[3]]||bridge[p[3]]();}catch(_){}return `<div class="permission-row"><span>${p[0]}</span><div class="permission-row-copy"><strong>${p[1]}</strong><span>${p[2]}</span></div><span class="permission-state ${ok?'':'missing'}">${ok?'Verildi':'Eksik'}</span>${ok?'':`<button onclick="requestPermissionAgain('${p[4]}')">İzin ver</button>`}</div>`}).join('');};
  window.addEventListener('focus',()=>{refreshPermissionAudit();renderSleepMode();});
})();
