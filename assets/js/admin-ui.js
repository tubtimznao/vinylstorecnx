/* Chiangmai Vinyl — Admin editor (loaded only after sign-in).
   Edit right on the page: click anything to select it, drag it anywhere, double-click text to
   type over it, and use the floating toolbar for size/colour/order/hide. The side panel is only
   for site-wide settings (theme, background, data, taste songs, submissions, system). */
(function(){
'use strict';
const A=window.CVA,I=A&&A.internal;if(!I)return;
const C=window.CLOUD||{enabled:false};
const S=()=>A.state;
const UIKEY='cva-ui2',HKEY='cva-hist';

/* ---------------- UI state ---------------- */
const ui={panel:false,tab:'theme',edit:true,dock:'right',showSide:false,dsub:'stores',did:null,dstore:'',dq:''};
try{Object.assign(ui,JSON.parse(sessionStorage.getItem(UIKEY)||'{}'))}catch{}
const persist=()=>{try{sessionStorage.setItem(UIKEY,JSON.stringify(ui))}catch{}};
const active=()=>ui.edit;

/* ---------------- DOM helper ---------------- */
function h(tag,props,...kids){
 const e=document.createElement(tag);
 for(const [k,v] of Object.entries(props||{})){
  if(v===false||v==null)continue;
  if(k==='class')e.className=v;
  else if(k==='style')e.style.cssText=v;
  else if(k==='value')e.value=v;
  else if(k==='checked')e.checked=!!v;
  else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
  else e.setAttribute(k,v===true?'':v);
 }
 kids.flat(Infinity).forEach(c=>{if(c!=null&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)))});
 return e;
}
const toHex=c=>{
 c=String(c||'');
 const m=c.match(/rgba?\(([^)]+)\)/);
 if(m){const [r,g,b]=m[1].split(/[,\s/]+/).map(parseFloat);return '#'+[r,g,b].map(x=>Math.max(0,Math.min(255,Math.round(x||0))).toString(16).padStart(2,'0')).join('')}
 if(/^#[0-9a-f]{6}$/i.test(c))return c.toLowerCase();
 if(/^#[0-9a-f]{3}$/i.test(c))return '#'+c.slice(1).replace(/./g,'$&$&').toLowerCase();
 return '#000000';
};
const short=(s,n=34)=>{s=String(s||'');return s.length>n?s.slice(0,n-1)+'…':s};

/* ---------------- history (Undo) + saving ---------------- */
const hist=[];
try{const x=JSON.parse(sessionStorage.getItem(HKEY)||'[]');if(Array.isArray(x))hist.push(...x.filter(s=>typeof s==='string'))}catch{}
let lastTouch=0,saveT,statusEl,undoBtn,statusT;
function trimHist(){while(hist.length>20||(hist.length>1&&hist.reduce((n,x)=>n+x.length,0)>3e6))hist.shift()}
function persistHist(){try{sessionStorage.setItem(HKEY,JSON.stringify(hist))}catch{hist.splice(0,hist.length-2);try{sessionStorage.setItem(HKEY,JSON.stringify(hist))}catch{}}}
function touch(){const n=Date.now();if(n-lastTouch>1200){hist.push(JSON.stringify(S()));trimHist();refreshUndo()}lastTouch=n}
function status(msg,bad,sticky){if(!statusEl)return;statusEl.textContent=msg;statusEl.classList.toggle('bad',!!bad);clearTimeout(statusT);if(!sticky)statusT=setTimeout(()=>{statusEl.textContent=C.enabled?'Live — edits publish automatically':'Offline mode — edits stay in this browser';statusEl.classList.remove('bad')},4000)}
A.onStatus((m,bad)=>status(m,bad,/Saving/.test(m)));
function commit(){clearTimeout(saveT);saveT=setTimeout(()=>{if(!A.save())status('⚠ Browser storage is full — use smaller images or Undo',true);else if(!C.enabled)status('Saved ✓')},250)}
function mut(fn){touch();fn();commit()}
function saveNow(){clearTimeout(saveT);return A.save()}
function reload(){saveNow();persistHist();setTimeout(()=>location.reload(),C.enabled?1200:0)}
function refreshUndo(){if(undoBtn){undoBtn.disabled=!hist.length;undoBtn.textContent='↶ Undo'+(hist.length?' ('+hist.length+')':'')}}
function undo(){const s=hist.pop();if(!s)return;try{A.replaceState(JSON.parse(s))}catch{return}reload()}

/* ---------------- element overrides ---------------- */
let panel,bodyEl,tabsEl,box,hov,bar,dock,sel=null,editing=null;
const ov=aid=>S().el[aid]||(S().el[aid]={});
function prune(aid){
 const o=S().el[aid];if(!o)return;
 if(o.props&&!Object.keys(o.props).length)delete o.props;
 for(const k of Object.keys(o))if(o[k]===undefined||o[k]===false)delete o[k];
 if(!Object.keys(o).length)delete S().el[aid];
}
function setField(aid,key,val){
 mut(()=>{const o=ov(aid);if(val===''||val==null||val===false)delete o[key];else o[key]=val;prune(aid)});
 I.applyEl(aid);updateBox();
}
function setProp(aid,p,v,quiet){
 mut(()=>{const o=ov(aid);o.props=o.props||{};if(v===''||v==null)delete o.props[p];else o.props[p]=v;prune(aid)});
 I.applyEl(aid);if(!quiet)updateBox();
}
const getProp=(aid,p)=>(S().el[aid]?.props||{})[p];
const PX_SKIP=new Set(['opacity','font-weight','line-height','order','flex','z-index','flex-grow','flex-shrink']);
const norm=(p,v)=>{v=String(v).trim();return /^-?\d+(\.\d+)?$/.test(v)&&!PX_SKIP.has(p)&&Number(v)!==0?v+'px':v};
const supports=(p,v)=>{try{return CSS.supports(p,v)}catch{return false}};

/* ---------------- selection box, hover, floating toolbar ---------------- */
function place(b,el){
 if(!el||!el.isConnected){b.style.display='none';return}
 const r=el.getBoundingClientRect();
 if(!r.width&&!r.height){b.style.display='none';return}
 b.style.cssText='display:block;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
}
function updateBox(){
 if(!box)return;
 if(!active()||!sel){box.style.display='none';bar.hidden=true;return}
 place(box,sel);placeBar();
}
function placeBar(){
 if(!sel||!active()){bar.hidden=true;return}
 bar.hidden=false;
 const r=sel.getBoundingClientRect(),bw=bar.offsetWidth,bh=bar.offsetHeight;
 let top=r.top-bh-10;if(top<8)top=r.bottom+10;if(top+bh>innerHeight-70)top=Math.max(8,Math.min(r.top+8,innerHeight-bh-70));
 let left=r.left;left=Math.max(8,Math.min(left,innerWidth-bw-8));
 bar.style.top=top+'px';bar.style.left=left+'px';
}
const SKIPSEL='.cva-root,#cva-btn,#cva-login,#cva-box,#cva-hov,dialog,.toast';
const pick=t=>{
 if(!t||!t.closest||t.closest(SKIPSEL))return null;
 return t.closest('[data-cva]');
};
let hovT=0;
function onMove(e){
 if(!active()||hovT||drag)return;
 hovT=requestAnimationFrame(()=>{hovT=0;const el=pick(e.target);if(el&&el!==sel)place(hov,el);else hov.style.display='none'});
}
let suppressClick=false;
function onClick(e){
 if(!active())return;
 if(e.target.closest&&e.target.closest(SKIPSEL+',.cva-keep'))return;
 if(editing&&editing.contains(e.target))return;
 e.preventDefault();e.stopPropagation();
 if(suppressClick){suppressClick=false;return}
 select(pick(e.target));
}
function onDbl(e){
 if(!active()||!sel||editing)return;
 const el=pick(e.target);if(!el)return;
 if(el!==sel)select(el);
 e.preventDefault();startTextEdit();
}
function onSubmit(e){if(active()&&!e.target.closest(SKIPSEL)){e.preventDefault();e.stopImmediatePropagation()}}
function onKey(e){
 if(!active()||!sel||editing)return;
 const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)||document.activeElement.isContentEditable;
 if(typing)return;
 if(e.key==='Escape'){select(null);return}
 const step=e.shiftKey?10:1,dx={ArrowLeft:-step,ArrowRight:step}[e.key]||0,dy={ArrowUp:-step,ArrowDown:step}[e.key]||0;
 if(dx||dy){e.preventDefault();const [x,y]=tr(sel);setTr(sel,x+dx,y+dy)}
 if((e.key==='Delete'||e.key==='Backspace')&&sel){e.preventDefault();setField(I.aidOf(sel),'hidden',true);status('Hidden — select its parent and press "Show hidden" to bring it back')}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo()}
}
function select(el){
 if(editing)finishTextEdit();
 sel=el;hov.style.display='none';
 renderBar();updateBox();
 if(ui.panel&&ui.tab==='inspect')renderBody();
}

/* ---------------- free move (drag) ---------------- */
const tr=el=>{const v=getProp(I.aidOf(el),'translate')||'';const m=v.match(/(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?/);return m?[parseFloat(m[1]),parseFloat(m[2]||0)]:[0,0]};
function setTr(el,x,y,quiet){const aid=I.aidOf(el);x=Math.round(x);y=Math.round(y);setProp(aid,'translate',x||y?x+'px '+y+'px':'',quiet);if(!quiet)renderBar()}
let drag=null;
function onDown(e){
 if(!active()||!sel||editing||e.button!==0)return;
 const handle=e.target.closest&&e.target.closest('.cva-move');
 if(!handle&&!(sel.contains(e.target)&&!e.target.closest(SKIPSEL)))return;
 const [x,y]=tr(sel);
 drag={sx:e.clientX,sy:e.clientY,x,y,moved:false,handle:!!handle,id:e.pointerId};
 if(handle)e.preventDefault();
}
function onDragMove(e){
 if(!drag)return;
 const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;
 if(!drag.moved&&Math.hypot(dx,dy)<5)return;
 if(!drag.moved){drag.moved=true;touch();document.body.classList.add('cva-dragging');try{document.getSelection().removeAllRanges()}catch{}}
 e.preventDefault();
 sel.style.setProperty('translate',(drag.x+dx)+'px '+(drag.y+dy)+'px','important');
 place(box,sel);placeBar();
 bar.querySelector('.cva-pos').textContent=Math.round(drag.x+dx)+', '+Math.round(drag.y+dy);
}
function onUp(e){
 if(!drag)return;
 const d=drag;drag=null;document.body.classList.remove('cva-dragging');
 if(d.moved){suppressClick=true;setTimeout(()=>suppressClick=false,50);setTr(sel,d.x+e.clientX-d.sx,d.y+e.clientY-d.sy)}
}

/* ---------------- inline text editing ---------------- */
function startTextEdit(){
 if(!sel||!I.textAllowed(sel)){status('This part has no editable text — select a heading, paragraph, button or link');return}
 const t=I.textTarget(sel);
 if(t.mode==='node'){
  const v=prompt('Edit text',I.getText(sel));
  if(v!=null)setField(I.aidOf(sel),'text',v===''?' ':v);
  return;
 }
 editing=sel;
 try{sel.contentEditable='plaintext-only'}catch{}
 if(sel.contentEditable!=='plaintext-only')sel.contentEditable='true';
 sel.classList.add('cva-editing');sel.focus();
 const r=document.createRange();r.selectNodeContents(sel);const s=getSelection();s.removeAllRanges();s.addRange(r);
 sel.addEventListener('blur',finishTextEdit,{once:true});
 sel.addEventListener('keydown',textKeys);
 renderBar();status('Typing… press Enter to save, Shift+Enter for a new line, Esc to cancel',false,true);
}
function textKeys(e){
 if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();editing&&editing.blur()}
 if(e.key==='Escape'){e.preventDefault();const el=editing;el.dataset.cvaCancel='1';el.blur()}
}
function finishTextEdit(){
 const el=editing;if(!el)return;editing=null;
 el.removeEventListener('keydown',textKeys);el.removeAttribute('contenteditable');el.classList.remove('cva-editing');
 const aid=I.aidOf(el);
 if(el.dataset.cvaCancel){delete el.dataset.cvaCancel;I.applyEl(aid);if(!(S().el[aid]||{}).text)status('Cancelled — refresh to restore the original text');else status('Cancelled')}
 else{
  const txt=(el.innerText||'').replace(/ /g,' ').replace(/\n{3,}/g,'\n\n').trim();
  setField(aid,'text',txt===''?' ':txt);status('Text saved ✓');
 }
 renderBar();updateBox();
}

/* ---------------- floating toolbar ---------------- */
function px(el,prop){try{return parseFloat(getComputedStyle(el).getPropertyValue(prop))||0}catch{return 0}}
function renderBar(){
 if(!bar)return;
 bar.replaceChildren();
 if(!sel){bar.hidden=true;return}
 const el=sel,aid=I.aidOf(el),o=S().el[aid]||{};
 const [x,y]=tr(el);
 const b=(label,title,fn,cls)=>h('button',{type:'button',title,'aria-label':title,class:cls||'',onclick:e=>{e.stopPropagation();fn(e)}},label);
 const color=(title,prop,icon)=>{
  const base=toHex(getProp(aid,prop)||getComputedStyle(el)[prop==='color'?'color':'backgroundColor']);
  const inp=h('input',{type:'color',value:base,title,'aria-label':title});
  inp.addEventListener('input',()=>setProp(aid,prop,inp.value,true));
  inp.addEventListener('change',()=>updateBox());
  return h('label',{class:'cva-swatch',title},icon,inp);
 };
 const fs=Math.round(px(el,'font-size'));
 const parent=el.parentElement&&el.parentElement.closest('[data-cva]');
 bar.append(...[
  h('span',{class:'cva-move',title:'Drag to move'},'✥'),
  h('span',{class:'cva-tag'},I.describe?I.describe(el):el.tagName.toLowerCase()),
  h('span',{class:'cva-pos',title:'Offset from original position (px)'},x+', '+y),
  I.textAllowed(el)?b('✎','Edit text (or double-click it)',startTextEdit):null,
  b('A−','Smaller text',()=>setProp(aid,'font-size',Math.max(8,fs-2)+'px')),
  b('A+','Bigger text',()=>setProp(aid,'font-size',(fs+2)+'px')),
  color('Text colour','color','A'),
  color('Background colour','background-color','▧'),
  el.tagName==='IMG'?b('🖼','Replace image',()=>pickImage({max:1800,alpha:true},v=>{setField(aid,'src',v);renderBar()})):null,
  el.tagName==='A'?b('🔗','Change link',()=>{const v=prompt('Link (e.g. stores.html or https://…)',o.href||el.getAttribute('href')||'');if(v==null)return;if(A.safeHref(v)===null)return status('That link is not allowed',true);setField(aid,'href',v||' ')}):null,
  b('▲','Move earlier in the page',()=>moveSel(-1)),
  b('▼','Move later in the page',()=>moveSel(1)),
  parent?b('⬑','Select the parent box',()=>select(parent)):null,
  b('＋','Add a block after this',e=>addMenu(e)),
  b(o.hidden?'👁':'⦸',o.hidden?'Show this again':'Hide this',()=>setField(aid,'hidden',o.hidden?false:true)),
  (x||y)?b('⌖','Snap back to original position',()=>setTr(el,0,0)):null,
  b('↺','Reset everything on this element',()=>{if(!confirm('Remove every edit on this element?'))return;mut(()=>{delete S().el[aid]});reload()}),
  aid.startsWith('b:')&&!aid.slice(2).includes('.')?b('🗑','Delete this block',()=>{if(confirm('Delete this block?'))deleteBlock(aid.slice(2))},'danger'):null,
  b('⋯','More options (size, spacing, layout, CSS)',()=>openPanel('inspect')),
  b('✕','Deselect (Esc)',()=>select(null))
 ].filter(Boolean));
 if(el.matches(I.DYN))bar.append(h('span',{class:'cva-note'},'Built from data — edit the content in Site settings › Data'));
 placeBar();
}
function addMenu(e){
 const old=document.getElementById('cva-addmenu');if(old){old.remove();return}
 const types=[['heading','Heading'],['text','Text'],['button','Button link'],['image','Image'],['card','Card'],['spacer','Spacer'],['divider','Divider'],['html','HTML / embed']];
 const m=h('div',{id:'cva-addmenu',class:'cva-root cva-menu'},types.map(([t,l])=>h('button',{type:'button',onclick:ev=>{ev.stopPropagation();m.remove();addBlock(t,'after')}},l)));
 document.body.append(m);
 const r=e.currentTarget.getBoundingClientRect();
 m.style.left=Math.min(r.left,innerWidth-200)+'px';m.style.top=(r.bottom+6)+'px';
 setTimeout(()=>document.addEventListener('click',()=>m.remove(),{once:true}),0);
}
function moveSel(dir){
 if(!sel)return;const aid=I.aidOf(sel);
 if(!I.moveEl(sel,dir)){status('Already at the edge — select the parent to move the whole group');return}
 mut(()=>{const ops=S().ops,last=ops[ops.length-1];if(last&&last.t==='mv'&&last.a===aid&&last.d===-dir)ops.pop();else ops.push({t:'mv',a:aid,d:dir})});
 updateBox();sel.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function addBlock(type,pos){
 if(!sel)return;
 if(['IMG','INPUT','BR','HR','TEXTAREA','SELECT'].includes(sel.tagName)&&pos==='in')pos='after';
 const op={t:'add',id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),anchor:I.aidOf(sel),pos,type,...I.BLOCK_DEFAULTS[type]};
 mut(()=>S().ops.push(op));
 const el=I.insertBlock(op);
 if(el){select(el);status('Block added — double-click to edit, drag to place it')}else status('Could not add the block',true);
}
function deleteBlock(id){
 mut(()=>{
  const dead=new Set([id]),root=a=>String(a).startsWith('b:')?String(a).slice(2).split('.')[0]:null;
  for(let ch=true;ch;){ch=false;for(const op of S().ops)if(op.t==='add'&&!dead.has(op.id)&&dead.has(root(op.anchor))){dead.add(op.id);ch=true}}
  S().ops=S().ops.filter(op=>!(op.t==='add'&&dead.has(op.id))&&!(op.t==='mv'&&dead.has(root(op.a))));
  for(const k of Object.keys(S().el))if(dead.has(root(k)))delete S().el[k];
 });
 reload();
}

/* resize handles */
function startResize(e,mode){
 if(!sel)return;e.preventDefault();e.stopPropagation();
 const el=sel,aid=I.aidOf(el),r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;
 const par=el.parentElement&&getComputedStyle(el.parentElement).display;
 touch();
 if(mode!=='h'){setProp(aid,'max-width','none',true);if(/flex/.test(par||''))setProp(aid,'flex','0 0 auto',true)}
 const move=ev=>{
  if(mode!=='h')setProp(aid,'width',Math.max(16,Math.round(r.width+ev.clientX-sx))+'px',true);
  if(mode!=='w')setProp(aid,'height',Math.max(16,Math.round(r.height+ev.clientY-sy))+'px',true);
  place(box,sel);placeBar();
 };
 const up=()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);renderBar()};
 addEventListener('pointermove',move);addEventListener('pointerup',up);
}

/* ---------------- form building blocks ---------------- */
const row=(label,...ctl)=>h('div',{class:'cva-row'},h('span',{class:'cva-lab'},label),h('div',{class:'cva-ctl'},ctl));
const sec=(title,open,...kids)=>{const d=h('details',{class:'cva-sec'},h('summary',null,title),h('div',{class:'cva-secbody'},kids));if(open)d.open=true;return d};
const hint=t=>h('p',{class:'cva-hint'},t);
const btn=(label,fn,cls)=>h('button',{type:'button',class:'cva-b '+(cls||''),onclick:fn},label);
function cssRow(aid,prop,label,ph){
 const cur=getProp(aid,prop);
 let pl=ph;
 if(pl===undefined&&sel){try{pl=short(getComputedStyle(sel).getPropertyValue(prop),18)}catch{pl=''}}
 const inp=h('input',{type:'text',placeholder:pl||'',value:cur||''});
 const clr=btn('×',()=>{inp.value='';inp.classList.remove('bad');setProp(aid,prop,'')},'cva-x');
 inp.addEventListener('input',()=>{
  const v=norm(prop,inp.value);
  if(v===''){inp.classList.remove('bad');setProp(aid,prop,'');return}
  if(supports(prop,v)){inp.classList.remove('bad');setProp(aid,prop,v)}else inp.classList.add('bad');
 });
 return row(label,inp,clr);
}
function selRow(aid,prop,label,opts){
 const cur=getProp(aid,prop)||'';
 const s=h('select',null,opts.map(([v,l])=>h('option',{value:v},l)));
 s.value=cur;if(s.value!==cur)s.value='';
 s.addEventListener('change',()=>setProp(aid,prop,s.value));
 return row(label,s);
}
function rangeRow(aid,prop,label,min,max,step,scale){
 const cur=getProp(aid,prop);
 let base=1;try{base=parseFloat(getComputedStyle(sel).getPropertyValue(prop))}catch{}
 const val=cur!==undefined?parseFloat(cur):base;
 const out=h('span',{class:'cva-mut'},cur!==undefined?String(Math.round(val*scale)):'default');
 const inp=h('input',{type:'range',min,max,step,value:Math.round((Number.isFinite(val)?val:1)*scale)});
 inp.addEventListener('input',()=>{out.textContent=inp.value;setProp(aid,prop,String(inp.value/scale))});
 return row(label,inp,out,btn('×',()=>{setProp(aid,prop,'');out.textContent='default'},'cva-x'));
}

/* ---------------- uploads (cloud storage when signed in, otherwise data URLs) ---------------- */
function readDataUrl(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)})}
async function processImage(file,{max=1600,alpha=false,q=.85}={}){
 if(file.type==='image/svg+xml'){if(file.size>400e3)throw new Error('SVG is larger than 400 KB');return readDataUrl(file)}
 if(!/^image\//.test(file.type))throw new Error('Not an image file');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;await img.decode();
  const sc=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
  const w=Math.max(1,Math.round(img.naturalWidth*sc)),hh=Math.max(1,Math.round(img.naturalHeight*sc));
  const c=document.createElement('canvas');c.width=w;c.height=hh;
  const g=c.getContext('2d');
  if(!alpha){g.fillStyle='#fff';g.fillRect(0,0,w,hh)}
  g.drawImage(img,0,0,w,hh);
  let out=c.toDataURL(alpha?'image/webp':'image/jpeg',q);
  if(alpha&&!out.startsWith('data:image/webp'))out=c.toDataURL('image/png');
  return out;
 }finally{URL.revokeObjectURL(url)}
}
const cloudOn=()=>C.enabled&&!!C.auth.session;
function pickFile(accept,cb){
 const f=h('input',{type:'file',accept,class:'cva-keep',style:'display:none'});
 f.addEventListener('change',()=>{const file=f.files&&f.files[0];f.remove();if(file)cb(file)});
 document.body.append(f);f.click();
}
function pickImage(opts,cb){
 pickFile('image/*',async file=>{
  try{
   status('Processing image…',false,true);
   if(cloudOn()){const small=await C.shrinkImage(file,opts.max||1600);status('Uploading…',false,true);cb(await C.upload('media',small,'images'));status('Image uploaded ✓')}
   else cb(await processImage(file,opts));
  }catch(e){status('⚠ '+(e.message||'Could not read the image'),true)}
 });
}
function pickAudio(cb){
 pickFile('audio/*',async file=>{
  try{
   if(file.size>15e6)throw new Error('Audio file is larger than 15 MB — trim it to a short clip');
   if(cloudOn()){status('Uploading audio…',false,true);cb(await C.upload('media',file,'audio'));status('Audio uploaded ✓')}
   else{if(file.size>1.2e6)throw new Error('Connect the cloud to upload audio (offline mode only fits clips under 1.2 MB)');cb(await readDataUrl(file))}
  }catch(e){status('⚠ '+e.message,true)}
 });
}
function themeImage(label,key,opts){
 const cur=S().theme[key];
 const set=v=>{mut(()=>{if(v)S().theme[key]=v;else delete S().theme[key]});A.applyTheme();I.applyDom();rerender()};
 const url=h('input',{type:'text',placeholder:'or paste a URL / path, e.g. assets/images/logo.png',value:cur&&!/^data:/.test(cur)?cur:''});
 url.addEventListener('change',()=>set(A.safeSrc(url.value.trim())));
 const th=h('div',{class:'cva-thumb'});
 if(cur&&A.safeSrc(cur))th.style.backgroundImage=A.cssUrl(cur);
 return h('div',{class:'cva-imgf'},h('div',{class:'cva-lab'},label),th,
  h('div',{class:'cva-btns'},btn('Upload image',()=>pickImage(opts,set),'pri'),btn('Remove',()=>set(''))),url);
}

/* ---------------- theme fields ---------------- */
function themeField(f){
 const t=S().theme,cur=t[f.k];
 const set=v=>{mut(()=>{if(v===undefined||v===''||v===null)delete S().theme[f.k];else S().theme[f.k]=v});A.applyTheme();I.applyDom();updateBox();if(f.re)rerender()};
 const reset=()=>btn('×',()=>{set(undefined);rerender()},'cva-x');
 if(f.t==='color'){
  const inp=h('input',{type:'color',value:toHex(cur||f.d)});
  const note=h('span',{class:'cva-mut'},cur||'default');
  inp.addEventListener('input',()=>{set(inp.value);note.textContent=inp.value});
  return row(f.l,inp,note,reset());
 }
 if(f.t==='range'){
  const out=h('span',{class:'cva-mut'},cur!==undefined?String(cur):'default '+f.d);
  const inp=h('input',{type:'range',min:f.min,max:f.max,step:f.step||1,value:cur!==undefined?cur:f.d});
  inp.addEventListener('input',()=>{set(Number(inp.value));out.textContent=inp.value});
  return row(f.l,inp,out,reset());
 }
 if(f.t==='check'){
  const c=h('input',{type:'checkbox',checked:cur!==undefined?cur:f.d});
  c.addEventListener('change',()=>set(c.checked?(f.d?undefined:true):false));
  return row(f.l,c);
 }
 if(f.t==='text'){
  const inp=h('input',{type:'text',value:cur||'',placeholder:f.ph||''});
  inp.addEventListener('input',()=>set(inp.value));
  return row(f.l,inp,reset());
 }
 const opts=f.t==='font'?[['','Default ('+f.d+')'],...Object.keys(A.FONTS).map(k=>[k,k])]:f.o;
 const s=h('select',null,opts.map(([v,l])=>h('option',{value:v},l)));
 s.value=cur!==undefined?String(cur):'';if(s.value!==String(cur!==undefined?cur:''))s.value='';
 s.addEventListener('change',()=>set(s.value===''?undefined:(f.num?Number(s.value):s.value)));
 return row(f.l,s);
}
const COLS=[['','Auto'],...[1,2,3,4,5,6].map(n=>[String(n),n+' column'+(n>1?'s':'')])];
const TF={
 color:[
  {k:'accent',t:'color',l:'Accent (buttons, prices, links)',d:'#efb77e'},
  {k:'ink',t:'color',l:'Main text',d:'#f8f4eb'},
  {k:'muted',t:'color',l:'Secondary text',d:'#beb9ae'},
  {k:'surface',t:'color',l:'Glass card colour',d:'#1a1b19'},
  {k:'surfaceA',t:'range',min:0,max:100,l:'Card opacity %',d:65},
  {k:'radius',t:'range',min:0,max:48,l:'Card corner radius px',d:20},
  {k:'btnRadius',t:'range',min:0,max:40,l:'Button corner radius px',d:11}],
 font:[
  {k:'fontBody',t:'font',l:'Body font',d:'Kanit'},
  {k:'fontHead',t:'font',l:'Heading font',d:'Kanit'},
  {k:'fontNav',t:'font',l:'Menu / brand font',d:'Barlow Condensed'},
  {k:'fontScale',t:'range',min:70,max:150,l:'Text size, whole site %',d:100}],
 size:[
  {k:'mainMaxHome',t:'range',min:700,max:2400,step:20,l:'Home page width px',d:1600},
  {k:'mainMaxInner',t:'range',min:400,max:1600,step:10,l:'Other pages width px',d:860},
  {k:'pagePad',t:'range',min:0,max:20,step:.5,l:'Side padding %',d:5},
  {k:'gap',t:'range',min:0,max:60,l:'Gap between cards px',d:20},
  {k:'sectionGap',t:'range',min:0,max:160,l:'Gap between sections px',d:46},
  {k:'colsHome',t:'select',num:1,o:COLS,l:'Card columns (Home, wide screens)'},
  {k:'colsInner',t:'select',num:1,o:COLS,l:'Card columns (other pages)'},
  {k:'slides',t:'range',min:1,max:8,l:'Records per row in the slider',d:4},
  {k:'heroH',t:'range',min:200,max:900,step:10,l:'Hero height px',d:440}],
 bars:[
  {k:'topbarH',t:'range',min:50,max:240,l:'Top bar height px',d:112},
  {k:'topbarBg',t:'color',l:'Top bar colour',d:'#111412'},
  {k:'topbarA',t:'range',min:0,max:100,l:'Top bar opacity %',d:45},
  {k:'topbarSticky',t:'check',l:'Top bar sticks while scrolling',d:true},
  {k:'logoW',t:'range',min:30,max:320,l:'Logo width px',d:92},
  {k:'sidebarSide',t:'select',o:[['','Right (default)'],['left','Left']],l:'Menu drawer side'},
  {k:'sidebarW',t:'range',min:220,max:640,step:5,l:'Menu drawer width px',d:360},
  {k:'sidebarBg',t:'color',l:'Menu drawer colour',d:'#131715'},
  {k:'sidebarA',t:'range',min:0,max:100,l:'Menu drawer opacity %',d:92}]
};
const fields=list=>list.map(themeField);

/* ---------------- "More options" inspector ---------------- */
function describe(el){
 const id=el.id?'#'+el.id:'';
 const cls=[...el.classList].filter(c=>!/^cva-/.test(c)).slice(0,2).map(c=>'.'+c).join('');
 return el.tagName.toLowerCase()+id+cls;
}
I.describe=describe;
const kids=el=>[...el.children].filter(c=>c.hasAttribute('data-cva'));
function renderInspect(){
 const c=bodyEl;
 if(!sel){c.append(hint('Click anything on the page to select it. Drag it to move it anywhere, double-click text to type over it, and use the floating toolbar for quick changes. Advanced options for the selected element appear here.'));return}
 const el=sel,aid=I.aidOf(el),o=S().el[aid]||{};
 const chain=[];for(let p=el.parentElement;p;p=p.parentElement){if(p.hasAttribute('data-cva'))chain.unshift(p)}
 c.append(h('div',{class:'cva-crumb'},chain.map(p=>[btn(short(describe(p),16),()=>select(p),'cva-chip'),' › ']),h('b',null,describe(el))));
 const ch=kids(el);
 if(ch.length)c.append(h('div',{class:'cva-chips'},h('span',{class:'cva-mut'},'Inside: '),ch.slice(0,14).map(k=>btn(short(describe(k),14),()=>select(k),'cva-chip'))));
 const hiddenKids=ch.filter(k=>(S().el[I.aidOf(k)]||{}).hidden);
 if(hiddenKids.length)c.append(h('div',{class:'cva-btns'},btn('Show '+hiddenKids.length+' hidden item(s) inside',()=>{hiddenKids.forEach(k=>setField(I.aidOf(k),'hidden',false));rerender()})));
 const content=[];
 if(el.tagName==='IMG'){
  const src=h('input',{type:'text',placeholder:'Image URL / path',value:o.src&&!/^data:/.test(o.src)?o.src:''});
  src.addEventListener('change',()=>setField(aid,'src',A.safeSrc(src.value.trim())));
  const alt=h('input',{type:'text',value:o.alt!==undefined?o.alt:(el.getAttribute('alt')||'')});
  alt.addEventListener('input',()=>setField(aid,'alt',alt.value||' '));
  content.push(row('Image URL',src),row('Alt text',alt));
 }
 const bid=aid.startsWith('b:')?aid.slice(2).split('.')[0]:null;
 const bop=bid&&S().ops.find(x=>x.t==='add'&&x.id===bid);
 if(bop&&bop.type==='html'&&aid==='b:'+bid){
  const ta=h('textarea',{rows:6,value:bop.html||''});
  ta.addEventListener('input',()=>{mut(()=>{bop.html=ta.value});el.replaceChildren(I.sanitizeHtml(ta.value));updateBox()});
  content.push(h('div',{class:'cva-lab'},'HTML (script/on* removed automatically; iframes must be https)'),ta);
 }
 if(content.length)c.append(sec('Content',true,content));
 c.append(sec('Size and spacing',true,
  cssRow(aid,'width','Width'),cssRow(aid,'height','Height'),cssRow(aid,'min-height','Min height'),cssRow(aid,'max-width','Max width'),
  cssRow(aid,'margin','Margin'),cssRow(aid,'padding','Padding'),cssRow(aid,'translate','Moved by (x y)','0px 0px'),
  hint('Type 24, 24px, 50%, 2rem or "10px 20px" — or drag the blue handles on the page.')));
 c.append(sec('Text',false,
  cssRow(aid,'font-size','Size'),
  selRow(aid,'font-weight','Weight',[['','Default'],['300','Light'],['400','Regular'],['500','Medium'],['600','Semibold'],['700','Bold'],['800','Extra bold']]),
  selRow(aid,'text-align','Align',[['','Default'],['left','Left'],['center','Centre'],['right','Right'],['justify','Justify']]),
  cssRow(aid,'line-height','Line height'),cssRow(aid,'letter-spacing','Letter spacing'),
  selRow(aid,'text-transform','Case',[['','Default'],['none','Normal'],['uppercase','UPPERCASE'],['lowercase','lowercase']])));
 c.append(sec('Background and border',false,
  h('div',{class:'cva-btns'},btn('Upload background image',()=>pickImage({max:1800},v=>{setField(aid,'bg',v);rerender()}),'pri'),o.bg?btn('Remove background image',()=>{setField(aid,'bg','');rerender()}):null),
  cssRow(aid,'border-radius','Corner radius'),cssRow(aid,'border','Border','1px solid #fff'),cssRow(aid,'box-shadow','Shadow','0 8px 24px #0008'),
  rangeRow(aid,'opacity','Opacity %',0,100,1,100),
  selRow(aid,'overflow','Overflow',[['','Default'],['visible','Show'],['hidden','Hide'],['auto','Scroll']])));
 c.append(sec('Layout',false,
  hint('Set these on a parent box to arrange its children.'),
  selRow(aid,'display','Display',[['','Default'],['block','Block'],['flex','Flex (row/column)'],['grid','Grid'],['inline-block','Inline block'],['none','Hidden']]),
  selRow(aid,'flex-direction','Direction',[['','Default'],['row','Row'],['column','Column'],['row-reverse','Row reversed'],['column-reverse','Column reversed']]),
  selRow(aid,'flex-wrap','Wrap',[['','Default'],['nowrap','No'],['wrap','Yes']]),
  selRow(aid,'justify-content','Horizontal',[['','Default'],['flex-start','Start'],['center','Centre'],['flex-end','End'],['space-between','Space between'],['space-around','Space around']]),
  selRow(aid,'align-items','Vertical',[['','Default'],['flex-start','Top'],['center','Centre'],['flex-end','Bottom'],['stretch','Stretch']]),
  cssRow(aid,'gap','Gap'),cssRow(aid,'grid-template-columns','Grid columns','repeat(3,1fr)'),
  cssRow(aid,'z-index','Layer (z-index)')));
 const css=h('textarea',{rows:3,placeholder:'e.g. transform: rotate(-2deg); filter: grayscale(1);',value:o.css||''});
 css.addEventListener('input',()=>setField(aid,'css',css.value.trim()));
 c.append(sec('Custom CSS for this element',false,css));
}

/* ---------------- theme / background / layout / media tabs ---------------- */
function renderTheme(){
 bodyEl.append(
  sec('Colours and corners',true,fields(TF.color)),
  sec('Fonts',false,fields(TF.font)),
  sec('Header search',true,themeField({k:'searchHint',t:'text',l:'Search hint text',ph:'Explore your tape, artist, shop'}),hint('Shown inside the search box in the middle of the header.')),
  sec('Logo and site name',false,
   themeImage('Logo (transparent PNG recommended)','logo',{max:600,alpha:true}),
   themeField({k:'logoAlt',t:'text',l:'Logo alt text',ph:'Chiangmai Vinyl'}),
   themeImage('Browser tab icon (favicon)','favicon',{max:128,alpha:true}),
   themeField({k:'siteName',t:'text',l:'Site name in the browser tab',ph:'Chiangmai Vinyl'})),
  sec('Home hero',false,
   themeImage('Hero image','heroImage',{max:2000,q:.82}),
   themeField({k:'heroOverlay',t:'range',min:0,max:100,l:'Left shadow strength %',d:85}),
   themeField({k:'heroH',t:'range',min:200,max:900,step:10,l:'Hero height px',d:440}),
   hint('Visitors who take the taste test see their matching shop here instead.')));
}
function renderBackground(){
 const t=S().theme,mode=t.bgMode||'image';
 const setMode=m=>{mut(()=>{if(m==='image')delete S().theme.bgMode;else S().theme.bgMode=m});A.applyTheme();rerender()};
 bodyEl.append(h('div',{class:'cva-subtabs'},[['image','Image'],['solid','Solid'],['gradient','Gradient'],['pattern','Pattern']].map(([k,l])=>h('button',{type:'button',class:mode===k?'on':'',onclick:()=>setMode(k)},l))));
 if(mode==='solid')bodyEl.append(sec('Solid colour',true,themeField({k:'bgSolid',t:'color',l:'Background colour',d:'#151513'})));
 else if(mode==='gradient')bodyEl.append(sec('Gradient',true,
  themeField({k:'bgGradType',t:'select',o:[['','Linear'],['radial','Radial']],l:'Type',re:1}),
  themeField({k:'bgGradA',t:'color',l:'Colour 1',d:'#2b1d14'}),
  themeField({k:'bgGradC',t:'color',l:'Middle colour (optional)',d:'#5a3a24'}),
  themeField({k:'bgGradB',t:'color',l:'Colour 2',d:'#0e1412'}),
  t.bgGradType==='radial'?null:themeField({k:'bgGradAngle',t:'range',min:0,max:360,l:'Angle °',d:135})));
 else if(mode==='pattern'){
  const cur=t.bgPattern||'grooves';
  const grid=h('div',{class:'cva-patterns'},Object.entries(A.PATTERNS).map(([k,P])=>{
   const prev={...t,bgMode:'pattern',bgPattern:k};
   const css=A.buildCss(prev).match(/body::before\{background:([^}]*)!important\}/);
   return h('button',{type:'button',class:'cva-pat'+(cur===k?' on':''),title:P.l,onclick:()=>{mut(()=>{S().theme.bgPattern=k});A.applyTheme();rerender()}},h('span',{style:'background:'+(css?css[1]:'#222')}),P.l);
  }));
  bodyEl.append(sec('10 vinyl patterns',true,grid,
   themeField({k:'bgPatColor',t:'color',l:'Pattern colour',d:'#efb77e'}),
   themeField({k:'bgPatAlpha',t:'range',min:2,max:100,l:'Pattern strength %',d:18}),
   themeField({k:'bgPatBg',t:'color',l:'Base colour',d:'#151513'}),
   themeField({k:'bgPatScale',t:'range',min:30,max:300,l:'Pattern size %',d:100})));
 }else bodyEl.append(sec('Background image',true,
  themeImage('Image','bgImage',{max:2200,q:.8}),
  themeField({k:'bgSize',t:'select',o:[['','Cover'],['contain','Fit'],['auto','Actual size']],l:'Fit'}),
  themeField({k:'bgPos',t:'select',o:[['','Centre'],['top','Top'],['bottom','Bottom'],['left','Left'],['right','Right']],l:'Position'}),
  themeField({k:'bgOverlayColor',t:'color',l:'Overlay colour',d:'#0c0f0e'}),
  themeField({k:'bgOverlay',t:'range',min:0,max:100,l:'Overlay strength %',d:65})));
}
function renderLayout(){
 bodyEl.append(
  sec('Page width / columns / spacing',true,fields(TF.size)),
  sec('Top bar / logo / menu drawer',false,fields(TF.bars)),
  sec('Preview on other screen sizes',true,
   h('div',{class:'cva-btns'},[['Phone 390',390],['Tablet 768',768],['Laptop 1280',1280],['Desktop 1600',1600]].map(([l,w])=>btn(l,()=>openPreview(w))))));
}

/* ---------------- data tab ---------------- */
const KC={stores:'s',products:'p',events:'e'};
const DIMS=(window.CATALOG&&window.CATALOG.dims)||['Jazz','Rock','Pop','Soul / Funk','Disco / Dance','Hip-hop','Electronic / Synth','Thai classics'];
const SCHEMA={
 stores:{label:'shop',title:r=>r.name,sub:r=>r.area,fields:[['name','Shop name'],['area','Area'],['tag','Tag on the image (e.g. Jazz / Disco)'],['description','Description','area'],['image','Shop image (1000×750)','img'],['vec','Taste vector (how much of each genre the shop sells)','vec']]},
 products:{label:'record',title:r=>r.title,sub:r=>r.artist+' · '+r.format+' · ฿'+r.price,fields:[['title','Album title'],['artist','Artist'],['storeId','Shop','store'],['format','Format','sel',[['Vinyl','Vinyl'],['Tape','Tape']]],['genre','Genre','genre'],['year','Year','num'],['price','Price (THB)','num'],['stock','Stock','num'],['image','Cover (800×800)','img'],['audio','15-second preview audio (MP3/M4A)','audio'],['note','Description','area']]},
 events:{label:'event',title:r=>r.title,sub:r=>r.when,fields:[['title','Event name'],['type','Type label'],['when','Date / time'],['place','Venue'],['fee','Cost'],['contact','Contact'],['text','Details','area'],['image','Event image (16:9)','img']]}
};
function renderData(){
 const subs=[['stores','Shops'],['products','Records'],['events','Events'],['genres','Genres'],['posts','Community']];
 bodyEl.append(h('div',{class:'cva-subtabs'},subs.map(([k,l])=>h('button',{type:'button',class:ui.dsub===k?'on':'',onclick:()=>{ui.dsub=k;ui.did=null;persist();rerender()}},l))));
 if(ui.dsub==='genres')return renderGenres();
 if(ui.dsub==='posts')return renderPosts();
 const kind=ui.dsub,CAT=window.CATALOG,sc=SCHEMA[kind];
 const rec=ui.did!=null?CAT[kind].find(r=>String(r.id)===String(ui.did)):null;
 if(rec)return recordEditor(kind,rec);
 const q=h('input',{type:'search',placeholder:'Search…',value:ui.dq||''});
 q.addEventListener('input',()=>{ui.dq=q.value;persist();paint()});
 const top=[q];
 if(kind==='products'){
  const ss=h('select',null,[h('option',{value:''},'All shops'),...CAT.stores.map(s=>h('option',{value:String(s.id)},s.name))]);
  ss.value=ui.dstore||'';ss.addEventListener('change',()=>{ui.dstore=ss.value;persist();paint()});top.push(ss);
 }
 const list=h('div',{class:'cva-list'});
 function paint(){
  list.replaceChildren();
  const needle=(ui.dq||'').toLowerCase();
  const rows=CAT[kind].filter(r=>(kind!=='products'||!ui.dstore||String(r.storeId)===ui.dstore)&&(!needle||(sc.title(r)+' '+sc.sub(r)).toLowerCase().includes(needle)));
  list.append(...rows.map(r=>h('button',{type:'button',class:'cva-li',onclick:()=>{ui.did=String(r.id);persist();rerender()}},h('b',null,short(sc.title(r),40)),h('small',null,short(sc.sub(r),44)+(r.audio?' · ♪':'')))));
  if(!rows.length)list.append(hint('Nothing found'));
 }
 paint();
 bodyEl.append(h('div',{class:'cva-btns'},btn('＋ Add a new '+sc.label,()=>newRecord(kind),'pri')),...top,list);
}
function newRecord(kind,preset){
 const CAT=window.CATALOG,d=S().data;let r;
 touch();
 if(kind==='stores'){
  const max=Math.max(0,...CAT.stores.map(s=>s.id),...d.del.stores.map(Number).filter(Number.isFinite),...d.add.stores.map(s=>Number(s.id)||0));
  r={id:max+1,name:'New shop',area:'Area',tag:'Vinyl / Tape',description:'About the shop',image:'',vec:[.2,.2,.2,.2,.2,.2,.2,.2],...preset};
 }else if(kind==='products'){
  const sid=(preset&&preset.storeId)||Number(ui.dstore)||(CAT.stores[0]&&CAT.stores[0].id);
  if(!sid){status('Add a shop first',true);return}
  r={id:'s'+sid+'-n'+Date.now().toString(36)+Math.random().toString(36).slice(2,4),storeId:sid,title:'New album',artist:'Artist',genre:(CAT.genres[0]||''),format:'Vinyl',year:2000,price:500,stock:1,image:'',audio:'',note:'',...preset};
 }else{
  const max=Math.max(0,...CAT.events.map(e=>e.id),...d.del.events.map(Number).filter(Number.isFinite),...d.add.events.map(e=>Number(e.id)||0));
  r={id:max+1,title:'New event',type:'EVENT',when:'Date to be announced',text:'Event details',place:'Chiang Mai',fee:'',image:'',...preset};
 }
 d.add[kind].push(r);
 if(!preset){ui.did=String(r.id);persist();reload()}
 return r;
}
function vecEditor(v,onChange){
 const cur=Array.from({length:8},(_,i)=>Number(v&&v[i])||0);
 return h('div',{class:'cva-vec'},DIMS.map((dname,i)=>{
  const out=h('b',null,cur[i].toFixed(2));
  const inp=h('input',{type:'range',min:0,max:1,step:.05,value:cur[i]});
  inp.addEventListener('input',()=>{cur[i]=Number(inp.value);out.textContent=cur[i].toFixed(2);onChange(cur.slice())});
  return h('label',null,h('span',null,dname),inp,out);
 }));
}
function recordEditor(kind,r){
 const sc=SCHEMA[kind],CAT=window.CATALOG,vals={};
 const added=S().data.add[kind].some(x=>String(x.id)===String(r.id));
 const form=h('div',{class:'cva-form'});
 for(const [k,label,type,opts] of sc.fields){
  let c;
  if(type==='area'){c=h('textarea',{rows:4,value:r[k]??''});c.addEventListener('input',()=>vals[k]=c.value)}
  else if(type==='num'){c=h('input',{type:'number',step:'any',value:r[k]??0});c.addEventListener('input',()=>vals[k]=Number(c.value))}
  else if(type==='vec'){c=vecEditor(r[k],v=>vals[k]=v)}
  else if(type==='sel'||type==='store'||type==='genre'){
   const o=type==='store'?CAT.stores.map(s=>[String(s.id),s.name]):type==='genre'?CAT.genres.map(g=>[g,g]):opts;
   c=h('select',null,o.map(([v,l])=>h('option',{value:v},l)));
   if(type==='genre'&&r[k]&&!o.some(x=>x[0]===r[k]))c.append(h('option',{value:r[k]},r[k]));
   c.value=String(r[k]??'');c.addEventListener('change',()=>vals[k]=type==='store'?Number(c.value):c.value);
  }else if(type==='img'){
   const th=h('div',{class:'cva-thumb'});if(r[k]&&A.safeSrc(r[k]))th.style.backgroundImage=A.cssUrl(r[k]);
   const url=h('input',{type:'text',value:r[k]&&!/^data:/.test(r[k])?r[k]:'',placeholder:'URL / path, e.g. assets/images/products/1.png'});
   url.addEventListener('input',()=>{vals[k]=A.safeSrc(url.value.trim());th.style.backgroundImage=vals[k]?A.cssUrl(vals[k]):''});
   c=h('div',null,th,h('div',{class:'cva-btns'},btn('Upload image',()=>pickImage({max:1400},v=>{vals[k]=v;th.style.backgroundImage=A.cssUrl(v);url.value=/^data:/.test(v)?'':v;status('Image ready — press Save')}),'pri')),url);
  }else if(type==='audio'){
   const player=h('audio',{controls:true,preload:'none',src:r[k]||null,style:'width:100%'+(r[k]?'':';display:none')});
   const url=h('input',{type:'text',value:r[k]&&!/^data:/.test(r[k])?r[k]:'',placeholder:'https://… .mp3'});
   url.addEventListener('change',()=>{vals[k]=A.safeAudio(url.value.trim());player.src=vals[k];player.style.display=vals[k]?'':'none'});
   c=h('div',null,player,h('div',{class:'cva-btns'},btn('Upload audio',()=>pickAudio(v=>{vals[k]=v;player.src=v;player.style.display='';url.value=/^data:/.test(v)?'':v;status('Audio ready — press Save')}),'pri'),r[k]?btn('Remove audio',()=>{vals[k]='';player.removeAttribute('src');player.style.display='none';url.value=''}):null),url,hint('Only the first 15 seconds play in "For you".'));
  }else{c=h('input',{type:'text',value:r[k]??''});c.addEventListener('input',()=>vals[k]=c.value)}
  form.append(h('div',{class:'cva-frow'},h('div',{class:'cva-lab'},label),c));
 }
 bodyEl.append(
  h('div',{class:'cva-btns'},btn('← Back to list',()=>{ui.did=null;persist();rerender()})),
  h('div',{class:'cva-crumb'},h('b',null,short(sc.title(r),40)),added?h('span',{class:'cva-mut'},' (added)'):null),form,
  h('div',{class:'cva-btns'},btn('💾 Save',()=>{
   if(!Object.keys(vals).length){status('Nothing changed yet');return}
   touch();
   const d=S().data,a=d.add[kind].find(x=>String(x.id)===String(r.id));
   if(a)Object.assign(a,vals);
   else{const key=KC[kind]+':'+r.id;const p=d.edit[key]=d.edit[key]||{};for(const [k,v] of Object.entries(vals))if(JSON.stringify(r[k]??'')!==JSON.stringify(v))p[k]=v;if(!Object.keys(p).length)delete d.edit[key]}
   reload();
  },'pri'),btn('🗑 Delete this '+sc.label,()=>{
   if(!confirm('Delete "'+sc.title(r)+'"'+(kind==='stores'?' and all of its records':'')+'?'))return;
   touch();
   const d=S().data,i=d.add[kind].findIndex(x=>String(x.id)===String(r.id));
   if(i>=0){d.add[kind].splice(i,1);if(kind==='stores')d.add.products=d.add.products.filter(p=>String(p.storeId)!==String(r.id))}
   else d.del[kind].push(r.id);
   delete d.edit[KC[kind]+':'+r.id];
   ui.did=null;persist();reload();
  },'danger')));
}
function renderGenres(){
 const CAT=window.CATALOG;
 const ta=h('textarea',{rows:8,value:CAT.genres.join('\n')});
 bodyEl.append(hint('Genres used by the shop filters (one per line).'),ta,
  h('div',{class:'cva-btns'},btn('💾 Save genres',()=>{
   const g=[...new Set(ta.value.split('\n').map(x=>x.trim()).filter(Boolean))];
   if(!g.length){status('Keep at least one genre',true);return}
   touch();S().data.genres=g;reload();
  },'pri'),S().data.genres?btn('Restore defaults',()=>{touch();delete S().data.genres;reload()}):null));
}
function renderPosts(){
 if(!C.enabled){bodyEl.append(hint('The community board needs the cloud database.'));return}
 const list=h('div',null,hint('Loading latest threads…'));
 bodyEl.append(hint('Delete threads or comments that break the rules. Deleting a thread removes its comments too.'),list);
 Promise.all([C.db.select('posts','select=id,name,title,created_at,comment_count&order=created_at.desc&limit=40'),C.db.select('comments','select=id,post_id,name,body&order=created_at.desc&limit=80')]).then(([posts,comments])=>{
  list.replaceChildren(...posts.map(p=>h('div',{class:'cva-post'},h('b',null,short(p.title,60)),h('small',null,short(p.name,20)+' · '+p.comment_count+' comments'),
   btn('Delete thread',async()=>{if(!confirm('Delete this thread and its comments?'))return;try{await C.db.remove('posts','id=eq.'+p.id);status('Thread deleted');rerender()}catch(e){status('⚠ '+e.message,true)}},'danger'),
   comments.filter(c=>c.post_id===p.id).map(c=>h('div',{class:'cva-reply'},short(c.name+': '+c.body,70),' ',btn('Delete',async()=>{try{await C.db.remove('comments','id=eq.'+c.id);status('Comment deleted');rerender()}catch(e){status('⚠ '+e.message,true)}},'cva-x'))))));
  if(!posts.length)list.replaceChildren(hint('No threads yet.'));
 }).catch(e=>list.replaceChildren(hint('⚠ '+e.message)));
}

/* ---------------- taste songs (linear-algebra recommender) ---------------- */
function songsState(){if(!Array.isArray(S().data.songs))S().data.songs=JSON.parse(JSON.stringify(window.CATALOG.songs||[]));return S().data.songs}
function renderTaste(){
 const songs=Array.isArray(S().data.songs)?S().data.songs:(window.CATALOG.songs||[]);
 bodyEl.append(hint('Visitors pick 3–5 of these songs the first time they open Home. Each song is a vector over 8 genres; the site averages the picks into a taste vector u and recommends the shop and records with the highest cosine similarity  cos(u,v) = u·v / (|u||v|). Shop vectors are edited under Data › Shops.'));
 bodyEl.append(h('div',{class:'cva-btns'},btn('＋ Add song',()=>{mut(()=>songsState().push({id:'song-'+Date.now().toString(36),title:'New song',artist:'Artist',image:'',vec:[0,0,0,0,0,0,0,0]}));ui.song=songsState().length-1;persist();rerender();window.CV_APP&&setTimeout(()=>{},0)},'pri'),
  btn('Preview the popup',()=>window.CV_APP?window.CV_APP.openTaste():status('Open the Home page to preview')),
  Array.isArray(S().data.songs)?btn('Restore default songs',()=>{if(confirm('Replace the song list with the default 14 songs?')){touch();delete S().data.songs;reload()}}):null));
 if(songs.length<5)bodyEl.append(hint('⚠ Keep at least 5 songs so visitors can pick 3–5.'));
 songs.forEach((s,i)=>{
  const open=ui.song===i;
  const head=h('button',{type:'button',class:'cva-song-head',onclick:()=>{ui.song=open?null:i;persist();rerender()}},h('span',{class:'cva-song-img',style:s.image&&A.safeSrc(s.image)?'background-image:'+A.cssUrl(s.image):''}),h('span',null,h('b',null,short(s.title,30)),h('small',null,short(s.artist,30))),open?'▾':'▸');
  const card=h('div',{class:'cva-song'+(open?' open':'')},head);
  if(open){
   const upd=fn=>{mut(()=>fn(songsState()[i]))};
   const t=h('input',{type:'text',value:s.title});t.addEventListener('input',()=>upd(x=>x.title=t.value));
   const a=h('input',{type:'text',value:s.artist});a.addEventListener('input',()=>upd(x=>x.artist=a.value));
   card.append(row('Title',t),row('Artist',a),
    h('div',{class:'cva-btns'},btn('Upload poster',()=>pickImage({max:800},v=>{upd(x=>x.image=v);rerender()}),'pri'),btn('Use image URL',()=>{const v=prompt('Image URL or path',s.image&&!/^data:/.test(s.image)?s.image:'');if(v!=null){upd(x=>x.image=A.safeSrc(v.trim()));rerender()}})),
    h('div',{class:'cva-lab'},'Song vector (0 = none, 1 = fully this genre)'),
    vecEditor(s.vec,v=>upd(x=>x.vec=v)),
    h('div',{class:'cva-btns'},btn('▲',()=>{if(i>0){mut(()=>{const L=songsState();[L[i-1],L[i]]=[L[i],L[i-1]]});ui.song=i-1;persist();rerender()}}),btn('▼',()=>{const L=songsState();if(i<L.length-1){mut(()=>{[L[i+1],L[i]]=[L[i],L[i+1]]});ui.song=i+1;persist();rerender()}}),
     btn('🗑 Delete song',()=>{if(confirm('Delete "'+s.title+'"?')){mut(()=>songsState().splice(i,1));ui.song=null;persist();rerender()}},'danger')),
    hint('Changes apply to visitors on their next visit. Press "Apply now" to see them here.'),
    btn('Apply now (reload)',reload));
  }
  bodyEl.append(card);
 });
}

/* ---------------- submissions ("Create your own") ---------------- */
function renderSubs(){
 if(!C.enabled){bodyEl.append(hint('Submissions need the cloud database.'));return}
 const filt=ui.subf||'pending';
 bodyEl.append(h('div',{class:'cva-subtabs'},[['pending','Pending'],['approved','Approved'],['rejected','Rejected']].map(([k,l])=>h('button',{type:'button',class:filt===k?'on':'',onclick:()=>{ui.subf=k;persist();rerender()}},l))));
 const list=h('div',null,hint('Loading…'));bodyEl.append(list);
 const e=s=>String(s??'');
 C.db.select('submissions','select=*&status=eq.'+filt+'&order=created_at.desc&limit=50').then(rows=>{
  if(!rows.length){list.replaceChildren(hint('Nothing here.'));return}
  list.replaceChildren(...rows.map(r=>{
   const p=r.payload||{};
   const imgs=[...(p.posters||[]),p.poster,...(p.products||[]).map(x=>x.image)].filter(Boolean);
   const facts=r.kind==='store'?[['Address',p.address],['History',p.history],['Email',p.email],['Phone',p.phone],['Facebook',p.social&&p.social.facebook],['Instagram',p.social&&p.social.instagram],['Other',p.social&&p.social.other]]:[['When',[p.start,p.end].filter(Boolean).join(' → ')],['Venue',p.venue],['Cost',p.cost],['Phone',p.phone],['Email',p.email],['About',p.about]];
   const setStatus=async st=>{try{await C.db.update('submissions','id=eq.'+r.id,{status:st});status('Marked as '+st);rerender()}catch(err){status('⚠ '+err.message,true)}};
   return h('div',{class:'cva-subm'},
    h('div',{class:'cva-subm-h'},h('span',{class:'cva-pill'},r.kind==='store'?'SHOP':'EVENT'),h('b',null,e(p.name)),h('small',null,new Date(r.created_at).toLocaleString('en-GB'))),
    imgs.length?h('div',{class:'cva-subm-imgs'},imgs.slice(0,6).map(u=>h('a',{href:u,target:'_blank',rel:'noopener',class:'cva-keep'},h('img',{src:u,alt:''})))):null,
    h('dl',null,facts.filter(([,v])=>v).map(([k,v])=>[h('dt',null,k),h('dd',null,short(e(v),400))])),
    r.kind==='store'&&p.products&&p.products.length?h('div',{class:'cva-mut'},'Products: '+p.products.map(x=>x.name+' (฿'+x.price+' × '+x.quantity+')').join(', ')):null,
    h('div',{class:'cva-btns'},
     filt!=='approved'?btn('✓ Approve & publish',()=>approve(r).then(()=>setStatus('approved')),'pri'):null,
     filt==='pending'?btn('Reject',()=>setStatus('rejected')):null,
     btn('Delete',async()=>{if(!confirm('Delete this submission permanently?'))return;try{await C.db.remove('submissions','id=eq.'+r.id);rerender()}catch(err){status('⚠ '+err.message,true)}},'danger')));
  }));
 }).catch(err=>list.replaceChildren(hint('⚠ '+err.message)));
}
async function approve(r){
 const p=r.payload||{};
 if(r.kind==='store'){
  const st=newRecord('stores',{name:String(p.name||'New shop').slice(0,120),area:String(p.address||'').split(',')[0].slice(0,60),tag:'Vinyl / Tape',description:[p.history,p.address&&('Address: '+p.address),p.phone&&('Phone: '+p.phone),p.email&&('Email: '+p.email)].filter(Boolean).join('\n\n').slice(0,3000),image:(p.posters||[])[0]||''});
  (p.products||[]).forEach(x=>newRecord('products',{storeId:st.id,title:String(x.name||'Record').slice(0,120),artist:'',price:Number(x.price)||0,stock:Math.max(1,Number(x.quantity)||1),image:x.image||'',note:String(x.details||'').slice(0,1000)}));
 }else{
  const when=p.start?new Date(p.start).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  newRecord('events',{title:String(p.name||'Event').slice(0,140),type:'COMMUNITY EVENT',when,place:p.venue||'',fee:p.cost||'',contact:[p.phone,p.email].filter(Boolean).join(' · '),text:String(p.about||'').slice(0,3000),image:p.poster||''});
 }
 saveNow();status('Published to the site ✓');
}

/* ---------------- system tab ---------------- */
function download(name,text,type){
 const a=h('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name,class:'cva-keep'});
 document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);
}
function renderSys(){
 const css=h('textarea',{rows:6,placeholder:'/* CSS for the whole site */\n.store-card{border-color:#f90}',value:S().theme.customCss||''});
 css.addEventListener('input',()=>{mut(()=>{if(css.value.trim())S().theme.customCss=css.value;else delete S().theme.customCss});A.applyTheme();updateBox()});
 const imp=h('input',{type:'file',accept:'.json,.js,application/json',style:'display:none',class:'cva-keep'});
 imp.addEventListener('change',async()=>{
  const f=imp.files[0];if(!f)return;
  try{
   const txt=(await f.text()).replace(/^\s*window\.CV_SITE_CONFIG\s*=\s*/,'').replace(/;\s*$/,'');
   const j=JSON.parse(txt);if(!j||typeof j!=='object')throw 0;
   if(!confirm('Importing replaces every edit on the site. Continue?'))return;
   touch();A.replaceState(j);reload();
  }catch{status('⚠ Invalid file',true)}
 });
 const user=C.enabled&&C.auth.user;
 bodyEl.append(
  sec('Publishing',true,
   hint(C.enabled?'Every edit is saved to the cloud database and goes live for all visitors within a moment.':'Offline mode: edits are kept in this browser only. Download site-config.js and replace assets/js/site-config.js to publish them.'),
   h('div',{class:'cva-btns'},
    C.enabled?btn('⟳ Publish now',()=>{A.save();status('Publishing…',false,true)},'pri'):btn('⬇ Download site-config.js',()=>download('site-config.js','window.CV_SITE_CONFIG='+JSON.stringify(S())+';\n','text/javascript'),'pri'),
    btn('⬇ Backup .json',()=>download('chiangmai-vinyl-backup.json',JSON.stringify(S(),null,1),'application/json')),
    btn('⬆ Import',()=>imp.click())),imp),
  sec('Site-wide CSS (advanced)',false,css),
  sec('Account',true,
   user?h('p',{class:'cva-mut'},'Signed in as '+(user.email||'admin')):null,
   h('div',{class:'cva-btns'},
    btn('Sign out',async()=>{if(C.enabled)await C.auth.signOut();sessionStorage.removeItem(I.AUTH_KEY);sessionStorage.removeItem(UIKEY);sessionStorage.removeItem(HKEY);location.reload()}),
    btn('Reset all edits',()=>{if(confirm('Remove every edit (theme, data, layout…) for the whole site? Only Undo right after can bring it back.')){touch();persistHist();A.replaceState(null);reload()}},'danger'))));
}

/* ---------------- screen-size preview ---------------- */
function openPreview(w){
 closePreview();
 const frame=h('iframe',{src:location.href,title:'preview'});
 const dev=h('div',{class:'cva-pv-dev',style:'width:'+Math.min(w,innerWidth-24)+'px'},frame);
 const wrap=h('div',{class:'cva-root cva-preview',id:'cva-preview'},
  h('div',{class:'cva-pv-bar'},h('b',null,'Preview '+w+'px'),
   ...[390,768,1280,1600].map(x=>btn(String(x),()=>{dev.style.width=Math.min(x,innerWidth-24)+'px';wrap.querySelector('b').textContent='Preview '+x+'px'})),
   btn('⟳',()=>frame.contentWindow.location.reload()),btn('✕ Close',closePreview,'danger')),
  h('div',{class:'cva-pv-stage'},dev));
 document.body.append(wrap);
}
function closePreview(){const p=document.getElementById('cva-preview');if(p)p.remove()}

/* ---------------- panel + bottom dock ---------------- */
const TABS=[['inspect','Selected'],['theme','Theme'],['bg','Background'],['layout','Layout'],['data','Data'],['taste','Taste songs'],['subs','Submissions'],['sys','System']];
function setTab(t){ui.tab=t;persist();renderTabs();rerender()}
function renderTabs(){tabsEl.replaceChildren(...TABS.map(([k,l])=>h('button',{type:'button',class:ui.tab===k?'on':'',onclick:()=>setTab(k)},l)))}
function renderBody(){
 if(!bodyEl||!ui.panel)return;
 const st=bodyEl.scrollTop;
 bodyEl.replaceChildren();
 ({inspect:renderInspect,theme:renderTheme,bg:renderBackground,layout:renderLayout,data:renderData,taste:renderTaste,subs:renderSubs,sys:renderSys}[ui.tab]||renderTheme)();
 bodyEl.scrollTop=st;
}
const rerender=renderBody;
function openPanel(tab){ui.panel=true;if(tab)ui.tab=tab;persist();renderTabs();applyState();renderBody()}
function closePanel(){ui.panel=false;persist();closePreview();applyState()}
function applySide(){
 document.body.classList.toggle('cva-showside',active()&&ui.showSide);
 const sb=document.getElementById('sidebar');
 if(sb){if(active()&&ui.showSide)sb.inert=false;else sb.inert=!sb.classList.contains('open')}
}
function applyState(){
 const on=active();
 document.body.classList.toggle('cva-edit',on);
 panel.hidden=!ui.panel;
 panel.classList.toggle('cva-dock-left',ui.dock==='left');
 panel.classList.toggle('cva-dock-right',ui.dock==='right');
 const de=document.documentElement,wide=innerWidth>=1100;
 de.style.paddingLeft=ui.panel&&wide&&ui.dock==='left'?'352px':'';
 de.style.paddingRight=ui.panel&&wide&&ui.dock==='right'?'352px':'';
 dock.querySelector('.cva-mode').textContent=on?'✎ Editing on':'✎ Editing off';
 dock.querySelector('.cva-mode').classList.toggle('pri',on);
 applySide();
 if(!on){hov.style.display='none';if(editing)finishTextEdit();sel=null}
 renderBar();updateBox();
}
function build(){
 box=h('div',{id:'cva-box',class:'cva-root'},
  h('i',{class:'cva-hd r',onpointerdown:e=>startResize(e,'w')}),h('i',{class:'cva-hd b',onpointerdown:e=>startResize(e,'h')}),h('i',{class:'cva-hd c',onpointerdown:e=>startResize(e,'wh')}));
 hov=h('div',{id:'cva-hov',class:'cva-root'});
 bar=h('div',{id:'cva-bar',class:'cva-root cva-bar',hidden:true});
 tabsEl=h('div',{class:'cva-tabs'});
 bodyEl=h('div',{class:'cva-body'});
 panel=h('aside',{class:'cva-root cva-panel',role:'complementary','aria-label':'Site settings'},
  h('header',{class:'cva-head'},h('b',null,'SITE SETTINGS'),h('span',{class:'cva-sp'}),
   h('button',{type:'button',class:'cva-ic',title:'Dock left / right',onclick:()=>{ui.dock=ui.dock==='left'?'right':'left';persist();applyState()}},'⇄'),
   h('button',{type:'button',class:'cva-ic',title:'Close',onclick:closePanel},'✕')),
  tabsEl,bodyEl);
 statusEl=h('span',{class:'cva-status'},'');
 undoBtn=h('button',{type:'button',class:'cva-b',onclick:undo},'↶ Undo');
 const side=h('input',{type:'checkbox',checked:ui.showSide});
 side.addEventListener('change',()=>{ui.showSide=side.checked;persist();applyState()});
 dock=h('div',{class:'cva-root cva-dock'},
  h('b',{class:'cva-brand'},'ADMIN'),
  h('button',{type:'button',class:'cva-b cva-mode',title:'Turn on-page editing on/off',onclick:()=>{ui.edit=!ui.edit;persist();applyState()}},''),
  h('button',{type:'button',class:'cva-b',onclick:()=>ui.panel?closePanel():openPanel(ui.tab==='inspect'?'theme':ui.tab)},'⚙ Site settings'),
  h('label',{class:'cva-chk',title:'Keep the menu drawer open to edit it'},side,' Menu'),
  undoBtn,statusEl);
 document.body.append(panel,hov,box,bar,dock);
 renderTabs();refreshUndo();status(C.enabled?'Live — edits publish automatically':'Offline mode — edits stay in this browser');
}
function open(){start();openPanel(ui.tab)}
function toggle(){start();ui.panel?closePanel():openPanel(ui.tab)}

let started=false;
function start(){
 if(started)return;started=true;
 build();
 document.addEventListener('pointermove',onMove,{passive:true});
 document.addEventListener('pointerdown',onDown,true);
 document.addEventListener('pointermove',onDragMove,{capture:true,passive:false});
 document.addEventListener('pointerup',onUp,true);
 document.addEventListener('click',onClick,true);
 document.addEventListener('dblclick',onDbl,true);
 document.addEventListener('submit',onSubmit,true);
 document.addEventListener('keydown',onKey);
 addEventListener('scroll',updateBox,true);
 addEventListener('pagehide',persistHist);
 addEventListener('resize',applyState);
 setInterval(()=>{if(active()&&sel&&!drag)updateBox()},400);
 applyState();renderBody();
}
window.CVA_UI={open,toggle,start};
start();
})();
