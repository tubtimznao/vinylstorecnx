
/* ปรับ route และ drawer โดยใช้ไฟล์ app.js เดิม ไม่ต้องแก้ไฟล์อื่น */
function applyPageLayout(){
 const page=document.body.dataset.page||'home';
 document.body.classList.toggle('page-home',page==='home');
}
applyPageLayout();

document.addEventListener('DOMContentLoaded',()=>{
 const sidebar=document.getElementById('sidebar');
 const shell=document.querySelector('.shell');
 const open=document.getElementById('open-nav');
 const close=document.getElementById('close-nav');
 const scrim=document.getElementById('scrim');
 function syncDrawer(){
  const visible=sidebar.classList.contains('open');
  sidebar.inert=!visible;
  shell.inert=visible;
  document.body.classList.toggle('menu-open',visible);
  open.setAttribute('aria-expanded',String(visible));
 }
 // รองรับ Sidebar ที่ย้ายไปขวาและปิด/เปิดได้ทุกขนาดหน้าจอ
 const observer=new MutationObserver(syncDrawer);
 observer.observe(sidebar,{attributes:true,attributeFilter:['class']});
 syncDrawer();
 window.addEventListener('resize',syncDrawer);
 function hide(){sidebar.classList.remove('open');scrim.hidden=true;syncDrawer();open.focus()}
 close.onclick=hide;scrim.onclick=hide;
 sidebar.querySelectorAll('nav a,.brand').forEach(a=>a.addEventListener('click',hide));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menu-open'))hide()});
});


/* ค้นหาจาก CATALOG.products ของ data.js เดิม
   title = ชื่ออัลบั้ม/สินค้า; เพิ่ม tracks: ['ชื่อเพลง 1','ชื่อเพลง 2']
   ในข้อมูลสินค้าได้เมื่อต้องการค้นหาเพลงที่อยู่ภายในอัลบั้ม */
document.addEventListener('DOMContentLoaded',()=>{
 const dialog=document.getElementById('search-dialog');
 const input=document.getElementById('song-search-input');
 const results=document.getElementById('song-search-results');
 const status=document.getElementById('song-search-status');
 const clear=document.getElementById('clear-song-search');
 const clean=value=>String(value??'').normalize('NFC').toLocaleLowerCase('th-TH').trim();
 const trackNames=p=>(Array.isArray(p.tracks)?p.tracks:[]).map(t=>typeof t==='string'?t:(t.title||t.name||'')).filter(Boolean);
 function searchSongs(){
  const query=clean(input.value);clear.hidden=!input.value;results.replaceChildren();
  if(!query){status.textContent='พิมพ์ชื่อเพลงหรืออัลบั้มเพื่อค้นหาจากทุกร้าน';return}
  const catalog=window.CATALOG||{products:[],stores:[]};
  const matches=catalog.products.filter(p=>clean(p.title).includes(query)||trackNames(p).some(t=>clean(t).includes(query)));
  status.textContent=matches.length?'พบ '+matches.length+' รายการ · เลือกเพื่อดูรายละเอียดและซื้อ':'ไม่พบชื่อเพลงหรืออัลบั้มนี้ ลองใช้คำค้นหาสั้นลง';
  for(const p of matches){
   const button=document.createElement('button');button.type='button';button.className='song-result';button.dataset.product=p.id;
   const text=document.createElement('span');text.className='song-result-text';
   const title=document.createElement('strong');title.textContent=p.title;text.append(title);
   const meta=document.createElement('small');const store=catalog.stores.find(s=>s.id===p.storeId);
   meta.textContent=[p.artist,p.format,store?.name].filter(Boolean).join(' · ');text.append(meta);
   const songs=trackNames(p).filter(t=>clean(t).includes(query));
   if(songs.length){const tracks=document.createElement('small');tracks.textContent='เพลง: '+songs.join(', ');text.append(tracks)}
   const price=document.createElement('span');price.className='price';price.textContent='฿'+Number(p.price).toLocaleString('th-TH');
   button.append(text,price);results.append(button);
  }
 }
 document.getElementById('open-search').addEventListener('click',()=>{searchSongs();dialog.showModal();input.focus()});
 input.addEventListener('input',searchSongs);
 document.getElementById('song-search-form').addEventListener('submit',event=>{event.preventDefault();searchSongs()});
 clear.addEventListener('click',()=>{input.value='';searchSongs();input.focus()});
 // ปิดการค้นหาก่อนให้ตัวจัดการ data-product เดิมเปิดรายละเอียดสินค้า
 results.addEventListener('click',event=>{if(event.target.closest('[data-product]'))dialog.close()});
 dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close()}});
 const count=document.getElementById('cart-count');
 function updateCount(){const n=Number(count.textContent)||0;count.hidden=false;document.getElementById('open-cart').setAttribute('aria-label','เปิดตะกร้าสินค้า '+n+' ชิ้น')}
 new MutationObserver(updateCount).observe(count,{childList:true,characterData:true,subtree:true});updateCount();
});
