/* Chiangmai Vinyl — tiny Supabase client (REST + Auth + Storage) using fetch only.
   Loaded synchronously in <head> after cloud-config.js. Exposes window.CLOUD.
   Everything is called straight from the browser, so the site stays a plain static
   site on Netlify (no Netlify Functions / Forms → no extra Netlify credits). */
(function(){
'use strict';
const cfg=window.CV_CLOUD||{};
const URL_=String(cfg.url||'').replace(/\/+$/,'');
const KEY=String(cfg.anonKey||'');
const enabled=!!(URL_&&KEY);
const SKEY='cv-auth-session';

/* ---------- session (admin login) ---------- */
let session=null;
try{session=JSON.parse(localStorage.getItem(SKEY)||'null')}catch{}
function setSession(s){
 session=s&&s.access_token?{access_token:s.access_token,refresh_token:s.refresh_token,expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600),user:s.user||session?.user||null}:null;
 try{session?localStorage.setItem(SKEY,JSON.stringify(session)):localStorage.removeItem(SKEY)}catch{}
}
async function authFetch(path,body){
 const r=await fetch(URL_+'/auth/v1/'+path,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error(j.msg||j.error_description||j.message||('Auth error '+r.status));
 return j;
}
let refreshing=null;
async function token(){
 if(!session)return null;
 if(session.expires_at-60>Date.now()/1000)return session.access_token;
 if(!refreshing)refreshing=authFetch('token?grant_type=refresh_token',{refresh_token:session.refresh_token})
  .then(j=>{setSession(j);return session.access_token})
  .catch(()=>{setSession(null);return null})
  .finally(()=>{refreshing=null});
 return refreshing;
}
const auth={
 get session(){return session},
 get user(){return session&&session.user},
 async signIn(email,password){const j=await authFetch('token?grant_type=password',{email,password});setSession(j);return j},
 async signUp(email,password){const j=await authFetch('signup',{email,password});if(j.access_token)setSession(j);return j},
 async signOut(){const t=await token();if(t)fetch(URL_+'/auth/v1/logout',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+t}}).catch(()=>{});setSession(null)},
 token
};

/* ---------- PostgREST ---------- */
async function headers(extra){
 const t=await token();
 return t?{apikey:KEY,Authorization:'Bearer '+t,...extra}:{apikey:KEY,...extra};
}
async function req(method,path,body,extra){
 if(!enabled)throw new Error('Cloud is not configured');
 const r=await fetch(URL_+'/rest/v1/'+path,{method,headers:await headers({'Content-Type':'application/json',...extra}),body:body===undefined?undefined:JSON.stringify(body)});
 const txt=await r.text();let j=null;try{j=txt?JSON.parse(txt):null}catch{j=txt}
 if(!r.ok)throw new Error((j&&(j.message||j.hint))||('Request failed '+r.status));
 return j;
}
const db={
 select:(table,query='')=>req('GET',table+(query?'?'+query:'')),
 insert:(table,rows,opt)=>req('POST',table,rows,{Prefer:opt&&opt.minimal?'return=minimal':'return=representation'}),
 upsert:(table,rows)=>req('POST',table,rows,{Prefer:'resolution=merge-duplicates,return=representation'}),
 update:(table,query,patch)=>req('PATCH',table+'?'+query,patch,{Prefer:'return=representation'}),
 remove:(table,query)=>req('DELETE',table+'?'+query),
 rpc:(fn,args)=>req('POST','rpc/'+fn,args||{})
};

/* ---------- Storage ---------- */
function extOf(file){const m=/\.([a-z0-9]{2,5})$/i.exec(file.name||'');if(m)return m[1].toLowerCase();const t=(file.type||'').split('/')[1]||'bin';return t.replace('jpeg','jpg').replace('mpeg','mp3').replace(/[^a-z0-9]/g,'')}
async function upload(bucket,file,folder=''){
 if(!enabled)throw new Error('Cloud is not configured');
 const name=(folder?folder.replace(/\/+$/,'')+'/':'')+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)+'.'+extOf(file);
 const r=await fetch(URL_+'/storage/v1/object/'+bucket+'/'+name,{method:'POST',headers:await headers({'Content-Type':file.type||'application/octet-stream','x-upsert':'false'}),body:file});
 if(!r.ok){const j=await r.json().catch(()=>({}));throw new Error(j.message||j.error||('Upload failed '+r.status))}
 return URL_+'/storage/v1/object/public/'+bucket+'/'+name;
}
/* Resize an image file in the browser before upload (keeps storage small). */
async function shrinkImage(file,max=1600,q=.85){
 if(!/^image\/(png|jpe?g|webp)$/i.test(file.type))return file;
 const url=URL.createObjectURL(file),img=new Image();
 try{
  img.src=url;await img.decode();
  const sc=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
  if(sc===1&&file.size<900e3)return file;
  const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*sc);c.height=Math.round(img.naturalHeight*sc);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  const blob=await new Promise(res=>c.toBlob(res,'image/webp',q));
  return blob?new File([blob],(file.name||'image').replace(/\.\w+$/,'')+'.webp',{type:'image/webp'}):file;
 }finally{URL.revokeObjectURL(url)}
}

window.CLOUD={enabled,url:URL_,auth,db,upload,shrinkImage};
})();
