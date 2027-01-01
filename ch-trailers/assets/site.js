(() => {
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const menu=$('.menu'), nav=$('#nav');
menu?.addEventListener('click',()=>{const o=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(o));});
const params=new URLSearchParams(location.search);
if($('.trailer') && $('[data-filter]')){
 const apply=f=>{
  if(f!=='all'&&!TRAILERS.some(t=>t.cat===f))f='all';
  let n=0;
  $$('.trailer').forEach(c=>{c.hidden=f!=='all'&&c.dataset.cat!==f;if(!c.hidden)n++;});
  $$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===f)));
  $('#count').textContent=`Showing ${n} trailer${n===1?'':'s'}`;
 };
 apply(params.get('category')||'all');
 $$('[data-filter]').forEach(b=>b.addEventListener('click',()=>{apply(b.dataset.filter);$('#finder').value=['all'].includes(b.dataset.filter)?'':b.dataset.filter;$('#finder-result').textContent='Select a trailer below to estimate your rental or check availability.';}));
 const txt={enclosed:'Enclosed trailers keep furniture and cargo covered.',utility:'Utility trailers handle everyday projects, and the dump trailer makes unloading easier.',car:'Compare capacities and loading styles to find the right car hauler.',flatbed:'Flatbeds and tilt decks are suited to equipment and large cargo.'};
 $('#finder').addEventListener('change',e=>{apply(e.target.value||'all');$('#finder-result').textContent=txt[e.target.value]||'Showing all of our trailers.';});
}
function bindDialog(d){
 d.addEventListener('click',e=>{
   if(e.target.closest('.close')){d.close();return;}
   if(e.target===d)d.close();
 });
 d.addEventListener('close',()=>{$('video',d)?.pause(); $$('video',d).forEach(v=>v.pause());});
}
$$('dialog').forEach(bindDialog);
$$('[data-gallery]').forEach(b=>b.addEventListener('click',()=>{
 const d=$('#lightbox');$('img',d).src=$('img',b).src;$('img',d).alt=b.dataset.gallery;$('p',d).textContent=b.dataset.gallery;d.showModal();
}));
function validateDates(){
 const a=$('#start'),b=$('#end');if(!a||!b)return true;
 const t=TRAILERS.find(t=>t.id===$('#trailer').value);
 let days=0;
 a.setCustomValidity('');b.setCustomValidity('');
 if(a.value&&a.value<a.min)a.setCustomValidity('Choose today or a later pickup date.');
 if(a.value&&b.value){
   days=Math.round((Date.parse(b.value+'T00:00:00Z')-Date.parse(a.value+'T00:00:00Z'))/86400000);
   if(days<1)b.setCustomValidity('Return date must be at least one day after pickup.');
 }
 $('#booking-link').href=t.book;
 if(days>0){$('#estimate').textContent='$'+(days*t.price).toLocaleString('en-US');$('#estimate-detail').textContent=`${days} day${days===1?'':'s'} × $${t.price} per day`;}
 else {$('#estimate').textContent='$0';$('#estimate-detail').textContent=(a.value&&b.value)?'Return date must be after the pickup date.':'Select your dates to see an estimate.';}
 return !(a.validationMessage||b.validationMessage)&&days>0;
}
if($('#rental-form')){
 const selected=params.get('trailer');
 if(TRAILERS.some(t=>t.id===selected))$('#trailer').value=selected;
 const now=new Date();const today=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
 $('#start').min=today;$('#end').min=today;
 ['#trailer','#start','#end'].forEach(id=>$(id).addEventListener('change',()=>{
   if(id==='#start'&&$('#start').value){const d=new Date($('#start').value+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);$('#end').min=d.toISOString().slice(0,10);}
   validateDates();$('#rental-form .status').textContent='';
 }));
 if(location.hash)requestAnimationFrame?.call(window,()=>document.getElementById(location.hash.slice(1))?.scrollIntoView());
 validateDates();
}
$$('[data-voice]').forEach(b=>b.addEventListener('click',()=>{
 const target=document.getElementById(b.dataset.voice),status=b.parentElement.querySelector('.voice-status');
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR){status.textContent='Talk-to-text is not available in this browser. Please type your message or try Chrome or Edge.';return;}
 if(b._rec){b._rec.stop();return;}
 const r=new SR();b._rec=r;r.lang='en-US';r.interimResults=false;r.continuous=false;
 r.onstart=()=>{status.textContent='Listening...';b.textContent='Stop listening';};
 r.onresult=e=>{let text='';for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;target.value+=(target.value?' ':'')+text;status.textContent='Added your voice note.';};
 r.onerror=e=>{status.textContent='Could not use the microphone ('+e.error+'). You can type your message instead.';};
 r.onend=()=>{b._rec=null;b.textContent='🎙 Talk to text';if(status.textContent==='Listening...')status.textContent='';};
 try{r.start();}catch(e){b._rec=null;status.textContent='Could not start talk-to-text. Please type your message.';}
}));
$$('[data-preview]').forEach(input=>input.addEventListener('change',()=>{
 const box=document.getElementById(input.dataset.preview);box.replaceChildren();input.setCustomValidity('');
 for(const f of input.files){
  if(!f.type.startsWith('image/')){input.setCustomValidity('Please choose image files only.');continue;}
  const im=document.createElement('img');const u=URL.createObjectURL(f);im.src=u;im.alt=f.name;im.onload=()=>URL.revokeObjectURL(u);box.append(im);
 }
}));
$$('.demoform').forEach(f=>f.addEventListener('submit',e=>{
 e.preventDefault();
 if(f.id==='rental-form')validateDates();
 if(!f.reportValidity())return;
 const s=$('.status',f);s.className='status ok';
 if(f.id==='rental-form'){
 const t=TRAILERS.find(t=>t.id===$('#trailer').value);
 s.textContent=`Demo preview: ${t.name}, ${$('#start').value} to ${$('#end').value}, estimated ${$('#estimate').textContent}. This request was not sent. Use the online booking link to reserve a trailer.`;
 }else s.textContent=`Demo inspection ready with ${$('#inspection-photos').files.length} photo(s). No information was sent.`;
}));
})();
