/* Brush Brothers Painting — paint-area estimator.
   Ballparks use 2026 central-Indiana MARKET ranges, stated on the page.
   They are NOT Brush Brothers pricing — the company publishes no prices;
   the exact quote is free, after the rooms/home are seen. */
(function () {
  'use strict';

  function cfg() {
    var el = document.getElementById('quote-config');
    return el ? JSON.parse(el.textContent) : null;
  }

  // Interior: floor-area equivalent (sq ft) x market rate per sq ft x scope multiplier
  function computeInterior(c, rooms, scopeKey) {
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

  // Exterior: home floor area (sq ft) x market rate per sq ft x stories multiplier x siding multiplier
  function computeExterior(c, homeSqft, storiesKey, sidingKey) {
    var st = c.stories.filter(function (x) { return x.key === storiesKey; })[0] || c.stories[0];
    var sd = c.sidings.filter(function (x) { return x.key === sidingKey; })[0] || c.sidings[0];
    return {
      homeSqft: homeSqft,
      low: Math.round(homeSqft * c.exteriorLow * st.mult * sd.mult / 10) * 10,
      high: Math.round(homeSqft * c.exteriorHigh * st.mult * sd.mult / 10) * 10
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { computeInterior: computeInterior, computeExterior: computeExterior };
    return;
  }

  var c = cfg();
  if (!c) return;
  var $ = function (id) { return document.getElementById(id); };
  var state = { mode: 'interior', interior: null, exterior: null, summary: '' };

  function money(n) { return '$' + n.toLocaleString('en-US'); }

  function readInterior() {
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
    if (state.mode === 'interior') {
      var rooms = readInterior();
      var r = computeInterior(c, rooms, $('scope').value);
      state.interior = r;
      if (r.floorSqft <= 0) {
        range.textContent = 'Add a room to see your ballpark';
        basis.textContent = 'Pick how many rooms, how big they run, and whether it is walls only or walls, ceiling, and trim too.';
        card.classList.remove('ready'); state.summary = '';
      } else {
        range.textContent = money(r.low) + ' – ' + money(r.high);
        basis.textContent = 'About ' + r.floorSqft.toLocaleString('en-US') + ' sq ft of floor area across ' +
          rooms.map(function (x) { return x.count + ' ' + x.type + ' (' + x.size + ')'; }).join(', ') +
          ' — at the 2026 central-Indiana market range of $2.00–$4.50 per sq ft of floor area, adjusted for the scope you picked.';
        card.classList.add('ready');
        state.summary = 'Interior ballpark ' + money(r.low) + '–' + money(r.high) + ' · ~' + r.floorSqft + ' sq ft floor area · scope: ' + $('scope').value;
      }
    } else {
      var sqft = parseInt($('home-sqft').value, 10) || 0;
      var r2 = computeExterior(c, sqft, $('stories').value, $('siding').value);
      state.exterior = r2;
      if (sqft <= 0) {
        range.textContent = 'Enter your home size to see your ballpark';
        basis.textContent = 'Use your home\u2019s floor area (from a listing or tax record), how many stories, and what the outside is made of.';
        card.classList.remove('ready'); state.summary = '';
      } else {
        range.textContent = money(r2.low) + ' – ' + money(r2.high);
        basis.textContent = 'A ' + sqft.toLocaleString('en-US') + ' sq ft home at the 2026 central-Indiana market range of $1.50–$4.00 per sq ft of floor area, adjusted for stories and siding.';
        card.classList.add('ready');
        state.summary = 'Exterior ballpark ' + money(r2.low) + '–' + money(r2.high) + ' · ' + sqft + ' sq ft home · ' + $('stories').value + ' · ' + $('siding').value;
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
      $('panel-interior').style.display = state.mode === 'interior' ? '' : 'none';
      $('panel-exterior').style.display = state.mode === 'exterior' ? '' : 'none';
      render();
    });
  });
  ['scope', 'stories', 'siding', 'home-sqft'].forEach(function (id) { var el = $(id); if (el) { el.addEventListener('input', render); el.addEventListener('change', render); } });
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
