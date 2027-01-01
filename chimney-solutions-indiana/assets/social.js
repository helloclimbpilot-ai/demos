
(() => {
const posts=[{"img": "hero-fire", "title": "Burning wood this winter?", "copy": "Creosote builds up in the flue when you burn wood, and it can catch fire. A yearly chimney sweep removes it and checks for blockages.", "cls": ""}, {"img": "after-fireplace", "title": "Fireplace glow-up", "copy": "See the before and after: a painted fireplace surround updated with warm stone and a glowing fire.", "cls": "y"}, {"img": "repair-winter", "title": "Indiana winters are hard on brick", "copy": "Water gets into small cracks, freezes, and makes them bigger. We repair crowns, flashing, mortar joints, liners, and caps.", "cls": ""}, {"img": "inspection", "title": "When did you last inspect your chimney?", "copy": "Have your chimney inspected every year, even if you rarely use it. Birds, weather, and age don't wait for you to light a fire.", "cls": "y"}, {"img": "showroom", "title": "See it before you choose it", "copy": "Visit our showroom at 8602 Lafayette Rd to see fireplaces, inserts, and stoves in person.", "cls": ""}, {"img": "dryer-vent", "title": "Dryer taking forever?", "copy": "Lint buildup in the dryer vent restricts airflow and is a fire risk. Ask us about dryer vent cleaning.", "cls": "y"}];
const tabs=[...document.querySelectorAll('[role=tab]')];
function select(t){
 document.querySelectorAll('video').forEach(v=>v.pause());
 tabs.forEach(x=>{const on=x===t;x.setAttribute('aria-selected',String(on));x.tabIndex=on?0:-1;document.getElementById(x.getAttribute('aria-controls')).hidden=!on;});
}
tabs.forEach((t,i)=>{
 t.tabIndex=i===0?0:-1;
 t.addEventListener('click',()=>select(t));
 t.addEventListener('keydown',e=>{let n=null;if(['ArrowDown','ArrowRight'].includes(e.key))n=(i+1)%tabs.length;if(['ArrowUp','ArrowLeft'].includes(e.key))n=(i-1+tabs.length)%tabs.length;if(e.key==='Home')n=0;if(e.key==='End')n=tabs.length-1;if(n!==null){e.preventDefault();select(tabs[n]);tabs[n].focus();}});
});
document.querySelectorAll('.clip').forEach(b=>b.addEventListener('click',()=>{
 const area=b.closest('.videoarea'),v=area.querySelector('video');
 document.querySelectorAll('video').forEach(x=>x.pause());
 v.src='assets/video/'+b.dataset.clip+'.mp4';v.poster='assets/video/'+b.dataset.clip+'-poster.jpg';v.load();
 area.querySelectorAll('.clip').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 v.play().catch(()=>{});
}));
document.querySelectorAll('video').forEach(v=>v.addEventListener('play',()=>document.querySelectorAll('video').forEach(x=>{if(x!==v)x.pause();})));
document.querySelectorAll('.like').forEach(b=>b.addEventListener('click',()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));b.textContent=on?'♥ Liked':'♡ Like';}));
document.querySelectorAll('.comment-toggle').forEach(b=>b.addEventListener('click',()=>{const c=b.closest('.post,.mock').querySelector('.comments')||b.closest('.postactions').nextElementSibling;c.hidden=!c.hidden;b.setAttribute('aria-expanded',String(!c.hidden));if(!c.hidden)c.querySelector('input').focus();}));
document.querySelectorAll('.comment-form').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();const input=f.querySelector('input');if(!input.value.trim())return;const p=document.createElement('p');p.textContent=input.value;f.previousElementSibling.append(p);input.value='';}));
const viewer=document.getElementById('viewer');
document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>{const p=posts[+b.dataset.open];document.getElementById('viewer-image').src='assets/img/'+p.img+'.jpg';document.getElementById('viewer-image').alt=p.title;document.getElementById('viewer-title').textContent=p.title;document.getElementById('viewer-copy').textContent=p.copy;viewer.showModal();}));
})();
