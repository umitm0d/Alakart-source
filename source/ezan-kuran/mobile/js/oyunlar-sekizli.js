(function () {
  'use strict';

  const GAMES = {
    ayet:{title:'Ayeti Tamamla',icon:'📖',color:'#8068d6',questions:[
      ['“Şüphesiz güçlükle beraber ... vardır.”',['kolaylık','sabır','hikmet','rahmet'],'kolaylık','İnşirah Suresi, 5–6.'],
      ['“Allah sabredenlerle ...”',['beraberdir','konuşur','sevinir','buluşur'],'beraberdir','Bakara Suresi, 153.'],
      ['“Kalpler ancak Allah’ı anmakla ... bulur.”',['huzur','güç','cesaret','bilgi'],'huzur','Ra‘d Suresi, 28.'],
      ['“Oku! Yaratan Rabbinin ...”',['adıyla','izniyle','kitabıyla','nuruyla'],'adıyla','Alak Suresi, 1.']
    ]},
    namaz:{title:'Namaz Ustası',icon:'🕌',color:'#168b7a',order:true,questions:[
      ['Bir rekâtın temel hareketlerini sırala.',['Kıyam','Rükû','Secde','Oturma'],['Kıyam','Rükû','Secde','Oturma'],'Kıyamdan sonra rükû ve secdeler gelir.'],
      ['Abdestin bölümlerini sırala.',['Yüzü yıkama','Kolları yıkama','Başı mesh etme','Ayakları yıkama'],['Yüzü yıkama','Kolları yıkama','Başı mesh etme','Ayakları yıkama'],'Bu sıra sünnete uygun uygulamadır.'],
      ['Namaza başlangıç adımlarını sırala.',['Niyet','İftitah tekbiri','Kıyam','Fâtiha'],['Niyet','İftitah tekbiri','Kıyam','Fâtiha'],'Niyetin ardından tekbirle başlanır.']
    ]},
    yolculuk:{title:'İslami Bilgi Yolculuğu',icon:'🗺️',color:'#c78d31',questions:[
      ['Mekke • Kâbe hangi mescidin merkezindedir?',['Mescid-i Haram','Mescid-i Nebevî','Mescid-i Aksâ','Kuba Mescidi'],'Mescid-i Haram','Yolculuğun ilk durağı Mekke.'],
      ['Medine • Peygamberimizin hicret ettiği şehir?',['Medine','Taif','Kudüs','Şam'],'Medine','Hicret yeni bir dönemin başlangıcıdır.'],
      ['Kudüs • Müslümanların ilk kıblesi?',['Mescid-i Aksâ','Kuba Mescidi','Mescid-i Haram','Mescid-i Nebevî'],'Mescid-i Aksâ','Kudüs önemli bir manevi duraktır.'],
      ['Arafat • Haccın temel vakfesi nerede yapılır?',['Arafat','Mina','Müzdelife','Safa'],'Arafat','Arafat vakfesi haccın farzlarındandır.']
    ]},
    sure:{title:'Sureyi Tanı',icon:'📜',color:'#447bd4',questions:[
      ['Kur’an’ın ilk suresi?',['Fâtiha','Bakara','İhlâs','Yâsîn'],'Fâtiha','Fâtiha “açılış” anlamına gelir.'],
      ['Kur’an’ın en uzun suresi?',['Bakara','Nisâ','Mâide','Kehf'],'Bakara','Bakara Suresi 286 ayettir.'],
      ['Allah’ın birliğini özlü biçimde anlatan sure?',['İhlâs','Felak','Nâs','Kevser'],'İhlâs','İhlâs tevhid inancını anlatır.'],
      ['Kur’an’ın en kısa suresi?',['Kevser','Asr','Nasr','Kureyş'],'Kevser','Kevser Suresi üç ayettir.']
    ]},
    vakit:{title:'Ezan Vakti',icon:'🌅',color:'#d46d45',questions:[
      ['Tan yerinin ağarmasıyla başlayan vakit?',['İmsak','Öğle','İkindi','Yatsı'],'İmsak','İmsak oruca başlama vaktidir.'],
      ['Güneş tepe noktasını geçince hangi vakit girer?',['Öğle','Sabah','Akşam','Yatsı'],'Öğle','Öğle vakti zevalden sonra başlar.'],
      ['Güneş battığında hangi vakit girer?',['Akşam','İkindi','Yatsı','Sabah'],'Akşam','İftar da bu vakitle yapılır.'],
      ['Akşam aydınlığı kaybolduğunda hangi vakit?',['Yatsı','İmsak','Öğle','İkindi'],'Yatsı','Yatsı gecenin namazıdır.']
    ]},
    elifba:{title:'Elif-Ba Hafıza Kartları',icon:'🔤',color:'#9b62c7',questions:[
      ['“ا” harfinin adı nedir?',['Elif','Be','Te','Se'],'Elif','Arap alfabesinin ilk harfidir.'],
      ['“ب” harfinin adı nedir?',['Be','Nun','Ye','Cim'],'Be','Altında bir nokta vardır.'],
      ['Üstünde iki nokta bulunan “ت” hangisidir?',['Te','Se','Be','Pe'],'Te','Te’nin üstünde iki nokta bulunur.'],
      ['“م” harfinin adı nedir?',['Mim','Lam','Kef','Vav'],'Mim','Muhammed kelimesinin ilk harfidir.']
    ]},
    hadis:{title:'Hadis Eşleştirme',icon:'🤝',color:'#2e9b75',questions:[
      ['“Ameller niyetlere göredir.” konusu?',['Niyet','Temizlik','Komşuluk','Ticaret'],'Niyet','Davranışların değerinde niyet önemlidir.'],
      ['“Temizlik imanın yarısıdır.” konusu?',['Temizlik','Sabır','İlim','Zekât'],'Temizlik','Maddi ve manevi temizliği anlatır.'],
      ['“En hayırlınız Kur’an’ı öğrenen ve öğretendir.” konusu?',['Kur’an eğitimi','Ticaret','Yolculuk','Spor'],'Kur’an eğitimi','Öğrenmek ve öğretmek teşvik edilir.'],
      ['Kendisi için istediğini kardeşi için istemek?',['Kardeşlik','Yemek','Uyku','Seyahat'],'Kardeşlik','Diğerkâmlığı öğretir.']
    ]},
    gunler:{title:'Dini Günler Takvimi',icon:'🗓️',color:'#b78338',questions:[
      ['Ramazan ayının sonunda kutlanan bayram?',['Ramazan Bayramı','Kurban Bayramı','Mevlid Kandili','Aşure Günü'],'Ramazan Bayramı','Ramazan Bayramı üç gündür.'],
      ['Hac döneminde kutlanan bayram?',['Kurban Bayramı','Ramazan Bayramı','Miraç Kandili','Regaib Kandili'],'Kurban Bayramı','Zilhicce ayında kutlanır.'],
      ['Kur’an’ın indirilmeye başlandığı gece?',['Kadir Gecesi','Berat Gecesi','Miraç Gecesi','Mevlid Gecesi'],'Kadir Gecesi','Ramazan ayındadır.'],
      ['Hicri yılın ilk ayı?',['Muharrem','Ramazan','Recep','Şaban'],'Muharrem','Hicri takvimin ilk ayıdır.']
    ]}
  };

  let game, pool=[], current, locked=false, score=0, streak=0, order=[];
  const shuffle=a=>{a=a.slice();for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function hud(){document.getElementById('sekizliGameScore').textContent=score;document.getElementById('sekizliGameStreak').textContent=streak}
  function next(){
    locked=false;order=[];if(!pool.length)pool=shuffle(game.questions);current=pool.pop();
    document.getElementById('sekizliGameQuestion').textContent=current[0];
    document.getElementById('sekizliGameStage').textContent=game.order?'DOĞRU SIRAYI KUR':'YENİ SORU';
    const values=shuffle(current[1]);
    document.getElementById('sekizliGameOptions').innerHTML=values.map(v=>`<button data-value="${esc(v)}" onclick="${game.order?'sekizliSirala':'sekizliCevapla'}(this)">${esc(v)}</button>`).join('');
    const f=document.getElementById('sekizliGameFeedback');f.textContent=game.order?'Öğelere doğru sırayla dokunun.':'Doğru seçeneği bulun.';f.className='sekizli-game-feedback';hud();
  }
  function finish(ok,button){
    if(locked)return;locked=true;document.querySelectorAll('#sekizliGameOptions button').forEach(b=>b.disabled=true);
    const f=document.getElementById('sekizliGameFeedback');
    if(ok){streak++;const p=20+Math.min(streak*5,25);score+=p;if(typeof ekleOyunPuani==='function')ekleOyunPuani(p);f.textContent=`Doğru! +${p} puan • ${current[3]}`;f.className='sekizli-game-feedback is-correct';if(navigator.vibrate)navigator.vibrate(35)}
    else{streak=0;if(button)button.classList.add('is-wrong');f.textContent=`Doğru cevap: ${Array.isArray(current[2])?current[2].join(' → '):current[2]}. ${current[3]}`;f.className='sekizli-game-feedback is-wrong'}
    hud();setTimeout(next,2100);
  }
  window.acSekizliOyun=k=>{game=GAMES[k];if(!game)return;pool=[];score=streak=0;const m=document.getElementById('modal_sekizli_oyun');m.style.setProperty('--sekizli-accent',game.color);document.getElementById('sekizliGameIcon').textContent=game.icon;document.getElementById('sekizliGameTitle').textContent=game.title;m.style.display='flex';next()};
  window.kapatSekizliOyun=()=>{document.getElementById('modal_sekizli_oyun').style.display='none';game=null};
  window.sekizliCevapla=b=>{if(!locked)finish(b.dataset.value===current[2],b)};
  window.sekizliSirala=b=>{if(locked||b.disabled)return;b.disabled=true;b.classList.add('is-selected');order.push(b.dataset.value);b.textContent=`${order.length}. ${b.dataset.value}`;if(order.length===current[2].length)finish(order.every((v,i)=>v===current[2][i]),b)};
})();

(function () {
  'use strict';
  const SIZE=7, TILES=['☾','✦','🏮','🌹','📿','📖'];
  let board=[], selected=null, score=0, moves=24, busy=false;
  const index=(r,c)=>r*SIZE+c;
  const adjacent=(a,b)=>Math.abs(Math.floor(a/SIZE)-Math.floor(b/SIZE))+Math.abs(a%SIZE-b%SIZE)===1;

  function tileFor(r,c){
    let options=TILES.slice();
    if(c>1&&board[index(r,c-1)]===board[index(r,c-2)])options=options.filter(x=>x!==board[index(r,c-1)]);
    if(r>1&&board[index(r-1,c)]===board[index(r-2,c)])options=options.filter(x=>x!==board[index(r-1,c)]);
    return options[Math.floor(Math.random()*options.length)];
  }
  function render(){
    const el=document.getElementById('nurBahcesiBoard');if(!el)return;
    el.innerHTML=board.map((v,i)=>`<button type="button" class="nb-tile ${selected===i?'selected':''}" data-index="${i}" onclick="nurBahcesiSec(${i})">${v||''}</button>`).join('');
    document.getElementById('nbScore').textContent=score;document.getElementById('nbMoves').textContent=moves;
  }
  function matches(){
    const set=new Set();
    for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE-2;c++){const a=index(r,c),v=board[a];if(v&&v===board[a+1]&&v===board[a+2]){let k=c;while(k<SIZE&&board[index(r,k)]===v)set.add(index(r,k++));}}
    for(let c=0;c<SIZE;c++)for(let r=0;r<SIZE-2;r++){const a=index(r,c),v=board[a];if(v&&v===board[a+SIZE]&&v===board[a+SIZE*2]){let k=r;while(k<SIZE&&board[index(k,c)]===v)set.add(index(k++,c));}}
    return [...set];
  }
  function refill(){
    for(let c=0;c<SIZE;c++){const values=[];for(let r=SIZE-1;r>=0;r--)if(board[index(r,c)])values.push(board[index(r,c)]);for(let r=SIZE-1;r>=0;r--)board[index(r,c)]=values[SIZE-1-r]||TILES[Math.floor(Math.random()*TILES.length)];}
  }
  function resolve(chain){
    const found=matches();
    if(!found.length){busy=false;render();if(score>=1200){message('Bahçe nurlandı! Hedef tamamlandı. +200 puan','good');if(typeof ekleOyunPuani==='function')ekleOyunPuani(200)}else if(moves<=0)message('Hamleler bitti. Yeniden deneyebilirsiniz.','bad');return;}
    found.forEach(i=>board[i]=null);score+=found.length*20*chain;message(chain>1?`${chain}x zincir! +${found.length*20*chain}`:`${found.length} taş eşleşti!`,'good');render();
    setTimeout(()=>{refill();render();setTimeout(()=>resolve(chain+1),220)},240);
  }
  function message(text,type){const el=document.getElementById('nbMessage');if(el){el.textContent=text;el.className='nur-bahcesi-message '+(type||'');}}
  window.acNurBahcesi=()=>{document.getElementById('modal_nur_bahcesi').style.display='flex';baslatNurBahcesi()};
  window.kapatNurBahcesi=()=>{document.getElementById('modal_nur_bahcesi').style.display='none'};
  window.baslatNurBahcesi=()=>{board=[];selected=null;score=0;moves=24;busy=false;for(let r=0;r<SIZE;r++)for(let c=0;c<SIZE;c++)board.push(tileFor(r,c));message('Yan yana iki taşı değiştir ve üçlü eşleştir.');render()};
  window.nurBahcesiSec=i=>{
    if(busy||moves<=0)return;
    if(selected===null){selected=i;render();return}
    if(selected===i){selected=null;render();return}
    if(!adjacent(selected,i)){selected=i;render();return}
    const first=selected;selected=null;[board[first],board[i]]=[board[i],board[first]];
    if(!matches().length){[board[first],board[i]]=[board[i],board[first]];message('Bu değişim eşleşme oluşturmuyor.','bad');render();return}
    moves--;busy=true;render();resolve(1);
  };
})();
