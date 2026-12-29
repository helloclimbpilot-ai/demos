// Brenda's Cakes order builder — pricing from the bakery's own published brochures (cakes)
// and 2026 central-Indiana market ranges (catering, which publishes no prices).
function pickSize(table, servings){
  for (var i=0;i<table.length;i++){ if (servings<=table[i].max) return table[i]; }
  return null;
}
function computeQuote(cfg, s){
  if (s.mode==='catering'){
    var st = s.style==='full' ? cfg.catering.full : cfg.catering.dropoff;
    var lo = s.guests*st.low, hi = s.guests*st.high;
    return {low:lo, high:hi, exact:false,
      basis: s.guests+' guests x $'+st.low+'-$'+st.high+' per person ('+(s.style==='full'?'full-service':'drop-off / pick-up')+')',
      label:'Market-range ballpark'};
  }
  if (s.type==='wedding'){
    var per = s.finish==='fondant' ? cfg.wedding.fondant : cfg.wedding.buttercream;
    var tot = s.servings*per;
    var parts=[s.servings+' servings x $'+per.toFixed(2)+' per serving ('+(s.finish==='fondant'?'fondant':'buttercream')+')'];
    if (s.specialty){ tot += s.servings*cfg.wedding.specialtyPer; parts.push('specialty flavor/filling +$'+cfg.wedding.specialtyPer.toFixed(2)+'/serving'); }
    if (s.delivery){ tot += cfg.wedding.delivery; parts.push('delivery & setup +$'+cfg.wedding.delivery); }
    return {low:tot, high:tot, exact:true, basis:parts.join(' · '), label:"From Brenda's published wedding pricing"};
  }
  if (s.type==='cupcakes'){
    var per2 = cfg.cupcakes.each + (s.topper?cfg.cupcakes.topper:0) + (s.specialty?cfg.cupcakes.specialty:0);
    return {low:s.qty*per2, high:s.qty*per2, exact:true,
      basis:s.qty+' cupcakes x $'+per2.toFixed(2)+' each', label:"From Brenda's published cupcake pricing"};
  }
  var table = s.type==='dessert' ? cfg.dessertSizes : cfg.decoratedSizes;
  var sz = pickSize(table, s.servings);
  if (!sz) return {low:null, high:null, exact:false, basis:'Over '+(table[table.length-1].max)+' servings — tiered and large cakes are priced at your consultation.', label:'By consultation'};
  var tot2 = sz.price, parts2=[sz.label+' — $'+sz.price];
  if (s.specialty && s.type==='decorated'){ var add = s.servings<=20?cfg.specialtyAdd.small:(s.servings<=40?cfg.specialtyAdd.mid:cfg.specialtyAdd.large); tot2+=add; parts2.push('specialty flavor/filling +$'+add); }
  if (s.specialty && s.type==='dessert'){ parts2.push('specialty flavors priced by size at consultation'); }
  return {low:tot2, high:tot2, exact:true, basis:parts2.join(' · '), label:"From Brenda's published cake pricing"};
}
if (typeof module!=='undefined' && module.exports){ module.exports={computeQuote:computeQuote, pickSize:pickSize}; }

if (typeof document!=='undefined'){
document.addEventListener('DOMContentLoaded', function(){
  var cfg = JSON.parse(document.getElementById('quote-config').textContent);
  var state = {mode:'cake', type:'decorated', servings:24, tiers:'2', finish:'buttercream', specialty:false, delivery:false, qty:24, topper:false, guests:50, style:'dropoff'};
  var $ = function(id){ return document.getElementById(id); };
  function money(n){ return '$'+Math.round(n).toLocaleString('en-US'); }
  function syncSpecialty(){
    var f=$('flavor').value, fl=$('filling').value;
    state.specialty = cfg.specialtyFlavors.indexOf(f)>=0 || cfg.specialtyFillings.indexOf(fl)>=0;
    $('spec-note').textContent = state.specialty ? 'Specialty flavor or filling selected — the published specialty charge is included below.' : 'Basic flavor and filling selected — no specialty charge.';
  }
  function render(){
    syncSpecialty();
    var q = computeQuote(cfg, state);
    var qr=$('quote-range'), qb=$('quote-basis'), qk=$('quote-kicker');
    if (q.low===null){ qr.textContent='Priced at consultation'; }
    else if (q.exact){ qr.textContent = money(q.low); }
    else { qr.textContent = money(q.low)+' – '+money(q.high); }
    qb.textContent = q.basis;
    qk.textContent = q.label;
    $('m-primary').textContent = state.mode==='cake' ? (state.type==='cupcakes' ? state.qty+' cupcakes' : state.servings+' servings') : state.guests+' guests';
    $('m-secondary').textContent = state.mode==='cake' ? (state.type==='wedding' ? state.tiers+' tiers · '+state.finish : state.type) : (state.style==='full'?'Full service':'Drop-off / pick-up');
    var sum = (state.mode==='cake'
      ? 'Cake order: '+(state.type==='cupcakes'? state.qty+' cupcakes' : state.servings+' servings, '+state.type+(state.type==='wedding'?', '+state.tiers+' tiers, '+state.finish:'')+', '+$('flavor').value+' / '+$('filling').value)
      : 'Catering: '+state.guests+' guests, '+(state.style==='full'?'full-service':'drop-off / pick-up'))
      +' — Ballpark: '+(q.low===null?'by consultation':(q.exact?money(q.low):money(q.low)+'–'+money(q.high)));
    $('attach-summary').textContent = sum; $('attach-summary').hidden=false;
    $('ballpark_range').value = q.low===null?'by consultation':(q.exact?money(q.low):money(q.low)+'-'+money(q.high));
    $('measured_detail').value = sum;
  }
  // mode tabs
  document.querySelectorAll('.mode-tabs button').forEach(function(b){ b.addEventListener('click', function(){
    document.querySelectorAll('.mode-tabs button').forEach(function(x){x.classList.remove('on');});
    b.classList.add('on'); state.mode=b.getAttribute('data-mode');
    $('pane-cake').classList.toggle('on', state.mode==='cake');
    $('pane-catering').classList.toggle('on', state.mode==='catering');
    render();
  });});
  // cake controls
  $('cake-type').addEventListener('change', function(){ state.type=this.value;
    $('row-servings').style.display = state.type==='cupcakes' ? 'none':'block';
    $('row-qty').style.display = state.type==='cupcakes' ? 'block':'none';
    $('row-finish').style.display = state.type==='wedding' ? 'block':'none';
    $('row-delivery').style.display = state.type==='wedding' ? 'block':'none';
    $('row-topper').style.display = state.type==='cupcakes' ? 'block':'none';
    render(); });
  function stepper(inputId, rangeId, key, min, max){
    var inp=$(inputId), rng=$(rangeId);
    function set(v){ v=Math.max(min,Math.min(max,parseInt(v)||min)); state[key]=v; inp.value=v; rng.value=v; render(); }
    inp.addEventListener('input', function(){ set(this.value); });
    rng.addEventListener('input', function(){ set(this.value); });
    return set;
  }
  var setServ = stepper('servings','servings-range','servings',4,300);
  $('serv-minus').addEventListener('click', function(){ setServ(state.servings-2); });
  $('serv-plus').addEventListener('click', function(){ setServ(state.servings+2); });
  var setQty = stepper('qty','qty-range','qty',6,500);
  $('qty-minus').addEventListener('click', function(){ setQty(state.qty-6); });
  $('qty-plus').addEventListener('click', function(){ setQty(state.qty+6); });
  var setGuests = stepper('guests','guests-range','guests',10,500);
  $('guest-minus').addEventListener('click', function(){ setGuests(state.guests-5); });
  $('guest-plus').addEventListener('click', function(){ setGuests(state.guests+5); });
  $('tiers').addEventListener('change', function(){ state.tiers=this.value; render(); });
  $('finish').addEventListener('change', function(){ state.finish=this.value; render(); });
  $('flavor').addEventListener('change', render);
  $('filling').addEventListener('change', render);
  $('delivery').addEventListener('change', function(){ state.delivery=this.checked; render(); });
  $('topper').addEventListener('change', function(){ state.topper=this.checked; render(); });
  $('cat-style').addEventListener('change', function(){ state.style=this.value; render(); });
  // chips
  document.querySelectorAll('.cond-chip').forEach(function(ch){ ch.addEventListener('click', function(){
    var on = ch.getAttribute('aria-pressed')==='true'; ch.setAttribute('aria-pressed', String(!on));
    var d=$('details'); var label=ch.getAttribute('data-chip');
    if(!on){ d.value = (d.value? d.value.replace(/\s+$/,'')+' · ':'')+label; } else { d.value = d.value.replace(' · '+label,'').replace(label+' · ','').replace(label,''); }
  });});
  // photo thumbs
  var photos=$('photos'), thumbs=$('thumbs');
  photos.addEventListener('change', function(){
    thumbs.innerHTML=''; var files=Array.prototype.slice.call(photos.files||[]).slice(0,5);
    $('photo-count').textContent = files.length+' of 5 photos added';
    files.forEach(function(f){ var url=URL.createObjectURL(f); var img=document.createElement('img'); img.src=url; img.alt=f.name; img.style.cssText='width:64px;height:64px;object-fit:cover;border-radius:8px;margin:4px'; thumbs.appendChild(img); });
  });
  $('dropzone').addEventListener('click', function(){ photos.click(); });
  // submit
  $('order-form').addEventListener('submit', function(e){ e.preventDefault();
    var s=$('order-success'); s.style.display='block'; s.scrollIntoView({behavior:'smooth',block:'center'});
  });
  render();
});
}
