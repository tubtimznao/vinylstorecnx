/* Chiangmai Vinyl — Admin (loaded by every visitor)
   1) Applies the edited shops / records / events / songs onto CATALOG before app.js renders
   2) Re-applies page edits (text, style, position, added blocks) after app.js renders
   3) Shows the small white button (bottom-right) and the admin sign-in, then loads admin-ui.js
   Sign-in uses Supabase Auth when the cloud is configured: only the admin account can write
   (enforced by Row Level Security on the server). Without the cloud it falls back to a local
   password that only protects this browser. */
(function(){
'use strict';
const A=window.CVA;if(!A)return;
const ADMIN_PASSWORD='yuta';           /* offline fallback only (no cloud configured) */
const C=window.CLOUD||{enabled:false};
const AUTH_KEY='cva-auth';
const DYN='.store-grid,.event-grid,#vinyl-track,#products,#posts,#coverflow,#create-root,#hero-personal,.search-panel'; /* rendered from data by app.js */
const SKIP=new Set(['SCRIPT','STYLE','LINK','META','NOSCRIPT','DIALOG','TEMPLATE']);
const page=()=>document.body.dataset.page||'home';
const stripTags=s=>String(s).replace(/</g,'&lt;').replace(/>/g,'&gt;');

/* ================= 1) shops / records / events / songs ================= */
const FIELDS={
 stores:{str:['name','area','tag','description'],img:['image'],vec:['vec']},
 products:{str:['title','artist','genre','note'],num:['storeId','year','price','stock'],img:['image'],fmt:['format'],aud:['audio']},
 events:{str:['title','type','when','text','place','fee','contact'],img:['image']}
};
const cleanVec=v=>Array.isArray(v)?Array.from({length:8},(_,i)=>{const n=Number(v[i]);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):0}):null;
function cleanPatch(kind,p){
 const f=FIELDS[kind],o={};if(!f||!p||typeof p!=='object')return o;
 for(const k of f.str||[])if(typeof p[k]==='string')o[k]=stripTags(p[k]);
 for(const k of f.num||[])if(p[k]!==undefined&&p[k]!==''&&Number.isFinite(Number(p[k])))o[k]=Number(p[k]);
 for(const k of f.img||[])if(typeof p[k]==='string')o[k]=p[k]===''?'':A.safeSrc(p[k]);
 for(const k of f.fmt||[])if(p[k]==='Vinyl'||p[k]==='Tape')o[k]=p[k];
 for(const k of f.aud||[])if(typeof p[k]==='string')o[k]=A.safeAudio(p[k]);
 for(const k of f.vec||[])if(cleanVec(p[k]))o[k]=cleanVec(p[k]);
 return o;
}
function removeWhere(arr,fn){for(let i=arr.length-1;i>=0;i--)if(fn(arr[i]))arr.splice(i,1)}
function applyCatalog(){
 const C=window.CATALOG;if(!C)return;
 const d=A.state.data;
 const kinds={stores:'s',products:'p',events:'e'};
 for(const kind of Object.keys(kinds)){
  for(const r of d.add[kind]||[]){
   const c=cleanPatch(kind,r);
   c.id=kind==='products'?String(r.id):Number(r.id);
   if(kind==='products'&&!Number.isFinite(c.storeId))continue;
   if(kind!=='products'&&!Number.isFinite(c.id))continue;
   if(kind==='products'){c.price=c.price??0;c.stock=c.stock??1;c.year=c.year??2000;c.format=c.format||'Vinyl';c.genre=c.genre??'';c.note=c.note??''}
   if(kind==='stores')c.tag=c.tag??'';
   C[kind].push(c);
  }
 }
 for(const [key,patch] of Object.entries(d.edit||{})){
  const t=key.slice(0,1),id=key.slice(2);
  const kind=Object.keys(kinds).find(k=>kinds[k]===t);if(!kind)continue;
  const r=C[kind].find(x=>String(x.id)===id);
  if(r)Object.assign(r,cleanPatch(kind,patch));
 }
 const del=d.del||{};
 const ds=new Set((del.stores||[]).map(String)),dp=new Set((del.products||[]).map(String)),de=new Set((del.events||[]).map(String));
 removeWhere(C.stores,s=>ds.has(String(s.id)));
 removeWhere(C.products,p=>dp.has(String(p.id))||ds.has(String(p.storeId))||!C.stores.some(s=>s.id===p.storeId));
 removeWhere(C.events,e=>de.has(String(e.id)));
 if(Array.isArray(d.genres)&&d.genres.length)C.genres.splice(0,C.genres.length,...d.genres.map(g=>stripTags(g)).filter(Boolean));
 if(Array.isArray(d.songs)){
  C.songs=d.songs.map(s=>({id:String(s.id||'').slice(0,60),title:stripTags(s.title||''),artist:stripTags(s.artist||''),image:A.safeSrc(s.image||''),vec:cleanVec(s.vec)||Array(8).fill(0)})).filter(s=>s.id&&s.title);
 }
}
/* Wait for the cloud copy of the settings (CVA.ready) — app.js waits too and runs after this. */
A.ready.then(applyCatalog);

/* ================= 2) page edits ================= */
const byAid=new Map(),appliedProps=new WeakMap();
const aidOf=el=>el&&el.getAttribute&&el.getAttribute('data-cva');
function setAid(el,id){el.setAttribute('data-cva',id);byAid.set(id,el)}
function annotate(root,prefix){
 const rec=(el,p)=>{
  setAid(el,p);
  if(el.namespaceURI!=='http://www.w3.org/1999/xhtml'||el.matches(DYN))return;
  [...el.children].forEach((c,i)=>{if(!SKIP.has(c.tagName)&&!c.classList.contains('toast'))rec(c,p+'.'+i)});
 };
 rec(root,prefix);
}
/* text: leaf = only text/BR; node = one direct text node mixed with child tags (e.g. nav "01 Home") */
function textTarget(el){
 if(!el||el.namespaceURI!=='http://www.w3.org/1999/xhtml'||['IMG','INPUT','TEXTAREA','SELECT','IFRAME','BR','HR'].includes(el.tagName))return null;
 const nodes=[...el.childNodes];
 const hasEl=nodes.some(n=>n.nodeType===1&&n.tagName!=='BR');
 const tn=nodes.filter(n=>n.nodeType===3&&n.textContent.trim());
 if(!hasEl&&tn.length)return {mode:'leaf'};
 if(tn.length===1)return {mode:'node',node:tn[0]};
 return null;
}
function textAllowed(el){
 const id=aidOf(el);
 if(id&&id.startsWith('b:'))return !!textTarget(el)&&!el.classList.contains('cva-b-html');
 if(page()==='store'&&el.closest('#main'))return false;
 return !!textTarget(el);
}
function getText(el){
 const t=textTarget(el);if(!t)return '';
 if(t.mode==='node')return t.node.textContent.trim();
 return [...el.childNodes].map(n=>n.nodeType===3?n.textContent:n.tagName==='BR'?'\n':'').join('').trim();
}
function setText(el,text){
 const t=textTarget(el);if(!t)return;
 if(t.mode==='node'){const m=t.node.textContent.match(/^(\s*)[\s\S]*?(\s*)$/);t.node.textContent=(m?m[1]:'')+text+(m?m[2]:'');return}
 el.replaceChildren(...String(text).split('\n').flatMap((line,i)=>i?[document.createElement('br'),document.createTextNode(line)]:[document.createTextNode(line)]));
}
function applyEl(aid){
 const el=byAid.get(aid);if(!el)return;
 const o=A.state.el[aid]||{};
 (appliedProps.get(el)||[]).forEach(p=>el.style.removeProperty(p));
 const names=[];
 const setp=(k,v)=>{if(/^-{0,2}[a-z][a-z-]*$/i.test(k)&&String(v)!==''){el.style.setProperty(k,String(v),'important');names.push(k)}};
 for(const [k,v] of Object.entries(o.props||{}))setp(k,v);
 if(o.css){const t=document.createElement('div');t.style.cssText=o.css;for(let i=0;i<t.style.length;i++){const n=t.style[i];setp(n,t.style.getPropertyValue(n))}}
 if(o.bg&&A.safeSrc(o.bg)){setp('background-image',A.cssUrl(o.bg));setp('background-size',['cover','contain','auto'].includes(o.bgSize)?o.bgSize:'cover');setp('background-position','center');setp('background-repeat','no-repeat')}
 appliedProps.set(el,names);
 el.toggleAttribute('data-cv-hidden',!!o.hidden);
 if(typeof o.text==='string'&&textAllowed(el))setText(el,o.text);
 if(typeof o.href==='string'&&el.tagName==='A'){const h=A.safeHref(o.href);if(h!==null)el.setAttribute('href',h)}
 if(el.tagName==='IMG'){if(o.src&&A.safeSrc(o.src))el.setAttribute('src',o.src);if(typeof o.alt==='string')el.setAttribute('alt',o.alt)}
}

/* ---- order (move) and admin-added blocks ---- */
function sibling(el,dir){let s=dir<0?el.previousElementSibling:el.nextElementSibling;while(s&&(SKIP.has(s.tagName)||s.classList.contains('toast')))s=dir<0?s.previousElementSibling:s.nextElementSibling;return s}
function moveEl(el,dir){const s=sibling(el,dir);if(!s)return false;dir<0?s.before(el):s.after(el);return true}
function sanitizeHtml(html){
 const t=document.createElement('template');t.innerHTML=String(html||'');
 t.content.querySelectorAll('script,object,embed,link,meta,base,form,style').forEach(n=>n.remove());
 t.content.querySelectorAll('*').forEach(n=>{
  for(const a of [...n.attributes]){
   const nm=a.name.toLowerCase();
   if(nm.startsWith('on')||nm==='srcdoc'||nm==='style')n.removeAttribute(a.name);
   else if(['href','src','xlink:href','action','formaction'].includes(nm)&&/^\s*(javascript|vbscript|data):/i.test(a.value)&&!(nm==='src'&&/^\s*data:image\//i.test(a.value)))n.removeAttribute(a.name);
  }
  if(n.tagName==='IFRAME'&&!/^https:\/\//i.test(n.getAttribute('src')||''))n.remove();
 });
 return t.content;
}
const PLACEHOLDER_IMG='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450"><rect width="800" height="450" fill="#2a2d2b"/><text x="400" y="235" font-size="30" text-anchor="middle" fill="#9a9a90" font-family="sans-serif">IMAGE</text></svg>');
const BLOCK_DEFAULTS={
 heading:{text:'New heading'},text:{text:'New text — double-click to edit it right on the page.'},button:{text:'New button',href:'#'},
 image:{src:PLACEHOLDER_IMG,text:'Image'},card:{text:'Card title',body:'Card details'},
 spacer:{},divider:{},html:{html:'<p>Write your HTML here</p>'}
};
function buildBlock(op){
 const mk=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e};
 let r;
 switch(op.type){
  case 'heading':r=mk('h2','cva-block cva-b-heading');r.textContent=op.text||'';break;
  case 'text':r=mk('p','cva-block cva-b-text');r.textContent=op.text||'';break;
  case 'button':r=mk('a','cva-block cva-b-button button primary');r.textContent=op.text||'';r.setAttribute('href',A.safeHref(op.href)||'#');break;
  case 'image':r=mk('img','cva-block cva-b-image');r.src=A.safeSrc(op.src)||PLACEHOLDER_IMG;r.alt=op.text||'';break;
  case 'card':{r=mk('div','cva-block cva-b-card glass panel');const h=document.createElement('h2');h.textContent=op.text||'';const p=document.createElement('p');p.textContent=op.body||'';r.append(h,p);break}
  case 'divider':r=mk('div','cva-block cva-b-divider rule');break;
  case 'html':r=mk('div','cva-block cva-b-html');r.append(sanitizeHtml(op.html));break;
  default:r=mk('div','cva-block cva-b-spacer');
 }
 return r;
}
function insertBlock(op){
 const anchor=byAid.get(op.anchor);if(!anchor)return null;
 const el=buildBlock(op);
 if(op.pos==='before')anchor.before(el);else if(op.pos==='in')anchor.append(el);else anchor.after(el);
 const id='b:'+op.id;
 if(op.type==='card'){setAid(el,id);[...el.children].forEach((c,i)=>setAid(c,id+'.'+i))}else setAid(el,id);
 return el;
}
function replay(){
 for(const op of A.state.ops){
  try{
   if(op.t==='mv'){const el=byAid.get(op.a);if(el)moveEl(el,op.d<0?-1:1)}
   else if(op.t==='add')insertBlock(op);
  }catch(e){console.warn('[admin] op failed',op,e)}
 }
}
function applyDom(){
 const t=A.state.theme;
 const logo=document.getElementById('shop-logo');
 const si=document.getElementById('site-search');if(si&&typeof t.searchHint==='string'&&t.searchHint.trim())si.placeholder=t.searchHint.trim();
 if(logo){if(t.logo&&A.safeSrc(t.logo)){logo.src=t.logo;logo.hidden=false}if(typeof t.logoAlt==='string'&&t.logoAlt)logo.alt=t.logoAlt}
 let ic=document.querySelector('link[rel~="icon"]');
 if(t.favicon&&A.safeSrc(t.favicon)){if(!ic){ic=document.createElement('link');ic.rel='icon';document.head.appendChild(ic)}ic.href=t.favicon}
 if(typeof t.siteName==='string'&&t.siteName.trim()){
  if(!document.body.dataset.cvTitle)document.body.dataset.cvTitle=document.title;
  document.title=document.body.dataset.cvTitle.replace(/·[^·]*$/,'· '+t.siteName.trim());
 }
}

/* ================= 3) admin button + sign-in ================= */
const authed=()=>sessionStorage.getItem(AUTH_KEY)==='1'&&(!C.enabled||!!C.auth.session);
if(authed())A.setAdmin(true);
let uiPromise;
function loadUI(){
 if(uiPromise)return uiPromise;
 uiPromise=new Promise((res,rej)=>{
  const l=document.createElement('link');l.rel='stylesheet';l.href='assets/css/admin.css';document.head.appendChild(l);
  const s=document.createElement('script');s.src='assets/js/admin-ui.js';
  s.onload=()=>res(window.CVA_UI);s.onerror=()=>{uiPromise=null;rej(new Error('Could not load admin-ui.js'))};
  document.head.appendChild(s);
 });
 return uiPromise;
}
function mountButton(){
 const st=document.createElement('style');
 st.textContent='#cva-btn{all:initial;position:fixed;right:14px;bottom:14px;width:26px;height:26px;border-radius:50%;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.45);cursor:pointer;z-index:99000;opacity:.9;transition:transform .15s,opacity .15s}#cva-btn:hover,#cva-btn:focus-visible{transform:scale(1.15);opacity:1;outline:2px solid #4da3ff;outline-offset:2px}@media print{#cva-btn{display:none}}'+
  '#cva-login{position:fixed;inset:0;z-index:99500;background:rgba(0,0,0,.6);display:grid;place-items:center;font:14px/1.5 system-ui,Tahoma,sans-serif}#cva-login form{background:#15171a;color:#eee;padding:22px;border-radius:14px;width:min(320px,calc(100vw - 32px));box-shadow:0 12px 40px rgba(0,0,0,.6);border:1px solid #333}#cva-login h2{margin:0 0 4px;font-size:18px;font-family:inherit;font-weight:600;letter-spacing:0}#cva-login p{margin:0 0 14px;color:#9aa;font-size:12px}#cva-login input{box-sizing:border-box;width:100%;min-height:0;padding:10px 12px;border-radius:8px;border:1px solid #444;background:#0d0e10;color:#fff;font:inherit;margin:0 0 10px}#cva-login .row{display:flex;gap:8px}#cva-login button{flex:1;min-height:0;padding:9px 12px;border-radius:8px;border:1px solid #444;background:#23262b;color:#fff;font:inherit;cursor:pointer}#cva-login button.go{background:#4da3ff;border-color:#4da3ff;color:#06121f;font-weight:600}#cva-login .err{color:#ff8a80;min-height:18px;font-size:12px;margin:-2px 0 8px}';
 document.head.appendChild(st);
 const b=document.createElement('button');b.id='cva-btn';b.type='button';b.setAttribute('aria-label','Admin');b.title='';
 b.addEventListener('click',()=>{
  if(authed())loadUI().then(ui=>ui.toggle()).catch(e=>alert(e.message));
  else showLogin();
 });
 document.body.appendChild(b);
}
let fails=0,lockUntil=0;
function showLogin(){
 if(document.getElementById('cva-login'))return;
 const w=document.createElement('div');w.id='cva-login';
 const cloud=C.enabled;
 w.innerHTML='<form autocomplete="on"><h2>Admin sign-in</h2><p class="sub">'+(cloud?'Sign in with the admin account to edit the website. Changes are published for every visitor.':'Enter the password to edit the website (offline mode — changes stay in this browser).')+'</p>'+
  (cloud?'<input type="email" name="em" placeholder="Email" aria-label="Email" autocomplete="username" required>':'')+
  '<input type="password" name="pw" placeholder="Password" aria-label="Password" autocomplete="'+(cloud?'current-password':'off')+'" required minlength="'+(cloud?6:1)+'"><div class="err" role="alert"></div><div class="row"><button type="button" class="cancel">Cancel</button><button type="submit" class="go">Sign in</button></div>'+
  (cloud?'<p class="alt" hidden><button type="button" class="link signup">First time? Create the admin account</button></p>':'')+'</form>';
 document.body.appendChild(w);
 const f=w.querySelector('form'),inp=f.pw,err=f.querySelector('.err'),go=f.querySelector('.go');
 let mode='in';
 const close=()=>{w.remove();document.removeEventListener('keydown',esc,true)};
 const esc=e=>{if(e.key==='Escape')close()};
 document.addEventListener('keydown',esc,true);
 w.addEventListener('mousedown',e=>{if(e.target===w)close()});
 f.querySelector('.cancel').onclick=close;
 const done=()=>{sessionStorage.setItem(AUTH_KEY,'1');A.setAdmin(true);close();fails=0;loadUI().then(ui=>ui.start()).catch(e=>alert(e.message))};
 if(cloud){
  /* Offer sign-up only while no admin exists yet (the first account becomes the admin). */
  C.db.rpc('admin_exists').then(x=>{if(x===false){const p=f.querySelector('.alt');p.hidden=false}}).catch(()=>{});
  f.querySelector('.signup').onclick=()=>{mode=mode==='in'?'up':'in';go.textContent=mode==='up'?'Create admin account':'Sign in';f.querySelector('h2').textContent=mode==='up'?'Create the admin account':'Admin sign-in';f.querySelector('.signup').textContent=mode==='up'?'I already have an account':'First time? Create the admin account';inp.autocomplete=mode==='up'?'new-password':'current-password';err.textContent=''};
 }
 f.addEventListener('submit',async e=>{
  e.preventDefault();
  const now=Date.now();
  if(now<lockUntil){err.textContent='Too many attempts — wait '+Math.ceil((lockUntil-now)/1000)+' s';return}
  if(!cloud){
   if(inp.value===ADMIN_PASSWORD)return done();
   fails++;inp.value='';inp.focus();
   if(fails>=5){lockUntil=Date.now()+30000;fails=0;err.textContent='5 wrong attempts — locked for 30 s'}else err.textContent='Wrong password';
   return;
  }
  go.disabled=true;err.textContent=mode==='up'?'Creating account…':'Signing in…';
  try{
   if(mode==='up'){
    const r=await C.auth.signUp(f.em.value.trim(),inp.value);
    if(!r.access_token){err.textContent='Account created. Confirm the email we sent you, then sign in.';go.disabled=false;mode='in';go.textContent='Sign in';return}
   }else await C.auth.signIn(f.em.value.trim(),inp.value);
   const ok=await C.db.rpc('claim_admin');
   if(!ok){await C.auth.signOut();throw new Error('This account is not the site admin.')}
   done();
  }catch(ex){
   fails++;if(fails>=5){lockUntil=Date.now()+30000;fails=0}
   err.textContent=/invalid login/i.test(ex.message)?'Wrong email or password':ex.message;go.disabled=false;
  }
 });
 setTimeout(()=>(f.em||inp).focus(),30);
}

/* ================= start after app.js has rendered the page ================= */
let inited=false;
function init(){
 if(inited)return;inited=true;
 [['.topbar','g:top'],['.sidebar','g:side'],['footer','g:foot'],['#main','p:'+page()+':main']].forEach(([sel,pre])=>{const el=document.querySelector(sel);if(el)annotate(el,pre)});
 replay();
 for(const aid of Object.keys(A.state.el))applyEl(aid);
 applyDom();
 if(window.top!==window)return;           /* no button inside the preview iframe */
 mountButton();
 if(authed())loadUI().catch(e=>console.warn(e));
}
/* app.js calls this right after it renders (it waits for CVA.ready). */
window.CVA_AFTER_RENDER=init;

A.internal={applyCatalog,cleanVec,byAid,aidOf,annotate,applyEl,applyDom,insertBlock,moveEl,sibling,textTarget,textAllowed,getText,setText,sanitizeHtml,DYN,page,AUTH_KEY,BLOCK_DEFAULTS,loadUI,PLACEHOLDER_IMG};
})();
