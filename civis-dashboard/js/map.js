/* ============================================================
   CIVIS — real map (Leaflet + OpenStreetMap tiles)
   ============================================================ */
(function () {
  function hz(h) { return window.CIVIS.HAZARDS[h]; }

  function makeIcon(color, selected) {
    const size = selected ? 16 : 12;
    const ring = selected ? 'box-shadow:0 0 0 4px rgba(255,255,255,.7),0 0 0 7px ' + color + '55;' : '';
    return L.divIcon({
      className: 'civis-pin',
      html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;${ring}"></span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });
  }

  function ensureMap(el, compact) {
    if (el._leaflet_map) return el._leaflet_map;
    const map = L.map(el, {
      zoomControl: !compact,
      attributionControl: !compact,
      scrollWheelZoom: !compact,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: compact ? '' : '&copy; OpenStreetMap contributors',
    }).addTo(map);
    el._leaflet_markers = L.layerGroup().addTo(map);
    el._leaflet_map = map;
    // invalidate size after layout
    setTimeout(() => map.invalidateSize(), 120);
    return map;
  }

  function render(el, opts) {
    if (!el || typeof L === 'undefined') return;
    const reports = opts.reports || [];
    const compact = !!opts.compact;
    const map = ensureMap(el, compact);
    const layer = el._leaflet_markers;
    layer.clearLayers();

    reports.forEach((r) => {
      const h = hz(r.hazard);
      const m = L.marker([r.lat, r.lon], { icon: makeIcon(h.color, r.id === opts.selectedId) });
      m.on('click', () => { if (opts.onSelect) opts.onSelect(r.id); });
      m.bindPopup(`<b>${h.label}</b><br>${r.street}<br><small>${r.area}</small><br>${r.status}`);
      layer.addLayer(m);
      if (r.id === opts.selectedId) {
        setTimeout(() => m.openPopup(), 150);
      }
    });

    if (reports.length) {
      const bounds = L.latLngBounds(reports.map((r) => [r.lat, r.lon]));
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: compact ? 15 : 16 });
    } else {
      map.setView([31.45, 73.13], 13);
    }
    setTimeout(() => map.invalidateSize(), 200);
  }

  window.CityMap = { render };
})();
