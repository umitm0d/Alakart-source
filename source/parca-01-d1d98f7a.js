
/* [özellik: kalıcı görsel önbelleği v2] IndexedDB 'umitImgCacheDB' (Store ve TV İzle aynı origin → ortak).
   - Önbellekte olan logo/afiş ağa gitmeden gösterilir (açılışta anahtar listesi yüklenene kadar kısa süre beklenir).
   - Arka planda (koşullu istek) yenilenir; içerik değiştiyse yeni görsel önbelleğe yazılır ve ekrandaki görsel
     Store logosundaki turuncu ışık diliyle TEK SEFER animasyonla değişir. Ekranda değilse bir sonraki gösterimde tek sefer.
   - M3U listesi silinince (umitImgCache.dropOwner) yalnız o listeye ait ve başka listede kullanılmayan görseller silinir.
   - Çerez 4 KB sınırlı olduğundan görsel tutamaz; özet bilgi localStorage'da ('umitImgCacheMeta').
   Kapatmak: localStorage.umitImgCache='0' · Arka plan indirme: localStorage.umitImgPrefetch='0' */
(function(){
  if(window.umitImgCache) return;
  try{ if(localStorage.getItem('umitImgCache')==='0') return; }catch(e){}
  if(typeof indexedDB==='undefined'||typeof fetch!=='function') return;
  var DB='umitImgCacheDB',ST='imgs',RF='refs',MAX_ITEMS=8000,MAX_ONE=3*1024*1024,MEM_MAX=1500;
  var REFRESH_BUDGET=500,refreshed=0,lastRefreshAt=0,lastChangedN=0,lastUnchangedN=0,failN=0;
  function ls(k,d){ try{ var v=localStorage.getItem(k); return v==null?d:v; }catch(e){ return d; } }
  function maxBytes(){ var m=parseInt(ls('umitImgMaxMB','300'),10); if(!(m>=20)) m=300; return m*1024*1024; }
  function refreshMs(){ var h=parseFloat(ls('umitImgRefreshH','12')); if(!(h>0)) h=12; return h*3600*1000; }
  function cellular(){ try{ var c=navigator.connection; return !!(c&&c.type==='cellular'); }catch(e){ return false; } }
  /* arka plan indirme/yenileme: veri tasarrufu açıksa ya da 'yalnız Wi-Fi' seçiliyken mobil veride yapılmaz */
  function bgAllowed(){ return online()&&!saveData()&&!(ls('umitImgWifiOnly','0')==='1'&&cellular()); }
  var dbP=null,known=new Set(),mem=new Map(),memN=new Set(),inflight=new Set(),bad=new Map(),q=[],busy=0,puts=0,keysLoaded=false,gaveUp=false;
  var rq=[],rbusy=0,rqSet=new Set(),changed=new Set(),curOwner=null,lazy=new Set(),lazyT=null;
  function remote(u){ return typeof u==='string'&&/^https?:\/\//i.test(u)&&u.indexOf(location.origin+'/')!==0; }
  function key(u){ var i=u.indexOf('#'); return i<0?u:u.slice(0,i); }
  function online(){ return navigator.onLine!==false; }
  function saveData(){ try{ var c=navigator.connection; return !!(c&&c.saveData); }catch(e){ return false; } }
  function open(){
    if(dbP) return dbP;
    dbP=new Promise(function(res){
      try{
        var r=indexedDB.open(DB,2);
        r.onupgradeneeded=function(){
          var d=r.result;
          if(!d.objectStoreNames.contains(ST)){ var s=d.createObjectStore(ST,{keyPath:'u'}); s.createIndex('f','f'); }
          if(!d.objectStoreNames.contains(RF)) d.createObjectStore(RF,{keyPath:'id'});
        };
        r.onsuccess=function(){ res(r.result); };
        r.onerror=r.onblocked=function(){ res(null); };
      }catch(e){ res(null); }
    });
    return dbP;
  }
  var readyP=null;
  function loadKeys(){
    if(readyP) return readyP;
    readyP=open().then(function(db){
      if(!db){ keysLoaded=true; return; }
      return new Promise(function(res){
        try{
          var r=db.transaction(ST,'readonly').objectStore(ST).getAllKeys();
          r.onsuccess=function(){ (r.result||[]).forEach(function(k){ known.add(k); }); keysLoaded=true; res(); };
          r.onerror=function(){ keysLoaded=true; res(); };
        }catch(e){ keysLoaded=true; res(); }
      });
    });
    return readyP;
  }
  /* kayıt oku → {url, n, f} */
  function getRec(u){
    var k=key(u),m=mem.get(k);
    if(m) return Promise.resolve({url:m,n:memN.has(k),f:Date.now(),fromMem:true});
    return open().then(function(db){
      if(!db) return null;
      return new Promise(function(res){
        try{
          var r=db.transaction(ST,'readonly').objectStore(ST).get(k);
          r.onsuccess=function(){
            var rec=r.result; if(!rec||!rec.b){ res(null); return; }
            try{
              var b=URL.createObjectURL(rec.b);
              if(mem.size>=MEM_MAX){ var o=mem.keys().next().value; mem.delete(o); memN.delete(o); }
              mem.set(k,b); known.add(k); if(rec.n) memN.add(k);
              res({url:b,n:!!rec.n,f:rec.f||0});
            }catch(e){ res(null); }
          };
          r.onerror=function(){ res(null); };
        }catch(e){ res(null); }
      });
    });
  }
  function meta(n,bytes){ try{ localStorage.setItem('umitImgCacheMeta',JSON.stringify({n:n,bytes:bytes,t:Date.now()})); }catch(e){} }
  function prune(db){
    try{
      var tx=db.transaction(ST,'readwrite'),idx=tx.objectStore(ST).index('f'),list=[],total=0;
      idx.openCursor().onsuccess=function(ev){
        var c=ev.target.result;
        if(c){ var v=c.value; list.push({k:c.primaryKey,s:v.s||0}); total+=v.s||0; c.continue(); return; }
        meta(list.length,total);
        if(list.length<=MAX_ITEMS&&total<=maxBytes()) return;
        var del=Math.ceil(list.length*0.2),st=tx.objectStore(ST);
        for(var i=0;i<del&&i<list.length;i++){ st.delete(list[i].k); known.delete(list[i].k); mem.delete(list[i].k); memN.delete(list[i].k); }
      };
    }catch(e){}
  }
  function putRec(rec){
    return open().then(function(db){
      if(!db) return;
      return new Promise(function(res){
        try{
          var tx=db.transaction(ST,'readwrite');
          tx.objectStore(ST).put(rec);
          tx.oncomplete=function(){ known.add(rec.u); if(++puts%40===0) prune(db); res(); };
          tx.onerror=tx.onabort=function(){ res(); };
        }catch(e){ res(); }
      });
    });
  }
  function hashBlob(b){
    try{
      if(window.crypto&&crypto.subtle&&b.arrayBuffer) return b.arrayBuffer().then(function(ab){ return crypto.subtle.digest('SHA-1',ab); }).then(function(d){
        var a=new Uint8Array(d),s=''; for(var i=0;i<a.length;i++) s+=(a[i]<16?'0':'')+a[i].toString(16); return s;
      });
    }catch(e){}
    return Promise.resolve('s'+b.size+(b.type||''));
  }
  function tryFetch(u,fresh){
    var ctl=typeof AbortController!=='undefined'?new AbortController():null,tm=setTimeout(function(){ try{ctl&&ctl.abort();}catch(e){} },12000);
    var opt={mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl?ctl.signal:undefined}; if(fresh) opt.cache='no-cache';
    return fetch(u,opt)
      .then(function(r){ clearTimeout(tm); if(!r.ok) throw 0; return r.blob(); })
      .then(function(b){ if(!b||!b.size||b.size>MAX_ONE) throw 0; if(b.type&&b.type.indexOf('image/')!==0) throw 0; return b; },function(e){ clearTimeout(tm); throw e; });
  }
  function viaProxy(u,fresh){
    if(/^https?:\/\/(wsrv\.nl|images\.weserv\.nl)\//i.test(u)) return Promise.reject(0);
    return tryFetch('https://wsrv.nl/?url='+encodeURIComponent(u.replace(/^https?:\/\//i,''))+'&w=320&output=webp&q=80',fresh);
  }
  function fetchBlob(u,fresh){ return tryFetch(u,fresh).catch(function(){ return viaProxy(u,fresh); }); }
  /* ilk kayıt */
  function grab(u){
    return fetchBlob(u,false).then(function(b){
      return hashBlob(b).then(function(h){ return putRec({u:key(u),b:b,f:Date.now(),s:b.size,h:h,n:false}); });
    },function(){ bad.set(key(u),Date.now()); failN++; });
  }
  function pump(){
    while(busy<3&&q.length){
      (function(u){
        busy++;
        grab(u).then(function(){},function(){}).then(function(){ busy--; inflight.delete(key(u)); pump(); });
      })(q.shift());
    }
  }
  function lazyFlush(){
    lazyT=null; if(!curOwner||!lazy.size) return;
    var id=curOwner,add=Array.from(lazy); lazy.clear();
    open().then(function(db){
      if(!db) return;
      try{
        var tx=db.transaction(RF,'readwrite'),st=tx.objectStore(RF),g=st.get(id);
        g.onsuccess=function(){ var cur=g.result?g.result.keys:[],s=new Set(cur); add.forEach(function(k){ s.add(k); }); st.put({id:id,keys:Array.from(s)}); };
      }catch(e){}
    });
  }
  function enqueue(u){
    if(!remote(u)) return;
    var k=key(u);
    if(curOwner){ lazy.add(k); if(!lazyT) lazyT=setTimeout(lazyFlush,3000); }
    if(known.has(k)||inflight.has(k)) return;
    var b=bad.get(k); if(b&&Date.now()-b<600000) return;
    if(!online()) return;
    inflight.add(k); q.push(u); pump();
  }
  /* ── arka plan yenileme ── */
  function queueRefresh(u){
    var k=key(u);
    if(rqSet.has(k)||refreshed>=REFRESH_BUDGET||!bgAllowed()) return;
    rqSet.add(k); rq.push(u); refreshed++;
    setTimeout(rpump,3000);
  }
  function rpump(){
    while(rbusy<2&&rq.length){
      (function(u){
        rbusy++;
        refreshOne(u).then(function(){},function(){}).then(function(){ rbusy--; rqSet.delete(key(u)); setTimeout(rpump,150); });
      })(rq.shift());
    }
  }
  function refreshOne(u){
    var k=key(u);
    return fetchBlob(u,true).then(function(nb){
      return hashBlob(nb).then(function(nh){
        return open().then(function(db){
          if(!db) return;
          return new Promise(function(res){
            try{
              var tx=db.transaction(ST,'readonly'),g=tx.objectStore(ST).get(k);
              g.onsuccess=function(){
                var old=g.result;
                var cmp=old&&old.h?Promise.resolve(old.h):(old&&old.b?hashBlob(old.b):Promise.resolve(''));
                cmp.then(function(oh){
                  if(old&&oh===nh){ lastUnchangedN++; lastRefreshAt=Date.now(); putRec({u:k,b:old.b,f:Date.now(),s:old.s||old.b.size,h:nh,n:!!old.n}).then(res); return; }
                  /* içerik değişti: yeni kaydet; ekranda varsa hemen, yoksa bir sonraki gösterimde TEK sefer animasyon */
                  var shown=isShown(k); lastChangedN++; lastRefreshAt=Date.now(); try{ umitDiagLog('Görsel değişti: '+k.slice(0,80)+(shown?' (ekranda, animasyonla)':' (sonraki gösterimde)')); }catch(e){}
                  putRec({u:k,b:nb,f:Date.now(),s:nb.size,h:nh,n:!shown}).then(function(){
                    mem.delete(k); memN.delete(k); if(!shown){ } 
                    changed.add(k); if(!window.__umitImgChT) window.__umitImgChT=setTimeout(applyChanged,400);
                    res();
                  });
                });
              };
              g.onerror=function(){ res(); };
            }catch(e){ res(); }
          });
        });
      });
    },function(){});
  }
  function isShown(k){
    try{ var l=document.querySelectorAll('img'); for(var i=0;i<l.length;i++){ var m=l[i]; if(m.__uo&&key(m.__uo)===k&&m.isConnected) return true; } }catch(e){}
    return false;
  }
  function applyChanged(){
    window.__umitImgChT=null;
    var keys=changed; changed=new Set();
    var imgs=[]; try{ imgs=Array.prototype.slice.call(document.querySelectorAll('img')); }catch(e){}
    keys.forEach(function(k){
      getRec(k).then(function(r){
        if(!r) return;
        imgs.forEach(function(img){
          if(img.__uo&&key(img.__uo)===k&&img.isConnected){ img.__ub=r.url; D.set.call(img,r.url); animate(img); }
        });
      });
    });
  }
  /* ── tek seferlik değişim animasyonu (Store logosundaki turuncu ışık dili) ── */
  function css(){
    if(document.getElementById('umit-imgswap-css')) return;
    var s=document.createElement('style'); s.id='umit-imgswap-css';
    s.textContent='@keyframes umitImgSwap{0%{opacity:0;transform:scale(.65) rotate(-10deg);filter:drop-shadow(0 0 0 rgba(249,115,22,0))}55%{opacity:1;transform:scale(1.12) rotate(2deg);filter:drop-shadow(0 0 14px rgba(249,115,22,.95))}100%{opacity:1;transform:scale(1) rotate(0);filter:drop-shadow(0 0 0 rgba(249,115,22,0))}}'+
      '@keyframes umitImgFade{from{opacity:0}to{opacity:1}}'+
      'img.umit-img-swap{animation:umitImgSwap .95s cubic-bezier(.2,.8,.2,1) 1 both!important}'+
      'html.perf-lite img.umit-img-swap,html.tv-device img.umit-img-swap{animation:umitImgFade .5s ease 1 both!important}'+
      '@media (prefers-reduced-motion:reduce){img.umit-img-swap{animation:umitImgFade .3s ease 1 both!important}}';
    (document.head||document.documentElement).appendChild(s);
  }
  function animate(img){
    try{
      css(); img.classList.remove('umit-img-swap'); void img.offsetWidth; img.classList.add('umit-img-swap');
      var done=function(){ img.classList.remove('umit-img-swap'); img.removeEventListener('animationend',done); };
      img.addEventListener('animationend',done);
    }catch(e){}
  }
  function clearNew(k){
    memN.delete(k);
    open().then(function(db){
      if(!db) return;
      try{
        var tx=db.transaction(ST,'readwrite'),st=tx.objectStore(ST),g=st.get(k);
        g.onsuccess=function(){ var r=g.result; if(r&&r.n){ r.n=false; st.put(r); } };
      }catch(e){}
    });
  }
  /* ── img.src köprüsü ── */
  var P=HTMLImageElement.prototype,D=Object.getOwnPropertyDescriptor(P,'src');
  function useRec(img,u,r){
    if(img.__uo!==u||img.__ub) return;
    img.__ub=r.url; D.set.call(img,r.url);
    var k=key(u);
    if(r.n){ animate(img); clearNew(k); }
    if(!r.fromMem&&r.f&&Date.now()-r.f>refreshMs()) queueRefresh(u);
    else if(r.fromMem&&!rqSet.has(k)&&!window.__umitRefChk) { /* bellekten gelenler için oturumda tek kontrol yeterli */ }
  }
  function fromCache(img,u){ getRec(u).then(function(r){ if(r) useRec(img,u,r); }); }
  function listen(img){
    if(img.__uL) return; img.__uL=1;
    img.addEventListener('load',function(){ if(img.__uo&&!img.__ub) enqueue(img.__uo); });
    img.addEventListener('error',function(){ if(img.__uo&&!img.__ub) fromCache(img,img.__uo); });
  }
  function hook(img,v){
    v=(v==null)?'':String(v);
    img.__pend=null;
    if(!remote(v)){ img.__uo=null; img.__ub=null; return D.set.call(img,v); }
    var k=key(v); img.__uo=v; img.__ub=null; listen(img);
    var m=mem.get(k);
    if(m){
      img.__ub=m; D.set.call(img,m);
      if(memN.has(k)){ animate(img); clearNew(k); }
      return;
    }
    if(!keysLoaded&&!gaveUp){
      /* açılışta anahtar listesi gelene kadar (en çok 400 ms) bekle → ağa gitmeden önbellekten ver */
      img.__pend=v; var done=false;
      var go=function(){ if(done) return; done=true; if(img.__pend!==v) return; img.__pend=null; hook(img,v); };
      loadKeys().then(go);
      setTimeout(function(){ if(done) return; gaveUp=true; go(); },400);
      return;
    }
    if(known.has(k)){
      img.__pend=v;
      getRec(v).then(function(r){
        if(img.__pend!==v) return; img.__pend=null;
        if(r) useRec(img,v,r); else D.set.call(img,v);
      });
      return;
    }
    D.set.call(img,v);
  }
  if(D&&D.set&&D.get){
    Object.defineProperty(P,'src',{configurable:true,enumerable:D.enumerable,
      get:function(){ var c=D.get.call(this); return (this.__uo&&this.__ub&&c===this.__ub)?this.__uo:c; },
      set:function(v){ try{ hook(this,v); }catch(e){ D.set.call(this,v); } }});
    var SA=Element.prototype.setAttribute;
    P.setAttribute=function(n,v){
      if(String(n).toLowerCase()==='src'){ try{ hook(this,v); return; }catch(e){} }
      return SA.apply(this,arguments);
    };
  }
  document.addEventListener('load',function(ev){
    var t=ev.target; if(!t||t.tagName!=='IMG'||t.__uL||t.__ub) return;
    var u=t.getAttribute('src'); if(remote(u)){ t.__uo=u; enqueue(u); }
  },true);
  document.addEventListener('error',function(ev){
    var t=ev.target; if(!t||t.tagName!=='IMG'||t.__uL||t.__ub) return;
    var u=t.getAttribute('src'); if(remote(u)){ t.__uo=u; fromCache(t,u); }
  },true);
  try{
    var pend=[],sched=false;
    var flush=function(){
      sched=false; var l=pend.splice(0);
      l.forEach(function(img){
        if(img.__uL||img.__ub||!img.isConnected) return;
        var u=img.getAttribute('src'); if(!remote(u)) return;
        var k=key(u); if(!(known.has(k)||mem.has(k))) return;
        img.__uo=u; getRec(u).then(function(r){ if(r&&img.getAttribute('src')===u) useRec(img,u,r); });
      });
    };
    new MutationObserver(function(ms){
      for(var i=0;i<ms.length;i++){
        var a=ms[i].addedNodes;
        for(var j=0;j<a.length;j++){
          var n=a[j]; if(n.nodeType!==1) continue;
          if(n.tagName==='IMG') pend.push(n);
          else if(n.querySelectorAll){ var im=n.querySelectorAll('img[src]'); for(var x=0;x<im.length&&x<200;x++) pend.push(im[x]); }
        }
      }
      if(pend.length&&!sched){ sched=true; (window.requestAnimationFrame||setTimeout)(flush); }
    }).observe(document.documentElement,{childList:true,subtree:true});
  }catch(e){}
  /* ── liste sahipliği (M3U silinince görselleri de sil) ── */
  function allRefs(db){
    return new Promise(function(res){
      try{ var r=db.transaction(RF,'readonly').objectStore(RF).getAll(); r.onsuccess=function(){ res(r.result||[]); }; r.onerror=function(){ res([]); }; }catch(e){ res([]); }
    });
  }
  function deleteKeys(db,keys){
    if(!keys.length) return Promise.resolve(0);
    return new Promise(function(res){
      try{
        var tx=db.transaction(ST,'readwrite'),st=tx.objectStore(ST);
        keys.forEach(function(k){ st.delete(k); known.delete(k); mem.delete(k); memN.delete(k); });
        tx.oncomplete=function(){ res(keys.length); }; tx.onerror=tx.onabort=function(){ res(0); };
      }catch(e){ res(0); }
    });
  }
  function orphans(db,keys,exceptId){
    return allRefs(db).then(function(all){
      var used=new Set(); all.forEach(function(r){ if(r.id!==exceptId&&r.keys) r.keys.forEach(function(k){ used.add(k); }); });
      return keys.filter(function(k){ return !used.has(k); });
    });
  }
  function tag(id,urls){
    id=String(id||''); if(!id) return Promise.resolve();
    var s=new Set(); (urls||[]).forEach(function(u){ if(s.size<30000&&remote(u)) s.add(key(u)); });
    var keys=Array.from(s);
    return open().then(function(db){
      if(!db) return;
      return new Promise(function(res){
        try{
          var tx=db.transaction(RF,'readwrite'),st=tx.objectStore(RF),g=st.get(id);
          g.onsuccess=function(){
            var old=(g.result&&g.result.keys)||[];
            var lazyK=curOwner===id?Array.from(lazy):[];
            lazyK.forEach(function(k){ s.add(k); });
            var nk=Array.from(s);
            st.put({id:id,keys:nk});
            tx.oncomplete=function(){
              var removed=old.filter(function(k){ return !s.has(k); });
              if(!removed.length){ res(); return; }
              orphans(db,removed,id).then(function(o){ return deleteKeys(db,o); }).then(function(){ res(); });
            };
          };
          g.onerror=function(){ res(); };
        }catch(e){ res(); }
      });
    });
  }
  function dropOwner(id){
    id=String(id||''); if(!id) return Promise.resolve(0);
    return open().then(function(db){
      if(!db) return 0;
      return new Promise(function(res){
        try{
          var tx=db.transaction(RF,'readwrite'),st=tx.objectStore(RF),g=st.get(id);
          g.onsuccess=function(){
            var old=(g.result&&g.result.keys)||[]; st.delete(id);
            tx.oncomplete=function(){
              orphans(db,old,id).then(function(o){ return deleteKeys(db,o); }).then(function(n){
                try{ prune(db); }catch(e){}
                res(n);
              });
            };
          };
          g.onerror=function(){ res(0); };
        }catch(e){ res(0); }
      });
    });
  }
  /* ── dış API ── */
  window.umitImgCache={
    url:function(u){ if(!remote(u)) return Promise.resolve(u); enqueue(u); return getRec(u).then(function(r){ return r?r.url:u; }); },
    owner:function(id){ curOwner=id?String(id):null; },
    tag:tag,
    dropOwner:dropOwner,
    prefetch:function(urls,max){
      try{
        if(localStorage.getItem('umitImgPrefetch')==='0') return;
        var list=[],seen={}; (urls||[]).forEach(function(u){ if(list.length<(max||3000)&&remote(u)&&!seen[u]){ seen[u]=1; list.push(u); } });
        var i=0;
        var step=function(){
          if(i>=list.length) return;
          if(!bgAllowed()){ setTimeout(step,15000); return; }
          if(q.length<6){ for(var n=0;n<12&&i<list.length;n++) enqueue(list[i++]); }
          setTimeout(step,1500);
        };
        (window.requestIdleCallback||function(f){ setTimeout(f,4000); })(function(){ loadKeys().then(step); });
      }catch(e){}
    },
    diag:function(){
      var s=this.stats(),c=navigator.connection||{};
      return {n:s.n||known.size,bytes:s.bytes||0,metaAt:s.t||0,known:known.size,mem:mem.size,queue:q.length+busy,refreshQ:rq.length+rbusy,refreshed:refreshed,
        lastRefreshAt:lastRefreshAt,changed:lastChangedN,unchanged:lastUnchangedN,fail:failN,bg:bgAllowed(),owner:curOwner,
        maxMB:Math.round(maxBytes()/1048576),refreshH:Math.round(refreshMs()/3600000),wifiOnly:ls('umitImgWifiOnly','0')==='1',
        conn:(c.type||'?')+'/'+(c.effectiveType||'?')+(c.saveData?'/saveData':''),online:online()};
    },
    stats:function(){ try{ return JSON.parse(localStorage.getItem('umitImgCacheMeta')||'null')||{n:known.size,bytes:0}; }catch(e){ return {n:known.size,bytes:0}; } },
    clear:function(){
      return open().then(function(db){
        if(!db) return;
        return new Promise(function(res){
          try{
            var tx=db.transaction([ST,RF],'readwrite'); tx.objectStore(ST).clear(); tx.objectStore(RF).clear();
            tx.oncomplete=function(){ known.clear(); mem.clear(); memN.clear(); meta(0,0); res(); }; tx.onerror=function(){ res(); };
          }catch(e){ res(); }
        });
      });
    }
  };
  loadKeys();
  try{ if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(function(){}); }catch(e){}
})();
window.umitImgCacheClear=function(btn){
  try{ window.umitImgCache.clear().then(function(){ try{ if(typeof toast==='function') toast('Görsel önbelleği temizlendi','ok'); }catch(e){} umitImgCacheLabel(); }); }catch(e){}
};
window.umitImgCacheLabel=function(){
  try{ var el=document.getElementById('as-imgcache-val'); if(!el||!window.umitImgCache) return; var s=window.umitImgCache.stats(); el.textContent=(s.n||0)+' görsel · '+((s.bytes||0)/1048576).toFixed(1)+' MB'; }catch(e){}
};

/* ── Tanı günlüğü (PiP + önbellek): localStorage 'umitDiagLog', son 40 satır ── */
window.umitDiagLog=function(msg){
  try{
    var a=JSON.parse(localStorage.getItem('umitDiagLog')||'[]'); a.push(new Date().toLocaleTimeString('tr-TR')+'  '+String(msg).slice(0,220));
    if(a.length>40) a=a.slice(-40); localStorage.setItem('umitDiagLog',JSON.stringify(a));
  }catch(e){}
};
