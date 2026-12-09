/* CIVIS — tiny dependency-free SVG chart + map renderers. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  let uid = 0;

  const smooth = (pts) => {
    if (!pts.length) return '';
    let d = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const t = 0.18;
      const c1x = p1[0] + (p2[0] - p0[0]) * t;
      const c1y = p1[1] + (p2[1] - p0[1]) * t;
      const c2x = p2[0] - (p3[0] - p1[0]) * t;
      const c2y = p2[1] - (p3[1] - p1[1]) * t;
      d += ' C' + c1x.toFixed(1) + ' ' + c1y.toFixed(1) + ',' + c2x.toFixed(1) + ' ' + c2y.toFixed(1) +
        ',' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d;
  };

  const niceMax = (v) => {
    if (v <= 0) return 10;
    const pow = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / pow;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10;
    return step * pow;
  };

  function area(el, opts) {
    if (!el) return;
    const W = 720, H = opts.height || 250;
    const pad = { l: 36, r: 12, t: 16, b: 28 };
    const series = opts.series;
    const n = opts.labels.length;
    let max = 0;
    series.forEach((s) => s.values.forEach((v) => { if (v > max) max = v; }));
    max = niceMax(max * 1.12) || 10;
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    const x = (i) => pad.l + (n <= 1 ? 0 : (i / (n - 1)) * iw);
    const y = (v) => pad.t + ih - (v / max) * ih;
    const gid = 'g' + ++uid;
    const gridVals = [0, 0.25, 0.5, 0.75, 1].map((k) => Math.round(max * k));
    let grid = '';
    gridVals.forEach((v, i) => {
      const yy = y(v);
      grid += '<line x1="' + pad.l + '" y1="' + yy + '" x2="' + (W - pad.r) + '" y2="' + yy +
        '" stroke="rgba(255,255,255,' + (i === 0 ? 0.12 : 0.055) + ')" stroke-dasharray="' + (i === 0 ? '0' : '3 5') + '"/>';
      grid += '<text x="' + (pad.l - 7) + '" y="' + (yy + 3.5) + '" text-anchor="end" font-size="9" fill="#6f8a9c">' + v + '</text>';
    });

    let ticks = '';
    const every = Math.max(1, Math.ceil(n / 6));
    opts.labels.forEach((l, i) => {
      if (i % every !== 0 && i !== n - 1) return;
      ticks += '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle') +
        '" font-size="9" fill="#6f8a9c">' + l + '</text>';
    });

    let defs = '';
    let paths = '';
    series.forEach((s, si) => {
      const pts = s.values.map((v, i) => [x(i), y(v)]);
      const line = smooth(pts);
      if (si === 0) {
        defs += '<linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="' + s.color + '" stop-opacity="0.38"/>' +
          '<stop offset="100%" stop-color="' + s.color + '" stop-opacity="0"/></linearGradient>';
        paths += '<path d="' + line + ' L' + pts[pts.length - 1][0] + ' ' + (pad.t + ih) + ' L' + pts[0][0] + ' ' + (pad.t + ih) +
          ' Z" fill="url(#' + gid + ')"/>';
      }
      paths += '<path d="' + line + '" fill="none" stroke="' + s.color + '" stroke-width="' + (si === 0 ? 2.4 : 1.8) + '"' +
        (s.dash ? ' stroke-dasharray="5 4"' : '') + ' stroke-linecap="round" stroke-linejoin="round" ' +
        (s.soft ? 'opacity="0.55"' : '') + '/>';
      const last = pts[pts.length - 1];
      paths += '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="3.4" fill="' + s.color + '" stroke="#0b1a24" stroke-width="2"/>';
    });

    let hits = '';
    opts.labels.forEach((l, i) => {
      const px = x(i);
      hits += '<g class="pt"><rect x="' + (px - 5) + '" y="' + pad.t + '" width="10" height="' + ih + '" fill="transparent"/>';
      hits += '<title>' + l + ': ' + series.map((s) => s.name + ' ' + s.values[i]).join(' · ') + '</title></g>';
    });

    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' +
      (opts.title || 'Trend chart') + '"><defs>' + defs + '</defs>' + grid + paths + ticks + hits + '</svg>';
    const svg = el.firstChild;
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  }

  function sparkline(el, values, color) {
    if (!el) return;
    const W = 120, H = 52;
    const max = Math.max.apply(null, values), min = Math.min.apply(null, values);
    const span = max - min || 1;
    const pts = values.map((v, i) => [i / (values.length - 1) * W, H - ((v - min) / span) * (H - 8) - 4]);
    const d = smooth(pts);
    const gid = 's' + ++uid;
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity="0.35"/><stop offset="100%" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + d + ' L' + W + ' ' + H + ' L0 ' + H + ' Z" fill="url(#' + gid + ')"/>' +
      '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.8"/></svg>';
    el.firstChild.setAttribute('preserveAspectRatio', 'none');
  }

  function donut(el, entries, centerValue, centerLabel) {
    if (!el) return;
    const total = entries.reduce((a, e) => a + e.value, 0) || 1;
    const R = 52, C = 2 * Math.PI * R;
    let off = 0, segs = '';
    entries.forEach((e) => {
      const len = (e.value / total) * C;
      segs += '<circle cx="80" cy="80" r="' + R + '" fill="none" stroke="' + e.color + '" stroke-width="17" ' +
        'stroke-dasharray="' + (len - 2.5) + ' ' + (C - len + 2.5) + '" stroke-dashoffset="' + (-off) + '" ' +
        'stroke-linecap="round" transform="rotate(-90 80 80)"><title>' + e.label + ': ' + e.value + '</title></circle>';
      off += len;
    });
    el.innerHTML = '<svg viewBox="0 0 160 160" role="img" aria-label="Resolved by category">' +
      '<circle cx="80" cy="80" r="' + R + '" fill="none" stroke="rgba(255,255,255,.07)" stroke-width="17"/>' + segs +
      '<text x="80" y="77" text-anchor="middle" font-size="22" font-weight="800" fill="#fff" font-family="Sora,sans-serif">' + centerValue + '</text>' +
      '<text x="80" y="95" text-anchor="middle" font-size="8.5" fill="#7d95a6" letter-spacing="1.2">' + centerLabel + '</text></svg>';
  }

  function hbars(el, entries) {
    if (!el) return;
    const max = Math.max.apply(null, entries.map((e) => e.value)) || 1;
    el.innerHTML = entries.map((e) =>
      '<div class="hb-row" style="display:grid;grid-template-columns:86px 1fr 34px;align-items:center;gap:10px;margin-bottom:11px">' +
      '<span style="font-size:11px;color:#9db2c1">' + e.label + '</span>' +
      '<div class="meter" style="height:7px"><i style="width:' + Math.round(e.value / max * 100) + '%;background:' + e.color + '"></i></div>' +
      '<b style="font-size:11.5px;color:#e7eef3;text-align:right;font-weight:700">' + e.value + '</b></div>'
    ).join('');
  }

  function heat(el) {
    if (!el) return;
    const vals = [];
    for (let i = 0; i < 30; i++) {
      vals.push(Math.round(24 + Math.abs(Math.sin(i * 0.7)) * 46 + (i % 7 === 0 ? -12 : 0)));
    }
    const max = Math.max.apply(null, vals);
    el.innerHTML = vals.map((v, i) =>
      '<i title="Day ' + (i + 1) + ': ' + v + ' resolved" style="opacity:' + (0.14 + 0.86 * v / max) + '"></i>'
    ).join('');
    return vals;
  }

  /* ---------------- stylised city map ---------------- */
  function mapSVG(svg, opts) {
    if (!svg) return;
    const compact = !!opts.compact;
    const pins = opts.pins || [];
    const active = opts.active;
    let blocks = '';
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 46; i++) {
      const w = 26 + rnd() * 52, h = 20 + rnd() * 40;
      const bx = 60 + rnd() * 860, by = 40 + rnd() * 540;
      blocks += '<rect x="' + bx.toFixed(0) + '" y="' + by.toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) +
        '" rx="4" fill="#0f2530" stroke="#16323f" stroke-width="1" opacity="0.9"/>';
    }
    let pinMarkup = '';
    pins.forEach((p) => {
      const col = !p.open ? '#22c55e' : p.hi ? '#ef4444' : '#f59e0b';
      const r = active === p.id ? 15 : 11;
      pinMarkup += '<g class="pin-g ' + (active && active !== p.id ? 'faded' : '') + '" data-pin="' + p.id + '" transform="translate(' + p.x + ' ' + p.y + ')" role="button" tabindex="0" aria-label="' + p.name + ', ' + p.open + ' open reports">' +
        (p.open ? '<circle class="ring" r="10" fill="' + col + '" opacity="0.55"/>' : '') +
        '<circle class="pin-core" r="' + r + '" fill="' + col + '" stroke="rgba(255,255,255,.9)" stroke-width="' + (active === p.id ? 3.5 : 2) + '"/>' +
        '<text y="3.5" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">' + (p.open || '✓') + '</text>';
      if (!compact) {
        pinMarkup += '<text y="' + (r + 14) + '" text-anchor="middle" font-size="10" fill="#cfe3ea" font-weight="600">' + p.area + '</text>';
      }
      pinMarkup += '</g>';
    });

    svg.setAttribute('viewBox', '0 0 1000 640');
    svg.innerHTML =
      '<defs>' +
      '<pattern id="mg' + (compact ? 'c' : 'b') + '" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" fill="none" stroke="rgba(45,212,191,.055)" stroke-width="1"/></pattern>' +
      '<radialGradient id="glow' + (compact ? 'c' : 'b') + '" cx="50%" cy="45%" r="70%"><stop offset="0%" stop-color="#0e3540" stop-opacity=".55"/><stop offset="100%" stop-color="#0a1b25" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect width="1000" height="640" fill="#0a1b25"/>' +
      '<rect width="1000" height="640" fill="url(#mg' + (compact ? 'c' : 'b') + ')"/>' +
      '<rect width="1000" height="640" fill="url(#glow' + (compact ? 'c' : 'b') + ')"/>' +
      blocks +
      /* river */
      '<path d="M-20 470 C 220 430, 300 520, 520 470 S 820 360, 1030 410" stroke="#0d3341" stroke-width="54" fill="none" opacity=".85"/>' +
      '<path d="M-20 470 C 220 430, 300 520, 520 470 S 820 360, 1030 410" stroke="#12414f" stroke-width="2" fill="none" opacity=".6"/>' +
      /* ring road + avenues */
      '<path d="M120 90 C 420 30, 760 90, 900 300 C 980 440, 780 600, 430 590 C 180 580, 40 380, 120 90" stroke="#1a3a47" stroke-width="10" fill="none" opacity=".9"/>' +
      '<path d="M60 250 L 940 300" stroke="#1a3a47" stroke-width="7" opacity=".9"/>' +
      '<path d="M300 30 L 470 620" stroke="#1a3a47" stroke-width="6" opacity=".8"/>' +
      '<path d="M700 20 L 640 620" stroke="#1a3a47" stroke-width="5" opacity=".7"/>' +
      '<path d="M60 250 L 940 300" stroke="#24535f" stroke-width="1.5" stroke-dasharray="10 14" opacity=".8"/>' +
      pinMarkup;

    if (opts.onPin) {
      svg.querySelectorAll('[data-pin]').forEach((g) => {
        g.addEventListener('click', () => opts.onPin(g.getAttribute('data-pin')));
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') opts.onPin(g.getAttribute('data-pin')); });
      });
    }
  }

  window.CV = { area: area, sparkline: sparkline, donut: donut, hbars: hbars, heat: heat, mapSVG: mapSVG, smooth: smooth };
})();
