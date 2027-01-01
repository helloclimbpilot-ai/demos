
(() => {
const posts=[{"img": "16-enclosed-trailer", "title": "Moving day? Keep it covered.", "copy": "Pack the boxes, pick your dates, and let us handle the trailer. Our enclosed trailers are ready for your next Indianapolis move.", "cls": "", "clip": ""}, {"img": "dump-trailer-71b58533-8f37-409e-9b95-6e88084085bd", "title": "Big cleanup. Easy unloading.", "copy": "Yard cleanup or a home project on the calendar? Take a look at our 6 ft × 12 ft dump trailer.", "cls": "y", "clip": ""}, {"img": "car-hauler", "title": "Give your car a lift.", "copy": "Got a vehicle to transport? Our light-duty car hauler has a full-tilt deck and a 7,000 lb capacity.", "cls": "b", "clip": ""}, {"img": "20-car-equipment-hauler", "title": "Loaded up and road ready", "copy": "Meet our 20 ft car and equipment trailer, with a 14,000 lb GVWR and fold-down loading ramps.", "cls": "y"}, {"img": "utility-trailer", "title": "Your weekend project starts here", "copy": "From $55 a day, our 6 ft × 11 ft utility trailer is ready for household projects.", "cls": "b"}, {"img": "12-enclosed-trailer", "title": "Lockbox pickup made simple", "copy": "Book online, collect your key from the lockbox, and return it to the dropbox when you are done.", "cls": ""}];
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
