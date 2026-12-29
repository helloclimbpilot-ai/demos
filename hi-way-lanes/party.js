
var CFG={birthdayPerLane:125,maxPerLane:6,shoeRental:4.50};
var S={lanes:2,perLane:5,bowlers:12,games:3,rate:5,shoes:true};
function $(id){return document.getElementById(id);}
function money(n){return '$'+n.toFixed(2).replace(/\.00$/,'');}
function addons(){var a=[];document.querySelectorAll('.addon:checked').forEach(function(c){a.push(c.value);});return a;}
function recalc(){
  var type=$('ptype').value, total, lines=[];
  $('bday').style.display=type==='birthday'?'block':'none';
  $('grp').style.display=type==='group'?'block':'none';
  if(type==='birthday'){
    total=S.lanes*CFG.birthdayPerLane;
    lines.push('Birthday Package: '+S.lanes+' lane(s) x $125/lane = '+money(total));
    lines.push('Bowlers: up to '+S.perLane+' per lane ('+(S.lanes*S.perLane)+' total planned)');
    lines.push('Includes per lane: 2 hours unlimited bowling, shoe rental, 1 pitcher of soda/lemonade, 1 fourteen-inch one-topping pizza.');
  } else {
    var gameCost=S.bowlers*S.games*S.rate;
    var shoeCost=S.shoes?S.bowlers*CFG.shoeRental:0;
    total=gameCost+shoeCost;
    lines.push('Group/Corporate: '+S.bowlers+' bowlers x '+S.games+' games x $'+S.rate+'/game = '+money(gameCost));
    lines.push(S.shoes?('Shoe rental: '+S.bowlers+' x $4.50 = '+money(shoeCost)):'Shoe rental: not included');
  }
  var ad=addons();
  if(ad.length){lines.push('Add-ons to quote: '+ad.join(', '));}
  lines.push('Estimated total from published prices: '+money(total)+(ad.length?' (add-ons quoted on confirmation)':''));
  $('ptotal').textContent=money(total);
  $('psum').textContent=lines[0]+(ad.length?' · Plus add-ons we\u2019ll quote: '+ad.join(', '):'');
  $('pdetails').value=lines.join('\n');
}
function bindQty(minus,plus,val,key,min,max){$(minus).onclick=function(){S[key]=Math.max(min,S[key]-1);$(val).textContent=S[key];recalc();};$(plus).onclick=function(){S[key]=Math.min(max,S[key]+1);$(val).textContent=S[key];recalc();};}
bindQty('blMinus','blPlus','blVal','lanes',1,28);
bindQty('bpMinus','bpPlus','bpVal','perLane',1,CFG.maxPerLane);
bindQty('gbMinus','gbPlus','gbVal','bowlers',1,168);
bindQty('ggMinus','ggPlus','ggVal','games',1,10);
$('ptype').addEventListener('change',recalc);
$('gslot').addEventListener('change',function(){S.rate=parseFloat(this.value);recalc();});
$('gshoes').addEventListener('change',function(){S.shoes=this.checked;recalc();});
document.querySelectorAll('.addon').forEach(function(c){c.addEventListener('change',recalc);});
recalc();
