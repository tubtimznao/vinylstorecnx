/* Chiangmai Vinyl — front end.
   Cart lives in localStorage. Community posts, submissions and site settings live in Supabase (see cloud.js). */
(() => {
'use strict';
const $=s=>document.querySelector(s), main=$('#main');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>'฿'+Number(n||0).toLocaleString('en-US');
const C=window.CLOUD||{enabled:false};
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{toast('Your browser blocked saving — data lasts until you close this page')}}
let toastTimer;
function toast(text){$('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3200)}
const palette=['#586158','#67503b','#454c61','#6a4c46','#394d51','#5d5945'];
function media(src,title,index=0,tag=''){return `<div class="media" style="--tile:${palette[index%palette.length]}"><span class="placeholder">${esc(title)}</span>${src?`<img src="${esc(src)}" alt="${esc(title)}" loading="lazy">`:''}<span class="number">ARCHIVE / ${String(index+1).padStart(2,'0')}</span>${tag?`<span class="tag">${esc(tag)}</span>`:''}</div>`}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true},true);
function header(title,id){return `<div class="dialog-head"><h2 id="${id}">${title}</h2><button class="close" type="button" data-close aria-label="Close">✕</button></div>`}
const deviceId=(()=>{let d=localStorage.getItem('cv-device');if(!d){d=(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2)).replace(/-/g,'');try{localStorage.setItem('cv-device',d)}catch{}}return d})();
const ago=iso=>{const s=(Date.now()-new Date(iso))/1000;if(!isFinite(s))return '';if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';if(s<86400*30)return Math.floor(s/86400)+' d ago';return new Date(iso).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};

function start(){
const {stores,products,genres,events}=window.CATALOG;
const songs=window.CATALOG.songs||[];

/* =====================================================================
   Linear algebra: taste vectors + cosine similarity
   ===================================================================== */
const DIM=8;
const vec=v=>Array.from({length:DIM},(_,i)=>Number(Array.isArray(v)?v[i]:0)||0);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const len=a=>Math.sqrt(dot(a,a));
const unit=a=>{const l=len(a);return l?a.map(x=>x/l):a};
const cosine=(a,b)=>{const d=len(a)*len(b);return d?dot(a,b)/d:0};
const GENRE_VEC={jazz:[1,0,0,.2,0,0,0,0],rock:[0,1,.2,0,0,0,0,0],pop:[0,.1,1,0,.2,0,.1,0],soul:[.2,0,.2,1,.4,0,0,0],funk:[.2,0,.2,1,.4,0,0,0],'city pop':[.2,0,.7,.5,.7,0,.3,0],disco:[0,0,.3,.5,1,0,.1,0],'hip':[0,0,.2,.2,.1,1,0,0],synth:[0,.1,.3,0,.3,0,1,0],electr:[0,0,.2,0,.4,0,1,0],thai:[0,0,.1,0,0,0,0,1],'luk':[0,0,.1,0,0,0,0,1]};
function genreVec(g){const s=String(g||'').toLowerCase();if(GENRE_VEC[s])return vec(GENRE_VEC[s]);const k=Object.keys(GENRE_VEC).find(k=>s.includes(k));return vec(k?GENRE_VEC[k]:[])}
const storeVec=s=>vec(s&&s.vec);
function productVec(p){if(Array.isArray(p.vec))return vec(p.vec);const s=stores.find(x=>x.id===p.storeId);const g=unit(genreVec(p.genre)),sv=unit(storeVec(s));return unit(g.map((x,i)=>.6*x+.4*sv[i]))}
function taste(){const t=read('cv-taste',null);if(!t||!Array.isArray(t.songs))return null;const picked=songs.filter(s=>t.songs.includes(s.id));if(!picked.length)return null;const u=picked.reduce((acc,s)=>acc.map((x,i)=>x+unit(vec(s.vec))[i]),vec([]));return{songs:picked,u:u.map(x=>x/picked.length)}}
function rankStores(u){return stores.map(s=>({s,score:cosine(u,storeVec(s))})).sort((a,b)=>b.score-a.score)}
function rankProducts(u){return products.map(p=>({p,score:cosine(u,productVec(p))})).sort((a,b)=>b.score-a.score)}

/* =====================================================================
   Header search (centre of the top bar)
   ===================================================================== */
function initSearch(){
 const form=$('#header-search'),input=$('#site-search'),panel=$('#search-panel');if(!form)return;
 const hint=window.CVA&&CVA.state.theme.searchHint;if(hint)input.placeholder=hint;
 const clean=v=>String(v??'').normalize('NFC').toLowerCase().trim();
 let items=[],active=-1;
 function close(){panel.hidden=true;input.setAttribute('aria-expanded','false');active=-1}
 function render(){
  const q=clean(input.value);
  if(!q){close();return}
  const shopHits=stores.filter(s=>clean(`${s.name} ${s.area} ${s.tag}`).includes(q)).slice(0,5);
  const recHits=products.filter(p=>clean(`${p.title} ${p.artist} ${p.genre} ${p.format}`).includes(q)).slice(0,8);
  const artists=[...new Set(products.map(p=>p.artist).filter(a=>clean(a).includes(q)))].slice(0,4);
  items=[];let html='';
  const group=(label,rows)=>{if(rows.length)html+=`<p class="sp-label">${label}</p>`+rows.join('')};
  group('Shops',shopHits.map(s=>{items.push({type:'shop',id:s.id});return `<a class="sp-item" role="option" href="store.html?id=${s.id}" data-i="${items.length-1}"><span class="sp-thumb" style="background-image:url('${esc(s.image)}')"></span><span><strong>${esc(s.name)}</strong><small>${esc(s.area)} · ${esc(s.tag)}</small></span></a>`}));
  group('Artists',artists.map(a=>{items.push({type:'artist',name:a});return `<button type="button" class="sp-item" role="option" data-artist="${esc(a)}" data-i="${items.length-1}"><span class="sp-thumb sp-icon">♫</span><span><strong>${esc(a)}</strong><small>Artist</small></span></button>`}));
  group('Records &amp; tapes',recHits.map(p=>{const s=stores.find(x=>x.id===p.storeId);items.push({type:'product',id:p.id});return `<button type="button" class="sp-item" role="option" data-product="${p.id}" data-i="${items.length-1}"><span class="sp-thumb" style="background-image:url('${esc(p.image)}')"></span><span><strong>${esc(p.title)}</strong><small>${esc(p.artist)} · ${p.format} · ${esc(s?.name||'')}</small></span><span class="price">${money(p.price)}</span></button>`}));
  panel.innerHTML=html||`<p class="sp-empty">Nothing found for “${esc(input.value.trim())}”. Try a shorter word.</p>`;
  panel.hidden=false;input.setAttribute('aria-expanded','true');active=-1;
 }
 function highlight(i){const els=[...panel.querySelectorAll('.sp-item')];if(!els.length)return;active=(i+els.length)%els.length;els.forEach((e,j)=>e.classList.toggle('on',j===active));els[active].scrollIntoView({block:'nearest'})}
 input.addEventListener('input',render);
 input.addEventListener('focus',()=>{if(input.value.trim())render()});
 input.addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();highlight(active+1)}
  else if(e.key==='ArrowUp'){e.preventDefault();highlight(active-1)}
  else if(e.key==='Escape'){close();input.blur()}
 });
 form.addEventListener('submit',e=>{e.preventDefault();const els=[...panel.querySelectorAll('.sp-item')];const el=els[Math.max(0,active)];if(el)el.click()});
 panel.addEventListener('click',e=>{
  const a=e.target.closest('[data-artist]');
  if(a){input.value=a.dataset.artist;render();input.focus();return}
  if(e.target.closest('[data-product]'))close();
 });
 document.addEventListener('click',e=>{if(!form.contains(e.target))close()});
}

/* =====================================================================
   Taste quiz (first visit on Home) — pick 3–5 songs, or skip
   ===================================================================== */
function openTaste(){
 let d=$('#taste-dialog');
 if(!d){d=document.createElement('dialog');d.id='taste-dialog';d.className='taste-dialog';d.setAttribute('aria-labelledby','taste-title');document.body.append(d)}
 const picked=new Set((read('cv-taste',{songs:[]}).songs||[]).filter(id=>songs.some(s=>s.id===id)));
 d.innerHTML=`<div class="taste-head"><div><span class="eyebrow">FIND YOUR SOUND</span><h2 id="taste-title">Pick 3–5 songs you love</h2><p class="muted">Every song is a vector of genres. We average your picks and match you with the shop and records closest to your taste using cosine similarity.</p></div><button type="button" class="close" data-taste-skip aria-label="Skip">Skip</button></div>
 <div class="taste-grid">${songs.map(s=>`<button type="button" class="taste-song" data-song="${esc(s.id)}" aria-pressed="${picked.has(s.id)}"><span class="taste-cover"${s.image?` style="background-image:url('${esc(s.image)}')"`:''}><span class="taste-check" aria-hidden="true">✓</span></span><strong>${esc(s.title)}</strong><small>${esc(s.artist)}</small></button>`).join('')}</div>
 <div class="taste-foot"><span id="taste-count" aria-live="polite"></span><div class="actions"><button type="button" data-taste-skip>Skip for now</button><button type="button" class="primary" id="taste-go">Match me</button></div></div>`;
 const count=d.querySelector('#taste-count'),go=d.querySelector('#taste-go');
 const sync=()=>{count.textContent=`${picked.size} / 5 selected`+(picked.size<3?` · pick ${3-picked.size} more`:'');go.disabled=picked.size<3;d.querySelectorAll('.taste-song').forEach(b=>{const on=picked.has(b.dataset.song);b.setAttribute('aria-pressed',on);b.disabled=!on&&picked.size>=5})};
 d.onclick=e=>{
  const b=e.target.closest('.taste-song');
  if(b){const id=b.dataset.song;picked.has(id)?picked.delete(id):picked.size<5&&picked.add(id);sync();return}
  if(e.target.closest('[data-taste-skip]')){save('cv-taste-skip',1);d.close();return}
  if(e.target===go){
   save('cv-taste',{songs:[...picked],at:Date.now()});save('cv-taste-skip',1);d.close();
   renderPersonal(true);
  }
 };
 d.addEventListener('cancel',()=>save('cv-taste-skip',1),{once:true});
 sync();d.showModal();
}
document.addEventListener('click',e=>{if(e.target.closest('[data-taste-open]'))openTaste()});

/* Hero = the best-matching shop for this visitor */
function renderPersonal(announce){
 const hero=$('#hero');if(!hero)return;
 const t=taste();
 const def=$('#hero-default'),per=$('#hero-personal');
 if(!t){per.hidden=true;def.hidden=false;hero.style.removeProperty('background');renderCoverflow(null);return}
 const ranked=rankStores(t.u),best=ranked[0];
 const pct=s=>Math.round(Math.max(0,s)*100);
 per.innerHTML=`<span class="eyebrow">PICKED FOR YOU · ${pct(best.score)}% MATCH</span><h1>${esc(best.s.name)}</h1><p>${esc(best.s.description.length>190?best.s.description.slice(0,187)+'…':best.s.description)}</p>
 <div class="match-bars" aria-label="Your closest shops">${ranked.slice(0,3).map(r=>`<div class="match-row"><span>${esc(r.s.name)}</span><span class="match-bar"><i style="width:${pct(r.score)}%"></i></span><b>${r.score.toFixed(2)}</b></div>`).join('')}<small>cosine similarity between your taste vector and each shop</small></div>
 <div class="actions"><a class="button primary" href="store.html?id=${best.s.id}">Visit the shop</a><button type="button" class="button" data-taste-open>Retake</button></div>`;
 per.hidden=false;def.hidden=true;
 hero.style.setProperty('background',`linear-gradient(90deg,rgba(10,17,15,.9),rgba(10,17,15,.35)),url('${best.s.image.replace(/'/g,"\\'")}') center/cover`,'important');
 hero.classList.add('is-personal');
 renderCoverflow(t);
 if(announce){window.scrollTo({top:0,behavior:'smooth'});toast(`Matched with ${best.s.name} · ${pct(best.score)}% match`)}
}

/* =====================================================================
   "For you" — vinyl sleeves with a spinning record; 15-second preview
   ===================================================================== */
let cf=null;
function renderCoverflow(t){
 const host=$('#coverflow');if(!host)return;
 if(cf)cf.destroy();
 let list;
 if(t)list=rankProducts(t.u).slice(0,12).map(x=>({...x.p,score:x.score}));
 else list=stores.map(s=>products.find(p=>p.storeId===s.id)).filter(Boolean).slice(0,10);
 const sec=$('#for-you');sec.querySelector('h2').dataset.default??=sec.querySelector('h2').textContent;
 sec.classList.toggle('no-taste',!t);
 cf=coverflow(host,list);
}
function coverflow(host,list){
 let index=0,drag=null,listening=false,audio=null,synth=null,stopT=null,raf=null,startedAt=0;
 const LIMIT=15000;
 host.innerHTML=`<div class="cf-stage" tabindex="0">${list.map((p,i)=>{const s=stores.find(x=>x.id===p.storeId);return `<article class="cf-item" data-i="${i}" aria-label="${esc(p.title)} by ${esc(p.artist)}"><div class="cf-sleeve"><div class="cf-disc"><div class="cf-label"${p.image?` style="background-image:url('${esc(p.image)}')"`:''}></div></div><div class="cf-cover">${p.image?`<img src="${esc(p.image)}" alt="" loading="lazy" draggable="false">`:`<span>${esc(p.title)}</span>`}<span class="cf-wear" aria-hidden="true"></span><span class="cf-format">${p.format==='Tape'?'CASSETTE':'33⅓ RPM'}</span></div></div><div class="cf-meta"><h3>${esc(p.title)}</h3><p>${esc(p.artist)} · ${esc(s?.name||'')}</p><div class="cf-row"><span class="price">${money(p.price)}</span>${p.score!=null?`<span class="cf-score">${Math.round(p.score*100)}% match</span>`:''}<button type="button" class="cf-open" data-product="${p.id}">Details</button></div></div></article>`}).join('')}</div>
 <div class="cf-controls"><button type="button" class="cf-prev" aria-label="Previous record">‹</button><button type="button" class="cf-play primary"><span class="cf-play-ic" aria-hidden="true">▶</span> <span class="cf-play-tx">Play 15s preview</span></button><button type="button" class="cf-next" aria-label="Next record">›</button></div>
 <div class="cf-progress" aria-hidden="true"><i></i></div><p class="cf-note muted" aria-live="polite"></p>`;
 const stage=host.querySelector('.cf-stage'),items=[...host.querySelectorAll('.cf-item')],bar=host.querySelector('.cf-progress i'),note=host.querySelector('.cf-note'),playBtn=host.querySelector('.cf-play');
 function layout(dx=0){
  const w=items[0]?items[0].offsetWidth:300;
  items.forEach((el,i)=>{
   const d=i-index+dx/(w*.62),a=Math.abs(d);
   el.style.transform=`translateX(calc(-50% + ${d*62}%)) translateZ(${-a*140}px) rotateY(${Math.max(-25,Math.min(25,-d*18))}deg) scale(${Math.max(.6,1-a*.16)})`;
   el.style.opacity=a<.5?1:a<1.5?.42:a<2.5?.16:0;
   el.style.zIndex=String(100-Math.round(a*10));
   el.classList.toggle('is-center',Math.round(d)===0&&!dx);
   el.style.pointerEvents=a>2.5?'none':'';
  });
 }
 function go(i){
  const n=Math.max(0,Math.min(list.length-1,i));
  if(n===index){layout();return}
  index=n;layout();
  if(listening)play();else stop();
 }
 /* --- sound: admin-uploaded file, or a gentle generated demo with vinyl crackle --- */
 function synthPlay(p){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  const ctx=new AC(),out=ctx.createGain();out.gain.value=0;out.connect(ctx.destination);
  out.gain.linearRampToValueAtTime(.5,ctx.currentTime+.6);
  const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buf.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.012+(Math.random()<.0007?(Math.random()*2-1)*.5:0);
  const noise=ctx.createBufferSource();noise.buffer=buf;noise.loop=true;noise.connect(out);noise.start();
  const seed=[...String(p.id)].reduce((a,c)=>a+c.charCodeAt(0),0);
  const roots=[220,246.9,261.6,196,174.6,233.1],root=roots[seed%roots.length];
  const prog=[[0,4,7],[5,9,12],[-3,0,4],[7,11,14]];
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1400;lp.connect(out);
  for(let bar=0;bar<8;bar++){
   const chord=prog[bar%4],t0=ctx.currentTime+.2+bar*1.9;
   chord.forEach((st,k)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=k?'triangle':'sine';o.frequency.value=root*Math.pow(2,st/12)*(k?1:.5);g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(.07,t0+.08);g.gain.exponentialRampToValueAtTime(.001,t0+1.85);o.connect(g);g.connect(lp);o.start(t0);o.stop(t0+1.9)});
  }
  return {stop(){try{out.gain.cancelScheduledValues(ctx.currentTime);out.gain.setValueAtTime(out.gain.value,ctx.currentTime);out.gain.linearRampToValueAtTime(0,ctx.currentTime+.25);setTimeout(()=>ctx.close(),350)}catch{}}};
 }
 function stopSound(){clearTimeout(stopT);cancelAnimationFrame(raf);if(audio){audio.pause();audio=null}if(synth){synth.stop();synth=null}bar.style.width='0%';items.forEach(el=>el.classList.remove('playing'))}
 function stop(){stopSound();playBtn.querySelector('.cf-play-ic').textContent='▶';playBtn.querySelector('.cf-play-tx').textContent='Play 15s preview';note.textContent=''}
 function tick(){const k=Math.min(1,(performance.now()-startedAt)/LIMIT);bar.style.width=k*100+'%';if(k<1)raf=requestAnimationFrame(tick)}
 function play(){
  stopSound();
  const p=list[index];if(!p)return;
  listening=true;
  items[index].classList.add('playing');
  playBtn.querySelector('.cf-play-ic').textContent='■';playBtn.querySelector('.cf-play-tx').textContent='Stop';
  const src=window.CVA?CVA.safeAudio(p.audio||''):p.audio;
  if(src){
   audio=new Audio(src);audio.currentTime=0;
   audio.play().catch(()=>{note.textContent='Could not play this preview.';});
   note.textContent=`Now playing · ${p.title} — 15-second preview`;
  }else{
   synth=synthPlay(p);
   note.textContent=`Demo sound for ${p.title} (the shop hasn't uploaded a preview yet)`;
  }
  startedAt=performance.now();tick();
  stopT=setTimeout(()=>{listening=false;stop()},LIMIT);
 }
 playBtn.onclick=()=>{if(audio||synth){listening=false;stop()}else play()};
 host.querySelector('.cf-prev').onclick=()=>go(index-1);
 host.querySelector('.cf-next').onclick=()=>go(index+1);
 stage.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();go(index-1)}if(e.key==='ArrowRight'){e.preventDefault();go(index+1)}if(e.key===' '||e.key==='Enter'){if(e.target===stage){e.preventDefault();playBtn.click()}}});
 stage.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;drag={x:e.clientX,dx:0,id:e.pointerId,moved:false};stage.classList.add('dragging')});
 stage.addEventListener('pointermove',e=>{if(!drag)return;drag.dx=e.clientX-drag.x;if(Math.abs(drag.dx)>6&&!drag.moved){drag.moved=true;try{stage.setPointerCapture(drag.id)}catch{}}if(drag.moved)layout(drag.dx)});
 const end=e=>{
  if(!drag)return;const {dx,moved}=drag;drag=null;stage.classList.remove('dragging');
  if(!moved){const it=e.target.closest('.cf-item');if(it){const i=Number(it.dataset.i);if(i===index){(audio||synth)?(listening=false,stop()):play()}else go(i)}return}
  const w=items[0].offsetWidth*.62;go(index-Math.round(dx/w)||index+(dx<-40?1:dx>40?-1:0));layout();
 };
 stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',()=>{drag=null;stage.classList.remove('dragging');layout()});
 let wheelT=0;stage.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)<Math.abs(e.deltaY))return;e.preventDefault();const now=Date.now();if(now-wheelT<350)return;wheelT=now;go(index+(e.deltaX>0?1:-1))},{passive:false});
 const ro=new ResizeObserver(()=>layout());ro.observe(stage);
 layout();
 return {destroy(){stop();ro.disconnect()}};
}

/* =====================================================================
   Stores, products, events, cart
   ===================================================================== */
let cart=read('cv-cart',[]);cart=Array.isArray(cart)?cart.filter(x=>products.some(p=>p.id===x.id)&&Number.isInteger(x.qty)&&x.qty>0).map(x=>({...x,qty:Math.min(x.qty,products.find(p=>p.id===x.id).stock)})):[];
let filter={store:0,format:'all',genre:'all',search:''};
function storeCard(s){return `<a class="store-card glass" href="store.html?id=${s.id}" aria-label="Open ${esc(s.name)}">${media(s.image,s.name,s.id-1,s.tag)}<div class="card-body"><h3>${esc(s.name)}</h3><div class="meta"><p>${esc(s.area)} · Chiang Mai</p><span class="eyebrow">VINYL + TAPE</span></div></div></a>`}
function eventCard(e){return `<article class="event-card glass">${media(e.image,e.title,e.id+1,e.type)}<div class="card-body"><span class="eyebrow">${esc(e.when)}</span><h3>${esc(e.title)}</h3><p>${esc(e.place)}${e.fee?` · ${esc(e.fee)}`:''}</p><p class="event-description">${esc(e.text)}</p><button data-event="${e.id}">Event details</button></div></article>`}
function intro(kicker,title,text){return `<div class="intro"><span class="eyebrow">${kicker}</span><h1>${esc(title)}</h1><p>${esc(text)}</p></div>`}
function featuredVinyl(){
 const picks=stores.flatMap(store=>products.filter(p=>p.storeId===store.id));
 return `<section class="section vinyl-feature" aria-labelledby="vinyl-feature-title"><div class="section-head"><div><span class="eyebrow">${stores.length} SHOPS / ${picks.length} RECORDS &amp; TAPES</span><h2 id="vinyl-feature-title">All ${picks.length} records and tapes</h2></div></div><div class="vinyl-slider-tools"><p class="muted">From ${stores.length} shops — slide to find a sound you like</p><div class="vinyl-slider-controls"><button type="button" id="vinyl-prev" aria-label="Scroll left" aria-controls="vinyl-track">‹</button><span id="vinyl-position" aria-live="polite" aria-atomic="true">1 / ${picks.length}</span><button type="button" id="vinyl-next" aria-label="Scroll right" aria-controls="vinyl-track">›</button></div></div><div class="vinyl-track" id="vinyl-track" role="region" aria-label="Featured records, scroll sideways to see all" tabindex="0">${picks.map((p,i)=>{const store=stores.find(s=>s.id===p.storeId);return `<article class="product-card glass vinyl-slide"><button class="vinyl-cover-button" data-product="${p.id}" aria-label="Details for ${esc(p.title)} from ${esc(store.name)}">${media(p.image,p.title,i,p.format)}</button><div class="card-body"><a class="vinyl-shop" href="store.html?id=${store.id}">${esc(store.name)}</a><h3>${esc(p.title)}</h3><p>${esc(p.artist)}</p><div class="meta"><span class="price">${money(p.price)}</span></div><button data-product="${p.id}">Details / Buy</button></div></article>`}).join('')}</div></section>`;
}
function initHomeSlider(){
 const track=$('#vinyl-track');if(!track)return;
 const cards=[...track.children],prev=$('#vinyl-prev'),next=$('#vinyl-next'),position=$('#vinyl-position');
 const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
 function update(){
  const max=Math.max(0,track.scrollWidth-track.clientWidth);
  prev.disabled=track.scrollLeft<=2;next.disabled=track.scrollLeft>=max-2;
  const left=track.getBoundingClientRect().left,right=left+track.clientWidth;
  const visible=cards.map((card,i)=>{const r=card.getBoundingClientRect();return r.right>left+8&&r.left<right-8?i+1:0}).filter(Boolean);
  position.textContent=visible.length?(visible[0]===visible.at(-1)?visible[0]:visible[0]+'–'+visible.at(-1))+' / '+cards.length:'0 / '+cards.length;
 }
 function step(direction){const width=cards[0].getBoundingClientRect().width+parseFloat(getComputedStyle(track).gap||0);track.scrollBy({left:direction*width,behavior:motion()})}
 prev.onclick=()=>step(-1);next.onclick=()=>step(1);
 track.addEventListener('scroll',update,{passive:true});
 track.addEventListener('keydown',event=>{if(event.target!==track)return;if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();step(event.key==='ArrowLeft'?-1:1)}});
 new ResizeObserver(update).observe(track);update();
}
function storePage(id){const s=stores.find(x=>x.id===id);if(!s)return intro('404','Shop not found','Please choose a shop from the Record Store menu.');filter={store:id,format:'all',genre:'all',search:''};document.title=s.name+' · Chiangmai Vinyl';return `<a class="back" href="stores.html">Back to all shops</a>${intro('RECORD STORE / '+String(id).padStart(2,'0'),s.name,s.description)}<div class="glass banner"><div class="actions"><span class="badge">${esc(s.area)} · Chiang Mai</span><span class="badge">Pick the albums you love</span><span class="badge">Vinyl &amp; Tape</span></div></div><div class="tabs" aria-label="Format"><button data-format="all" aria-pressed="true">All</button><button data-format="Vinyl" aria-pressed="false">Vinyl</button><button data-format="Tape" aria-pressed="false">Tape</button></div><div class="filters"><label>Genre<select id="genre"><option value="all">All genres</option>${genres.map(g=>`<option>${esc(g)}</option>`).join('')}</select></label><label>Search album or artist<input id="search" type="search" placeholder="Type what you want to hear"></label></div><p class="fineprint" id="result-count"></p><div id="products" class="grid products"></div>`}
function renderProducts(){const list=products.filter(p=>p.storeId===filter.store&&(filter.format==='all'||p.format===filter.format)&&(filter.genre==='all'||p.genre===filter.genre)&&`${p.title} ${p.artist}`.toLowerCase().includes(filter.search.toLowerCase()));$('#result-count').textContent=`${list.length} item${list.length===1?'':'s'} found`;
$('#products').innerHTML=list.length?list.map((p,i)=>`<article class="product-card glass">${media(p.image,p.title,i,p.format)}<div class="card-body"><span class="eyebrow">${esc(p.genre)} / ${p.year}</span><h3>${esc(p.title)}</h3><p>${esc(p.artist)}</p><div class="meta"><span class="price">${money(p.price)}</span><p>${p.stock} left</p></div><button data-product="${p.id}">Details / Buy</button></div></article>`).join(''):'<div class="empty glass">No items found — try another genre or search.</div>'}
function showProduct(id){const p=products.find(x=>x.id===id);if(!p)return;const d=$('#product-dialog');d.innerHTML=`${header('Album details','product-title')}<div class="product-detail">${media(p.image,p.title,p.storeId,p.format)}<div><span class="eyebrow">${esc(p.genre)} / ${p.year}</span><h2>${esc(p.title)}</h2><p>${esc(p.artist)}<br><span class="muted">${esc(stores.find(s=>s.id===p.storeId)?.name||'')}</span></p><p class="price">${money(p.price)}</p><p>${p.stock} left</p></div></div><p class="fineprint" style="margin-top:20px">${esc(p.note)}</p><div class="actions"><button class="primary" data-add="${p.id}">Add to cart</button><button data-buy="${p.id}">Buy now</button></div>`;d.showModal()}
function syncCart(){save('cv-cart',cart);const n=cart.reduce((n,x)=>n+x.qty,0);$('#cart-count').textContent=n;$('#open-cart').setAttribute('aria-label','Open cart, '+n+' item'+(n===1?'':'s'))}
function add(id){const p=products.find(x=>x.id===id),line=cart.find(x=>x.id===id);if(!p)return false;if((line?.qty||0)>=p.stock){toast('You already have all available copies');return false}if(line)line.qty++;else cart.push({id,qty:1});syncCart();toast('Added to cart');return true}
function totals(){const subtotal=cart.reduce((n,x)=>n+products.find(p=>p.id===x.id).price*x.qty,0);const shops=new Set(cart.map(x=>products.find(p=>p.id===x.id).storeId)).size;return{subtotal,shipping:shops*50,total:subtotal+shops*50}}
function summary(){const t=totals();return `<div class="total"><span>Subtotal</span><span>${money(t.subtotal)}</span></div><div class="total"><span>Shipping (฿50 per shop)</span><span>${money(t.shipping)}</span></div><div class="total strong"><span>Total</span><span>${money(t.total)}</span></div>`}
function showCart(){const d=$('#cart-dialog');d.innerHTML=header('Your cart','cart-title')+(cart.length?`${cart.map(x=>{const p=products.find(p=>p.id===x.id);return `<div class="cart-line"><div><strong>${esc(p.title)}</strong><p class="fineprint">${p.format} · ${esc(stores.find(s=>s.id===p.storeId).name)}</p><div class="quantity"><button data-qty="${p.id}" data-delta="-1" aria-label="Decrease ${esc(p.title)}">−</button><span>${x.qty}</span><button data-qty="${p.id}" data-delta="1" ${x.qty>=p.stock?'disabled':''} aria-label="Increase ${esc(p.title)}">+</button><button class="remove" data-remove="${p.id}">Remove</button></div></div><span class="price">${money(p.price*x.qty)}</span></div>`}).join('')}<div class="rule"></div>${summary()}<button class="primary" id="checkout" style="width:100%;margin-top:18px">Checkout</button>`:'<div class="empty"><p>Your cart is empty</p><a class="button primary" href="stores.html">Browse record shops</a></div>');if(!d.open)d.showModal()}
function checkout(){if(!cart.length)return;$('#cart-dialog').innerHTML=`${header('Delivery details','cart-title')}<form id="checkout-form"><p class="checkout-notice">Check your delivery details and items before contacting the shop to confirm your order.</p><label>Recipient name<input name="name" required maxlength="100" autocomplete="off"></label><label>Phone number<input name="phone" required type="tel" inputmode="tel" pattern="[0-9+ ()-]{8,20}" maxlength="20" autocomplete="off"></label><label>Delivery address<textarea name="address" required maxlength="500" autocomplete="off"></textarea></label><label>Postal code<input name="postal" required inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="off"></label><label>Payment<select name="payment"><option>Contact the shop to confirm payment</option></select></label>${summary()}<div class="actions"><button class="primary" type="submit">Review order</button><button type="button" id="back-cart">Back to cart</button></div></form>`}
function closeNav(){$('#sidebar').classList.remove('open');$('#scrim').hidden=true;$('#open-nav').setAttribute('aria-expanded','false')}
function openNav(){$('#sidebar').inert=false;$('#sidebar').classList.add('open');$('#scrim').hidden=false;$('#open-nav').setAttribute('aria-expanded','true');$('#close-nav').focus()}
$('#open-nav').onclick=openNav;$('#open-cart').onclick=showCart;

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-close'))b.closest('dialog').close();if(b.dataset.product)showProduct(b.dataset.product);if(b.dataset.add)add(b.dataset.add);if(b.dataset.buy){if(add(b.dataset.buy)){$('#product-dialog').close();showCart()}}if(b.dataset.format){filter.format=b.dataset.format;document.querySelectorAll('[data-format]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));renderProducts()}if(b.dataset.qty){const x=cart.find(x=>x.id===b.dataset.qty);if(!x)return;const stock=products.find(p=>p.id===x.id).stock;x.qty=Math.min(stock,x.qty+Number(b.dataset.delta));cart=cart.filter(x=>x.qty>0);syncCart();showCart()}if(b.dataset.remove){cart=cart.filter(x=>x.id!==b.dataset.remove);syncCart();showCart()}if(b.id==='checkout')checkout();if(b.id==='back-cart')showCart();if(b.dataset.event){const ev=events.find(x=>x.id===Number(b.dataset.event));if(!ev)return;const d=$('#event-dialog');d.innerHTML=`${header(esc(ev.title),'event-title')}${media(ev.image,ev.title,ev.id)}<p style="margin-top:20px">${esc(ev.text)}</p><div class="fact"><span>When</span><span>${esc(ev.when)}</span></div><div class="fact"><span>Where</span><span>${esc(ev.place)}</span></div>${ev.fee?`<div class="fact"><span>Cost</span><span>${esc(ev.fee)}</span></div>`:''}${ev.contact?`<div class="fact"><span>Contact</span><span>${esc(ev.contact)}</span></div>`:''}<p class="checkout-notice">Follow the organiser for schedule and registration updates.</p>`;d.showModal()}});
document.addEventListener('change',e=>{if(e.target.id==='genre'){filter.genre=e.target.value;renderProducts()}});
document.addEventListener('input',e=>{if(e.target.id==='search'){filter.search=e.target.value;renderProducts()}});
document.addEventListener('submit',e=>{const f=e.target;
 if(f.id==='contact-form'){e.preventDefault();const info=Object.fromEntries(new FormData(f));const d=$('#event-dialog');d.innerHTML=header('Message for the shop','event-title');const text=document.createElement('textarea');text.readOnly=true;text.setAttribute('aria-label','Message ready to copy');text.value='Name: '+info.name+'\nEmail: '+info.email+'\n\n'+info.message;d.append(text);const hint=document.createElement('p');hint.className='fineprint';hint.textContent='Copy this message and send it through the shop\'s contact channel.';d.append(hint);d.showModal();text.focus();text.select()}
 else if(f.id==='checkout-form'){e.preventDefault();const info=Object.fromEntries(new FormData(f));$('#cart-dialog').innerHTML=`${header('Order summary','cart-title')}<h2>Check before contacting the shop</h2><p>${esc(info.name)} · ${esc(info.phone)}</p><p>${esc(info.address)} ${esc(info.postal)}</p>${cart.map(x=>{const p=products.find(p=>p.id===x.id);return `<div class="total"><span>${esc(p.title)} × ${x.qty}</span><span>${money(p.price*x.qty)}</span></div>`}).join('')}${summary()}<p class="checkout-notice">Please contact the shop to confirm stock, delivery and payment. These items stay in your cart.</p><div class="actions"><button id="back-cart">Back to cart</button><button class="primary" data-close>Keep browsing</button></div>`}
});

/* =====================================================================
   Community (Supabase): threads with up to 3 images, threaded replies, likes, search
   ===================================================================== */
function initCommunity(){
 const box=$('#posts');if(!box)return;
 const status=$('#board-status'),more=$('#board-more');
 const PAGE=10;let offset=0,query='',liked=new Set(),loading=false;
 const myName=()=>localStorage.getItem('cv-name')||'';
 const rememberName=n=>{try{localStorage.setItem('cv-name',n)}catch{}};
 if(!C.enabled){status.textContent='The community board is offline right now (cloud database not configured).';$('#new-thread').disabled=true;return}
 const heart=(on,n)=>`<span aria-hidden="true">${on?'♥':'♡'}</span> ${n}`;
 function commentHtml(c,byParent,depth){
  const kids=byParent.get(c.id)||[];
  return `<div class="comment" data-cid="${c.id}"><div class="comment-head"><b>${esc(c.name)}</b><small>${ago(c.created_at)}</small></div><p>${esc(c.body)}</p><div class="comment-actions"><button type="button" class="like-btn${liked.has(c.id)?' on':''}" data-like="comment" data-id="${c.id}" aria-pressed="${liked.has(c.id)}" aria-label="Like comment">${heart(liked.has(c.id),c.like_count)}</button><button type="button" class="reply-btn" data-reply-to="${c.id}" data-post="${c.post_id}" data-name="${esc(c.name)}">Reply</button></div>${kids.length?`<div class="replies">${kids.map(k=>commentHtml(k,byParent,depth+1)).join('')}</div>`:''}</div>`;
 }
 function postHtml(p,comments){
  const byParent=new Map();comments.forEach(c=>{const k=c.parent_id||'root';if(!byParent.has(k))byParent.set(k,[]);byParent.get(k).push(c)});
  const roots=byParent.get('root')||[];
  return `<article class="glass post" data-pid="${p.id}"><div class="post-head"><small><b>${esc(p.name)}</b> · ${ago(p.created_at)}</small><span class="badge">${esc(p.category)}</span></div><h3>${esc(p.title)}</h3>${p.body?`<p>${esc(p.body)}</p>`:''}${p.images&&p.images.length?`<div class="post-images n${p.images.length}">${p.images.map(u=>`<button type="button" class="post-img" data-zoom="${esc(u)}"><img src="${esc(u)}" alt="Image from ${esc(p.name)}" loading="lazy"></button>`).join('')}</div>`:''}<div class="post-actions"><button type="button" class="like-btn${liked.has(p.id)?' on':''}" data-like="post" data-id="${p.id}" aria-pressed="${liked.has(p.id)}" aria-label="Like thread">${heart(liked.has(p.id),p.like_count)}</button><span class="muted">💬 ${p.comment_count} comment${p.comment_count===1?'':'s'}</span></div><div class="comments">${roots.map(c=>commentHtml(c,byParent,0)).join('')}</div><form class="reply-form comment-form" data-post="${p.id}"><input name="name" required maxlength="40" placeholder="Your name" value="${esc(myName())}" aria-label="Your name" class="cf-name"><input name="body" required maxlength="1000" placeholder="Write a comment…" aria-label="Comment on ${esc(p.title)}"><button type="submit">Comment</button></form></article>`;
 }
 async function load(reset){
  if(loading)return;loading=true;
  if(reset){offset=0;box.innerHTML='';}
  status.textContent=reset?'Loading threads…':'';more.hidden=true;
  try{
   const q=query.replace(/[(),*%\\]/g,' ').trim();
   let qs=`select=*&order=created_at.desc&limit=${PAGE}&offset=${offset}`;
   if(q)qs+=`&or=(title.ilike.*${encodeURIComponent(q)}*,body.ilike.*${encodeURIComponent(q)}*,name.ilike.*${encodeURIComponent(q)}*)`;
   const posts=await C.db.select('posts',qs);
   const ids=posts.map(p=>p.id);
   const comments=ids.length?await C.db.select('comments',`select=*&post_id=in.(${ids.join(',')})&order=created_at.asc`):[];
   const allIds=[...ids,...comments.map(c=>c.id)];
   if(allIds.length){const mine=await C.db.rpc('my_likes',{p_device:deviceId,p_ids:allIds}).catch(()=>[]);(mine||[]).forEach(x=>liked.add(typeof x==='string'?x:x.my_likes||Object.values(x)[0]))}
   box.insertAdjacentHTML('beforeend',posts.map(p=>postHtml(p,comments.filter(c=>c.post_id===p.id))).join(''));
   offset+=posts.length;
   more.hidden=posts.length<PAGE;
   status.textContent=!offset?(q?`No threads match “${q}”.`:'No threads yet — start the first one!'):(q?`Showing results for “${q}”`:'');
  }catch(e){status.textContent='Could not load threads: '+e.message}
  loading=false;
 }
 async function reloadPost(pid){
  const [p]=await C.db.select('posts',`select=*&id=eq.${pid}`);if(!p)return;
  const comments=await C.db.select('comments',`select=*&post_id=eq.${pid}&order=created_at.asc`);
  const el=box.querySelector(`[data-pid="${pid}"]`);if(el)el.outerHTML=postHtml(p,comments);
 }
 $('#board-search').addEventListener('submit',e=>{e.preventDefault();query=$('#board-q').value;load(true)});
 $('#board-q').addEventListener('search',()=>{if(!$('#board-q').value){query='';load(true)}});
 more.onclick=()=>load(false);
 box.addEventListener('click',async e=>{
  const lb=e.target.closest('[data-like]');
  if(lb){lb.disabled=true;try{const r=await C.db.rpc('toggle_like',{p_type:lb.dataset.like,p_id:lb.dataset.id,p_device:deviceId});r.liked?liked.add(lb.dataset.id):liked.delete(lb.dataset.id);lb.classList.toggle('on',r.liked);lb.setAttribute('aria-pressed',r.liked);lb.innerHTML=heart(r.liked,r.count)}catch(err){toast('Could not like: '+err.message)}lb.disabled=false;return}
  const rb=e.target.closest('[data-reply-to]');
  if(rb){const host=rb.closest('.comment');let f=host.querySelector(':scope > .reply-inline');if(f){f.remove();return}
   host.querySelector(':scope > .comment-actions').insertAdjacentHTML('afterend',`<form class="reply-form reply-inline" data-post="${rb.dataset.post}" data-parent="${rb.dataset.replyTo}"><input name="name" required maxlength="40" placeholder="Your name" value="${esc(myName())}" aria-label="Your name" class="cf-name"><input name="body" required maxlength="1000" placeholder="Reply to ${esc(rb.dataset.name)}…" aria-label="Reply to ${esc(rb.dataset.name)}"><button type="submit">Reply</button></form>`);
   host.querySelector('.reply-inline input[name=body]').focus();return}
  const z=e.target.closest('[data-zoom]');
  if(z){const d=$('#event-dialog');d.innerHTML=header('Image','event-title')+`<img src="${esc(z.dataset.zoom)}" alt="" style="width:100%;border-radius:12px">`;d.showModal()}
 });
 box.addEventListener('submit',async e=>{
  const f=e.target.closest('.reply-form');if(!f)return;e.preventDefault();
  const name=f.elements.name.value.trim(),body=f.elements.body.value.trim();if(!name||!body)return;
  rememberName(name);const btn=f.querySelector('button');btn.disabled=true;
  try{await C.db.insert('comments',{post_id:f.dataset.post,parent_id:f.dataset.parent||null,name,body});await reloadPost(f.dataset.post);toast(f.dataset.parent?'Reply posted':'Comment posted')}
  catch(err){toast('Could not post: '+err.message);btn.disabled=false}
 });
 /* new thread */
 $('#new-thread').onclick=()=>{
  const d=$('#event-dialog');let files=[];
  d.innerHTML=`${header('Start a new thread','event-title')}<form id="thread-form"><label>Display name<input name="name" maxlength="40" required placeholder="Your nickname" value="${esc(myName())}"></label><label>Category<select name="category"><option>Talk</option><option>Review / Recommendation</option><option>Record care</option><option>Buy / Sell</option></select></label><label>Title<input name="title" maxlength="140" required placeholder="What do you want to talk about?"></label><label>Message<textarea name="body" maxlength="4000"></textarea></label><div class="img-picker"><span class="lab">Images <small class="muted">(up to 3)</small></span><div class="img-thumbs" id="thread-thumbs"></div><label class="button img-add">＋ Add images<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden id="thread-files"></label></div><p class="fineprint" id="thread-msg"></p><div class="actions"><button class="primary" type="submit">Post thread</button><button type="button" data-close>Cancel</button></div></form>`;
  const thumbs=d.querySelector('#thread-thumbs'),input=d.querySelector('#thread-files'),msg=d.querySelector('#thread-msg');
  const paint=()=>{thumbs.innerHTML=files.map((f,i)=>`<span class="img-thumb"><img src="${URL.createObjectURL(f)}" alt=""><button type="button" data-rm="${i}" aria-label="Remove image">✕</button></span>`).join('');d.querySelector('.img-add').hidden=files.length>=3};
  input.onchange=()=>{const add=[...input.files].filter(f=>/^image\//.test(f.type));if(files.length+add.length>3)msg.textContent='Only 3 images per thread — extra images were skipped.';files=files.concat(add).slice(0,3);input.value='';paint()};
  thumbs.onclick=e=>{const b=e.target.closest('[data-rm]');if(b){files.splice(Number(b.dataset.rm),1);msg.textContent='';paint()}};
  d.querySelector('#thread-form').onsubmit=async e=>{
   e.preventDefault();const f=e.target,data=Object.fromEntries(new FormData(f));const btn=f.querySelector('[type=submit]');btn.disabled=true;
   try{
    msg.textContent=files.length?'Uploading images…':'Posting…';
    const images=[];for(const file of files)images.push(await C.upload('community',await C.shrinkImage(file,1600),'posts'));
    rememberName(data.name.trim());
    await C.db.insert('posts',{name:data.name.trim(),category:data.category,title:data.title.trim(),body:(data.body||'').trim(),images});
    d.close();query='';$('#board-q').value='';load(true);toast('Thread posted');
   }catch(err){msg.textContent='Could not post: '+err.message;btn.disabled=false}
  };
  paint();d.showModal();
 };
 load(true);
}

/* =====================================================================
   Create your own — submit a shop or an event
   ===================================================================== */
function initCreate(){
 const root=$('#create-root');if(!root)return;
 let kind=new URLSearchParams(location.search).get('type')==='event'?'event':'store';
 const shopPosters=[],productRows=[];let eventPoster=null;
 function productRow(i){return `<fieldset class="product-row glass" data-row="${i}"><legend>Product ${i+1}</legend><div class="form-grid"><label>Product name *<input name="p_name" required maxlength="120"></label><label>Price (THB) *<input name="p_price" required type="number" min="0" step="1"></label><label>Quantity *<input name="p_qty" required type="number" min="1" step="1" value="1"></label></div><label>Details<textarea name="p_detail" maxlength="1000" placeholder="Condition, pressing, year, tracklist…"></textarea></label><div class="img-picker"><span class="lab">Product poster</span><div class="img-thumbs" data-pthumb="${i}"></div><label class="button img-add">＋ Add image<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-pfile="${i}"></label></div>${i?`<button type="button" class="remove" data-prm="${i}">Remove product</button>`:''}</fieldset>`}
 function render(){
  root.innerHTML=`<div class="kind-toggle" role="radiogroup" aria-label="What do you want to add?"><button type="button" role="radio" aria-checked="${kind==='store'}" data-kind="store"><b>Add a shop</b><small>List your record or tape shop</small></button><button type="button" role="radio" aria-checked="${kind==='event'}" data-kind="event"><b>List an event</b><small>A market, listening night or meet-up</small></button></div>
  <form id="create-form" class="glass panel create-form" novalidate>${kind==='store'?`
   <h2>Your shop</h2>
   <label>Shop name *<input name="name" required maxlength="120"></label>
   <label>Address *<textarea name="address" required maxlength="500" rows="2"></textarea></label>
   <label>Shop history *<textarea name="history" required maxlength="3000" placeholder="How did the shop start? What makes it special?"></textarea></label>
   <h2>Products for sale</h2><p class="fineprint">Add each product with its price, details and quantity.</p>
   <div id="product-rows"></div><button type="button" id="add-product">＋ Add another product</button>
   <h2>Contact</h2>
   <div class="form-grid"><label>Contact email *<input name="email" type="email" required maxlength="160"></label><label>Phone *<input name="phone" type="tel" required maxlength="30" pattern="[0-9+ ()-]{6,30}"></label></div>
   <div class="form-grid"><label>Facebook<input name="facebook" maxlength="200" placeholder="facebook.com/yourshop"></label><label>Instagram<input name="instagram" maxlength="200" placeholder="@yourshop"></label><label>LINE / TikTok / other<input name="other_social" maxlength="200"></label></div>
   <div class="img-picker"><span class="lab">Shop posters <small class="muted">(up to 5)</small></span><div class="img-thumbs" id="shop-thumbs"></div><label class="button img-add">＋ Add images<input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden id="shop-files"></label></div>`:`
   <h2>Your event</h2>
   <label>Event name *<input name="name" required maxlength="140"></label>
   <label>About the event *<textarea name="about" required maxlength="3000"></textarea></label>
   <div class="form-grid"><label>Starts *<input name="start" type="datetime-local" required></label><label>Ends<input name="end" type="datetime-local"></label></div>
   <label>Venue *<input name="venue" required maxlength="200"></label>
   <div class="form-grid"><label>Phone *<input name="phone" type="tel" required maxlength="30" pattern="[0-9+ ()-]{6,30}"></label><label>Email *<input name="email" type="email" required maxlength="160"></label><label>Cost *<input name="cost" required maxlength="80" placeholder="Free / 200 THB"></label></div>
   <div class="img-picker"><span class="lab">Event poster * <small class="muted">16:9 — we crop it for you</small></span><div class="poster-169" id="event-poster"><span>No poster yet</span></div><label class="button img-add">＋ Choose poster<input type="file" accept="image/png,image/jpeg,image/webp" hidden id="event-file"></label></div>`}
   <p class="fineprint" id="create-msg" aria-live="polite"></p>
   <div class="actions"><button class="primary" type="submit">Send for review</button></div>
  </form>`;
  if(kind==='store'){productRows.length=Math.max(productRows.length,1);for(let i=0;i<productRows.length;i++)productRows[i]=productRows[i]||{img:null};paintRows();paintShopThumbs()}
  else paintPoster();
 }
 function paintRows(){const host=$('#product-rows');host.innerHTML=productRows.map((_,i)=>productRow(i)).join('');productRows.forEach((r,i)=>paintProductThumb(i))}
 function paintProductThumb(i){const t=root.querySelector(`[data-pthumb="${i}"]`);if(!t)return;const r=productRows[i];t.innerHTML=r.img?`<span class="img-thumb"><img src="${URL.createObjectURL(r.img)}" alt=""><button type="button" data-prmimg="${i}" aria-label="Remove image">✕</button></span>`:''}
 function paintShopThumbs(){const t=$('#shop-thumbs');if(!t)return;t.innerHTML=shopPosters.map((f,i)=>`<span class="img-thumb"><img src="${URL.createObjectURL(f)}" alt=""><button type="button" data-srm="${i}" aria-label="Remove image">✕</button></span>`).join('');root.querySelector('#shop-files').closest('.img-add').hidden=shopPosters.length>=5}
 function paintPoster(){const t=$('#event-poster');if(!t)return;t.innerHTML=eventPoster?`<img src="${URL.createObjectURL(eventPoster)}" alt="Event poster preview">`:'<span>No poster yet</span>'}
 /* keep typed values when rows are re-rendered */
 function snapshotRows(){root.querySelectorAll('.product-row').forEach(fs=>{const i=Number(fs.dataset.row);productRows[i]={...productRows[i],v:Object.fromEntries([...fs.querySelectorAll('input:not([type=file]),textarea')].map(x=>[x.name,x.value]))}})}
 function restoreRows(){root.querySelectorAll('.product-row').forEach(fs=>{const v=productRows[Number(fs.dataset.row)]?.v;if(v)fs.querySelectorAll('input:not([type=file]),textarea').forEach(x=>{if(v[x.name]!=null)x.value=v[x.name]})})}
 async function crop169(file){const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();const W=img.naturalWidth,H=img.naturalHeight;let w=W,h=Math.round(W*9/16);if(h>H){h=H;w=Math.round(H*16/9)}const c=document.createElement('canvas');const out=Math.min(1920,w);c.width=out;c.height=Math.round(out*9/16);c.getContext('2d').drawImage(img,(W-w)/2,(H-h)/2,w,h,0,0,c.width,c.height);const blob=await new Promise(r=>c.toBlob(r,'image/webp',.88));return new File([blob],'poster.webp',{type:'image/webp'})}finally{URL.revokeObjectURL(url)}}
 root.addEventListener('click',e=>{
  const k=e.target.closest('[data-kind]');if(k){kind=k.dataset.kind;history.replaceState(null,'','?type='+kind);render();return}
  if(e.target.id==='add-product'){if(productRows.length>=20)return toast('Up to 20 products per submission');snapshotRows();productRows.push({img:null});paintRows();restoreRows();root.querySelector(`[data-row="${productRows.length-1}"] input`).focus();return}
  const prm=e.target.closest('[data-prm]');if(prm){snapshotRows();productRows.splice(Number(prm.dataset.prm),1);paintRows();restoreRows();return}
  const pri=e.target.closest('[data-prmimg]');if(pri){productRows[Number(pri.dataset.prmimg)].img=null;paintProductThumb(Number(pri.dataset.prmimg));return}
  const srm=e.target.closest('[data-srm]');if(srm){shopPosters.splice(Number(srm.dataset.srm),1);paintShopThumbs()}
 });
 root.addEventListener('change',async e=>{
  const t=e.target;
  if(t.dataset.pfile!=null){const f=t.files[0];if(f){productRows[Number(t.dataset.pfile)].img=f;paintProductThumb(Number(t.dataset.pfile))}t.value=''}
  if(t.id==='shop-files'){[...t.files].forEach(f=>{if(shopPosters.length<5)shopPosters.push(f)});t.value='';paintShopThumbs()}
  if(t.id==='event-file'){const f=t.files[0];t.value='';if(f){eventPoster=await crop169(f);paintPoster()}}
 });
 root.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,msg=$('#create-msg');
  if(!f.checkValidity()){f.reportValidity();return}
  if(kind==='event'&&!eventPoster){msg.textContent='Please add a 16:9 event poster.';return}
  if(!C.enabled){msg.textContent='Submissions are offline right now (cloud database not configured).';return}
  const btn=f.querySelector('[type=submit]');btn.disabled=true;
  try{
   const fd=Object.fromEntries([...new FormData(f)].filter(([,v])=>typeof v==='string'));
   const up=async file=>C.upload('submissions',await C.shrinkImage(file,1800),kind);
   let payload;
   if(kind==='store'){
    msg.textContent='Uploading images…';
    const posters=[];for(const p of shopPosters)posters.push(await up(p));
    const items=[];
    for(const fs of f.querySelectorAll('.product-row')){const g=n=>fs.querySelector(`[name=${n}]`).value.trim();const r=productRows[Number(fs.dataset.row)];items.push({name:g('p_name'),price:Number(g('p_price')),quantity:Number(g('p_qty')),details:g('p_detail'),image:r&&r.img?await up(r.img):''})}
    payload={name:fd.name,address:fd.address,history:fd.history,products:items,email:fd.email,phone:fd.phone,social:{facebook:fd.facebook,instagram:fd.instagram,other:fd.other_social},posters};
   }else{
    msg.textContent='Uploading poster…';
    payload={name:fd.name,about:fd.about,start:fd.start,end:fd.end,venue:fd.venue,phone:fd.phone,email:fd.email,cost:fd.cost,poster:await C.upload('submissions',eventPoster,'event')};
   }
   msg.textContent='Sending…';
   await C.db.insert('submissions',{kind,payload},{minimal:true});
   root.innerHTML=`<div class="glass panel create-done"><span class="eyebrow">THANK YOU</span><h2>${kind==='store'?'Your shop':'Your event'} was sent for review</h2><p class="muted">We'll check the details and publish it soon. We may contact you at the email you gave.</p><div class="actions"><a class="button primary" href="index.html">Back home</a><a class="button" href="create.html">Send another</a></div></div>`;
   window.scrollTo({top:0,behavior:'smooth'});
  }catch(err){msg.textContent='Could not send: '+err.message;btn.disabled=false}
 });
 render();
}

/* =====================================================================
   Routing
   ===================================================================== */
function route(){
 const page=document.body.dataset.page||'home';
 document.querySelectorAll('nav a').forEach(a=>{const target=page==='store'?'stores.html':({home:'index.html',board:'community.html'}[page]||page+'.html');const active=a.getAttribute('href')===target;a.classList.toggle('active',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(page==='store'){const id=Number(new URLSearchParams(location.search).get('id'));main.innerHTML=storePage(id);if($('#products'))renderProducts()}
 const shopGrid=main.querySelector('.store-grid');if(shopGrid)shopGrid.innerHTML=stores.map(storeCard).join('');
 const eventGrid=main.querySelector('.event-grid');if(eventGrid)eventGrid.innerHTML=events.map(eventCard).join('');
 if(page==='home'){
  const slot=$('#vinyl-feature');if(slot){slot.outerHTML=featuredVinyl();initHomeSlider()}
  renderPersonal(false);
  if(!read('cv-taste',null)&&!read('cv-taste-skip',0)&&songs.length>=3)setTimeout(openTaste,400);
 }
 if(page==='board')initCommunity();
 if(page==='create')initCreate();
}
initSearch();syncCart();route();
if(typeof window.CVA_AFTER_RENDER==='function')window.CVA_AFTER_RENDER();
window.CV_APP={openTaste,renderPersonal};
}

const ready=window.CVA&&window.CVA.ready;
if(ready)ready.then(start);else start();
})();
