var PKGS={
 tue:{base:20,incl:10,extra:2,label:'Tuesday Party Package'},
 thufri:{base:50,incl:10,extra:5,label:'Thursday/Friday Party Package'},
 sat:{base:50,incl:5,extra:10,label:'Saturday Party Package'},
 private:{base:500,incl:100,extra:0,label:'Private Rink Rental'}
};
function money(n){return '$'+n.toLocaleString('en-US');}
function calc(){
 var k=document.getElementById('pkg').value,p=PKGS[k];
 var n=parseInt(document.getElementById('skaters').value||'0',10); if(isNaN(n)||n<0)n=0;
 var total,bd;
 document.getElementById('privnote').style.display=(k==='private')?'block':'none';
 if(k==='private'){
   if(n<=100){total=500;bd='Flat $500 for up to 100 guests — admission, skate rental, unlimited ice & soft drinks, Skate Mates, and the bouncy house included.';}
   else{total=null;bd='Over 100 guests: the $500 rental covers the first 100 — we\'ll quote the rest with your request.';}
 } else {
   var over=Math.max(0,n-p.incl); total=p.base+over*p.extra;
   bd=money(p.base)+' package (includes '+p.incl+' skaters)'+(over>0?' + '+over+' extra skater'+(over>1?'s':'')+' \u00d7 '+money(p.extra)+' = '+money(over*p.extra):' — no extra skaters')+'.';
 }
 document.getElementById('total').textContent=(total===null)?'We\'ll quote it':money(total);
 document.getElementById('breakdown').textContent=bd;
 var addons=[];document.querySelectorAll('.addon:checked').forEach(function(c){addons.push(c.value+' (to be quoted)');});
 var lines=[p.label,'Skaters: '+n,'Party length: '+document.getElementById('plen').value,'Estimated total: '+(total===null?'to be quoted':money(total))];
 if(addons.length)lines.push('Add-ons: '+addons.join('; '));
 document.getElementById('pdetails').value=lines.join('\n');
}
function partyReset(){calc();}
['pkg','skaters','plen'].forEach(function(id){document.getElementById(id).addEventListener('input',calc);document.getElementById(id).addEventListener('change',calc);});
document.querySelectorAll('.addon').forEach(function(c){c.addEventListener('change',calc);});
calc();
