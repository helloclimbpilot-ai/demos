/* Pools by Cory — pool project ballpark estimator.
   Vinyl liner sizes use Pools by Cory's OWN published starting prices (poolsbycory.com vinyl liner page).
   Fiberglass ranges and feature adders are Central Indiana MARKET-RANGE ballparks — not Pools by Cory pricing.
   The same CONFIG is printed on the estimate page ("How this ballpark works") and unit-tested in Node. */
var EST_CONFIG = {
  vinyl: { /* published starting prices, USD, by pool size (their site) */
    label: 'Vinyl liner',
    sizes: {
      '12x20': { dims: '12 × 20 ft', start: 57500 },
      '12x24': { dims: '12 × 24 ft', start: 59500 },
      '14x28': { dims: '14 × 28 ft', start: 63500 },
      '16x32': { dims: '16 × 32 ft', start: 67500 },
      '18x36': { dims: '18 × 36 ft', start: 71500 },
      '20x40': { dims: '20 × 40 ft', start: 75500 },
      '20x50': { dims: '20 × 50 ft', start: 79500 }
    },
    spread: 0.15 /* high end = start + 15% for site/finish variation before features */
  },
  fiberglass: { /* market-range ballparks by shell length — NOT Pools by Cory pricing */
    label: 'Fiberglass (Aviva)',
    sizes: {
      'to24':  { dims: 'Up to 24 ft', low: 62000, high: 78000 },
      's2530': { dims: '25 – 30 ft', low: 72000, high: 92000 },
      's3136': { dims: '31 – 36 ft', low: 84000, high: 108000 },
      's3740': { dims: '37 – 40 ft', low: 95000, high: 125000 }
    }
  },
  features: { /* market-range adders, USD */
    spa:      { name: 'Spillover spa',        low: 12000, high: 18000 },
    ledge:    { name: 'Tanning ledge / sun shelf', low: 3500, high: 6500 },
    water:    { name: 'Water feature (waterfall / scupper)', low: 2500, high: 5500 },
    cover:    { name: 'Automatic safety cover', low: 9000, high: 14000 },
    salt:     { name: 'Saltwater system',     low: 1800, high: 2800 },
    heater:   { name: 'Pool heater',          low: 3500, high: 5500 },
    lights:   { name: 'LED lighting package', low: 1200, high: 2400 },
    deck:     { name: 'Extended concrete decking / patio', low: 4000, high: 9000 }
  }
};

function estCompute(type, sizeKey, featureKeys) {
  var low, high, baseNote;
  if (type === 'vinyl') {
    var s = EST_CONFIG.vinyl.sizes[sizeKey];
    low = s.start;
    high = Math.round(s.start * (1 + EST_CONFIG.vinyl.spread));
    baseNote = 'published-start';
  } else {
    var f = EST_CONFIG.fiberglass.sizes[sizeKey];
    low = f.low; high = f.high;
    baseNote = 'market-range';
  }
  (featureKeys || []).forEach(function (k) {
    var ft = EST_CONFIG.features[k];
    if (ft) { low += ft.low; high += ft.high; }
  });
  return { low: low, high: high, base: baseNote };
}

function estMoney(n) { return '$' + n.toLocaleString('en-US'); }

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EST_CONFIG: EST_CONFIG, estCompute: estCompute, estMoney: estMoney };
}

/* --- page wiring --- */
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', function () {
    var typeSel = document.getElementById('pool-type');
    var sizeSel = document.getElementById('pool-size');
    var out = document.getElementById('est-out');
    if (!typeSel || !sizeSel || !out) return;
    var rangeEl = document.getElementById('est-range');
    var basisEl = document.getElementById('est-basis');
    var sizeLabel = document.getElementById('est-size-label');

    function fillSizes() {
      var sizes = EST_CONFIG[typeSel.value].sizes;
      sizeSel.innerHTML = '';
      Object.keys(sizes).forEach(function (k) {
        var o = document.createElement('option');
        o.value = k; o.textContent = sizes[k].dims;
        sizeSel.appendChild(o);
      });
      sizeLabel.textContent = typeSel.value === 'vinyl' ? 'Pool size' : 'Shell length';
    }
    function run() {
      var feats = [];
      document.querySelectorAll('input[name="feat"]:checked').forEach(function (c) { feats.push(c.value); });
      var r = estCompute(typeSel.value, sizeSel.value, feats);
      rangeEl.textContent = estMoney(r.low) + ' – ' + estMoney(r.high);
      basisEl.textContent = r.base === 'published-start'
        ? 'Starts from Pools by Cory\u2019s published starting price for this size, plus market-range allowances for the features you picked. Your design consultation sets the real number.'
        : 'A Central Indiana market-range ballpark for this shell size, plus market-range allowances for the features you picked. Pools by Cory doesn\u2019t publish fiberglass pricing \u2014 your design consultation sets the real number.';
      out.classList.add('show');
    }
    typeSel.addEventListener('change', function () { fillSizes(); run(); });
    sizeSel.addEventListener('change', run);
    document.querySelectorAll('input[name="feat"]').forEach(function (c) { c.addEventListener('change', run); });
    var btn = document.getElementById('est-btn');
    if (btn) btn.addEventListener('click', function (e) { e.preventDefault(); run(); out.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
    fillSizes(); run();
  });
}
