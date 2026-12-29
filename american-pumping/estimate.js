// American Pumping Environmental — septic-location mark + service ballpark tool
// Satellite map single-pin marker (Leaflet + Esri World Imagery, no API key) + market-range
// ballparks ONLY for countable pumping services; diagnosis-first services collect guided
// intake with NO number. Driven by #quote-config JSON in estimate.html.
(function () {
  'use strict';
  var tool = document.getElementById('estimate-tool');
  var cfgEl = document.getElementById('quote-config');
  if (!tool || !cfgEl) return;
  var cfg;
  try { cfg = JSON.parse(cfgEl.textContent); } catch (e) { return; }

  var $ = function (id) { return document.getElementById(id); };
  var fmtMoney = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };

  var pin = null;           // {lat, lng} — ONE draggable marker where the tank/system sits
  var marker = null;
  var addressText = '';
  var photos = [];
  var activeChips = [];
  var lastQuote = null;

  function themeColor(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  var BRAND = themeColor('--brand', '#1E7A46');

  // ---------------- Pricing (pure; also exercised by the Node math test) ----------------
  function findService(label) {
    var list = cfg.services || [];
    for (var i = 0; i < list.length; i++) if (list[i].label === label) return list[i];
    return null;
  }
  function computeQuote(serviceLabel, sizeLabel) {
    var svc = findService(serviceLabel);
    if (!svc) return { mode: 'intake', service: serviceLabel || '' };
    if (svc.mode !== 'ballpark') return { mode: 'intake', service: svc.label };
    var sizes = svc.sizes || [];
    for (var i = 0; i < sizes.length; i++) {
      if (sizes[i].label === sizeLabel) {
        if (sizes[i].low == null) return { mode: 'intake', service: svc.label, size: sizes[i].label };
        return { mode: 'ballpark', service: svc.label, size: sizes[i].label, low: sizes[i].low, high: sizes[i].high, text: fmtMoney(sizes[i].low) + ' – ' + fmtMoney(sizes[i].high) };
      }
    }
    return { mode: 'pending', service: svc.label };
  }

  // ---------------- Map ----------------
  var map = null;
  if (window.L) {
    map = L.map('sat-map', { center: cfg.center || [40.4167, -86.8753], zoom: cfg.zoom || 13, scrollWheelZoom: false, doubleClickZoom: false, zoomControl: true });
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 21, maxNativeZoom: 19,
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics &middot; Search &copy; OpenStreetMap contributors'
    }).addTo(map);
    var labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 21, maxNativeZoom: 19, pane: 'overlayPane'
    });
    var labelsOn = false;
    var labelBtn = $('toggle-labels');
    if (labelBtn) labelBtn.addEventListener('click', function () {
      labelsOn = !labelsOn;
      if (labelsOn) labels.addTo(map); else map.removeLayer(labels);
      labelBtn.setAttribute('aria-pressed', labelsOn ? 'true' : 'false');
      labelBtn.textContent = labelsOn ? 'Hide street labels' : 'Show street labels';
    });
    map.on('click', function (e) { setPin(e.latlng.lat, e.latlng.lng); });
    map.on('focus', function () { map.scrollWheelZoom.enable(); });
    map.getContainer().addEventListener('mouseleave', function () { map.scrollWheelZoom.disable(); });
    map.getContainer().addEventListener('click', function () { map.scrollWheelZoom.enable(); });
  } else {
    var fb = $('map-fallback');
    if (fb) fb.hidden = false;
  }

  function pinIcon() {
    return L.divIcon({ className: 'trace-point', html: '<span>&#9873;</span>', iconSize: [30, 30], iconAnchor: [15, 15] });
  }
  function setPin(lat, lng) {
    pin = { lat: lat, lng: lng };
    if (map) {
      if (marker) { marker.setLatLng([lat, lng]); }
      else {
        marker = L.marker([lat, lng], { icon: pinIcon(), draggable: true, keyboard: false, zIndexOffset: 500 }).addTo(map);
        marker.on('drag', function (ev) { var ll = ev.target.getLatLng(); pin = { lat: ll.lat, lng: ll.lng }; updateAll(); });
      }
    }
    updateAll();
  }
  var clearBtn = $('clear-pin');
  if (clearBtn) clearBtn.addEventListener('click', function () {
    pin = null;
    if (marker && map) { map.removeLayer(marker); marker = null; }
    updateAll();
  });

  // ---------------- Address search (Nominatim) ----------------
  var addrStatus = $('addr-status');
  function setStatus(msg, kind) {
    if (!addrStatus) return;
    addrStatus.textContent = msg || '';
    addrStatus.className = 'addr-status' + (kind ? ' ' + kind : '');
  }
  function goTo(lat, lng, zoom, label) {
    if (map) map.setView([lat, lng], zoom || 19);
    if (label) {
      addressText = label;
      var pa = $('property-address');
      if (pa && !pa.value) pa.value = label;
    }
  }
  function searchAddress(q) {
    q = (q || '').trim();
    if (!q) { setStatus('Type a street address, city, or ZIP to find your property.', 'warn'); return; }
    setStatus('Searching satellite view…');
    var url = 'https://nominatim.openstreetmap.org/search?format=json&addressdetails=0&limit=1&countrycodes=us&q=' + encodeURIComponent(q);
    fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (res) {
        if (!res || !res.length) { setStatus('No match found. Try adding the city and state, e.g. "123 Main St, Lafayette, IN".', 'warn'); return; }
        var hit = res[0];
        var short = hit.display_name.split(',').slice(0, 3).join(',').trim();
        goTo(parseFloat(hit.lat), parseFloat(hit.lon), 19, short);
        var pa = $('property-address'); if (pa) pa.value = short;
        addressText = short;
        setStatus('Found: ' + short + '. Now tap the map where your tank, trap, or system sits.', 'ok');
      })
      .catch(function () { setStatus('Address search is unavailable right now. You can drag the map and tap to drop your pin.', 'warn'); });
  }
  var addrForm = $('addr-form');
  if (addrForm) addrForm.addEventListener('submit', function (e) { e.preventDefault(); searchAddress($('addr-input').value); });
  document.querySelectorAll('[data-sample]').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = cfg.samples[parseInt(b.getAttribute('data-sample'), 10)];
      if (!s) return;
      goTo(s.lat, s.lng, s.zoom || 19, null);
      setStatus('Sample loaded. Tap the yard where the septic tank sits to drop your pin.', 'ok');
    });
  });

  // ---------------- Selectors ----------------
  var svcSel = $('quote-service'), sizeSel = $('quote-size'), sizeField = $('size-field');
  var formSvcSel = $('service');
  function syncSizes() {
    if (!svcSel || !sizeSel) return;
    var svc = findService(svcSel.value);
    sizeSel.innerHTML = '';
    if (svc && svc.mode === 'ballpark') {
      (svc.sizes || []).forEach(function (s) {
        var o = document.createElement('option'); o.textContent = s.label; sizeSel.appendChild(o);
      });
      if (sizeField) sizeField.style.display = '';
    } else {
      var o2 = document.createElement('option'); o2.textContent = '—'; sizeSel.appendChild(o2);
      if (sizeField) sizeField.style.display = 'none';
    }
  }
  if (svcSel) svcSel.addEventListener('change', function () { syncSizes(); if (formSvcSel) formSvcSel.value = svcSel.value; updateAll(); });
  if (sizeSel) sizeSel.addEventListener('change', updateAll);
  if (formSvcSel) formSvcSel.addEventListener('change', function () { if (svcSel) { svcSel.value = formSvcSel.value; syncSizes(); updateAll(); } });

  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pinText() { return pin ? pin.lat.toFixed(5) + ', ' + pin.lng.toFixed(5) : ''; }
  function summaryText(q) {
    var s = q.service || '';
    if (q.size) s += ' · ' + q.size;
    if (pin) s += ' · Pin ' + pinText();
    if (addressText) s += ' · ' + addressText;
    return s;
  }

  function updateAll() {
    var q = computeQuote(svcSel ? svcSel.value : '', sizeSel ? sizeSel.value : '');
    lastQuote = q;
    setText('pin-count', pin ? 'Pin set' : 'No pin yet');
    var hint = $('map-hint');
    if (hint) {
      hint.textContent = pin ? 'Pin set — drag it to fine-tune the spot' : 'Tap the map where your tank, trap, or system sits';
      hint.classList.toggle('done', !!pin);
    }
    if (clearBtn) clearBtn.disabled = !pin;
    setText('m-primary', pin ? pinText() : '—');
    setText('m-secondary', q.service || '—');
    setText('m-source', pin ? 'Pin location attaches to your request automatically' : 'Drop a pin so we know exactly where the system sits');

    var card = $('quote-card');
    if (q.mode === 'ballpark') {
      setText('quote-range', q.text);
      setText('quote-basis', 'For ' + q.service + ' · ' + q.size + ', at 2026 central-Indiana market ranges.');
      setText('quote-fine', 'Market-range ballpark — exact quote after we see the property.');
      if (card) card.classList.add('ready');
    } else if (q.mode === 'pending') {
      setText('quote-range', 'Pick a size to see your ballpark');
      setText('quote-basis', 'Pumping ballparks update as soon as you choose a tank or trap size.');
      setText('quote-fine', 'Market-range ballpark — exact quote after we see the property.');
      if (card) card.classList.remove('ready');
    } else {
      setText('quote-range', 'Exact quote after we see the property');
      setText('quote-basis', (q.service || 'This service') + ' depends on the system, the access, and what we find — so this tool collects your pin and details for an exact quote instead of showing a made-up number.');
      setText('quote-fine', 'No ballpark for diagnosis-first work — your details go straight to the crew.');
      if (card) card.classList.remove('ready');
    }

    var mp = $('pin_location'), br = $('ballpark_range');
    if (mp) mp.value = pinText();
    if (br) br.value = q.mode === 'ballpark' ? q.text : '';
    var att = $('attach-summary');
    if (att) {
      if (pin || q.mode === 'ballpark') {
        att.hidden = false;
        att.innerHTML = '<b>Attached to your request:</b> ' + escapeHtml(summaryText(q)) + (q.mode === 'ballpark' ? ' · Ballpark ' + escapeHtml(q.text) : ' · Exact-quote intake');
      } else att.hidden = true;
    }
  }

  // ---------------- Photo upload ----------------
  var drop = $('dropzone'), fileInput = $('photos'), thumbs = $('thumbs'), photoStatus = $('photo-status');
  var MAX_PHOTOS = cfg.maxPhotos || 5;
  function renderThumbs() {
    if (!thumbs) return;
    thumbs.innerHTML = '';
    photos.forEach(function (p, i) {
      var card = document.createElement('div'); card.className = 'thumb';
      var img = document.createElement('img'); img.src = p.url; img.alt = 'Uploaded photo ' + (i + 1);
      var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'thumb-remove'; rm.setAttribute('aria-label', 'Remove photo'); rm.innerHTML = '&#10005;';
      rm.addEventListener('click', function () { URL.revokeObjectURL(p.url); photos.splice(i, 1); renderThumbs(); });
      card.appendChild(img); card.appendChild(rm); thumbs.appendChild(card);
    });
    var cnt = $('photo-count');
    if (cnt) cnt.textContent = photos.length + ' of ' + MAX_PHOTOS + ' photos added';
  }
  function addFiles(list) {
    var extra = 0;
    Array.prototype.forEach.call(list, function (f) {
      if (photos.length >= MAX_PHOTOS) { extra++; return; }
      photos.push({ file: f, url: URL.createObjectURL(f) });
    });
    renderThumbs();
    if (photoStatus) photoStatus.textContent = extra ? 'You can add up to ' + MAX_PHOTOS + ' photos.' : '';
  }
  if (fileInput) fileInput.addEventListener('change', function () { addFiles(fileInput.files); fileInput.value = ''; });
  if (drop) {
    ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); }); });
    drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files); });
    drop.addEventListener('click', function () { if (fileInput) fileInput.click(); });
    drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInput.click(); } });
  }

  // Quick-note chips -> details
  var chipsWrap = $('cond-chips'), details = $('details');
  function syncChipNotes() {
    if (!details) return;
    var lines = details.value.split('\n').filter(function (l) { return !/^Notes: /.test(l); });
    var base = lines.join('\n').replace(/\s+$/, '');
    if (activeChips.length) base = (base ? base + '\n' : '') + 'Notes: ' + activeChips.join(', ');
    details.value = base;
  }
  if (chipsWrap) chipsWrap.addEventListener('click', function (e) {
    var b = e.target.closest('.cond-chip'); if (!b) return;
    var label = b.getAttribute('data-chip');
    var idx = activeChips.indexOf(label);
    if (idx === -1) activeChips.push(label); else activeChips.splice(idx, 1);
    b.setAttribute('aria-pressed', idx === -1 ? 'true' : 'false');
    syncChipNotes();
  });

  // ---------------- Submit ----------------
  var form = $('estimate-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var ok = form.querySelector('.form-success');
      var q = lastQuote, summary = '';
      if (q && q.mode === 'ballpark') summary = ' Your ballpark (' + q.text + ' for ' + summaryText(q) + ') was included.';
      else if (pin) summary = ' Your system pin (' + pinText() + ') was included for an exact quote.';
      if (photos.length) summary += ' ' + photos.length + ' photo' + (photos.length === 1 ? '' : 's') + ' attached.';
      if (ok) { ok.textContent = 'Thanks! Your service request was received.' + summary + ' We\'ll be in touch within one business day.'; ok.classList.add('show'); ok.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      form.reset();
      activeChips = [];
      document.querySelectorAll('.cond-chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      photos.forEach(function (p) { URL.revokeObjectURL(p.url); });
      photos = []; renderThumbs(); syncSizes(); updateAll();
    });
  }

  window.__septicTool = { setPin: setPin, getPin: function () { return pin; }, computeQuote: computeQuote, getQuote: function () { return lastQuote; }, config: cfg };
  syncSizes();
  updateAll();
})();
