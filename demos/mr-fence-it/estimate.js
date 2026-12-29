// Mr Fence It — Fence-line trace estimator
// Satellite map polyline tracer (Leaflet + Esri World Imagery, no API key) + live market-range ballpark
// + multi-photo upload + quick-note chips. Driven by #quote-config JSON in estimate.html.
(function () {
  'use strict';
  var tool = document.getElementById('estimate-tool');
  var cfgEl = document.getElementById('quote-config');
  if (!tool || !cfgEl) return;
  var cfg;
  try { cfg = JSON.parse(cfgEl.textContent); } catch (e) { return; }

  var $ = function (id) { return document.getElementById(id); };
  var fmtInt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var fmtMoney = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
  var EARTH_M = 6371000, M_TO_FT = 3.2808399;

  var points = [];          // [{lat, lng}] — an OPEN polyline (fence line, not a closed shape)
  var markers = [];
  var line = null;
  var manualLf = 0;
  var useManual = false;
  var addressText = '';
  var photos = [];
  var activeChips = [];
  var lastQuote = null;

  // Haversine segment length (meters)
  function segmentMeters(a, b) {
    var d2r = Math.PI / 180;
    var dLat = (b.lat - a.lat) * d2r, dLng = (b.lng - a.lng) * d2r;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(a.lat * d2r) * Math.cos(b.lat * d2r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * EARTH_M * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  function polylineFeet(pts) {
    var m = 0;
    for (var i = 1; i < pts.length; i++) m += segmentMeters(pts[i - 1], pts[i]);
    return m * M_TO_FT;
  }

  function themeColor(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  var BRAND = themeColor('--brand', '#6F2C90');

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
    map.on('click', function (e) { addPoint(e.latlng.lat, e.latlng.lng); });
    map.on('focus', function () { map.scrollWheelZoom.enable(); });
    map.getContainer().addEventListener('mouseleave', function () { map.scrollWheelZoom.disable(); });
    map.getContainer().addEventListener('click', function () { map.scrollWheelZoom.enable(); });
  } else {
    var fb = $('map-fallback');
    if (fb) fb.hidden = false;
  }

  function pointIcon(i) {
    return L.divIcon({ className: 'trace-point', html: '<span>' + (i + 1) + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] });
  }
  function addPoint(lat, lng) { points.push({ lat: lat, lng: lng }); useManual = false; redraw(); }

  function redraw() {
    if (map) {
      markers.forEach(function (m) { map.removeLayer(m); });
      markers = [];
      if (line) { line.forEach(function (l) { map.removeLayer(l); }); line = null; }
      var latlngs = points.map(function (p) { return [p.lat, p.lng]; });
      if (points.length >= 2) {
        line = [
          L.polyline(latlngs, { color: '#ffffff', weight: 6, opacity: 0.95 }).addTo(map),
          L.polyline(latlngs, { color: BRAND, weight: 3, opacity: 1 }).addTo(map)
        ];
      }
      points.forEach(function (p, i) {
        var m = L.marker([p.lat, p.lng], { icon: pointIcon(i), draggable: true, keyboard: false, zIndexOffset: 500 }).addTo(map);
        m.on('drag', function (ev) { var ll = ev.target.getLatLng(); points[i] = { lat: ll.lat, lng: ll.lng }; redraw(); });
        m.on('click', function (ev) { L.DomEvent.stopPropagation(ev); });
        markers.push(m);
      });
    }
    updateAll();
  }
  $('undo-point') && $('undo-point').addEventListener('click', function () { points.pop(); redraw(); });
  $('clear-trace') && $('clear-trace').addEventListener('click', function () { points = []; useManual = false; redraw(); });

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
        setStatus('Found: ' + short + '. Now tap along your fence line, point by point.', 'ok');
      })
      .catch(function () { setStatus('Address search is unavailable right now. You can drag the map, or enter linear feet manually.', 'warn'); });
  }
  var addrForm = $('addr-form');
  if (addrForm) addrForm.addEventListener('submit', function (e) { e.preventDefault(); searchAddress($('addr-input').value); });
  document.querySelectorAll('[data-sample]').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = cfg.samples[parseInt(b.getAttribute('data-sample'), 10)];
      if (!s) return;
      points = []; useManual = false; redraw();
      goTo(s.lat, s.lng, s.zoom || 19, null);
      setStatus('Sample loaded. Tap along the fence line to trace it.', 'ok');
    });
  });

  // ---------------- Manual fallback ----------------
  var manualRange = $('manual-range'), manualInput = $('manual-input');
  function setManual(v) {
    v = Math.max(0, Math.round(Number(v) || 0));
    manualLf = v; useManual = v > 0;
    if (manualRange) manualRange.value = Math.min(v, Number(manualRange.max));
    if (manualInput) manualInput.value = v || '';
    updateAll();
  }
  if (manualRange) manualRange.addEventListener('input', function () { setManual(manualRange.value); });
  if (manualInput) manualInput.addEventListener('input', function () { setManual(manualInput.value); });

  // ---------------- Selectors ----------------
  var matSel = $('quote-material'), heightSel = $('quote-height'), gatesSel = $('quote-gates'), removalSel = $('quote-removal');
  var serviceSel = $('service');
  [matSel, heightSel, gatesSel, removalSel].forEach(function (el) { if (el) el.addEventListener('change', updateAll); });
  if (serviceSel) serviceSel.addEventListener('change', function () {
    if (matSel && findMaterial(serviceSel.value)) { matSel.value = serviceSel.value; updateAll(); }
  });
  if (matSel) matSel.addEventListener('change', function () { if (serviceSel) serviceSel.value = matSel.value; });

  function findMaterial(label) {
    var list = cfg.materials || [];
    for (var i = 0; i < list.length; i++) if (list[i].label === label) return list[i];
    return null;
  }

  // ---------------- Measurement + quote ----------------
  function currentLength() {
    var traced = points.length >= 2 ? polylineFeet(points) : 0;
    if (traced > 0 && !useManual) return { lf: traced, source: 'trace' };
    if (manualLf > 0) return { lf: manualLf, source: 'manual' };
    if (traced > 0) return { lf: traced, source: 'trace' };
    return { lf: 0, source: 'none' };
  }
  function roundTo(n, step) { return Math.round(n / step) * step; }

  function computeQuote(len) {
    var mat = findMaterial(matSel ? matSel.value : '') || { low: 28, high: 45, label: 'Wood Privacy' };
    var height = (cfg.heights || [])[heightSel ? heightSel.selectedIndex : 2] || { mult: 1.15, label: '6 ft' };
    var gates = gatesSel ? parseInt(gatesSel.value, 10) || 0 : 0;
    var removal = removalSel ? removalSel.selectedIndex > 0 : false;
    var out = { lf: len.lf, source: len.source, material: mat.label || (matSel ? matSel.value : ''), height: height, gates: gates, removal: removal, segments: Math.max(0, points.length - 1) };
    if (len.lf <= 0) { out.ready = false; return out; }
    var hm = height.mult || 1;
    var low = len.lf * mat.low * hm + gates * cfg.gateLow + (removal ? len.lf * cfg.removalLow : 0);
    var high = len.lf * mat.high * hm + gates * cfg.gateHigh + (removal ? len.lf * cfg.removalHigh : 0);
    low = roundTo(low, 25); high = roundTo(high, 25);
    if (high <= low) high = low + 25;
    out.ready = true; out.low = low; out.high = high;
    out.text = fmtMoney(low) + ' – ' + fmtMoney(high);
    return out;
  }

  function summaryText(q) {
    if (q.lf <= 0) return '';
    var s = fmtInt(q.lf) + ' linear ft';
    if (q.material) s += ' · ' + q.material;
    if (q.height) s += ' · ' + q.height.label;
    s += ' · ' + q.gates + (q.gates === 1 ? ' gate' : ' gates');
    if (q.removal) s += ' · old fence removal';
    return s;
  }
  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function updateAll() {
    var len = currentLength();
    var q = computeQuote(len);
    lastQuote = q;
    setText('point-count', points.length + (points.length === 1 ? ' point' : ' points'));
    var hint = $('map-hint');
    if (hint) {
      if (points.length === 0) hint.textContent = 'Tap along your fence line on the satellite view';
      else if (points.length === 1) hint.textContent = 'First point set — tap the next corner of your fence line';
      else hint.textContent = fmtInt(len.lf) + ' linear ft so far — keep tapping, or drag a point to adjust';
      hint.classList.toggle('done', points.length >= 2);
    }
    var undo = $('undo-point'), clr = $('clear-trace');
    if (undo) undo.disabled = points.length === 0;
    if (clr) clr.disabled = points.length === 0;

    if (len.lf > 0) {
      setText('m-primary', fmtInt(len.lf) + ' linear ft');
      setText('m-secondary', len.source === 'trace' ? String(Math.max(0, points.length - 1)) : '—');
      setText('m-source', len.source === 'trace' ? 'Measured from your satellite trace (' + points.length + ' points)' : 'Entered manually');
    } else {
      setText('m-primary', '—'); setText('m-secondary', '—');
      setText('m-source', points.length ? 'Add one more point to start measuring' : 'Trace on the map or enter linear feet');
    }

    var card = $('quote-card');
    if (q.ready) {
      setText('quote-range', q.text);
      setText('quote-basis', 'Based on ' + summaryText(q) + ' at 2026 central-Indiana market ranges. Market-range ballpark — exact quote after we see the yard.');
      if (card) card.classList.add('ready');
    } else {
      setText('quote-range', 'Trace your fence line to see your range');
      setText('quote-basis', 'Your ballpark updates live as you trace, and changes with the material, height, gates, and removal you pick.');
      if (card) card.classList.remove('ready');
    }

    var ml = $('measured_lf'), br = $('ballpark_range');
    if (ml) ml.value = q.lf > 0 ? Math.round(q.lf) : '';
    if (br) br.value = q.ready ? q.text : '';
    var att = $('attach-summary');
    if (att) {
      if (q.ready) {
        att.hidden = false;
        att.innerHTML = '<b>Attached to your request:</b> ' + escapeHtml(summaryText(q)) + ' · Ballpark ' + escapeHtml(q.text) + (addressText ? ' · ' + escapeHtml(addressText) : '');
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

  // Quick-note chips -> project notes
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
      if (q && q.ready) summary = ' Your traced measurement (' + summaryText(q) + ') and ballpark range (' + q.text + ') were included.';
      if (photos.length) summary += ' ' + photos.length + ' photo' + (photos.length === 1 ? '' : 's') + ' attached.';
      if (ok) { ok.textContent = 'Thanks! Your estimate request was received.' + summary + ' We\'ll be in touch within one business day.'; ok.classList.add('show'); ok.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      form.reset();
      activeChips = [];
      document.querySelectorAll('.cond-chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      photos.forEach(function (p) { URL.revokeObjectURL(p.url); });
      photos = []; renderThumbs(); updateAll();
    });
  }

  window.__fenceTool = { addPoint: addPoint, getPoints: function () { return points.slice(); }, getQuote: function () { return lastQuote; }, polylineFeet: polylineFeet };
  updateAll();
})();
