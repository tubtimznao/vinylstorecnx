/* Chiangmai Vinyl — Admin core
   Loaded synchronously in <head> before every other script: keeps the site settings and
   builds the theme CSS immediately so the page never flashes.
   Source of truth: Supabase table site_config (cached in localStorage key cv-admin-v1).
   Falls back to assets/js/site-config.js when the cloud is not configured. */
(function(){
'use strict';
const KEY='cv-admin-v1';

/* Selectable fonts (g = Google Fonts family, sys = system font) */
const FONTS={
 'Kanit':{g:'Kanit:wght@400;500;600;700;800'},
 'Prompt':{g:'Prompt:wght@400;500;600;700;800'},
 'Sarabun':{g:'Sarabun:wght@400;500;600;700;800'},
 'Mitr':{g:'Mitr:wght@400;500;600;700'},
 'Noto Sans Thai':{g:'Noto+Sans+Thai:wght@400;500;600;700;800'},
 'Mali':{g:'Mali:wght@400;500;600;700'},
 'Pridi':{g:'Pridi:wght@400;500;600;700',serif:1},
 'Noto Serif Thai':{g:'Noto+Serif+Thai:wght@400;500;600;700;800',serif:1},
 'Barlow Condensed':{g:'Barlow+Condensed:wght@600;700;800'},
 'Playfair Display':{g:'Playfair+Display:wght@400;600;700;800',serif:1},
 'Space Mono':{g:'Space+Mono:wght@400;700',mono:1},
 'system-ui':{sys:1},
 'Georgia':{sys:1,serif:1},
 'Courier New':{sys:1,mono:1}
};

const defaults=()=>({v:1,_at:0,theme:{},ops:[],el:{},data:{edit:{},add:{stores:[],products:[],events:[]},del:{stores:[],products:[],events:[]}}});
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function normalize(s){
 const d=defaults();if(!isObj(s))return d;
 const data=isObj(s.data)?s.data:{};
 const list=x=>Array.isArray(x)?x:[];
 d.theme=isObj(s.theme)?s.theme:{};
 d.ops=list(s.ops).filter(isObj);
 d.el=isObj(s.el)?s.el:{};
 d.data.edit=isObj(data.edit)?data.edit:{};
 for(const k of ['stores','products','events']){
  d.data.add[k]=list(data.add&&data.add[k]).filter(isObj);
  d.data.del[k]=list(data.del&&data.del[k]);
 }
 if(Array.isArray(data.genres))d.data.genres=data.genres.map(String);
 if(Array.isArray(data.songs))d.data.songs=data.songs.filter(isObj);
 if(isObj(data.storeVec))d.data.storeVec=data.storeVec;
 if(Number.isFinite(Number(s._at)))d._at=Number(s._at);
 return d;
}
function load(){
 let s=null;
 try{s=JSON.parse(localStorage.getItem(KEY))}catch{}
 if(!s&&isObj(window.CV_SITE_CONFIG)){try{s=JSON.parse(JSON.stringify(window.CV_SITE_CONFIG))}catch{}}
 return normalize(s);
}
let state=load();

/* ---------- safety helpers: imported/config values must never inject script ---------- */
function safeSrc(s){
 if(typeof s!=='string'||!s||s.length>9e6)return '';
 if(/^data:image\/(png|jpe?g|webp|gif|avif|svg\+xml);base64,[a-z0-9+/=]+$/i.test(s))return s;
 if(/^\s*[a-z][a-z0-9+.-]*:/i.test(s))return /^https?:/i.test(s.trim())?s.trim():'';
 return /[<>"'`]/.test(s)?'':s;
}
function safeHref(s){ /* returns null when unsafe */
 if(typeof s!=='string')return null;
 const t=s.trim();
 if(!t)return '';
 if(/^[a-z][a-z0-9+.-]*:/i.test(t))return /^(https?:|mailto:|tel:)/i.test(t)?t:null;
 return /[<>"'`]/.test(t)?null:t;
}
const cssUrl=s=>'url('+JSON.stringify(s)+')';
function safeAudio(s){
 if(typeof s!=='string'||!s)return '';
 const t=s.trim();
 if(/^https:\/\//i.test(t))return /[<>"'`\s]/.test(t)?'':t;
 if(/^[a-z][a-z0-9+.-]*:/i.test(t))return '';
 return /[<>"'`]/.test(t)?'':t;
}

/* ---------- 10 background patterns (vinyl theme) ---------- */
const svgUrl=svg=>'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
const PATTERNS={
 grooves:{l:'Vinyl grooves',f:(c,s)=>{let g='';for(let r=6;r<=58;r+=4)g+='<circle cx="60" cy="60" r="'+r+'" fill="none" stroke="'+c+'" stroke-width="'+(r%12?0.7:1.3)+'"/>';return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120">'+g+'</svg>')+' center/'+s*1.2+'px '+s*1.2+'px'}},
 records:{l:'Scattered records',f:(c,s,a)=>svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><g fill="'+c+'"><circle cx="40" cy="40" r="30"/><circle cx="120" cy="120" r="30"/></g><g fill="none" stroke="'+a+'" stroke-width=".8"><circle cx="40" cy="40" r="22"/><circle cx="40" cy="40" r="16"/><circle cx="120" cy="120" r="22"/><circle cx="120" cy="120" r="16"/></g><g fill="'+a+'"><circle cx="40" cy="40" r="8"/><circle cx="120" cy="120" r="8"/></g></svg>')+' 0 0/'+s*1.6+'px '+s*1.6+'px'},
 cassette:{l:'Cassette tapes',f:(c,s)=>svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="130"><g fill="none" stroke="'+c+'" stroke-width="2"><rect x="20" y="20" width="140" height="90" rx="8"/><rect x="45" y="40" width="90" height="34" rx="6"/><circle cx="68" cy="57" r="9"/><circle cx="112" cy="57" r="9"/><path d="M50 110l12-20h56l12 20"/></g></svg>')+' 0 0/'+s*1.8+'px '+s*1.3+'px'},
 waveform:{l:'Sound waves',f:(c,s)=>svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><path d="M0 30 Q25 0 50 30 T100 30 T150 30 T200 30" fill="none" stroke="'+c+'" stroke-width="2"/><path d="M0 30 Q25 50 50 30 T100 30 T150 30 T200 30" fill="none" stroke="'+c+'" stroke-width="1" opacity=".6"/></svg>')+' 0 0/'+s*2+'px '+s*0.6+'px'},
 equalizer:{l:'Equalizer bars',f:(c,s)=>{const hs=[30,60,45,75,20,55,70,35];let b='';hs.forEach((h,i)=>{b+='<rect x="'+(i*10+2)+'" y="'+(80-h)+'" width="6" height="'+h+'" rx="1"/>'});return svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><g fill="'+c+'">'+b+'</g></svg>')+' 0 0/'+s*0.8+'px '+s*0.8+'px'}},
 notes:{l:'Music notes',f:(c,s)=>svgUrl('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><g fill="'+c+'"><ellipse cx="30" cy="48" rx="9" ry="6" transform="rotate(-20 30 48)"/><rect x="37" y="12" width="2.5" height="36"/><path d="M39.5 12c8 3 12 8 10 16-2-6-6-8-10-8z"/><ellipse cx="84" cy="100" rx="9" ry="6" transform="rotate(-20 84 100)"/><ellipse cx="108" cy="94" rx="9" ry="6" transform="rotate(-20 108 94)"/><rect x="91" y="64" width="2.5" height="36"/><rect x="115" y="58" width="2.5" height="36"/><path d="M91 64l26.5-6v5l-26.5 6z"/></g></svg>')+' 0 0/'+s*1.2+'px '+s*1.2+'px'},
 halftone:{l:'Halftone dots',f:(c,s)=>'radial-gradient('+c+' 22%,transparent 23%) 0 0/'+s*0.24+'px '+s*0.24+'px'},
 stripes70s:{l:'70s stripes',f:(c,s,a)=>'repeating-linear-gradient(135deg,'+c+' 0 '+s*0.12+'px,transparent '+s*0.12+'px '+s*0.2+'px,'+a+' '+s*0.2+'px '+s*0.3+'px,transparent '+s*0.3+'px '+s*0.6+'px)'},
 checker:{l:'Dance-floor checker',f:(c,s)=>'conic-gradient('+c+' 25%,transparent 0 50%,'+c+' 0 75%,transparent 0) 0 0/'+s*0.6+'px '+s*0.6+'px'},
 sunburst:{l:'Retro sunburst',f:c=>'repeating-conic-gradient(from 0deg at 50% 115%,'+c+' 0 5deg,transparent 5deg 10deg)'}
};

/* ---------- build CSS from the theme values ---------- */
function buildCss(t){
 t=t||{};const o=[];
 const has=k=>t[k]!==undefined&&t[k]!==null&&t[k]!=='';
 const n=(k,d,min,max)=>{let v=Number(has(k)?t[k]:d);if(!Number.isFinite(v))v=d;return Math.min(max,Math.max(min,v))};
 const hex=k=>has(k)&&/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(t[k]))?String(t[k]):null;
 const rgba=(h,a)=>{let c=h.slice(1);if(c.length===3)c=c.replace(/./g,'$&$&');const v=parseInt(c,16);return 'rgba('+(v>>16&255)+','+(v>>8&255)+','+(v&255)+','+Math.round(a*1000)/1000+')'};
 const stack=k=>{const f=FONTS[t[k]];if(!f)return null;const g=f.mono?'monospace':f.serif?'serif':'sans-serif';const nm=t[k]==='system-ui'?'system-ui':"'"+t[k]+"'";return nm+",'Kanit','Tahoma',"+g};

 /* colour / radius variables */
 const root=[];
 if(hex('accent'))root.push('--accent:'+hex('accent')+'!important');
 if(hex('ink'))root.push('--ink:'+hex('ink')+'!important');
 if(hex('muted'))root.push('--muted:'+hex('muted')+'!important');
 if(hex('pageBg'))root.push('--bg:'+hex('pageBg')+'!important');
 if(hex('surface')||has('surfaceA'))root.push('--surface:'+rgba(hex('surface')||'#1a1b19',n('surfaceA',65,0,100)/100)+'!important');
 if(has('radius'))root.push('--radius:'+n('radius',20,0,60)+'px!important');
 if(root.length)o.push(':root{'+root.join(';')+'}');
 if(has('btnRadius'))o.push('button,.button{border-radius:'+n('btnRadius',11,0,40)+'px!important}');

 /* fonts */
 const fb=stack('fontBody'),fh=stack('fontHead'),fn=stack('fontNav');
 if(fb)o.push(':root,body,button,input,select,textarea,.cart-button,#open-cart #cart-count{font-family:'+fb+'!important}');
 if(fh)o.push('h1,h2,h3,h4{font-family:'+fh+'!important}');
 if(fn)o.push('#navigation a,.sidebar .brand,.media .placeholder{font-family:'+fn+'!important}');
 if(has('fontScale'))o.push('html{font-size:'+n('fontScale',100,60,160)+'%!important}body{font-size:1rem!important}');

 /* site background: image (default) | solid | gradient | pattern */
 const mode=t.bgMode;
 if(mode==='solid'){
  o.push('body::before{background:'+(hex('bgSolid')||'#151513')+'!important}');
 }else if(mode==='gradient'){
  const a=hex('bgGradA')||'#2b1d14',b=hex('bgGradB')||'#0e1412',c=hex('bgGradC');
  const stops=[a,c,b].filter(Boolean).join(',');
  const g=t.bgGradType==='radial'?'radial-gradient(circle at 30% 20%,'+stops+')':'linear-gradient('+n('bgGradAngle',135,0,360)+'deg,'+stops+')';
  o.push('body::before{background:'+g+'!important}');
 }else if(mode==='pattern'){
  const P=PATTERNS[t.bgPattern]||PATTERNS.grooves;
  const fg=rgba(hex('bgPatColor')||'#efb77e',n('bgPatAlpha',18,0,100)/100);
  const ac=rgba(hex('bgPatColor')||'#efb77e',n('bgPatAlpha',18,0,100)/250);
  const base=hex('bgPatBg')||'#151513';
  o.push('body::before{background:'+P.f(fg,n('bgPatScale',100,30,300),ac)+','+base+'!important}');
 }else if(['bgImage','bgOverlay','bgOverlayColor','bgSize','bgPos'].some(k=>has(k))){
  const oc=hex('bgOverlayColor')||'#0c0f0e';
  const grad=has('bgOverlay')?'linear-gradient('+rgba(oc,n('bgOverlay',60,0,100)/100)+','+rgba(oc,n('bgOverlay',60,0,100)/100)+')':'linear-gradient(100deg,rgba(12,15,14,.76),rgba(32,22,16,.58))';
  const img=has('bgImage')&&safeSrc(t.bgImage)?cssUrl(t.bgImage):"url('assets/images/Background.png')";
  const size=['cover','contain','auto'].includes(t.bgSize)?t.bgSize:'cover';
  const pos=['center','top','bottom','left','right'].includes(t.bgPos)?t.bgPos:'center';
  o.push('body::before{background:'+grad+','+img+' '+pos+'/'+size+' no-repeat,radial-gradient(ellipse at 80% 30%,#895332,#171b18)!important}');
 }
 /* Home hero */
 if(['heroImage','heroOverlay','heroH'].some(k=>has(k))){
  const a=n('heroOverlay',85,0,100)/100;
  const img=has('heroImage')&&safeSrc(t.heroImage)?cssUrl(t.heroImage):"url('assets/images/home.png')";
  let r='.hero{';
  if(has('heroImage')||has('heroOverlay'))r+='background:linear-gradient(90deg,rgba(10,17,15,'+a+'),rgba(10,17,15,'+Math.round(a*.35*1000)/1000+')),'+img+' center/cover!important;';
  if(has('heroH'))r+='min-height:'+n('heroH',440,160,1200)+'px!important;';
  o.push(r+'}');
 }

 /* layout */
 if(has('mainMaxHome'))o.push('body.page-home #main{max-width:'+n('mainMaxHome',1600,500,3000)+'px!important}');
 if(has('mainMaxInner'))o.push('body:not(.page-home) #main{max-width:'+n('mainMaxInner',860,320,3000)+'px!important}');
 if(has('pagePad'))o.push('main{padding-left:'+n('pagePad',5,0,25)+'%!important;padding-right:'+n('pagePad',5,0,25)+'%!important}');
 if(has('gap'))o.push('.grid,.vinyl-track{gap:'+n('gap',20,0,80)+'px!important}');
 if(has('sectionGap'))o.push('.section{margin-top:'+n('sectionGap',46,0,200)+'px!important}');
 if(has('colsHome')&&n('colsHome',0,0,8)>0)o.push('@media(min-width:900px){body.page-home .grid{grid-template-columns:repeat('+Math.round(n('colsHome',3,1,8))+',minmax(0,1fr))!important}}');
 if(has('colsInner')&&n('colsInner',0,0,6)>0)o.push('@media(min-width:700px){body:not(.page-home) #main .grid{grid-template-columns:repeat('+Math.round(n('colsInner',1,1,6))+',minmax(0,1fr))!important}}');
 if(has('slides')){const c=Math.round(n('slides',4,1,8)),g=n('gap',20,0,80);o.push('@media(min-width:1201px){.vinyl-slide{flex-basis:calc((100% - '+(c-1)*g+'px)/'+c+')!important}}')}
 if(has('sidebarW'))o.push('.sidebar{width:min('+n('sidebarW',360,220,700)+'px,90vw)!important}');
 if(hex('sidebarBg')||has('sidebarA'))o.push('.sidebar{background:'+rgba(hex('sidebarBg')||'#131715',n('sidebarA',92,0,100)/100)+'!important}');
 if(t.sidebarSide==='left')o.push('.sidebar{inset:0 auto 0 0!important;transform:translateX(-105%)!important;border-left:0!important;border-right:1px solid var(--line)!important}.sidebar.open{transform:none!important}');
 if(has('topbarH'))o.push('.topbar{height:'+n('topbarH',112,48,260)+'px!important}');
 if(hex('topbarBg')||has('topbarA'))o.push('.topbar{background:'+rgba(hex('topbarBg')||'#111412',n('topbarA',45,0,100)/100)+'!important}');
 if(t.topbarSticky===false)o.push('.topbar{position:relative!important}');
 if(has('logoW'))o.push('.header-logo{width:'+n('logoW',92,30,360)+'px!important}');

 if(typeof t.customCss==='string'&&t.customCss.trim())o.push(t.customCss.replace(/<\/style/gi,''));
 return o.join('\n');
}

/* base CSS for the admin system (always present) */
const BASE=
 'body:not(.cva-edit) [data-cv-hidden]{display:none!important}'+
 'body.cva-edit [data-cv-hidden]{opacity:.35}'+
 'body.cva-showside .sidebar{transform:none!important;visibility:visible!important}'+
 '.cva-block{margin:20px 0}.cva-b-text{white-space:pre-line}.cva-b-image{display:block;width:100%;height:auto;border-radius:16px}'+
 '.cva-b-spacer{height:40px;margin:0}.cva-b-button{display:inline-flex;align-items:center}.cva-b-html{overflow-wrap:anywhere}.cva-b-html iframe{max-width:100%;border:0}';

function applyTheme(){
 let s=document.getElementById('cva-theme');
 if(!s){s=document.createElement('style');s.id='cva-theme';document.head.appendChild(s)}
 s.textContent=BASE+'\n'+buildCss(state.theme);
 const gs=[...new Set(['fontBody','fontHead','fontNav'].map(k=>FONTS[state.theme[k]]).filter(f=>f&&f.g).map(f=>f.g))];
 let l=document.getElementById('cva-fonts');
 if(gs.length){
  const href='https://fonts.googleapis.com/css2?'+gs.map(g=>'family='+g).join('&')+'&display=swap';
  if(!l){l=document.createElement('link');l.id='cva-fonts';l.rel='stylesheet';document.head.appendChild(l)}
  if(l.getAttribute('href')!==href)l.setAttribute('href',href);
 }else if(l)l.remove();
}

/* ---------- cloud sync ----------
   Visitors: use the cached copy instantly, refresh from Supabase in the background
   (first visit waits up to 2.5 s so nobody sees the un-styled default).
   Admin: every save is pushed to Supabase (debounced). */
const C=window.CLOUD;
const listeners=new Set();
let isAdmin=false,pushT=null,hadLocal=false;
try{hadLocal=!!localStorage.getItem(KEY)}catch{}
function cache(){try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
function emit(msg,bad){listeners.forEach(fn=>{try{fn(msg,bad)}catch{}})}
function push(){
 if(!C||!C.enabled||!isAdmin)return;
 clearTimeout(pushT);
 pushT=setTimeout(async()=>{
  emit('Saving to cloud…');
  try{await C.db.upsert('site_config',{id:1,data:state,updated_at:new Date().toISOString()});emit('Published ✓')}
  catch(e){emit('⚠ Cloud save failed: '+e.message,true)}
 },900);
}
function save(){if(isAdmin)state._at=Date.now();const ok=cache();push();return ok}
function replaceState(s){state=normalize(s)}
let rendered=false;
const ready=new Promise(resolve=>{
 if(!C||!C.enabled)return resolve();
 let done=false;const finish=()=>{if(!done){done=true;resolve()}};
 if(hadLocal)finish();else setTimeout(finish,2500);
 C.db.select('site_config','select=data&id=eq.1').then(rows=>{
  const remote=rows&&rows[0]&&rows[0].data;
  if(!remote||typeof remote!=='object'||!Object.keys(remote).length)return finish();
  const rAt=Number(remote._at)||0,lAt=Number(state._at)||0;
  if(rAt>lAt||!hadLocal){
   state=normalize(remote);cache();
   if(!rendered){applyTheme();finish()}
   else if(sessionStorage.getItem('cv-cfg-reload')!==String(rAt)){sessionStorage.setItem('cv-cfg-reload',String(rAt));location.reload()}
  }else finish();
 }).catch(finish);
});
ready.then(()=>{rendered=true});

window.CVA={KEY,FONTS,PATTERNS,get state(){return state},replaceState,save,push,defaults,normalize,applyTheme,buildCss,safeSrc,safeHref,safeAudio,cssUrl,ready,
 get isAdmin(){return isAdmin},setAdmin(v){isAdmin=!!v},onStatus(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
applyTheme();
})();
