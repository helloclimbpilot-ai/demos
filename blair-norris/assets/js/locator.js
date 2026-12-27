// Blair & Norris demo — satellite property locator (no pricing).
// Address search (OpenStreetMap Nominatim) + Esri satellite imagery. Customers drop pins for
// Property, Well, and Septic locations. Satellite imagery cannot show well depth, so no price is calculated.
// Also: talk-to-text (Web Speech API) and multi-photo upload. Demo form never sends data.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cfgEl = $('locator-config');
  var cfg = {};
  try { cfg = cfgEl ? JSON.parse(cfgEl.textContent) : {}; } catch (e) { cfg = {}; }

  var TYPES = {
    property: { label: 'Property', color: '#17234d', letter: 'P' },
    well: { label: 'Well', color: '#0b8fd6', letter: 'W' },
    septic: { label: 'Septic', color: '#1f9d55', letter: 'S' }
  };
  var pins = []; // {type, marker, lat, lng}
  var activeType = 'well';
  var addressText = '';

  var map = null;
  if (window.L && $('sat-map')) {
    map = L.map('sat-map', { center: cfg.center || [39.7684, -86.1581], zoom: cfg.zoom || 12, scrollWheelZoom: false, zoomControl: true });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 21, maxNativeZoom: 19,
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics &middot; Search &copy; OpenStreetMap contributors'
    }).addTo(map);
    var labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 21, maxNativeZoom: 19 });
    var labelsOn = false;
    var labelBtn = $('toggle-labels');
    if (labelBtn) labelBtn.addEventListener('click', function () {
      labelsOn = !labelsOn;
      if (labelsOn) labels.addTo(map); else map.removeLayer(labels);
      labelBtn.setAttribute('aria-pressed', labelsOn ? 'true' : 'false');
      labelBtn.textContent = labelsOn ? 'Hide street labels' : 'Show street labels';
    });
    map.on('click', function (e) { addPin(activeType, e.latlng.lat, e.latlng.lng); });
  } else if ($('map-fallback')) {
    $('map-fallback').hidden = false;
  }

  function pinIcon(type) {
    var t = TYPES[type];
    return L.divIcon({ className: 'bn-pin', html: '<span style="background:' + t.color + '">' + t.letter + '</span>', iconSize: [34, 34], iconAnchor: [17, 17] });
  }

  function addPin(type, lat, lng) {
    if (!map) return;
    // one pin per type: moving replaces the previous one
    pins = pins.filter(function (p) { if (p.type === type) { map.removeLayer(p.marker); return false; } return true; });
    var m = L.marker([lat, lng], { icon: pinIcon(type), draggable: true, keyboard: true, title: TYPES[type].label + ' location (drag to adjust)' }).addTo(map);
    var pin = { type: type, marker: m, lat: lat, lng: lng };
    m.on('dragend', function () { var ll = m.getLatLng(); pin.lat = ll.lat; pin.lng = ll.lng; updateSummary(); });
    m.bindTooltip(TYPES[type].label, { permanent: true, direction: 'top', offset: [0, -16], className: 'bn-pin-label' });
    pins.push(pin);
    // advance to the next unmarked type for convenience
    var order = ['property', 'well', 'septic'];
    var next = order.filter(function (t) { return !pins.some(function (p) { return p.type === t; }); })[0];
    if (next) setType(next);
    updateSummary();
  }

  function setType(type) {
    activeType = type;
    document.querySelectorAll('[data-pin-type]').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-pin-type') === type ? 'true' : 'false');
    });
    var hint = $('map-hint');
    if (hint) hint.textContent = 'Tap the map to mark the ' + TYPES[type].label.toLowerCase() + ' location';
  }
  document.querySelectorAll('[data-pin-type]').forEach(function (b) {
    b.addEventListener('click', function () { setType(b.getAttribute('data-pin-type')); });
  });

  function undoPin() {
    var p = pins.pop();
    if (p && map) map.removeLayer(p.marker);
    if (p) setType(p.type);
    updateSummary();
  }
  function clearPins() {
    pins.forEach(function (p) { if (map) map.removeLayer(p.marker); });
    pins = [];
    setType('property');
    updateSummary();
  }
  if ($('undo-point')) $('undo-point').addEventListener('click', undoPin);
  if ($('clear-trace')) $('clear-trace').addEventListener('click', clearPins);

  function fmt(n) { return n.toFixed(5); }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function pinSummaryText() {
    var order = ['property', 'well', 'septic'];
    return order.map(function (t) {
      var p = pins.filter(function (x) { return x.type === t; })[0];
      return p ? TYPES[t].label + ' pin (' + fmt(p.lat) + ', ' + fmt(p.lng) + ')' : null;
    }).filter(Boolean).join(' · ');
  }

  function updateSummary() {
    var list = $('pin-list');
    if (list) {
      list.innerHTML = ['property', 'well', 'septic'].map(function (t) {
        var p = pins.filter(function (x) { return x.type === t; })[0];
        return '<li class="' + (p ? 'set' : '') + '"><span class="pin-dot" style="background:' + TYPES[t].color + '">' + TYPES[t].letter + '</span><b>' + TYPES[t].label + '</b><span>' + (p ? fmt(p.lat) + ', ' + fmt(p.lng) : 'Not marked yet') + '</span></li>';
      }).join('');
    }
    var cnt = $('corner-count');
    if (cnt) cnt.textContent = pins.length + (pins.length === 1 ? ' pin' : ' pins');
    if ($('undo-point')) $('undo-point').disabled = !pins.length;
    if ($('clear-trace')) $('clear-trace').disabled = !pins.length;
    var addr = $('sum-address');
    if (addr) addr.textContent = addressText || 'No address searched yet';
    var hid = $('map_locations');
    if (hid) hid.value = pinSummaryText() + (addressText ? ' · Address: ' + addressText : '');
    var att = $('attach-summary');
    if (att) {
      if (pins.length || addressText) {
        att.hidden = false;
        att.innerHTML = '<b>Attached from the map:</b> ' + escapeHtml(addressText || 'Address not searched') + (pins.length ? ' · ' + escapeHtml(pinSummaryText()) : ' · No pins placed yet');
      } else att.hidden = true;
    }
  }

  var addrStatus = $('addr-status');
  function setStatus(msg, kind) {
    if (!addrStatus) return;
    addrStatus.textContent = msg || '';
    addrStatus.className = 'addr-status' + (kind ? ' ' + kind : '');
  }
  function goTo(lat, lng, zoom) { if (map) map.setView([lat, lng], zoom || 18); }
  function searchAddress(q) {
    q = (q || '').trim();
    if (!q) { setStatus('Type a street address, city, or ZIP to find your property.', 'warn'); return; }
    setStatus('Searching satellite view…');
    var url = 'https://nominatim.openstreetmap.org/search?format=json&addressdetails=0&limit=1&countrycodes=us&q=' + encodeURIComponent(q);
    fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (res) {
        if (!res || !res.length) { setStatus('No match found. Try adding the city and state, e.g. "7215 E Thompson Rd, Indianapolis, IN".', 'warn'); return; }
        var hit = res[0];
        var short = hit.display_name.split(',').slice(0, 3).join(',').trim();
        goTo(parseFloat(hit.lat), parseFloat(hit.lon), 18);
        addressText = short;
        var pa = $('property-address'); if (pa) pa.value = short;
        setStatus('Found: ' + short + '. Choose a pin type, then tap the map to mark your property, well, or septic location.', 'ok');
        updateSummary();
      })
      .catch(function () { setStatus('Address search is unavailable right now. You can drag and zoom the map to your property instead.', 'warn'); });
  }
  var addrForm = $('addr-form');
  if (addrForm) addrForm.addEventListener('submit', function (e) { e.preventDefault(); searchAddress($('addr-input').value); });
  document.querySelectorAll('[data-sample]').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = (cfg.samples || [])[parseInt(b.getAttribute('data-sample'), 10)];
      if (!s) return;
      clearPins();
      goTo(s.lat, s.lng, s.zoom || 18);
      addressText = s.address || s.label;
      var ai = $('addr-input'); if (ai) ai.value = s.address || '';
      setStatus('Sample area loaded: ' + (s.label || '') + '. Tap the map to drop pins.', 'ok');
      updateSummary();
    });
  });

  // ---------------- Talk-to-text ----------------
  var mic = $('mic-btn'), details = $('details'), voiceStatus = $('voice-status');
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var recog = null, listening = false, baseText = '';
  function setVoice(msg) { if (voiceStatus) voiceStatus.textContent = msg || ''; }
  if (mic) {
    if (!SR) {
      mic.classList.add('unsupported');
      mic.addEventListener('click', function () { setVoice('Live speech input isn\'t supported in this browser. Try Chrome, Edge, or Safari — or just type your details.'); });
      setVoice('Tip: tap the mic to talk through your request. (Voice input works best in Chrome, Edge, or Safari.)');
    } else {
      mic.addEventListener('click', function () {
        if (listening && recog) { recog.stop(); return; }
        recog = new SR();
        recog.lang = 'en-US';
        recog.continuous = true;
        recog.interimResults = true;
        baseText = details.value ? details.value.replace(/\s+$/, '') + ' ' : '';
        var finalText = '';
        recog.onstart = function () {
          listening = true;
          mic.classList.add('listening');
          mic.setAttribute('aria-pressed', 'true');
          mic.querySelector('.mic-label').textContent = 'Listening… tap to stop';
          setVoice('Listening… tell us what is going on, then tap again to stop.');
        };
        recog.onresult = function (e) {
          var interim = '';
          for (var i = e.resultIndex; i < e.results.length; i++) {
            var t = e.results[i][0].transcript;
            if (e.results[i].isFinal) finalText += t.trim() + ' '; else interim += t;
          }
          details.value = baseText + finalText + interim;
        };
        recog.onerror = function (e) {
          var msg = 'Could not hear anything. Tap the mic to try again.';
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') msg = 'Microphone access was blocked. Allow the microphone in your browser, or type your details.';
          if (e.error === 'no-speech') msg = 'No speech detected. Tap the mic and try again.';
          setVoice(msg);
        };
        recog.onend = function () {
          listening = false;
          mic.classList.remove('listening');
          mic.setAttribute('aria-pressed', 'false');
          mic.querySelector('.mic-label').textContent = 'Tap to Speak';
          details.value = details.value.replace(/\s+$/, '');
          if (voiceStatus && /^Listening/.test(voiceStatus.textContent)) setVoice(details.value ? 'Got it — edit the text if anything needs fixing.' : '');
        };
        try { recog.start(); } catch (err) { setVoice('Voice input could not start. Please type your details.'); }
      });
    }
  }

  // ---------------- Photo upload ----------------
  var photos = [];
  var drop = $('dropzone'), fileInput = $('photos'), thumbs = $('thumbs'), photoStatus = $('photo-status');
  var MAX_PHOTOS = cfg.maxPhotos || 5;
  function renderThumbs() {
    if (!thumbs) return;
    thumbs.innerHTML = '';
    photos.forEach(function (p, i) {
      var card = document.createElement('div');
      card.className = 'thumb';
      var img = document.createElement('img');
      img.src = p.url; img.alt = 'Uploaded photo ' + (i + 1) + ': ' + p.file.name;
      var meta = document.createElement('div');
      meta.className = 'thumb-meta';
      var nm = document.createElement('span');
      nm.className = 'thumb-name'; nm.textContent = p.file.name; nm.title = p.file.name;
      var sz = document.createElement('span');
      sz.className = 'thumb-size'; sz.textContent = (p.file.size / 1024 / 1024).toFixed(1) + ' MB';
      meta.appendChild(nm); meta.appendChild(sz);
      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'thumb-remove'; rm.setAttribute('aria-label', 'Remove ' + p.file.name);
      rm.innerHTML = '&#10005;';
      rm.addEventListener('click', function () { URL.revokeObjectURL(p.url); photos.splice(i, 1); renderThumbs(); });
      card.appendChild(img); card.appendChild(meta); card.appendChild(rm);
      thumbs.appendChild(card);
    });
    var cnt = $('photo-count');
    if (cnt) cnt.textContent = photos.length + ' of ' + MAX_PHOTOS + ' photos added';
  }
  function addFiles(list) {
    var skipped = 0, extra = 0;
    Array.prototype.forEach.call(list, function (f) {
      if (!/^image\//.test(f.type) && !/\.(heic|heif|jpe?g|png|webp|gif)$/i.test(f.name)) { skipped++; return; }
      if (photos.length >= MAX_PHOTOS) { extra++; return; }
      photos.push({ file: f, url: URL.createObjectURL(f) });
    });
    renderThumbs();
    if (photoStatus) {
      if (extra) photoStatus.textContent = 'You can add up to ' + MAX_PHOTOS + ' photos — ' + extra + ' extra photo' + (extra === 1 ? ' was' : 's were') + ' not added.';
      else if (skipped) photoStatus.textContent = 'Only image files can be added.';
      else photoStatus.textContent = '';
    }
  }
  if (fileInput) fileInput.addEventListener('change', function () { addFiles(fileInput.files); fileInput.value = ''; });
  if (drop) {
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('drag'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('drag'); }); });
    drop.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  }

  // Quick notes chips
  var activeChips = [];
  var chipsWrap = $('cond-chips');
  function syncChipNotes() {
    if (!details) return;
    var lines = details.value.split('\n').filter(function (l) { return !/^Notes: /.test(l); });
    var base = lines.join('\n').replace(/\s+$/, '');
    if (activeChips.length) base = (base ? base + '\n' : '') + 'Notes: ' + activeChips.join(', ');
    details.value = base;
  }
  if (chipsWrap) chipsWrap.addEventListener('click', function (e) {
    var b = e.target.closest('.cond-chip');
    if (!b) return;
    var label = b.getAttribute('data-chip');
    var idx = activeChips.indexOf(label);
    if (idx === -1) activeChips.push(label); else activeChips.splice(idx, 1);
    b.setAttribute('aria-pressed', idx === -1 ? 'true' : 'false');
    syncChipNotes();
  });

  // ---------------- Submit (demo: nothing is sent) ----------------
  var form = $('estimate-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var ok = form.querySelector('.form-success');
      var extra = '';
      if (pins.length) extra += ' ' + pins.length + ' map pin' + (pins.length === 1 ? '' : 's') + ' included.';
      if (photos.length) extra += ' ' + photos.length + ' photo' + (photos.length === 1 ? '' : 's') + ' attached.';
      if (ok) {
        ok.textContent = 'Demo only — nothing was sent. On the live site, this request would go straight to Blair & Norris' + (extra ? ' with' + extra.replace(/^ /, ' ') : '.');
        ok.classList.add('show');
        ok.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, true);
  }

  window.__locator = { addPin: addPin, pins: function () { return pins.map(function (p) { return { type: p.type, lat: p.lat, lng: p.lng }; }); }, map: function () { return map; } };
  setType('property');
  updateSummary();
})();
