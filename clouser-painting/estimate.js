/* Clouser Painting — ballpark estimator.
   Ballparks use 2026 central-Indiana MARKET ranges, stated on the page.
   They are NOT Clouser Painting pricing — the company publishes no prices;
   the exact quote is free, after the rooms / home / cabinets are seen. */
(function () {
  'use strict';

  function cfg() {
    var el = document.getElementById('quote-config');
    return el ? JSON.parse(el.textContent) : null;
  }

  // Interior painting: floor-area equivalent (sq ft) x market rate x scope multiplier
  function computePaintInterior(c, rooms, scopeKey) {
    var floor = 0;
    rooms.forEach(function (r) {
      var t = c.roomTypes.filter(function (x) { return x.key === r.type; })[0];
      if (t) floor += t.sizes[r.size] * r.count;
    });
    var scope = c.scopes.filter(function (x) { return x.key === scopeKey; })[0] || c.scopes[0];
    return {
      floorSqft: floor,
      low: Math.round(floor * c.interiorLow * scope.mult / 10) * 10,
      high: Math.round(floor * c.interiorHigh * scope.mult / 10) * 10
    };
  }

  // Exterior painting: home floor area x market rate x stories x siding
  function computePaintExterior(c, homeSqft, storiesKey, sidingKey) {
    var st = c.stories.filter(function (x) { return x.key === storiesKey; })[0] || c.stories[0];
    var sd = c.sidings.filter(function (x) { return x.key === sidingKey; })[0] || c.sidings[0];
    return {
      homeSqft: homeSqft,
      low: Math.round(homeSqft * c.exteriorLow * st.mult * sd.mult / 10) * 10,
      high: Math.round(homeSqft * c.exteriorHigh * st.mult * sd.mult / 10) * 10
    };
  }

  // Cabinet counter: (doors x per-door range + drawer fronts x per-drawer range) x option multipliers
  function computeCabinet(c, doors, drawers, opts) {
    opts = opts || {};
    var mult = 1;
    if (opts.inside) mult *= c.cabinet.insideMult;
    if (opts.twoTone) mult *= c.cabinet.twoToneMult;
    var pieces = doors + drawers;
    return {
      pieces: pieces,
      doors: doors,
      drawers: drawers,
      low: Math.round((doors * c.cabinet.doorLow + drawers * c.cabinet.drawerLow) * mult / 10) * 10,
      high: Math.round((doors * c.cabinet.doorHigh + drawers * c.cabinet.drawerHigh) * mult / 10) * 10
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { computePaintInterior: computePaintInterior, computePaintExterior: computePaintExterior, computeCabinet: computeCabinet };
    return;
  }

  var c = cfg();
  if (!c) return;
  var $ = function (id) { return document.getElementById(id); };
  var state = { mode: 'paint', paintKind: 'interior', summary: '', doors: 0, drawers: 0 };

  /* Every control and readout node is resolved ONCE here and cached.
     render() and the event handlers below only mutate textContent,
     classList, hidden, value, and panel display on these cached nodes —
     control DOM (mode buttons, segment buttons, steppers) is never
     rebuilt, replaced, or re-queried after init, so a tapped node can
     never be detached mid-gesture. */
  var el = {
    card: $('quote-card'),
    range: $('quote-range'),
    basis: $('quote-basis'),
    m1: $('m-primary'),
    m2: $('m-secondary'),
    msrc: $('m-source'),
    attach: $('attach-summary'),
    ballpark: $('ballpark_range'),
    doorsQ: $('cab-doors-q'),
    drawersQ: $('cab-drawers-q'),
    cabInside: $('cab-inside'),
    cabTwoTone: $('cab-twotone'),
    scope: $('scope'),
    stories: $('stories'),
    siding: $('siding'),
    homeSqft: $('home-sqft'),
    panelPaint: $('panel-paint'),
    panelCabinet: $('panel-cabinet'),
    subInterior: $('sub-interior'),
    subExterior: $('sub-exterior'),
    modeBtns: Array.prototype.slice.call(document.querySelectorAll('.mode-btn')),
    segBtns: Array.prototype.slice.call(document.querySelectorAll('.seg-btn')),
    roomInputs: c.roomTypes.map(function (t) {
      return { key: t.key, count: $('rc-' + t.key), size: $('rs-' + t.key) };
    })
  };

  function money(n) { return '$' + n.toLocaleString('en-US'); }

  function readRooms() {
    var rooms = [];
    el.roomInputs.forEach(function (r) {
      var count = parseInt(r.count.value, 10) || 0;
      if (count > 0) rooms.push({ type: r.key, count: count, size: r.size.value });
    });
    return rooms;
  }

  function render() {
    state.summary = '';
    if (state.mode === 'cabinet') {
      var inside = el.cabInside.checked, twoTone = el.cabTwoTone.checked;
      var r = computeCabinet(c, state.doors, state.drawers, { inside: inside, twoTone: twoTone });
      el.doorsQ.textContent = state.doors;
      el.drawersQ.textContent = state.drawers;
      el.m1.textContent = r.pieces > 0 ? r.pieces + ' pieces' : '—';
      el.m2.textContent = r.pieces > 0 ? state.doors + ' doors · ' + state.drawers + ' drawers' : '—';
      el.msrc.textContent = 'Count every door and drawer front — uppers, lowers, and the island.';
      if (r.pieces <= 0) {
        el.range.textContent = 'Count your doors & drawer fronts';
        el.basis.textContent = 'Tap the + buttons for every cabinet door and every drawer front in the kitchen. The ballpark builds itself as you count.';
        el.card.classList.remove('ready');
      } else {
        el.range.textContent = money(r.low) + ' – ' + money(r.high);
        el.basis.textContent = r.pieces + ' pieces (' + state.doors + ' doors, ' + state.drawers + ' drawer fronts) at the 2026 central-Indiana market range of $70–$120 per door and $45–$80 per drawer front' +
          ((inside || twoTone) ? ', adjusted for the options you picked' : '') + '.';
        el.card.classList.add('ready');
        state.summary = 'Cabinet ballpark ' + money(r.low) + '–' + money(r.high) + ' · ' + state.doors + ' doors + ' + state.drawers + ' drawer fronts' +
          (inside ? ' · inside of cabinets too' : '') + (twoTone ? ' · two-tone' : '');
      }
    } else if (state.paintKind === 'interior') {
      var rooms = readRooms();
      var ri = computePaintInterior(c, rooms, el.scope.value);
      el.m1.textContent = ri.floorSqft > 0 ? '≈ ' + ri.floorSqft.toLocaleString('en-US') + ' sq ft' : '—';
      el.m2.textContent = rooms.length ? rooms.reduce(function (a, x) { return a + x.count; }, 0) + ' rooms' : '—';
      el.msrc.textContent = 'Floor area across the rooms you counted.';
      if (ri.floorSqft <= 0) {
        el.range.textContent = 'Add a room to see your ballpark';
        el.basis.textContent = 'Pick how many rooms, how big they run, and whether it is walls only or walls, ceiling, and trim too.';
        el.card.classList.remove('ready');
      } else {
        el.range.textContent = money(ri.low) + ' – ' + money(ri.high);
        el.basis.textContent = 'About ' + ri.floorSqft.toLocaleString('en-US') + ' sq ft of floor area across ' +
          rooms.map(function (x) { return x.count + ' ' + x.type + ' (' + x.size + ')'; }).join(', ') +
          ' — at the 2026 central-Indiana market range of $2.00–$4.50 per sq ft of floor area, adjusted for the scope you picked.';
        el.card.classList.add('ready');
        state.summary = 'Interior paint ballpark ' + money(ri.low) + '–' + money(ri.high) + ' · ~' + ri.floorSqft + ' sq ft floor area · scope: ' + el.scope.value;
      }
    } else {
      var sqft = parseInt(el.homeSqft.value, 10) || 0;
      var re = computePaintExterior(c, sqft, el.stories.value, el.siding.value);
      el.m1.textContent = sqft > 0 ? sqft.toLocaleString('en-US') + ' sq ft' : '—';
      el.m2.textContent = sqft > 0 ? el.stories.value + ' · ' + el.siding.value : '—';
      el.msrc.textContent = 'Home floor area, from a listing or tax record.';
      if (sqft <= 0) {
        el.range.textContent = 'Enter your home size to see your ballpark';
        el.basis.textContent = 'Use your home’s floor area (from a listing or tax record), how many stories, and what the outside is made of.';
        el.card.classList.remove('ready');
      } else {
        el.range.textContent = money(re.low) + ' – ' + money(re.high);
        el.basis.textContent = 'A ' + sqft.toLocaleString('en-US') + ' sq ft home at the 2026 central-Indiana market range of $1.50–$4.00 per sq ft of floor area, adjusted for stories and siding.';
        el.card.classList.add('ready');
        state.summary = 'Exterior paint ballpark ' + money(re.low) + '–' + money(re.high) + ' · ' + sqft + ' sq ft home · ' + el.stories.value + ' · ' + el.siding.value;
      }
    }
    if (state.summary) { el.attach.hidden = false; el.attach.textContent = 'Attached to your request: ' + state.summary; el.ballpark.value = state.summary; }
    else { el.attach.hidden = true; el.ballpark.value = ''; }
  }

  el.modeBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      state.mode = b.getAttribute('data-mode');
      el.modeBtns.forEach(function (x) { x.classList.toggle('on', x === b); });
      el.panelPaint.style.display = state.mode === 'paint' ? '' : 'none';
      el.panelCabinet.style.display = state.mode === 'cabinet' ? '' : 'none';
      render();
    });
  });
  el.segBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      state.paintKind = b.getAttribute('data-kind');
      el.segBtns.forEach(function (x) { x.classList.toggle('on', x === b); });
      el.subInterior.style.display = state.paintKind === 'interior' ? '' : 'none';
      el.subExterior.style.display = state.paintKind === 'exterior' ? '' : 'none';
      render();
    });
  });
  [['cab-doors', 'doors'], ['cab-drawers', 'drawers']].forEach(function (pair) {
    var minus = $(pair[0] + '-minus'), plus = $(pair[0] + '-plus'), key = pair[1];
    minus.addEventListener('click', function () { state[key] = Math.max(0, state[key] - 1); render(); });
    plus.addEventListener('click', function () { state[key] = Math.min(80, state[key] + 1); render(); });
  });
  [el.cabInside, el.cabTwoTone, el.scope, el.stories, el.siding, el.homeSqft].forEach(function (node) {
    if (node) { node.addEventListener('input', render); node.addEventListener('change', render); }
  });
  el.roomInputs.forEach(function (r) {
    [r.count, r.size].forEach(function (node) { node.addEventListener('input', render); node.addEventListener('change', render); });
  });

  // photo upload thumbs
  var photos = [], maxP = c.maxPhotos || 5;
  var dz = $('dropzone'), fi = $('photos');
  function showThumbs() {
    var t = $('thumbs'); t.innerHTML = '';
    photos.forEach(function (p, i) {
      var d = document.createElement('div'); d.className = 'thumb';
      d.innerHTML = '<img alt=""><button type="button" class="thumb-remove" aria-label="Remove photo">&times;</button>';
      d.querySelector('img').src = p.url;
      d.querySelector('button').addEventListener('click', function () { URL.revokeObjectURL(p.url); photos.splice(i, 1); showThumbs(); });
      t.appendChild(d);
    });
    $('photo-count').textContent = photos.length + ' of ' + maxP + ' photos added';
  }
  if (dz && fi) {
    dz.addEventListener('click', function () { fi.click(); });
    fi.addEventListener('change', function () {
      Array.prototype.slice.call(fi.files).forEach(function (f) {
        if (photos.length < maxP && f.type.indexOf('image/') === 0) photos.push({ url: URL.createObjectURL(f) });
      });
      fi.value = ''; showThumbs();
    });
  }
  // quick-note chips
  document.querySelectorAll('.cond-chip').forEach(function (ch) {
    ch.addEventListener('click', function () {
      var on = ch.getAttribute('aria-pressed') === 'true';
      ch.setAttribute('aria-pressed', on ? 'false' : 'true');
    });
  });
  // submit -> thanks
  var form = $('estimate-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var notes = [];
    document.querySelectorAll('.cond-chip[aria-pressed="true"]').forEach(function (ch) { notes.push(ch.getAttribute('data-chip')); });
    if (notes.length) {
      el.attach.hidden = false;
      el.attach.textContent = (state.summary ? 'Attached to your request: ' + state.summary + ' · ' : '') + 'Quick notes: ' + notes.join(', ');
    }
    var s = form.querySelector('.form-success'); if (s) { s.classList.add('show'); s.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });

  render();
})();
