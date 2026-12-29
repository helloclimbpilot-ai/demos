// Wildcat Creek — Tree-count estimator: drop a pin per tree on satellite view, tag service/size/access, live market-range ballpark.
(function(){'use strict';
var tool=document.getElementById('estimate-tool');var cfgEl=document.getElementById('quote-config');if(!tool||!cfgEl)return;
var cfg;try{cfg=JSON.parse(cfgEl.textContent);}catch(e){return;}
var $=function(id){return document.getElementById(id);};
var fmt=function(n){return '$'+Math.round(n).toLocaleString('en-US');};
var trees=[],markers=[],photos=[],activeChips=[],addressText='',lastQuote=null;
function rangeFor(t){var s=cfg.services[t.service]||cfg.services[0];var r=s.ranges[t.size]||s.ranges[1];var m=t.access===1?(cfg.tightMult||1.25):1;return{low:r[0]*m,high:r[1]*m,label:s.label};}
function compute(){var low=0,high=0;trees.forEach(function(t){var r=rangeFor(t);low+=r.low;high+=r.high;});low=Math.round(low/25)*25;high=Math.round(high/25)*25;if(trees.length&&high<=low)high=low+25;return{count:trees.length,low:low,high:high,ready:trees.length>0,text:trees.length?fmt(low)+' – '+fmt(high):''};}
function summary(){return trees.map(function(t,i){var s=cfg.services[t.service];return 'Tree '+(i+1)+': '+s.label+', '+cfg.sizes[t.size]+', '+cfg.access[t.access];}).join('; ');}
var map=null,BRAND='#197E3E';
if(window.L){map=L.map('sat-map',{center:cfg.center,zoom:cfg.zoom,scrollWheelZoom:false,doubleClickZoom:false});L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,attribution:'Imagery © Esri, Maxar, Earthstar Geographics · Search © OpenStreetMap contributors'}).addTo(map);
var labels=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,pane:'overlayPane'});var on=false;var lb=$('toggle-labels');if(lb)lb.addEventListener('click',function(){on=!on;if(on)labels.addTo(map);else map.removeLayer(labels);lb.textContent=on?'Hide street labels':'Show street labels';});
map.on('click',function(e){addTree(e.latlng.lat,e.latlng.lng);});map.on('focus',function(){map.scrollWheelZoom.enable();});map.getContainer().addEventListener('mouseleave',function(){map.scrollWheelZoom.disable();});}
else{var fb=$('map-fallback');if(fb)fb.hidden=false;}
function icon(i){return L.divIcon({className:'trace-point',html:'<span>'+(i+1)+'</span>',iconSize:[26,26],iconAnchor:[13,13]});}
function addTree(lat,lng){trees.push({lat:lat,lng:lng,service:parseInt(($('def-service')||{}).value||'0',10),size:parseInt(($('def-size')||{}).value||'1',10),access:parseInt(($('def-access')||{}).value||'0',10)});redraw();}
function redraw(){if(map){markers.forEach(function(m){map.removeLayer(m);});markers=[];trees.forEach(function(t,i){if(t.lat==null)return;var m=L.marker([t.lat,t.lng],{icon:icon(i),draggable:true,keyboard:false,zIndexOffset:500}).addTo(map);m.on('drag',function(ev){var ll=ev.target.getLatLng();t.lat=ll.lat;t.lng=ll.lng;});m.on('click',function(ev){L.DomEvent.stopPropagation(ev);});markers.push(m);});}renderList();updateAll();}
function selHTML(kind,idx,val){var opts=cfg[kind].map(function(o,i){var lab=typeof o==='string'?o:o.label;return '<option value="'+i+'"'+(i===val?' selected':'')+'>'+lab+'</option>';}).join('');return '<select data-idx="'+idx+'" data-kind="'+kind+'" aria-label="'+kind+'">'+opts+'</select>';}
function renderList(){var ul=$('tree-list');if(!ul)return;ul.innerHTML='';trees.forEach(function(t,i){var li=document.createElement('li');li.innerHTML='<b>Tree '+(i+1)+'</b>'+selHTML('services',i,t.service)+selHTML('sizes',i,t.size)+selHTML('access',i,t.access)+'<button type="button" data-rm="'+i+'">Remove</button>';ul.appendChild(li);});
ul.querySelectorAll('select').forEach(function(s){s.addEventListener('change',function(){var t=trees[parseInt(s.getAttribute('data-idx'),10)];t[s.getAttribute('data-kind')==='services'?'service':s.getAttribute('data-kind')==='sizes'?'size':'access']=parseInt(s.value,10);updateAll();});});
ul.querySelectorAll('[data-rm]').forEach(function(b){b.addEventListener('click',function(){trees.splice(parseInt(b.getAttribute('data-rm'),10),1);redraw();});});
var c=$('tree-count');if(c)c.textContent=trees.length+(trees.length===1?' tree':' trees');
var u=$('undo-tree'),cl=$('clear-trees');if(u)u.disabled=!trees.length;if(cl)cl.disabled=!trees.length;}
function updateAll(){var q=compute();lastQuote=q;renderCounts(q);
var hint=$('map-hint');if(hint)hint.textContent=q.count? q.count+(q.count===1?' tree':' trees')+' marked — tap to add another':'Tap on each tree to drop a pin';
if(q.ready){$('quote-range').textContent=q.text;$('quote-basis').textContent='Based on '+q.count+(q.count===1?' tree':' trees')+' at 2026 central-Indiana market ranges. Market-range ballpark — exact quote after we see the trees.';$('quote-card').classList.add('ready');}
else{$('quote-range').textContent='Drop a pin on each tree to see your range';$('quote-basis').textContent='Your ballpark updates live as you add trees and tag each one with a service, size, and access.';$('quote-card').classList.remove('ready');}
var mt=$('m-primary'),ms=$('m-secondary');if(mt)mt.textContent=q.count?q.count+(q.count===1?' tree':' trees'):'—';if(ms)ms.textContent=q.ready?q.text:'—';
var h1=$('tree_summary'),h2=$('ballpark_range');if(h1)h1.value=q.ready?summary():'';if(h2)h2.value=q.ready?q.text:'';
var att=$('attach-summary');if(att){if(q.ready){att.hidden=false;att.innerHTML='<b>Attached to your request:</b> '+summary().replace(/</g,'&lt;')+' · Ballpark '+q.text+(addressText?' · '+addressText.replace(/</g,'&lt;'):'');}else att.hidden=true;}}
function renderCounts(){}
if($('undo-tree'))$('undo-tree').addEventListener('click',function(){trees.pop();redraw();});
if($('clear-trees'))$('clear-trees').addEventListener('click',function(){trees=[];redraw();});
if($('add-manual'))$('add-manual').addEventListener('click',function(){addTree(null,null);});
['def-service','def-size','def-access'].forEach(function(id){var e=$(id);if(e)e.addEventListener('change',function(){});});
// address search
var st=$('addr-status');function setS(m,k){if(st){st.textContent=m||'';st.className='addr-status'+(k?' '+k:'');}}
function search(q){q=(q||'').trim();if(!q){setS('Type a street address, city, or ZIP.','warn');return;}setS('Searching satellite view…');fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q='+encodeURIComponent(q),{headers:{'Accept':'application/json'}}).then(function(r){return r.json();}).then(function(res){if(!res.length){setS('No match found. Try adding city and state.','warn');return;}var h=res[0];var short=h.display_name.split(',').slice(0,3).join(',').trim();if(map)map.setView([parseFloat(h.lat),parseFloat(h.lon)],19);addressText=short;var pa=$('property-address');if(pa)pa.value=short;setS('Found: '+short+'. Now tap on each tree to drop a pin.','ok');}).catch(function(){setS('Search unavailable — drag the map or use Add a tree below.','warn');});}
var af=$('addr-form');if(af)af.addEventListener('submit',function(e){e.preventDefault();search($('addr-input').value);});
document.querySelectorAll('[data-sample]').forEach(function(b){b.addEventListener('click',function(){var s=cfg.samples[parseInt(b.getAttribute('data-sample'),10)];if(s&&map){map.setView([s.lat,s.lng],s.zoom||19);setS('Sample loaded. Tap on each tree to drop a pin.','ok');}});});
// photos + chips (same pattern as fence tool)
var drop=$('dropzone'),fi=$('photos'),th=$('thumbs'),ps=$('photo-status'),MAX=cfg.maxPhotos||5;
function renderThumbs(){if(!th)return;th.innerHTML='';photos.forEach(function(p,i){var d=document.createElement('div');d.className='thumb';var im=document.createElement('img');im.src=p.url;im.alt='Uploaded photo '+(i+1);var rm=document.createElement('button');rm.type='button';rm.className='thumb-remove';rm.innerHTML='&#10005;';rm.addEventListener('click',function(){URL.revokeObjectURL(p.url);photos.splice(i,1);renderThumbs();});d.appendChild(im);d.appendChild(rm);th.appendChild(d);});var c=$('photo-count');if(c)c.textContent=photos.length+' of '+MAX+' photos added';}
function addFiles(list){var ex=0;Array.prototype.forEach.call(list,function(f){if(photos.length>=MAX){ex++;return;}photos.push({file:f,url:URL.createObjectURL(f)});});renderThumbs();if(ps)ps.textContent=ex?'Up to '+MAX+' photos.':'';}
if(fi)fi.addEventListener('change',function(){addFiles(fi.files);fi.value='';});
if(drop){drop.addEventListener('click',function(){if(fi)fi.click();});drop.addEventListener('drop',function(e){e.preventDefault();if(e.dataTransfer)addFiles(e.dataTransfer.files);});['dragenter','dragover'].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();});});}
var cw=$('cond-chips'),det=$('details');
if(cw)cw.addEventListener('click',function(e){var b=e.target.closest('.cond-chip');if(!b)return;var lab=b.getAttribute('data-chip');var i=activeChips.indexOf(lab);if(i===-1)activeChips.push(lab);else activeChips.splice(i,1);b.setAttribute('aria-pressed',i===-1?'true':'false');if(det){var lines=det.value.split('\n').filter(function(l){return !/^Notes: /.test(l);});var base=lines.join('\n').replace(/\s+$/,'');det.value=activeChips.length?(base?base+'\n':'')+'Notes: '+activeChips.join(', '):base;}});
var form=$('estimate-form');if(form)form.addEventListener('submit',function(e){e.preventDefault();if(!form.checkValidity()){form.reportValidity();return;}var ok=form.querySelector('.form-success');var q=lastQuote;var s='';if(q&&q.ready)s=' Your tree list ('+summary()+') and ballpark ('+q.text+') were included.';if(photos.length)s+=' '+photos.length+' photo'+(photos.length===1?'':'s')+' attached.';if(ok){ok.textContent='Thanks! Your estimate request was received.'+s+' We’ll be in touch within one business day.';ok.classList.add('show');ok.scrollIntoView({behavior:'smooth',block:'nearest'});}form.reset();activeChips=[];photos.forEach(function(p){URL.revokeObjectURL(p.url);});photos=[];renderThumbs();});
window.__treeTool={addTree:addTree,getTrees:function(){return trees.slice();},getQuote:function(){return compute();},setTrees:function(t){trees=t;redraw();}};
renderList();updateAll();
})();
