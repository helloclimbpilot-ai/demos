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

  function money(n) { return '$' + n.toLocaleString('en-US'); }

  function readRooms() {
    var rooms = [];
    c.roomTypes.forEach(function (t) {
      var count = parseInt($('rc-' + t.key).value, 10) || 0;
      var size = $('rs-' + t.key).value;
      if (count > 0) rooms.push({ type: t.key, count: count, size: size });
    });
    return rooms;
  }

  function render() {
    var card = $('quote-card'), range = $('quote-range'), basis = $('quote-basis');
    var m1 = $('m-primary'), m2 = $('m-secondary'), msrc = $('m-source');
    state.summary = '';
    if (state.mode === 'cabinet') {
      var r = computeCabinet(c, state.doors, state.drawers, { inside: $('cab-inside').checked, twoTone: $('cab-twotone').checked });
      $('cab-doors-q').textContent = state.doors;
      $('cab-drawers-q').textContent = state.drawers;
      m1.textContent = r.pieces > 0 ? r.pieces + ' pieces' : '—';
      m2.textContent = r.pieces > 0 ? state.doors + ' doors · ' + state.drawers + ' drawers' : '—';
      msrc.textContent = 'Count every door and drawer front — uppers, lowers, and the island.';
      if (r.pieces <= 0) {
        range.textContent = 'Count your doors & drawer fronts';
        basis.textContent = 'Tap the + buttons for every cabinet door and every drawer front in the kitchen. The ballpark builds itself as you count.';
        card.classList.remove('ready');
      } else {
        range.textContent = money(r.low) + ' – ' + money(r.high);
        basis.textContent = r.pieces + ' pieces (' + state.doors + ' doors, ' + state.drawers + ' drawer fronts) at the 2026 central-Indiana market range of $70–$120 per door and $45–$80 per drawer front' +
          (($('cab-inside').checked || $('cab-twotone').checked) ? ', adjusted for the options you picked' : '') + '.';
        card.classList.add('ready');
        state.summary = 'Cabinet ballpark ' + money(r.low) + '–' + money(r.high) + ' · ' + state.doors + ' doors + ' + state.drawers + ' drawer fronts' +
          ($('cab-inside').checked ? ' · inside of cabinets too' : '') + ($('cab-twotone').checked ? ' · two-tone' : '');
      }
    } else if (state.paintKind === 'interior') {
      var rooms = readRooms();
      var ri = computePaintInterior(c, rooms, $('scope').value);
      m1.textContent = ri.floorSqft > 0 ? '≈ ' + ri.floorSqft.toLocaleString('en-US') + ' sq ft' : '—';
      m2.textContent = rooms.length ? rooms.reduce(function (a, x) { return a + x.count; }, 0) + ' rooms' : '—';
      msrc.textContent = 'Floor area across the rooms you counted.';
      if (ri.floorSqft <= 0) {
        range.textContent = 'Add a room to see your ballpark';
        basis.textContent = 'Pick how many rooms, how big they run, and whether it is walls only or walls, ceiling, and trim too.';
        card.classList.remove('ready');
      } else {
        range.textContent = money(ri.low) + ' – ' + money(ri.high);
        basis.textContent = 'About ' + ri.floorSqft.toLocaleString('en-US') + ' sq ft of floor area across ' +
          rooms.map(function (x) { return x.count + ' ' + x.type + ' (' + x.size + ')'; }).join(', ') +
          ' — at the 2026 central-Indiana market range of $2.00–$4.50 per sq ft of floor area, adjusted for the scope you picked.';
        card.classList.add('ready');
        state.summary = 'Interior paint ballpark ' + money(ri.low) + '–' + money(ri.high) + ' · ~' + ri.floorSqft + ' sq ft floor area · scope: ' + $('scope').value;
      }
    } else {
      var sqft = parseInt($('home-sqft').value, 10) || 0;
      var re = computePaintExterior(c, sqft, $('stories').value, $('siding').value);
      m1.textContent = sqft > 0 ? sqft.toLocaleString('en-US') + ' sq ft' : '—';
      m2.textContent = sqft > 0 ? $('stories').value + ' · ' + $('siding').value : '—';
      msrc.textContent = 'Home floor area, from a listing or tax record.';
      if (sqft <= 0) {
        range.textContent = 'Enter your home size to see your ballpark';
        basis.textContent = 'Use your home’s floor area (from a listing or tax record), how many stories, and what the outside is made of.';
        card.classList.remove('ready');
      } else {
        range.textContent = money(re.low) + ' – ' + money(re.high);
        basis.textContent = 'A ' + sqft.toLocaleString('en-US') + ' sq ft home at the 2026 central-Indiana market range of $1.50–$4.00 per sq ft of floor area, adjusted for stories and siding.';
        card.classList.add('ready');
        state.summary = 'Exterior paint ballpark ' + money(re.low) + '–' + money(re.high) + ' · ' + sqft + ' sq ft home · ' + $('stories').value + ' · ' + $('siding').value;
      }
    }
    var a = $('attach-summary');
    if (state.summary) { a.hidden = false; a.textContent = 'Attached to your request: ' + state.summary; $('ballpark_range').value = state.summary; }
    else { a.hidden = true; $('ballpark_range').value = ''; }
  }

  document.querySelectorAll('.mode-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.mode = b.getAttribute('data-mode');
      document.querySelectorAll('.mode-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('panel-paint').style.display = state.mode === 'paint' ? '' : 'none';
      $('panel-cabinet').style.display = state.mode === 'cabinet' ? '' : 'none';
      render();
    });
  });
  document.querySelectorAll('.seg-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      state.paintKind = b.getAttribute('data-kind');
      document.querySelectorAll('.seg-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('sub-interior').style.display = state.paintKind === 'interior' ? '' : 'none';
      $('sub-exterior').style.display = state.paintKind === 'exterior' ? '' : 'none';
      render();
    });
  });
  [['cab-doors', 'doors'], ['cab-drawers', 'drawers']].forEach(function (pair) {
    var minus = $(pair[0] + '-minus'), plus = $(pair[0] + '-plus'), key = pair[1];
    minus.addEventListener('click', function () { state[key] = Math.max(0, state[key] - 1); render(); });
    plus.addEventListener('click', function () { state[key] = Math.min(80, state[key] + 1); render(); });
  });
  ['cab-inside', 'cab-twotone', 'scope', 'stories', 'siding', 'home-sqft'].forEach(function (id) {
    var el = $(id); if (el) { el.addEventListener('input', render); el.addEventListener('change', render); }
  });
  c.roomTypes.forEach(function (t) {
    ['rc-' + t.key, 'rs-' + t.key].forEach(function (id) { var el = $(id); el.addEventListener('input', render); el.addEventListener('change', render); });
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
      var a = $('attach-summary'); a.hidden = false;
      a.textContent = (state.summary ? 'Attached to your request: ' + state.summary + ' · ' : '') + 'Quick notes: ' + notes.join(', ');
    }
    var s = form.querySelector('.form-success'); if (s) { s.classList.add('show'); s.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });

  render();
})();
