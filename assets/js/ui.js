/* Page layout class + slide-in menu (drawer) behaviour. */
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
 if(!sidebar||!open)return;
 function syncDrawer(){
  const visible=sidebar.classList.contains('open');
  sidebar.inert=!visible;
  shell.inert=visible;
  document.body.classList.toggle('menu-open',visible);
  open.setAttribute('aria-expanded',String(visible));
 }
 new MutationObserver(syncDrawer).observe(sidebar,{attributes:true,attributeFilter:['class']});
 syncDrawer();
 window.addEventListener('resize',syncDrawer);
 function hide(){sidebar.classList.remove('open');scrim.hidden=true;syncDrawer();open.focus()}
 close.onclick=hide;scrim.onclick=hide;
 sidebar.querySelectorAll('nav a,.brand').forEach(a=>a.addEventListener('click',hide));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('menu-open'))hide()});
 const count=document.getElementById('cart-count');
 if(count){const show=()=>{count.hidden=false};new MutationObserver(show).observe(count,{childList:true,characterData:true,subtree:true});show()}
});
