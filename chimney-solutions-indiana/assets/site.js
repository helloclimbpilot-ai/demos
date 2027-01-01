(() => {
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const menu=$('.menu'), nav=$('#nav');
menu?.addEventListener('click',()=>{const o=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(o));});
function bindDialog(d){
 d.addEventListener('click',e=>{ if(e.target.closest('.close')){d.close();return;} if(e.target===d)d.close(); });
 d.addEventListener('close',()=>{ $$('video',d).forEach(v=>v.pause()); });
}
$$('dialog').forEach(bindDialog);
$$('[data-gallery]').forEach(b=>b.addEventListener('click',()=>{
 const d=$('#lightbox');$('img',d).src=$('img',b).src;$('img',d).alt=b.dataset.gallery;$('p',d).textContent=b.dataset.gallery;d.showModal();
}));
// Before / after sliders
$$('.ba').forEach(ba=>{const range=$('input[type=range]',ba);if(!range)return;const set=()=>ba.style.setProperty('--pos',range.value+'%');range.addEventListener('input',set);set();});
// Gallery filters
const filters=$$('.filters [data-filter]');
if(filters.length){
 const apply=f=>{let n=0;$$('.gitem').forEach(g=>{g.hidden=f!=='all'&&g.dataset.cat!==f;if(!g.hidden)n++;});filters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===f)));$('#gcount').textContent='Showing '+n+' photo'+(n===1?'':'s');};
 filters.forEach(b=>b.addEventListener('click',()=>apply(b.dataset.filter)));
 apply('all');
}
// Talk to text
$$('[data-voice]').forEach(b=>b.addEventListener('click',()=>{
 const target=document.getElementById(b.dataset.voice),status=b.parentElement.querySelector('.voice-status')||b.parentElement.parentElement.querySelector('.voice-status');
 const label=b.textContent;
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){if(status)status.textContent='Talk-to-text is not available in this browser. Please type instead, or try Chrome or Edge.';return;}
 if(b._rec){b._rec.stop();return;}
 const r=new SR();b._rec=r;r.lang='en-US';r.interimResults=false;r.continuous=false;
 r.onstart=()=>{if(status)status.textContent='Listening...';b.textContent='Stop listening';};
 r.onresult=e=>{let text='';for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;if(b.dataset.voiceMode==='replace')target.value=text;else target.value+=(target.value?' ':'')+text;if(status)status.textContent='Added your voice note.';target.dispatchEvent(new Event('input'));};
 r.onerror=e=>{if(status)status.textContent='Could not use the microphone ('+e.error+'). You can type instead.';};
 r.onend=()=>{b._rec=null;b.textContent=label;if(status&&status.textContent==='Listening...')status.textContent='';};
 try{r.start();}catch(e){b._rec=null;if(status)status.textContent='Could not start talk-to-text. Please type instead.';}
}));
// Multi-photo upload with previews
$$('[data-preview]').forEach(input=>input.addEventListener('change',()=>{
 const box=document.getElementById(input.dataset.preview);box.replaceChildren();input.setCustomValidity('');
 for(const f of input.files){
  if(!f.type.startsWith('image/')){input.setCustomValidity('Please choose image files only.');continue;}
  const im=document.createElement('img');const u=URL.createObjectURL(f);im.src=u;im.alt='Preview: '+f.name;im.onload=()=>URL.revokeObjectURL(u);box.append(im);
 }
}));
// Preselect service from ?service=
const svc=$('#service');
if(svc){const q=new URLSearchParams(location.search).get('service');if(q&&[...svc.options].some(o=>o.value===q))svc.value=q;const d=$('input[type=date][name=date]');if(d){const n=new Date();d.min=n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0');}}
$$('.demoform').forEach(f=>f.addEventListener('submit',e=>{
 e.preventDefault();
 if(!f.reportValidity())return;
 const s=$('.status',f);s.className='status ok';
 const n=$('#request-photos')?.files.length||0;
 const pin=$('#map_locations')?.value;
 const name=f.elements.name?.value||'';
 s.textContent='Demo preview: thanks'+(name?', '+name:'')+'! Your '+($('#service')?.selectedOptions[0]?.textContent||'service')+' request with '+n+' photo'+(n===1?'':'s')+(pin?' and a chimney marker on the map':'')+' is ready. Nothing was sent or booked.';
}));
})();
