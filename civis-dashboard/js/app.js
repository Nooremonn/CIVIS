/* ============================================================
   CIVIS — dashboard application (live backend)
   ============================================================ */
(function () {
  const D = window.CIVIS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const S = {
    view: 'overview',
    range: 30,
    anaRange: 14,
    status: '',
    dept: '',
    q: '',
    mapStatus: '',
    mapHazard: '',
    selected: null,
    drawer: null,
    overrides: {},
    loading: false,
  };

  const TITLES = {
    overview: ['City overview', 'Live status across departments and field crews'],
    departments: ['Departments & crews', 'Workload, SLA and sub-department queues'],
    map: ['Hazard map', 'Every report pinned at its exact GPS location'],
    reports: ['Report queue', 'Route, triage and close citizen reports'],
    analytics: ['Analytics', 'Inflow, resolution and crew performance'],
    settings: ['Connection', 'Connect this dashboard to the CIVIS API'],
  };

  const DEPT_SVG = {
    roads: '<path d="M4 21L9 3M20 21L15 3M12 6v3M12 13v3"/>',
    lighting: '<path d="M12 21v-9M8 21h8M6 3h7l4 8H9z"/>',
    manhole: '<path d="M12 3s6 6.4 6 10.5A6 6 0 116 13.5C6 9.4 12 3 12 3z"/>',
  };

  /* ------------------------------ helpers ------------------------------ */
  const reports = () => D.REPORTS || [];
  const subOf = (id) => D.SUBDEPTS.find((s) => s.id === id) || D.SUBDEPTS[0];
  const deptOf = (id) => D.DEPARTMENTS.find((d) => d.id === id) || D.DEPARTMENTS[0];
  const hz = (h) => D.HAZARDS[h] || D.HAZARDS.pothole;
  const fmtDate = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const ago = (r) => {
    const h = (Date.now() - new Date(r.createdAt).getTime()) / 3600e3;
    return h < 1 ? 'just now' : h < 24 ? Math.round(h) + 'h ago' : Math.round(h / 24) + 'd ago';
  };
  const statusCls = (s) => (s === 'Pending' ? 'pending' : s === 'In Progress' ? 'progress' : 'resolved');

  function stats(list) {
    const out = { total: list.length, Pending: 0, 'In Progress': 0, Resolved: 0 };
    list.forEach((r) => { out[r.status] = (out[r.status] || 0) + 1; });
    return out;
  }

  /* ------------------------------ auth / data ------------------------------ */
  function apiBase() { return (D.apiBase || '').replace(/\/+$/, ''); }
  function token() { return D.adminToken || ''; }

  async function login() {
    const base = apiBase();
    const email = $('#adminEmail').value.trim() || D.adminEmail;
    const password = $('#adminPassword').value || 'admin123';
    const res = await fetch(base + '/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) throw new Error('Login failed (' + res.status + ')');
    const json = await res.json();
    D.adminToken = json.token;
    D.adminEmail = email;
    localStorage.setItem('civis_admin_token', json.token);
    localStorage.setItem('civis_admin_email', email);
    return json.token;
  }

  async function fetchReports() {
    const base = apiBase();
    const res = await fetch(base + '/admin/reports?limit=500', {
      headers: { Authorization: 'Bearer ' + token() },
    });
    if (res.status === 401) throw new Error('Unauthorized - check admin credentials');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    D.REPORTS = (json.reports || []).map(D.mapReport);
    D.series = D.buildSeries(30);
  }

  async function connect() {
    const base = $('#apiUrl').value.trim().replace(/\/+$/, '');
    if (base) { D.apiBase = base; localStorage.setItem('civis_api_base', base); }
    S.loading = true;
    $('#connHint').textContent = 'Connecting to ' + apiBase() + ' …';
    try {
      try { await login(); } catch (e) {
        // maybe already have a token; try fetch directly
        if (!token()) throw e;
      }
      await fetchReports();
      S.loading = false;
      $('#modePill').classList.add('live');
      $('#modePill').innerHTML = '<span class="dot"></span> Live · API';
      $('#connHint').textContent = 'Connected. ' + reports().length + ' reports loaded from ' + apiBase() + '.';
      toast('Connected', reports().length + ' reports loaded from the CIVIS API', 'ok');
      renderAll();
    } catch (err) {
      S.loading = false;
      $('#modePill').classList.remove('live');
      $('#modePill').innerHTML = '<span class="dot"></span> Offline';
      $('#connHint').textContent = 'Could not connect: ' + err.message;
      toast('Connection failed', err.message, 'warn');
    }
  }

  /* ------------------------------ navigation ------------------------------ */
  function switchView(view) {
    S.view = view;
    $$('.nav-item[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
    $$('.view').forEach((v) => v.classList.toggle('on', v.id === 'view-' + view));
    const t = TITLES[view] || ['CIVIS', ''];
    $('#pageTitle').textContent = t[0];
    $('#pageSub').textContent = t[1];
    $('#side').classList.remove('on');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (view === 'map') renderMap();
    if (view === 'reports') renderTable();
    if (view === 'analytics') renderAnalytics();
    if (view === 'departments') renderDeptGrid();
  }

  function renderAll() {
    D.series = D.buildSeries(30);
    renderKpis();
    renderTrend();
    renderStatusDonut();
    renderMiniMap();
    renderChat();
    renderDeptBars();
    renderHotList();
    renderSideDepts();
    renderDeptGrid();
    renderTable();
    if (S.view === 'map') renderMap();
    if (S.view === 'analytics') renderAnalytics();
  }

  /* ------------------------------ overview ------------------------------ */
  function renderKpis() {
    const list = reports();
    const st = stats(list);
    const series = D.buildSeries(10);
    const resRate = Math.round((st.Resolved / (st.total || 1)) * 100);

    $('#kpis').innerHTML = `
      <div class="kpi accent">
        <div class="kpi-top">
          <span class="kpi-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg></span>
          <span class="kpi-label">Total reports</span>
        </div>
        <div class="kpi-val">${st.total}<small>reports</small></div>
        <div class="kpi-foot">
          <span class="kpi-delta"><b>${st.Pending}</b> pending now</span>
          ${Charts.spark(series.reported, '#7fc2cb')}
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <span class="kpi-ico" style="background:#fbf1de;color:#cf891c"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span>
          <span class="kpi-label">Pending</span>
        </div>
        <div class="kpi-val">${st.Pending}<small>unassigned work</small></div>
        <div class="kpi-foot">
          <span class="kpi-delta bad"><b>${st.Pending}</b> awaiting dispatch</span>
          ${Charts.spark([st.Pending, st.Pending, st.Pending, st.Pending, st.Pending, st.Pending, st.Pending], '#cf891c')}
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <span class="kpi-ico" style="background:#dceef1;color:#17798c"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M14 6l4 4-8 8H6v-4z"/><path d="M3 21h8"/></svg></span>
          <span class="kpi-label">In progress</span>
        </div>
        <div class="kpi-val">${st['In Progress']}<small>crews on site</small></div>
        <div class="kpi-foot">
          <span class="kpi-delta"><b>${st['In Progress']}</b> active jobs</span>
          ${Charts.spark([st['In Progress'], st['In Progress'], st['In Progress'], st['In Progress'], st['In Progress'], st['In Progress'], st['In Progress']], '#2f9dab')}
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-top">
          <span class="kpi-ico" style="background:#e2f4ed;color:#1d9570"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M4 12.5l5 5L20 6.5"/></svg></span>
          <span class="kpi-label">Resolved</span>
        </div>
        <div class="kpi-val">${st.Resolved}<small>closed</small></div>
        <div class="kpi-foot">
          <span class="kpi-delta"><b>${resRate}%</b> resolution rate</span>
          ${Charts.spark(series.resolved.length ? series.resolved : [0], '#1d9570')}
        </div>
      </div>`;
  }

  function renderTrend() {
    const s = D.buildSeries(S.range);
    Charts.area($('#trendChart'), {
      labels: s.labels,
      series: [
        { name: 'Reported', color: '#2f9dab', values: s.reported },
        { name: 'Resolved', color: '#10384c', values: s.resolved },
      ],
    });
    const rep = s.reported.reduce((a, b) => a + b, 0);
    const res = s.resolved.reduce((a, b) => a + b, 0);
    $('#trendNote').textContent = `${rep} in · ${res} closed (last ${S.range}d)`;
  }

  function renderStatusDonut() {
    const st = stats(reports());
    const segs = [
      { label: 'Pending', value: st.Pending, color: '#cf891c' },
      { label: 'In progress', value: st['In Progress'], color: '#2f9dab' },
      { label: 'Resolved', value: st.Resolved, color: '#10384c' },
    ];
    Charts.donut($('#statusDonut'), { segments: segs, center: [String(st.total), 'total reports'] });
    $('#statusLegend').innerHTML = segs.map((s) => `
      <div class="lg-row"><i style="background:${s.color};width:9px;height:9px;border-radius:3px;display:inline-block"></i>
        ${s.label}<small>${st.total ? Math.round((s.value / st.total) * 100) : 0}%</small><b>${s.value}</b></div>`).join('');
  }

  function renderMiniMap() {
    const open = reports().filter((r) => r.status !== 'Resolved');
    CityMap.render($('#miniMap'), { reports: open, compact: true, onSelect: (id) => { S.selected = id; switchView('map'); } });
    $('#miniLegend').innerHTML = `
      <span><i class="pin manhole_hazard"></i>Open manhole</span>
      <span><i class="pin pothole"></i>Pothole</span>
      <span class="legend-note">${open.length} open pins</span>`;
  }

  function buildChat() {
    const list = reports().slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);
    D.chat = list.map((r) => {
      const sub = subOf(r.subId);
      return { sub: r.subId, text: hz(r.hazard).label + ' reported at ' + r.area + ' (' + r.status + ').', mins: Math.max(1, Math.round(r.hoursAgo * 60)) };
    });
  }

  function renderChat() {
    buildChat();
    $('#chatFeed').innerHTML = (D.chat || []).map((m) => {
      const sub = subOf(m.sub);
      const mins = m.mins < 60 ? m.mins + 'm' : Math.round(m.mins / 60) + 'h';
      return `<div class="msg">
        <span class="ava" style="background:${sub.tone}">${esc(sub.name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span>
        <div class="bubble">
          <div class="meta"><b>${esc(sub.name)}</b><span>${mins} ago</span></div>
          <p>${esc(m.text)}</p>
        </div>
      </div>`;
    }).join('') || '<p class="hint">No reports yet.</p>';
  }

  function renderDeptBars() {
    const list = reports();
    $('#deptBars').innerHTML = D.DEPARTMENTS.map((d) => {
      const rs = list.filter((r) => r.deptId === d.id);
      const st = stats(rs);
      const pct = (n) => (rs.length ? (n / rs.length) * 100 : 0);
      return `<div class="db-row">
        <div class="db-name"><i style="background:${d.color}"></i><span>${esc(d.short)}</span></div>
        <div class="db-track" title="${st.Pending} pending · ${st['In Progress']} in progress · ${st.Resolved} resolved">
          <i class="pending" style="width:${pct(st.Pending)}%"></i>
          <i class="progress" style="width:${pct(st['In Progress'])}%"></i>
          <i class="resolved" style="width:${pct(st.Resolved)}%"></i>
        </div>
        <div class="db-num"><b>${rs.length}</b><span>/${st.Pending} open</span></div>
      </div>`;
    }).join('');
  }

  function renderHotList() {
    const list = reports();
    const byZone = {};
    list.forEach((r) => {
      const key = r.lat.toFixed(2) + ', ' + r.lon.toFixed(2);
      byZone[key] = (byZone[key] || 0) + 1;
    });
    const rows = Object.entries(byZone).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const max = rows[0] ? rows[0][1] : 1;
    $('#hotList').innerHTML = rows.length ? rows.map(([zone, n], i) => {
      const open = list.filter((r) => (r.lat.toFixed(2) + ', ' + r.lon.toFixed(2)) === zone && r.status !== 'Resolved').length;
      return `<div class="hot">
        <span class="rank">${String(i + 1).padStart(2, '0')}</span>
        <span class="hn"><b>Zone ${esc(zone)}</b><small>${open} still open</small></span>
        <span class="hbar"><i style="width:${(n / max) * 100}%"></i></span>
        <span class="hv">${n}</span>
      </div>`;
    }).join('') : '<p class="hint">No reports yet.</p>';
  }

  function renderSideDepts() {
    const list = reports();
    $('#sideDepts').innerHTML = D.DEPARTMENTS.map((d) => {
      const open = list.filter((r) => r.deptId === d.id && r.status !== 'Resolved').length;
      return `<button class="side-dept" data-deptgo="${d.id}"><i style="background:${d.color}"></i><span>${esc(d.short)}</span><b>${open}</b></button>`;
    }).join('');
    $$('[data-deptgo]').forEach((b) => b.addEventListener('click', () => {
      switchView('departments');
      const card = $(`[data-deptcard="${b.dataset.deptgo}"]`);
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));
    const open = list.filter((r) => r.status === 'Pending').length;
    $('#navPending').textContent = open;
  }

  /* ------------------------------ departments ------------------------------ */
  function subStats(subId, list) {
    const rs = list.filter((r) => r.subId === subId);
    const st = stats(rs);
    const sla = rs.length ? Math.round(((st.Resolved + st['In Progress'] * 0.5) / rs.length) * 100) : 0;
    return { rs, st, sla };
  }

  function renderIntro() {
    const list = reports();
    const st = stats(list);
    const resolved = list.filter((r) => r.resolvedInH).map((r) => r.resolvedInH);
    const avg = resolved.length ? (resolved.reduce((a, b) => a + b, 0) / resolved.length).toFixed(1) : '—';
    $('#deptIntro').innerHTML = `
      <div class="stat-pill"><b>${st.Pending + st['In Progress']}</b><span>open reports</span></div>
      <div class="stat-pill"><b>${D.SUBDEPTS.length}</b><span>field crews</span></div>
      <div class="stat-pill"><b>${avg}h</b><span>avg. resolution</span></div>
      <div class="stat-pill"><b>${st.Resolved}</b><span>resolved</span></div>`;
  }

  function renderDeptGrid() {
    const list = reports();
    renderIntro();
    $('#deptGrid').innerHTML = D.DEPARTMENTS.map((d) => {
      const rs = list.filter((r) => r.deptId === d.id);
      const st = stats(rs);
      const subs = D.SUBDEPTS.filter((s) => s.dept === d.id);
      const sla = rs.length ? Math.round(((st.Resolved + st['In Progress'] * 0.6) / rs.length) * 100) : 0;
      return `<article class="dept-card" data-deptcard="${d.id}" style="--dc:${d.color}">
        <div class="dept-top">
          <div class="dept-title">
            <span class="dept-ico" style="background:${d.color}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${DEPT_SVG[d.id]}</svg>
            </span>
            <div><h3>${esc(d.name)}</h3><p>${esc(d.head)} · target ${d.slaHours}h</p></div>
            <div class="badge-sla"><b>${sla}%</b><small>SLA health</small></div>
          </div>
          <div class="dept-metrics">
            <div class="dm"><b>${st.total}</b><span>Reports</span></div>
            <div class="dm"><b style="color:#cf891c">${st.Pending}</b><span>Pending</span></div>
            <div class="dm"><b style="color:#17798c">${st['In Progress']}</b><span>Active</span></div>
            <div class="dm"><b style="color:#1d9570">${st.Resolved}</b><span>Closed</span></div>
          </div>
        </div>
        <div class="subs">
          ${subs.map((s) => {
            const ss = subStats(s.id, list);
            const total = ss.rs.length || 1;
            return `<button class="sub" data-sub="${s.id}">
              <span class="sub-l">
                <span class="sub-dot" style="background:${s.tone}1f;color:${s.tone}">${hz(s.hazards[0]).icon}</span>
                <span><b>${esc(s.name)}</b><small>${s.staff} staff · lead ${esc(s.lead)}</small></span>
              </span>
              <span class="sub-bar">
                <i style="width:${(ss.st.Pending / total) * 100}%;background:#e0b25e"></i>
                <i style="width:${(ss.st['In Progress'] / total) * 100}%;background:#2f9dab"></i>
                <i style="width:${(ss.st.Resolved / total) * 100}%;background:#10384c"></i>
              </span>
              <span class="sub-r"><b>${ss.st.total}</b>${ss.st.Pending} pending</span>
            </button>`;
          }).join('')}
        </div>
        <div class="dept-foot">
          <span>${subs.length} sub-departments</span>
          <button class="link" data-sub="${subs[0] ? subs[0].id : ''}">Open crew
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M7 17L17 7M9 7h8v8"/></svg>
          </button>
        </div>
      </article>`;
    }).join('');

    $$('#deptGrid [data-sub]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (b.dataset.sub) openCrew(b.dataset.sub);
    }));
  }

  function openCrew(subId) {
    const sub = subOf(subId);
    const d = deptOf(sub.dept);
    const list = reports();
    const ss = subStats(subId, list);
    const recent = ss.rs.slice(0, 6);
    const labels = [], values = [];
    for (let i = 13; i >= 0; i--) {
      const day = new Date(Date.now() - i * 864e5);
      labels.push(day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
      values.push(ss.rs.filter((r) => new Date(r.createdAt).toDateString() === day.toDateString()).length);
    }

    $('#modalBody').innerHTML = `
      <div class="modal-h">
        <span class="sub-dot" style="background:${sub.tone}1f;color:${sub.tone}">${hz(sub.hazards[0]).icon}</span>
        <div>
          <h3>${esc(sub.name)}</h3>
          <p>${esc(d.name)} · lead ${esc(sub.lead)} · ${esc(sub.note)}</p>
        </div>
      </div>
      <div class="modal-stats">
        <div class="dm"><b>${ss.st.total}</b><span>Total</span></div>
        <div class="dm"><b style="color:#cf891c">${ss.st.Pending}</b><span>Pending</span></div>
        <div class="dm"><b style="color:#17798c">${ss.st['In Progress']}</b><span>Active</span></div>
        <div class="dm"><b style="color:#1d9570">${ss.st.Resolved}</b><span>Resolved</span></div>
      </div>
      <div class="modal-grid">
        <div>
          <div class="sect-label" style="margin-top:0">Inflow · last 14 days</div>
          <div class="modal-chart" id="crewChart"></div>
          <div class="legend" style="margin-top:8px">
            <span><i style="background:${sub.tone};width:9px;height:9px;border-radius:3px;display:inline-block"></i>Reports received</span>
            <span class="legend-note">${sub.staff} staff · ${sub.vehicles} vehicles</span>
          </div>
          <div class="sect-label">SLA</div>
          <div class="perf">
            <div class="perf-row">
              <div><div class="perf-top"><b>Target ${sub.slaHours}h</b><span>${ss.sla}% within target</span></div>
              <div class="perf-bar"><i style="width:${ss.sla}%;background:${sub.tone}"></i></div></div>
              <span class="perf-pct" style="color:${ss.sla > 70 ? '#1d9570' : '#cf891c'}">${ss.sla}%</span>
            </div>
          </div>
        </div>
        <div>
          <div class="sect-label" style="margin-top:0">Current queue</div>
          <div class="sub-reports">
            ${recent.length ? recent.map((r) => `
              <button class="sr" data-open="${r.id}">
                <span class="sub-dot" style="background:${hz(r.hazard).soft};color:${hz(r.hazard).color};width:22px;height:22px;border-radius:7px;font-size:10px">${hz(r.hazard).icon}</span>
                <span class="sr-t"><b>${esc(r.street)}</b><small>${esc(r.area)} · ${ago(r)}</small></span>
                <span class="status ${statusCls(r.status)}">${r.status}</span>
              </button>`).join('') : '<p class="hint">No reports routed to this crew yet.</p>'}
          </div>
        </div>
      </div>`;

    $('#modalBack').classList.add('on');
    setTimeout(() => {
      Charts.area($('#crewChart'), { labels, series: [{ name: 'Received', color: sub.tone, values }] });
    }, 40);
    $$('#modalBody [data-open]').forEach((b) => b.addEventListener('click', () => {
      closeCrew();
      openReport(b.dataset.open);
    }));
  }
  function closeCrew() { $('#modalBack').classList.remove('on'); }

  /* ------------------------------ map view ------------------------------ */
  function mapReports() {
    return reports().filter((r) =>
      (!S.mapHazard || r.hazard === S.mapHazard) && (!S.mapStatus || r.status === S.mapStatus));
  }

  function renderMap() {
    const list = mapReports();
    CityMap.render($('#cityMap'), { reports: list, selectedId: S.selected, onSelect: selectPin });
    $('#mapCount').textContent = `${list.length} reports · ${list.filter((r) => r.status !== 'Resolved').length} open`;

    $('#mapList').innerHTML = list.length ? list.slice().sort((a, b) => (a.status === 'Resolved') - (b.status === 'Resolved') || new Date(b.createdAt) - new Date(a.createdAt))
      .map((r) => `<button class="map-row ${r.id === S.selected ? 'on' : ''}" data-pin="${r.id}">
        <span class="dot-h" style="background:${hz(r.hazard).color}"></span>
        <span class="mr-txt"><b>${esc(r.street)}</b><small>${esc(r.area)} · ${hz(r.hazard).label}</small></span>
        <span class="mr-ref">${r.id.slice(-6)}</span>
      </button>`).join('') : '<p class="hint">No reports match these filters.</p>';

    $$('#mapList [data-pin]').forEach((b) => b.addEventListener('click', () => selectPin(b.dataset.pin)));
    const sel = list.find((r) => r.id === S.selected);
    renderMapDetail(sel);
  }

  function selectPin(id) {
    S.selected = id;
    renderMap();
  }

  function renderMapDetail(r) {
    if (!r) {
      $('#mapDetail').innerHTML = `<div class="empty">
        <span class="empty-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 21s7-6.3 7-11a7 7 0 10-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg></span>
        <b>Pick a pin</b><p>Tap any hazard on the map to see the exact street, the photo, the crew and the timeline.</p></div>`;
      return;
    }
    const s = subOf(r.subId), d = deptOf(r.deptId), h = hz(r.hazard);
    $('#mapDetail').innerHTML = `
      <div class="detail-h">
        <span class="badge-h" style="background:${h.soft};color:${h.color}">${h.icon}</span>
        <div><h4>${esc(r.street)}</h4><small>${esc(r.area)} · ${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}</small></div>
        <span class="status ${statusCls(r.status)}" style="margin-left:auto">${r.status}</span>
      </div>
      <dl class="kv">
        <dt>Report</dt><dd>${r.id.slice(-8)} · ${esc(r.reporter)}</dd>
        <dt>Department</dt><dd>${esc(r.assignedDepartment || d.name)}</dd>
        <dt>Crew</dt><dd>${esc(s.name)}</dd>
        <dt>Priority</dt><dd class="prio ${r.priority}">${r.priority}</dd>
        <dt>Reported</dt><dd>${ago(r)} · ${fmtDate(r.createdAt)}</dd>
        <dt>AI confidence</dt><dd>${Math.round((r.confidence || 0) * 100)}%</dd>
        ${r.imageUrl ? `<dt>Photo</dt><dd><a href="${esc(r.imageUrl)}" target="_blank" rel="noopener" style="color:var(--teal-600)">Open uploaded photo</a></dd>` : ''}
      </dl>
      <div class="drawer-actions" style="margin:12px 0 0">
        <button class="btn btn-soft" data-opendetail="${r.id}">Full report</button>
        ${r.status === 'Pending' ? `<button class="btn btn-primary" data-advance="${r.id}" data-next="In Progress">Dispatch crew</button>` : ''}
        ${r.status !== 'Resolved' ? `<button class="btn btn-ghost" data-advance="${r.id}" data-next="Resolved">Mark resolved</button>` : ''}
      </div>`;
    const openBtn = $('#mapDetail [data-opendetail]');
    if (openBtn) openBtn.addEventListener('click', () => openReport(r.id));
    const adv = $('#mapDetail [data-advance]');
    if (adv) adv.addEventListener('click', () => setStatus(r.id, adv.dataset.next));
  }

  /* ------------------------------ report queue ------------------------------ */
  function renderDeptChips() {
    $('#deptChips').innerHTML = `<button class="chip ${S.dept ? '' : 'on'}" data-dchip="">All departments</button>` +
      D.DEPARTMENTS.map((d) => `<button class="chip ${S.dept === d.id ? 'on' : ''}" data-dchip="${d.id}">${esc(d.short)}</button>`).join('');
    $$('#deptChips [data-dchip]').forEach((b) => b.addEventListener('click', () => {
      S.dept = b.dataset.dchip;
      renderDeptChips();
      renderTable();
    }));
  }

  function renderTable() {
    const q = S.q.trim().toLowerCase();
    const list = reports().filter((r) =>
      (!S.status || r.status === S.status) &&
      (!S.dept || r.deptId === S.dept) &&
      (!q || [r.id, r.street, r.area, hz(r.hazard).label, r.reporter, subOf(r.subId).name, r.assignedDepartment].join(' ').toLowerCase().includes(q)));

    $('#reportTable').innerHTML = list.length ? list.map((r) => {
      const h = hz(r.hazard), s = subOf(r.subId);
      return `<tr data-open="${r.id}">
        <td><span class="t-ref">${r.id.slice(-6)}</span></td>
        <td><div class="t-haz"><span class="th-ico" style="background:${h.soft};color:${h.color}">${h.icon}</span><b>${h.label}</b></div></td>
        <td><div class="t-loc"><b>${esc(r.street)}</b><small>${esc(r.area)}</small></div></td>
        <td class="t-dept"><span>${esc(deptOf(r.deptId).short)}</span><small>${esc(s.name)}</small></td>
        <td><span class="prio ${r.priority}">${r.priority}</span></td>
        <td><span class="status ${statusCls(r.status)}">${r.status}</span></td>
        <td><span class="age">${ago(r)}</span></td>
        <td><button class="icon-btn" data-open="${r.id}" aria-label="Open report">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg></button></td>
      </tr>`;
    }).join('') : `<tr><td colspan="8"><div class="empty-state">No reports yet. Submit one from the mobile app.</div></td></tr>`;

    $('#tableFoot').innerHTML = `<span>${list.length} of ${reports().length} reports</span>
      <span>${list.filter((r) => r.status === 'Pending').length} pending · ${list.filter((r) => r.priority === 'high' && r.status !== 'Resolved').length} high priority open</span>`;

    $$('#reportTable [data-open]').forEach((el) => el.addEventListener('click', (e) => {
      e.stopPropagation();
      openReport(el.dataset.open);
    }));
  }

  /* ------------------------------ report drawer ------------------------------ */
  function openReport(id) {
    const r = reports().find((x) => x.id === id);
    if (!r) return;
    S.drawer = id;
    const h = hz(r.hazard), s = subOf(r.subId), d = deptOf(r.deptId);
    $('#drawerRef').textContent = r.id.slice(-8) + ' · ' + r.status;
    const created = new Date(r.createdAt);
    const inProg = new Date(created.getTime() + 42 * 60e3);
    const done = new Date(created.getTime() + (r.resolvedInH || 6) * 3600e3);

    $('#drawerBody').innerHTML = `
      <div class="photo" style="background:linear-gradient(150deg, ${h.color}, #0b2a3b)">
        ${r.imageUrl ? `<img src="${esc(r.imageUrl)}" alt="report photo" style="width:100%;height:100%;object-fit:cover;position:absolute;inset:0">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M3 7h3l2-2h8l2 2h3v12H3z"/><circle cx="12" cy="13" r="3.4"/></svg>`}
        <span class="ph-tag">AI ${Math.round((r.confidence || 0) * 100)}% confident</span>
      </div>
      <div class="drawer-title">${esc(h.label)} on ${esc(r.street)}</div>
      <div class="drawer-sub">${esc(r.area)} · ${r.lat.toFixed(5)}, ${r.lon.toFixed(5)} · reported ${ago(r)}</div>
      <div class="drawer-actions">
        ${r.status === 'Pending' ? `<button class="btn btn-primary" data-adv="In Progress">Dispatch ${esc(s.name)}</button>` : ''}
        ${r.status === 'In Progress' ? `<button class="btn btn-primary" data-adv="Resolved">Mark resolved</button>` : ''}
        ${r.status === 'Pending' ? `<button class="btn btn-ghost" data-adv="Resolved">Mark resolved</button>` : ''}
        ${r.status === 'Resolved' ? `<button class="btn btn-ghost" disabled>Resolved</button>` : ''}
        <button class="btn btn-ghost" data-locate="${r.id}">Show on map</button>
      </div>
      <div class="sect-label">Description</div>
      <p style="font-size:12.3px;color:#29495a;line-height:1.55">${esc(r.description || 'No description provided.')}</p>
      <div class="sect-label">Routing</div>
      <dl class="kv">
        <dt>Department</dt><dd>${esc(r.assignedDepartment || d.name)}</dd>
        <dt>Sub-department</dt><dd>${esc(s.name)}</dd>
        <dt>Crew lead</dt><dd>${esc(s.lead)} · ${s.staff} staff</dd>
        <dt>Priority</dt><dd class="prio ${r.priority}">${r.priority}</dd>
        <dt>Confirmations</dt><dd>${r.confirmations} citizens</dd>
        <dt>Reported by</dt><dd>${esc(r.reporter)}</dd>
        <dt>Road type</dt><dd>${r.roadType === 'highway' ? 'Highway' : 'Inner city'}</dd>
      </dl>
      <div class="sect-label">Timeline</div>
      <div class="timeline">
        <div class="tl done"><i></i><div><b>Report received</b><small>${fmtDate(created.toISOString())} · AI detected ${h.label.toLowerCase()}</small></div></div>
        <div class="tl done"><i></i><div><b>Routed to ${esc(d.short)}</b><small>Auto-routing engine · ${fmtDate(created.toISOString())}</small></div></div>
        <div class="tl ${r.status === 'Pending' ? 'now' : 'done'}"><i></i><div><b>Crew dispatched</b><small>${r.status === 'Pending' ? 'Waiting for a crew slot' : esc(s.name) + ' · ' + fmtDate(inProg.toISOString())}</small></div></div>
        <div class="tl ${r.status === 'Resolved' ? 'done' : r.status === 'In Progress' ? 'now' : ''}"><i></i><div><b>Work completed</b><small>${r.status === 'Resolved' ? fmtDate(done.toISOString()) : 'Not yet'}</small></div></div>
      </div>`;
    $('#drawer').classList.add('on');
    $('#drawerBack').classList.add('on');
    $$('#drawerBody [data-adv]').forEach((b) => b.addEventListener('click', () => setStatus(r.id, b.dataset.adv)));
    $$('#drawerBody [data-locate]').forEach((b) => b.addEventListener('click', () => {
      closeDrawer();
      S.selected = r.id;
      switchView('map');
    }));
  }
  function closeDrawer() {
    $('#drawer').classList.remove('on');
    $('#drawerBack').classList.remove('on');
  }

  async function setStatus(id, status) {
    const base = apiBase();
    try {
      const res = await fetch(base + '/admin/reports/' + id + '/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      const updated = D.mapReport(json.report);
      const idx = D.REPORTS.findIndex((r) => r.id === id);
      if (idx >= 0) D.REPORTS[idx] = updated;
      const s = subOf(updated.subId);
      toast(status === 'Resolved' ? 'Report resolved' : 'Crew dispatched',
        `${id.slice(-6)} · ${s.name}${status === 'Resolved' ? ' closed the job' : ' is on the way'}`, status === 'Resolved' ? 'ok' : '');
      D.chat.unshift({ sub: s.id, text: status === 'Resolved'
        ? `${updated.street} cleared and verified. Closing ${id.slice(-6)}.`
        : `${id.slice(-6)} accepted. Crew assigned to ${updated.street}.`, mins: 0 });
      renderAll();
      if (S.drawer === id) openReport(id);
    } catch (err) {
      toast('Update failed', err.message, 'warn');
    }
  }

  /* ------------------------------ analytics ------------------------------ */
  function renderAnalytics() {
    const list = reports();
    const st = stats(list);
    const resolved = list.filter((r) => r.resolvedInH);
    const avg = resolved.length ? (resolved.reduce((a, b) => a + b.resolvedInH, 0) / resolved.length).toFixed(1) : '—';
    const highOpen = list.filter((r) => r.priority === 'high' && r.status !== 'Resolved').length;
    const rate = Math.round((st.Resolved / (st.total || 1)) * 100);

    $('#analyticsKpis').innerHTML = `
      <div class="kpi"><div class="kpi-top"><span class="kpi-ico" style="background:#dceef1;color:#17798c"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><span class="kpi-label">Avg. resolution</span></div><div class="kpi-val">${avg}<small>hours</small></div><div class="kpi-foot"><span class="kpi-delta"><b>${resolved.length}</b> resolved</span></div></div>
      <div class="kpi"><div class="kpi-top"><span class="kpi-ico" style="background:#e2f4ed;color:#1d9570"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M4 12.5l5 5L20 6.5"/></svg></span><span class="kpi-label">Resolution rate</span></div><div class="kpi-val">${rate}<small>%</small></div><div class="kpi-foot"><span class="kpi-delta"><b>${st.Resolved}</b> of ${st.total}</span></div></div>
      <div class="kpi"><div class="kpi-top"><span class="kpi-ico" style="background:#fbe9e6;color:#c8493b"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3l9 16H3z"/><path d="M12 9v4M12 16.5v.3"/></svg></span><span class="kpi-label">High priority open</span></div><div class="kpi-val">${highOpen}<small>needs attention</small></div><div class="kpi-foot"><span class="kpi-delta bad"><b>${highOpen > 0 ? 'Action needed' : 'All clear'}</b></span></div></div>
      <div class="kpi"><div class="kpi-top"><span class="kpi-ico" style="background:#eef0f8;color:#6a5aa8"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/></svg></span><span class="kpi-label">Crews active</span></div><div class="kpi-val">${D.SUBDEPTS.length}<small>of ${D.SUBDEPTS.length}</small></div><div class="kpi-foot"><span class="kpi-delta"><b>${D.SUBDEPTS.reduce((a, s) => a + s.staff, 0)}</b> field staff</span></div></div>`;

    const s = D.buildSeries(S.anaRange);
    Charts.area($('#anaChart'), {
      labels: s.labels,
      series: [
        { name: 'Received', color: '#2f9dab', values: s.reported },
        { name: 'Resolved', color: '#10384c', values: s.resolved },
      ],
    });

    const mix = Object.keys(D.HAZARDS).map((k) => ({
      label: D.HAZARDS[k].label, color: D.HAZARDS[k].color, value: list.filter((r) => r.hazard === k).length,
    }));
    Charts.donut($('#mixDonut'), { segments: mix, center: [String(st.total), 'reports'] });
    $('#mixLegend').innerHTML = mix.map((s) => `
      <div class="lg-row"><i style="background:${s.color};width:9px;height:9px;border-radius:3px;display:inline-block"></i>
      ${s.label}<small>${st.total ? Math.round((s.value / st.total) * 100) : 0}%</small><b>${s.value}</b></div>`).join('');

    $('#crewPerf').innerHTML = D.SUBDEPTS.map((s) => {
      const rs = list.filter((r) => r.subId === s.id);
      const pct = rs.length ? Math.round((rs.filter((r) => r.status === 'Resolved').length / rs.length) * 100) : 0;
      return `<div class="perf-row">
        <div>
          <div class="perf-top"><b>${esc(s.name)}</b><span>${rs.length} reports</span></div>
          <div class="perf-bar"><i style="width:${pct}%;background:${s.tone}"></i></div>
        </div>
        <span class="perf-pct" style="color:${pct > 55 ? '#1d9570' : pct > 35 ? '#17798c' : '#cf891c'}">${pct}%</span>
      </div>`;
    }).join('');

    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const byDay = [0, 0, 0, 0, 0, 0, 0];
    list.forEach((r) => byDay[new Date(r.createdAt).getDay()]++);
    Charts.weekBars($('#weekBars'), days.map((_, i) => byDay[i]), days);

    const grid = Array.from({ length: 7 }, () => Array(24).fill(0));
    list.forEach((r) => {
      const d = new Date(r.createdAt);
      grid[d.getDay()][d.getHours()]++;
    });
    Charts.heat($('#heatmap'), grid, days);
  }

  /* ------------------------------ settings ------------------------------ */
  function renderRules() {
    $('#rules').innerHTML = D.SUBDEPTS.map((s) => {
      const d = deptOf(s.dept);
      return `<div class="rule"><span class="rh">${s.hazards.map((x) => esc(hz(x).label)).join(' / ')}</span>
        <span class="arrow">→</span><span class="rs">${esc(d.short)} · ${esc(s.name)}</span></div>`;
    }).join('');
  }

  /* ------------------------------ toasts ------------------------------ */
  function toast(title, text, tone) {
    const el = document.createElement('div');
    el.className = 'toast ' + (tone || '');
    el.innerHTML = `<i></i><div><b>${esc(title)}</b><span>${esc(text)}</span></div>`;
    $('#toasts').appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity .3s, transform .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      setTimeout(() => el.remove(), 320);
    }, 4200);
  }

  /* ------------------------------ wire up ------------------------------ */
  function init() {
    // restore inputs
    $('#apiUrl').value = D.apiBase || '';
    $('#adminEmail').value = D.adminEmail || '';
    $('#adminPassword').value = '';

    $$('[data-view]').forEach((b) => {
      if (b.classList.contains('nav-item') || b.classList.contains('link') || b.classList.contains('icon-btn')) {
        b.addEventListener('click', () => switchView(b.dataset.view));
      }
    });
    $('#menuBtn').addEventListener('click', () => $('#side').classList.toggle('on'));

    $('#globalSearch').addEventListener('input', (e) => {
      S.q = e.target.value;
      if (S.view !== 'reports') switchView('reports');
      renderTable();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement && document.activeElement.tagName !== 'INPUT') {
        e.preventDefault();
        $('#globalSearch').focus();
      }
      if (e.key === 'Escape') { closeCrew(); closeDrawer(); Charts.hideTip(); }
    });

    $$('#trendSeg button').forEach((b) => b.addEventListener('click', () => {
      S.range = +b.dataset.range;
      $$('#trendSeg button').forEach((x) => x.classList.toggle('on', x === b));
      renderTrend();
    }));
    $$('#anaSeg button').forEach((b) => b.addEventListener('click', () => {
      S.anaRange = +b.dataset.range;
      $$('#anaSeg button').forEach((x) => x.classList.toggle('on', x === b));
      renderAnalytics();
    }));

    $$('#statusChips .chip').forEach((b) => b.addEventListener('click', () => {
      S.status = b.dataset.status;
      $$('#statusChips .chip').forEach((x) => x.classList.toggle('on', x === b));
      renderTable();
    }));

    $$('#mapTypeChips .chip').forEach((b) => b.addEventListener('click', () => {
      S.mapHazard = b.dataset.hazard;
      $$('#mapTypeChips .chip').forEach((x) => x.classList.toggle('on', x === b));
      S.selected = null;
      renderMap();
    }));
    $$('#mapStatusChips .chip').forEach((b) => b.addEventListener('click', () => {
      S.mapStatus = b.dataset.mstatus;
      $$('#mapStatusChips .chip').forEach((x) => x.classList.toggle('on', x === b));
      S.selected = null;
      renderMap();
    }));

    $('#drawerClose').addEventListener('click', closeDrawer);
    $('#drawerBack').addEventListener('click', closeDrawer);
    $('#modalClose').addEventListener('click', closeCrew);
    $('#modalBack').addEventListener('click', (e) => { if (e.target === $('#modalBack')) closeCrew(); });

    $('#connectBtn').addEventListener('click', connect);
    $('#modePill').addEventListener('click', () => switchView('settings'));
    $('#refreshBtn').addEventListener('click', async () => {
      try { await fetchReports(); renderAll(); toast('Refreshed', reports().length + ' reports reloaded from the API', 'ok'); }
      catch (e) { toast('Refresh failed', e.message, 'warn'); }
    });
    $('#bellBtn').addEventListener('click', () => toast('Live data', 'Reports stream from the CIVIS API', 'ok'));

    renderDeptChips();
    renderRules();
    renderAll();

    const tick = () => {
      $('#clock').textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) +
        ' · ' + new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    };
    tick(); setInterval(tick, 30000);

    // auto-connect if we have a saved base URL or defaults
    setTimeout(() => { connect(); }, 300);

    let t;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        if (S.view === 'overview') { renderTrend(); renderStatusDonut(); renderMiniMap(); }
        if (S.view === 'analytics') renderAnalytics();
        if (S.view === 'map') renderMap();
      }, 220);
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
