// Chimney Solutions Indiana demo: satellite map to mark a chimney location for an inspection request.
// Address search via OpenStreetMap Nominatim, imagery via Esri World Imagery. No pricing is calculated.
(function(){
  'use strict';
  var $=function(id){return document.getElementById(id);};
  var el=$('sat-map'); if(!el) return;
  var pin=null, marker=null, addressText='';
  var status=$('addr-status');
  function setStatus(m,k){status.textContent=m||'';status.className='fine addr-status'+(k?' '+k:'');}
  function summary(){
    var t=pin?('Chimney marked at '+pin.lat.toFixed(5)+', '+pin.lng.toFixed(5)):'No chimney marked yet.';
    $('pin-status').textContent=t+(addressText?' · '+addressText:'');
    $('map_locations').value=(pin?t:'')+(addressText?(pin?' · ':'')+'Address: '+addressText:'');
  }
  if(!window.L){ $('map-fallback').hidden=false; el.hidden=true; return; }
  var map=L.map(el,{center:[39.8856,-86.2607],zoom:17,scrollWheelZoom:false});
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19,attribution:'Imagery &copy; Esri, Maxar, Earthstar Geographics &middot; Search &copy; OpenStreetMap contributors'}).addTo(map);
  var labels=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:21,maxNativeZoom:19}).addTo(map);
  function icon(){return L.divIcon({className:'chim-pin',html:'<span><b>C</b></span>',iconSize:[34,34],iconAnchor:[17,32]});}
  function place(lat,lng){
    if(marker) map.removeLayer(marker);
    marker=L.marker([lat,lng],{icon:icon(),draggable:true,title:'Chimney location (drag to adjust)'}).addTo(map);
    marker.bindTooltip('Chimney',{permanent:true,direction:'top',offset:[0,-30]});
    pin={lat:lat,lng:lng};
    marker.on('dragend',function(){var ll=marker.getLatLng();pin={lat:ll.lat,lng:ll.lng};summary();});
    summary();
  }
  map.on('click',function(e){place(e.latlng.lat,e.latlng.lng);});
  $('clear-pin').addEventListener('click',function(){if(marker)map.removeLayer(marker);marker=null;pin=null;summary();});
  function search(){
    var q=($('addr-input').value||'').trim();
    if(!q){setStatus('Type a street address, city, or ZIP to find your home.','warn');return;}
    setStatus('Searching satellite view…');
    fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q='+encodeURIComponent(q),{headers:{'Accept':'application/json'}})
      .then(function(r){if(!r.ok)throw new Error('bad');return r.json();})
      .then(function(res){
        if(!res||!res.length){setStatus('No match found. Try adding the city and state.','warn');return;}
        var hit=res[0]; addressText=hit.display_name.split(',').slice(0,3).join(',').trim();
        map.setView([parseFloat(hit.lat),parseFloat(hit.lon)],19);
        var pa=$('property-address'); if(pa&&!pa.value) pa.value=addressText;
        setStatus('Found: '+addressText+'. Zoom in and tap the roof where your chimney is.','ok');
        summary();
      })
      .catch(function(){setStatus('Address search is unavailable right now. You can drag and zoom the map to your home instead.','warn');});
  }
  $('addr-go').addEventListener('click',search);
  $('addr-input').addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();search();}});
  setTimeout(function(){map.invalidateSize();},300);
})();
