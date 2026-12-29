// ClimbPilot Service-Trades Template — Interactive Instant Estimate Tool
// Satellite map area tracer (Leaflet + Esri World Imagery, no API key) + live ballpark quote
// + talk-to-text (Web Speech API) + multi-photo upload. Driven by #quote-config JSON from config.json.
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
  var SQM_TO_SQFT = 10.7639104;

  // ---------------- State ----------------
  var points = [];          // [{lat, lng}]
  var markers = [];
  var polygon = null, previewLine = null;
  var manualSqft = 0;       // used when > 0 and no completed trace
  var useManual = false;
  var addressText = '';
  var photos = [];          // [{file, url}]
  var activeChips = [];
  var lastQuote = null;

  // ---------------- Geodesic area (spherical excess) ----------------
  function geodesicAreaSqM(latlngs) {
    var R = 6378137, d2r = Math.PI / 180;
    var n = latlngs.length;
    if (n < 3) return 0;
    var total = 0;
    for (var i = 0; i < n; i++) {
      var p1 = latlngs[i], p2 = latlngs[(i + 1) % n];
      total += (p2.lng - p1.lng) * d2r * (2 + Math.sin(p1.lat * d2r) + Math.sin(p2.lat * d2r));
    }
    return Math.abs(total * R * R / 2);
  }

  function themeColor(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return v || fallback;
  }
  var BRAND = themeColor('--brand', '#0f7a45');
  var ACCENT = themeColor('--accent', '#e0b13a');

  // ---------------- Map ----------------
  var map = null;
  if (window.L) {
    map = L.map('sat-map', { center: cfg.center || [39.7042, -86.3994], zoom: cfg.zoom || 13, scrollWheelZoom: false, doubleClickZoom: false, zoomControl: true });
    var imagery = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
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
    // Enable wheel zoom only after the user clicks into the map, so page scrolling stays smooth.
    map.on('focus', function () { map.scrollWheelZoom.enable(); });
    map.getContainer().addEventListener('mouseleave', function () { map.scrollWheelZoom.disable(); });
    map.getContainer().addEventListener('click', function () { map.scrollWheelZoom.enable(); });
  } else {
    var fb = $('map-fallback');
    if (fb) fb.hidden = false;
  }

  function cornerIcon(i) {
    return L.divIcon({ className: 'trace-corner', html: '<span>' + (i + 1) + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] });
  }

  function addPoint(lat, lng) {
    points.push({ lat: lat, lng: lng });
    useManual = false;
    redraw();
  }

  function redraw() {
    if (map) {
      markers.forEach(function (m) { map.removeLayer(m); });
      markers = [];
      if (polygon) { map.removeLayer(polygon); polygon = null; }
      if (previewLine) { map.removeLayer(previewLine); previewLine = null; }
      var latlngs = points.map(function (p) { return [p.lat, p.lng]; });
      if (points.length >= 3) {
        polygon = L.polygon(latlngs, { color: '#ffffff', weight: 3, opacity: 0.95, fillColor: ACCENT, fillOpacity: 0.38 }).addTo(map);
        // theme-colored inner outline for a crisp double edge
        polygon.setStyle({ color: '#fff' });
      } else if (points.length === 2) {
        previewLine = L.polyline(latlngs, { color: '#fff', weight: 3, dashArray: '6 6' }).addTo(map);
      }
      points.forEach(function (p, i) {
        var m = L.marker([p.lat, p.lng], { icon: cornerIcon(i), draggable: true, keyboard: false, zIndexOffset: 500 }).addTo(map);
        m.on('drag', function (ev) { var ll = ev.target.getLatLng(); points[i] = { lat: ll.lat, lng: ll.lng }; redrawShapesOnly(); updateAll(); });
        m.on('click', function (ev) { L.DomEvent.stopPropagation(ev); });
        markers.push(m);
      });
    }
    updateAll();
  }
  function redrawShapesOnly() {
    var latlngs = points.map(function (p) { return [p.lat, p.lng]; });
    if (polygon) polygon.setLatLngs(latlngs);
    if (previewLine) previewLine.setLatLngs(latlngs);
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
        if (!res || !res.length) {
          // retry with local bias words if the user typed only a street
          setStatus('No match found. Try adding the city and state, e.g. "123 Main St, Plainfield, IN".', 'warn');
          return;
        }
        var hit = res[0];
        var short = hit.display_name.split(',').slice(0, 3).join(',').trim();
        goTo(parseFloat(hit.lat), parseFloat(hit.lon), 19, short);
        var pa = $('property-address'); if (pa) pa.value = short;
        addressText = short;
        setStatus('Found: ' + short + '. Now tap each corner of your ' + (cfg.subject || 'area') + '.', 'ok');
      })
      .catch(function () { setStatus('Address search is unavailable right now. You can drag the map, or enter square footage manually.', 'warn'); });
  }
  var addrForm = $('addr-form');
  if (addrForm) addrForm.addEventListener('submit', function (e) { e.preventDefault(); searchAddress($('addr-input').value); });
  document.querySelectorAll('[data-sample]').forEach(function (b) {
    b.addEventListener('click', function () {
      var s = cfg.samples[parseInt(b.getAttribute('data-sample'), 10)];
      if (!s) return;
      points = []; useManual = false; redraw();
      goTo(s.lat, s.lng, s.zoom || 19, null);
      var ai = $('addr-input'); if (ai) ai.value = s.address || '';
      setStatus('Sample ' + (s.place || '') + ' loaded. Tap the corners of the ' + (cfg.subject || 'area') + ' to trace it.', 'ok');
    });
  });

  // ---------------- Manual fallback ----------------
  var manualRange = $('manual-range'), manualInput = $('manual-input');
  function setManual(v, fromSlider) {
    v = Math.max(0, Math.round(Number(v) || 0));
    manualSqft = v;
    useManual = v > 0;
    if (manualRange && !fromSlider) manualRange.value = Math.min(v, Number(manualRange.max));
    if (manualInput && fromSlider) manualInput.value = v || '';
    if (manualRange && fromSlider) manualRange.value = v;
    updateAll();
  }
  if (manualRange) manualRange.addEventListener('input', function () { setManual(manualRange.value, true); if (manualInput) manualInput.value = manualRange.value; });
  if (manualInput) manualInput.addEventListener('input', function () { setManual(manualInput.value, false); });

  // ---------------- Selectors ----------------
  var serviceSel = $('service');
  var quoteService = $('quote-service');
  var condSel = $('quote-condition');
  var pitchSel = $('quote-pitch');
  var scopeSel = $('quote-scope');

  function syncService(fromQuote) {
    if (!serviceSel || !quoteService) return;
    if (fromQuote) serviceSel.value = quoteService.value; else quoteService.value = serviceSel.value;
    // Construction: picking a service can preselect the matching scope
    if (scopeSel && cfg.scopes) {
      var svc = findService(quoteService.value);
      if (svc && svc.scope) scopeSel.value = svc.scope;
    }
  }
  if (quoteService) quoteService.addEventListener('change', function () { syncService(true); updateAll(); });
  if (serviceSel) serviceSel.addEventListener('change', function () { syncService(false); updateAll(); });
  [condSel, pitchSel, scopeSel].forEach(function (el) { if (el) el.addEventListener('change', updateAll); });

  function findService(label) {
    var list = cfg.services || [];
    for (var i = 0; i < list.length; i++) if (list[i].label === label) return list[i];
    return null;
  }

  // ---------------- Measurement + quote ----------------
  function currentArea() {
    var traced = points.length >= 3 ? geodesicAreaSqM(points) * SQM_TO_SQFT : 0;
    if (traced > 0 && !useManual) return { sqft: traced, source: 'trace' };
    if (manualSqft > 0) return { sqft: manualSqft, source: 'manual' };
    if (traced > 0) return { sqft: traced, source: 'trace' };
    return { sqft: 0, source: 'none' };
  }

  function roundTo(n, step) { return Math.round(n / step) * step; }

  function computeQuote(area) {
    var svcLabel = quoteService ? quoteService.value : '';
    var svc = findService(svcLabel) || cfg.defaultRate || { low: 1, high: 2 };
    var cond = (cfg.conditions || [])[condSel ? condSel.selectedIndex : 0] || { mult: 1, label: 'Standard' };
    var measured = area.sqft;       // footprint / traced area
    var priced = measured;          // area the rate applies to
    var pitch = null, scope = null;
    if (cfg.kind === 'roofing' && pitchSel) {
      pitch = (cfg.pitches || [])[pitchSel.selectedIndex] || { factor: 1.118, label: 'Standard 6/12' };
      priced = measured * pitch.factor;
    }
    if (cfg.kind === 'construction' && scopeSel) {
      scope = (cfg.scopes || [])[scopeSel.selectedIndex] || null;
      if (scope) svc = scope;
    }
    var out = { measured: measured, priced: priced, pitch: pitch, scope: scope, cond: cond, service: svcLabel, source: area.source };
    if (measured <= 0) { out.ready = false; return out; }
    if (svc.flat) {
      out.ready = true; out.flat = true; out.text = svc.flatText || 'Free'; out.low = 0; out.high = 0;
      return out;
    }
    var cm = cond.mult || 1;
    if (svcLabel && cond.label && cm !== 1 && svcLabel.toLowerCase().indexOf(cond.label.toLowerCase().split(' ')[0]) !== -1) cm = 1;
    var low = priced * svc.low * cm;
    var high = priced * svc.high * cm;
    if (svc.minLow) low = Math.max(low, svc.minLow * cm);
    if (svc.minHigh) high = Math.max(high, svc.minHigh * cm);
    var step = high < 500 ? 5 : (high < 5000 ? 25 : 100);
    low = roundTo(low, step); high = roundTo(high, step);
    if (high <= low) high = low + step;
    out.ready = true; out.low = low; out.high = high;
    out.unit = svc.unit || '';
    out.text = fmtMoney(low) + ' – ' + fmtMoney(high) + (svc.unit ? ' ' + svc.unit : '');
    return out;
  }

  function areaSummaryText(q) {
    if (q.measured <= 0) return '';
    var s = fmtInt(q.measured) + ' sq ft';
    if (cfg.kind === 'lawn') s += ' (' + (q.measured / 43560).toFixed(2) + ' acres)';
    if (cfg.kind === 'roofing' && q.pitch) s = fmtInt(q.measured) + ' sq ft footprint · ' + fmtInt(q.priced) + ' sq ft roof area (' + q.pitch.label + ') · ' + (q.priced / 100).toFixed(1) + ' squares';
    if (cfg.kind === 'construction' && q.scope) s += ' project footprint · ' + q.scope.label;
    return s;
  }

  function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }

  function updateAll() {
    var area = currentArea();
    var q = computeQuote(area);
    lastQuote = q;
    var tracedSqft = points.length >= 3 ? geodesicAreaSqM(points) * SQM_TO_SQFT : 0;

    // corner counter + hint
    setText('corner-count', points.length + (points.length === 1 ? ' corner' : ' corners'));
    var hint = $('map-hint');
    if (hint) {
      if (points.length === 0) hint.textContent = 'Tap each corner of your ' + (cfg.subject || 'area') + ' on the satellite view';
      else if (points.length < 3) hint.textContent = 'Keep tapping corners — ' + (3 - points.length) + ' more to close the shape';
      else hint.textContent = 'Shape closed. Tap to add corners or drag a numbered corner to adjust.';
      hint.classList.toggle('done', points.length >= 3);
    }
    var undo = $('undo-point'), clr = $('clear-trace');
    if (undo) undo.disabled = points.length === 0;
    if (clr) clr.disabled = points.length === 0;

    // measurement readouts
    if (area.sqft > 0) {
      setText('m-primary', fmtInt(cfg.kind === 'roofing' ? q.priced : area.sqft) + ' sq ft');
      if (cfg.kind === 'lawn') { setText('m-primary-label', 'Lawn / yard area'); setText('m-secondary', (area.sqft / 43560).toFixed(2) + ' acres'); }
      if (cfg.kind === 'roofing') { setText('m-primary-label', 'Roof area (pitch adjusted)'); setText('m-secondary', fmtInt(area.sqft) + ' sq ft'); setText('m-tertiary', (q.priced / 100).toFixed(1) + ' squares'); }
      if (cfg.kind === 'construction') { setText('m-primary-label', 'Project footprint'); setText('m-secondary', q.scope ? q.scope.label : '—'); }
      setText('m-source', area.source === 'trace' ? 'Measured from your satellite trace (' + points.length + ' corners)' : 'Entered manually');
    } else {
      setText('m-primary', '—');
      setText('m-secondary', '—');
      setText('m-tertiary', '—');
      setText('m-source', points.length ? 'Add ' + (3 - points.length) + ' more corner' + (3 - points.length === 1 ? '' : 's') + ' to measure' : 'Trace on the map or enter square footage');
    }
    if (tracedSqft > 0 && area.source === 'manual') setText('m-source', 'Entered manually (trace measured ' + fmtInt(tracedSqft) + ' sq ft)');

    // quote card
    var card = $('quote-card');
    if (q.ready) {
      setText('quote-range', q.flat ? q.text : q.text);
      setText('quote-basis', 'Based on ' + areaSummaryText(q) + (q.service ? ' · ' + q.service : '') + (q.cond && q.cond.label ? ' · ' + q.cond.label : ''));
      if (card) card.classList.add('ready');
    } else {
      setText('quote-range', 'Trace your ' + (cfg.subject || 'area') + ' to see your range');
      setText('quote-basis', 'Your ballpark updates live as you trace, and changes with the service and condition you pick.');
      if (card) card.classList.remove('ready');
    }

    // attach to the request
    var ms = $('measured_sqft'), br = $('ballpark_range');
    if (ms) ms.value = q.measured > 0 ? Math.round(q.measured) : '';
    if (br) br.value = q.ready ? q.text : '';
    var att = $('attach-summary');
    if (att) {
      if (q.ready) {
        att.hidden = false;
        att.innerHTML = '<b>Attached to your request:</b> ' + escapeHtml(areaSummaryText(q)) + ' · Ballpark ' + escapeHtml(q.text) + (addressText ? ' · ' + escapeHtml(addressText) : '');
      } else att.hidden = true;
    }
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ---------------- Talk-to-text ----------------
  var mic = $('mic-btn'), details = $('details'), voiceStatus = $('voice-status');
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var recog = null, listening = false, baseText = '';
  function setVoice(msg) { if (voiceStatus) voiceStatus.textContent = msg || ''; }
  if (mic) {
    if (!SR) {
      mic.classList.add('unsupported');
      mic.addEventListener('click', function () { setVoice('Live speech input isn\'t supported in this browser. Try Chrome, Edge, or Safari — or just type your details.'); });
      setVoice('Tip: tap the mic to talk through your project. (Voice input works best in Chrome, Edge, or Safari.)');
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
          setVoice('Listening… talk through your project, then tap again to stop.');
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

  // Condition chips -> project notes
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

  // ---------------- Submit ----------------
  var form = $('estimate-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var ok = form.querySelector('.form-success');
      var q = lastQuote;
      var summary = '';
      if (q && q.ready) summary = ' Your traced measurement (' + areaSummaryText(q) + ') and ballpark range (' + q.text + ') were included.';
      if (photos.length) summary += ' ' + photos.length + ' photo' + (photos.length === 1 ? '' : 's') + ' attached.';
      if (ok) {
        ok.textContent = 'Thanks! Your estimate request was received.' + summary + ' We\'ll be in touch within one business day.';
        ok.classList.add('show');
      }
      form.reset();
      activeChips = [];
      document.querySelectorAll('.cond-chip').forEach(function (c) { c.setAttribute('aria-pressed', 'false'); });
      photos.forEach(function (p) { URL.revokeObjectURL(p.url); });
      photos = [];
      renderThumbs();
      if (quoteService && serviceSel) quoteService.value = serviceSel.value;
      updateAll();
      if (ok) ok.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, true);
  }

  if (serviceSel && quoteService && !serviceSel.value) serviceSel.value = quoteService.value;
  if (scopeSel && cfg.scopes && quoteService) { var s0 = findService(quoteService.value); if (s0 && s0.scope) scopeSel.value = s0.scope; }

  // expose for testing
  window.__estimateTool = { addPoint: addPoint, getPoints: function () { return points.slice(); }, getQuote: function () { return lastQuote; }, area: geodesicAreaSqM };

  updateAll();
})();
