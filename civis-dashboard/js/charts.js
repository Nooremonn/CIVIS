/* ============================================================
   CIVIS — tiny SVG chart engine (no dependencies)
   ============================================================ */
(function () {
  const tip = () => document.getElementById('chartTip');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function showTip(html, x, y) {
    const t = tip();
    t.innerHTML = html;
    t.style.left = x + 'px';
    t.style.top = y + 'px';
    t.style.opacity = '1';
  }
  function hideTip() { tip().style.opacity = '0'; }

  function niceMax(v) {
    if (v <= 5) return 5;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
    return step * p;
  }

  /* ---------- smooth line path ---------- */
  function linePath(pts) {
    if (!pts.length) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const cx = (x0 + x1) / 2;
      d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
    }
    return d;
  }

  /* ============================================================
     Area / line chart
     ============================================================ */
  function area(el, cfg) {
    if (!el) return;
    const labels = cfg.labels || [];
    const series = cfg.series || [];
    const W = Math.max(el.clientWidth || 600, 320);
    const H = Math.max(el.clientHeight || 208, 140);
    const padL = 34, padR = 10, padT = 12, padB = 24;
    const iw = W - padL - padR;
    const ih = H - padT - padB;
    const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
    const xAt = (i) => padL + (labels.length > 1 ? (i / (labels.length - 1)) * iw : iw / 2);
    const yAt = (v) => padT + ih - (v / max) * ih;

    let g = '';
    for (let i = 0; i <= 3; i++) {
      const y = padT + (ih / 3) * i;
      const v = Math.round(max - (max / 3) * i);
      g += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#eef3f4" stroke-width="1"/>`;
      g += `<text x="${padL - 8}" y="${y + 3.5}" text-anchor="end" font-size="9.5" fill="#93a8b3">${v}</text>`;
    }
    const tickEvery = Math.ceil(labels.length / 6);
    labels.forEach((l, i) => {
      if (i % tickEvery !== 0 && i !== labels.length - 1) return;
      g += `<text x="${xAt(i)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#93a8b3">${esc(l)}</text>`;
    });

    series.forEach((s, si) => {
      const pts = s.values.map((v, i) => [xAt(i), yAt(v)]);
      const path = linePath(pts);
      const id = 'grad' + Math.random().toString(36).slice(2, 7);
      if (s.fill !== false) {
        g += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${s.color}" stop-opacity=".22"/>
          <stop offset="100%" stop-color="${s.color}" stop-opacity="0"/>
        </linearGradient></defs>`;
        g += `<path d="${path} L${xAt(labels.length - 1)},${padT + ih} L${xAt(0)},${padT + ih} Z" fill="url(#${id})"/>`;
      }
      g += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linecap="round"
        ${s.dash ? 'stroke-dasharray="5 4"' : ''} />`;
      if (si === 0) {
        s.values.forEach((v, i) => {
          g += `<circle cx="${xAt(i)}" cy="${yAt(v)}" r="2.6" fill="#fff" stroke="${s.color}" stroke-width="1.8" opacity="0"/>`;
        });
      }
    });

    // hover columns
    let hits = '';
    const step = iw / Math.max(labels.length - 1, 1);
    labels.forEach((l, i) => {
      hits += `<rect x="${xAt(i) - step / 2}" y="${padT}" width="${Math.max(step, 6)}" height="${ih}" fill="transparent" data-i="${i}" style="cursor:crosshair"/>`;
    });

    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${g}${hits}
      <g class="hover-g" style="opacity:0">
        <line class="hv-line" y1="${padT}" y2="${padT + ih}" stroke="#17798c" stroke-width="1" stroke-dasharray="3 3"/>
        ${series.map((s) => `<circle class="hv-dot" r="3.6" fill="#fff" stroke="${s.color}" stroke-width="2"/>`).join('')}
      </g></svg>`;

    const svg = el.querySelector('svg');
    const hg = svg.querySelector('.hover-g');
    const hline = svg.querySelector('.hv-line');
    const dots = svg.querySelectorAll('.hv-dot');
    svg.querySelectorAll('rect[data-i]').forEach((r) => {
      r.addEventListener('mousemove', (e) => {
        const i = +r.dataset.i;
        const px = xAt(i);
        hg.style.opacity = '1';
        hline.setAttribute('x1', px);
        hline.setAttribute('x2', px);
        series.forEach((s, si) => {
          dots[si].setAttribute('cx', px);
          dots[si].setAttribute('cy', yAt(s.values[i] || 0));
        });
        const rows = series.map((s) => `${esc(s.name)}: <b>${s.values[i]}</b>`).join('<br>');
        showTip(`${esc(labels[i])}<br>${rows}`, e.clientX, e.clientY);
      });
      r.addEventListener('mouseleave', () => { hg.style.opacity = '0'; hideTip(); });
    });
  }

  /* ============================================================
     Donut
     ============================================================ */
  function donut(el, cfg) {
    if (!el) return;
    const segs = cfg.segments || [];
    const total = segs.reduce((a, s) => a + s.value, 0) || 1;
    const R = 62, C = 2 * Math.PI * R, gap = 2.5;
    let off = 0;
    let arcs = '';
    segs.forEach((s) => {
      const len = (s.value / total) * C;
      arcs += `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${s.color}" stroke-width="18"
        stroke-dasharray="${Math.max(len - gap, 0.5)} ${C}" stroke-dashoffset="${-off}"
        stroke-linecap="round" transform="rotate(-90 100 100)"/>`;
      off += len;
    });
    const center = cfg.center || [];
    el.innerHTML = `<svg viewBox="0 0 200 200">
      <circle cx="100" cy="100" r="${R}" fill="none" stroke="#f1f6f7" stroke-width="18"/>
      ${arcs}
      <text x="100" y="${center[1] ? 94 : 100}" text-anchor="middle" font-family="Sora, sans-serif" font-size="30" font-weight="700" fill="#0f2938">${esc(center[0] || '')}</text>
      <text x="100" y="${center[1] ? 114 : 120}" text-anchor="middle" font-family="Plus Jakarta Sans, sans-serif" font-size="10.5" fill="#6c8492">${esc(center[1] || '')}</text>
    </svg>`;
  }

  /* ============================================================
     Sparkline
     ============================================================ */
  function spark(values, color) {
    const W = 86, H = 30, pad = 3;
    const max = Math.max(...values), min = Math.min(...values);
    const span = max - min || 1;
    const pts = values.map((v, i) => [
      pad + (i / (values.length - 1)) * (W - pad * 2),
      H - pad - ((v - min) / span) * (H - pad * 2),
    ]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const last = pts[pts.length - 1];
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <path d="${d} L${last[0]},${H} L${pad},${H} Z" fill="${color}" opacity=".12"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="2.4" fill="${color}"/>
    </svg>`;
  }

  /* ============================================================
     Weekday bars
     ============================================================ */
  function weekBars(el, values, labels) {
    if (!el) return;
    const max = Math.max(...values) || 1;
    el.innerHTML = values.map((v, i) => `
      <div class="wb" title="${esc(labels[i])}: ${v} reports">
        <span class="wval">${v}</span>
        <div class="wbar" style="height:${Math.max((v / max) * 100, 4)}%"></div>
        <span class="wlab">${esc(labels[i])}</span>
      </div>`).join('');
  }

  /* ============================================================
     Heatmap 7 x 24
     ============================================================ */
  function heat(el, grid, days) {
    if (!el) return;
    const max = Math.max(1, ...grid.flat());
    let html = '<span></span>';
    for (let h = 0; h < 24; h++) {
      html += `<span class="heat-l" style="text-align:center">${h % 4 === 0 ? h : ''}</span>`;
    }
    grid.forEach((row, d) => {
      html += `<span class="heat-l">${esc(days[d])}</span>`;
      row.forEach((v) => {
        const lvl = v === 0 ? 0 : Math.min(5, 1 + Math.floor((v / max) * 4.99));
        html += `<span class="heat-c" data-v="${lvl}" title="${v} reports"></span>`;
      });
    });
    el.innerHTML = html;
  }

  window.Charts = { area, donut, spark, weekBars, heat, hideTip };
})();
