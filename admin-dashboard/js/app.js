/* CIVIS — admin dashboard logic (demo data, no backend). */
(function () {
  const D = window.CIVIS_DATA;
  const $ = (id) => document.getElementById(id);

  /* ---------- session guard ---------- */
  let session = null;
  try { session = JSON.parse(sessionStorage.getItem('civis.session') || 'null'); } catch (_) { session = null; }
  const params = new URLSearchParams(location.search);
  if (!session && !params.has('demo')) {
    location.replace('index.html#login');
    return;
  }
  session = session || { name: D.admin.name, role: D.admin.role, email: D.admin.email };

  /* ---------- seed synthetic category totals (dummy) ---------- */
  const CAT_TOTALS = {
    wasa: { manhole: 186, pothole: 24 },
    works: { pothole: 148, crack: 64, manhole: 8 },
    traffic: { streetlight: 126, crack: 14, pothole: 12 },
    parks: { tree: 54, median: 37, streetlight: 6 }
  };

  let incidents = D.incidents.map((i) => Object.assign({}, i));
  let dept = null;          // null = all departments
  let statusFilter = '';
  let query = '';
  let mapFilter = '';
  let selectedLoc = null;
  let mapOpen = false;

  const loc = (id) => D.locations.find((l) => l.id === id);
  const deptOf = (id) => D.departments.find((d) => d.id === id);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const visible = () => incidents.filter((i) => !dept || i.dept === dept);
  const openAt = (id) => incidents.filter((i) => i.loc === id && i.status !== 'resolved');

  /* ---------- header / sidebar ---------- */
  function bootChrome() {
    $('userName').textContent = session.name;
    $('userRole').textContent = session.role;
    $('userInitials').textContent = (session.name || 'A').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();

    $('depList').innerHTML =
      '<button class="dep-btn on" data-dept=""><span class="d"></span>All departments</button>' +
      D.departments.map((d) => '<button class="dep-btn" data-dept="' + d.id + '"><span class="d"></span>' + esc(d.name) + '</button>').join('');

    document.querySelectorAll('[data-dept]').forEach((b) => {
      b.addEventListener('click', () => {
        dept = b.getAttribute('data-dept') || null;
        document.querySelectorAll('[data-dept]').forEach((x) => x.classList.toggle('on', x === b));
        const d = dept ? deptOf(dept) : null;
        $('pageSub').textContent = d
          ? d.name + ' · ' + d.team + ' staff · SLA ' + d.sla + '%'
          : 'Live operations across Lahore · 4 departments';
        renderAll();
        if (sidebar.classList.contains('open')) sidebar.classList.remove('open');
      });
    });

    document.querySelectorAll('.nav-item[data-view]').forEach((b) => {
      b.addEventListener('click', () => {
        showView(b.getAttribute('data-view'));
        if (sidebar.classList.contains('open')) sidebar.classList.remove('open');
      });
    });
    document.querySelectorAll('.link-btn[data-view]').forEach((b) => {
      b.addEventListener('click', () => showView(b.getAttribute('data-view')));
    });

    $('signOut').addEventListener('click', () => {
      try { sessionStorage.removeItem('civis.session'); } catch (_) {}
      location.href = 'index.html#login';
    });

    const clock = () => {
      $('clock').textContent = new Date().toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    };
    clock();
    setInterval(clock, 30000);

    $('menuToggle').addEventListener('click', () => sidebar.classList.toggle('open'));

    document.querySelectorAll('.switch').forEach((s) => s.addEventListener('click', () => s.classList.toggle('on')));
  }

  const VIEW_META = {
    overview: ['City overview', 'Live operations across Lahore · 4 departments'],
    incidents: ['Incident queue', 'Every report, newest and most urgent first'],
    departments: ['Departments', 'Workload and service levels across the four connected teams'],
    analytics: ['Analytics', '30-day performance across the city and its departments'],
    settings: ['Settings', 'Demo controls — nothing here is saved to a server']
  };

  function showView(name) {
    if (!VIEW_META[name]) return;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('on'));
    $('view-' + name).classList.add('on');
    document.querySelectorAll('.sidebar .nav-item[data-view]').forEach((b) => {
      b.classList.toggle('on', b.getAttribute('data-view') === name);
    });
    $('pageTitle').textContent = VIEW_META[name][0];
    $('pageSub').textContent = dept && name !== 'settings'
      ? deptOf(dept).name + ' · SLA ' + deptOf(dept).sla + '%'
      : VIEW_META[name][1];
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- KPI ---------- */
  function kpiMarkup() {
    const list = visible();
    const open = list.filter((i) => i.status !== 'resolved');
    const critical = open.filter((i) => i.priority === 'hi');
    const d = dept ? deptOf(dept) : null;
    const resolved = d ? d.resolved : sum(D.departments.map((x) => x.resolved));
    const avg = d ? d.avgHours : 14;
    const sla = d ? d.sla : 92;
    const s = D.series;

    const cards = [
      {
        label: 'Open reports',
        value: open.length,
        foot: '<span class="delta dn">' + critical.length + ' high priority</span><span>' + (open.length - critical.length) + ' routine</span>',
        ic: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fca5a5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3z"/><path d="M12 9.5v4M12 16.5v.4"/></svg>',
        bg: 'rgba(239,68,68,.14)',
        spark: s.reported.slice(-12),
        color: '#ef4444'
      },
      {
        label: d ? 'Resolved · ' + d.short : 'Resolved · 30 days',
        value: resolved.toLocaleString(),
        foot: '<span class="delta up">▲ 18%</span><span>vs previous 30 days</span>',
        ic: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#5eead4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg>',
        bg: 'rgba(45,212,191,.14)',
        spark: s.resolved.slice(-12),
        color: '#2dd4bf'
      },
      {
        label: 'Average fix time',
        value: avg + 'h',
        foot: '<span class="delta up">▼ 2h</span><span>faster than last month</span>',
        ic: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
        bg: 'rgba(56,189,248,.14)',
        spark: s.resolved.slice(-12).map((v, i) => v - i * 1.2 + 8),
        color: '#38bdf8'
      },
      {
        label: 'SLA met',
        value: sla + '%',
        foot: '<span class="delta up">▲ 3 pts</span><span>target 90%</span>',
        ic: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fcd34d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
        bg: 'rgba(245,158,11,.14)',
        spark: s.resolved.slice(-12).map((v, i) => 60 + (v / 3) + i),
        color: '#f59e0b'
      }
    ];

    $('kpis').innerHTML = cards.map((c, i) =>
      '<article class="card kpi">' +
      '<div class="k-top"><span class="k-ic" style="background:' + c.bg + '">' + c.ic + '</span>' +
      '<span class="k-label">' + esc(c.label) + '</span></div>' +
      '<b>' + c.value + '</b>' +
      '<div class="k-foot">' + c.foot + '</div>' +
      '<span class="spark" id="spark' + i + '"></span>' +
      '</article>'
    ).join('');

    cards.forEach((c, i) => CV.sparkline($('spark' + i), c.spark, c.color));
    $('navBadge').textContent = visible().filter((i) => i.status !== 'resolved').length;
  }

  /* ---------- categories ---------- */
  function categoryEntries() {
    const counts = {};
    if (dept) {
      Object.assign(counts, CAT_TOTALS[dept] || {});
    } else {
      Object.keys(CAT_TOTALS).forEach((d) => {
        Object.keys(CAT_TOTALS[d]).forEach((c) => { counts[c] = (counts[c] || 0) + CAT_TOTALS[d][c]; });
      });
    }
    return Object.keys(counts).map((k) => ({
      key: k, label: D.categoryLabel[k], value: counts[k], color: D.categoryColor[k]
    }));
  }

  function renderDonut(target, legendTarget) {
    const entries = categoryEntries();
    const total = sum(entries.map((e) => e.value));
    CV.donut($(target), entries, total.toLocaleString(), 'RESOLVED');
    $(legendTarget).innerHTML = entries.map((e) =>
      '<span style="display:flex;align-items:center;gap:6px;font-size:10.5px;color:#9db2c1">' +
      '<i style="width:7px;height:7px;border-radius:2px;background:' + e.color + ';display:inline-block"></i>' +
      esc(e.label) + ' <b style="margin-left:auto;color:#dbe7ee;font-weight:700">' + e.value + '</b></span>'
    ).join('');
  }

  /* ---------- queue ---------- */
  function filteredIncidents() {
    const q = query.trim().toLowerCase();
    return visible().filter((i) => {
      if (statusFilter === 'hi') { if (i.priority !== 'hi') return false; }
      else if (statusFilter && i.status !== statusFilter) return false;
      if (!q) return true;
      return (i.id + ' ' + i.title + ' ' + loc(i.loc).name + ' ' + i.reporter + ' ' + D.categoryLabel[i.category]).toLowerCase().includes(q);
    });
  }

  function renderQueue() {
    const order = { hi: 0, me: 1, lo: 2 };
    const rows = filteredIncidents()
      .filter((i) => i.status !== 'resolved')
      .sort((a, b) => order[a.priority] - order[b.priority] || (a.status === 'progress') - (b.status === 'progress'))
      .slice(0, 6);

    const open = visible().filter((i) => i.status !== 'resolved');
    $('queueCount').textContent = open.length + ' open · ' + open.filter((i) => i.priority === 'hi').length + ' high priority';

    $('queue').innerHTML = rows.map((i) => {
      const pcol = i.priority === 'hi' ? '#ef4444' : i.priority === 'me' ? '#f59e0b' : '#22c55e';
      return '<div class="q-item" data-q="' + i.loc + '" style="--pc:' + pcol + '" role="button" tabindex="0">' +
        '<div class="qi-main">' +
        '<div class="t"><span class="tag ' + i.priority + '">' + i.priority + '</span> ' + esc(i.title) + '</div>' +
        '<div class="l">' + esc(loc(i.loc).name) + ' · ' + i.age + '</div>' +
        '</div>' +
        '<span class="status ' + i.status + '">' + (i.status === 'progress' ? 'In progress' : 'Pending') + '</span>' +
        '</div>';
    }).join('') || '<div class="sub" style="color:#7d95a6;font-size:12px">Nothing open here. Nice.</div>';

    document.querySelectorAll('[data-q]').forEach((el) => {
      el.addEventListener('click', () => openMap(el.getAttribute('data-q')));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter') openMap(el.getAttribute('data-q')); });
    });
  }

  /* ---------- table / leaderboard / feed ---------- */
  function renderTable() {
    const rows = filteredIncidents();
    $('incidentCount').textContent = rows.length + ' of ' + visible().length + ' reports' + (dept ? ' · ' + deptOf(dept).name : '') + (query ? ' · matching "' + query + '"' : '');
    $('incidentTable').innerHTML = rows.map((i) => {
      const d = deptOf(i.dept);
      return '<tr>' +
        '<td style="font-family:ui-monospace,monospace;font-size:11px;color:#8aa0ad">' + i.id + '</td>' +
        '<td><b style="font-weight:600">' + esc(i.title) + '</b><div class="mini">' + esc(D.categoryLabel[i.category]) + ' · ' + esc(i.reporter) + '</div></td>' +
        '<td>' + esc(loc(i.loc).name) + '</td>' +
        '<td><span style="display:inline-flex;align-items:center;gap:6px"><i style="width:6px;height:6px;border-radius:50%;background:' + d.color + '"></i>' + esc(d.short) + '</span></td>' +
        '<td><span class="tag ' + i.priority + '">' + i.priority + '</span></td>' +
        '<td><span class="status ' + i.status + '">' + (i.status === 'resolved' ? 'Resolved' : i.status === 'progress' ? 'In progress' : 'Pending') + '</span></td>' +
        '<td style="color:#8aa0ad;font-size:11px">' + i.age + '</td>' +
        '<td style="text-align:right">' + i.confirmations + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderLeaderboard() {
    $('leaderboard').innerHTML = D.locations.map((l) => {
      const rs = visible().filter((i) => i.loc === l.id);
      const done = rs.filter((i) => i.status === 'resolved').length;
      const pct = rs.length ? Math.round(done / rs.length * 100) : 0;
      return '<tr><td><b style="font-weight:600">' + esc(l.area) + '</b><div class="mini">' + esc(l.name.split(',')[0]) + '</div></td>' +
        '<td>' + rs.length + '</td><td>' + done + '</td>' +
        '<td><div class="rowbar" style="display:flex;align-items:center;gap:8px"><div class="meter" style="flex:1"><i style="width:' + pct + '%"></i></div><span style="font-size:10px;color:#8aa0ad">' + pct + '%</span></div></td></tr>';
    }).join('');
  }

  function renderFeed() {
    $('feed').innerHTML = D.feed.map((f) =>
      '<div class="feed-item"><span class="fi-dot" style="background:' + f.tone + ';box-shadow:0 0 0 3px ' + f.tone + '22"></span>' +
      '<div>' + esc(f.text) + '<small>' + esc(f.meta) + '</small></div></div>'
    ).join('');
  }

  function renderHeat() {
    const vals = CV.heat($('heatmap'));
    const max = Math.max.apply(null, vals);
    const best = vals.indexOf(max);
    $('heatStat').textContent = 'Best day: day ' + (best + 1) + ' with ' + max + ' fixes · average ' + (sum(vals) / vals.length).toFixed(1) + '/day';
    const v2 = CV.heat($('heat2'));
    $('heatStat2').textContent = 'Best day: ' + Math.max.apply(null, v2) + ' fixes · average ' + (sum(v2) / v2.length).toFixed(1) + '/day';
  }

  /* ---------- departments ---------- */
  function renderDeptCards() {
    $('deptCards').innerHTML = D.departments.map((d) => {
      const rs = incidents.filter((i) => i.dept === d.id);
      const open = rs.filter((i) => i.status !== 'resolved').length;
      const cats = Object.keys(CAT_TOTALS[d.id] || {});
      const top = cats.sort((a, b) => CAT_TOTALS[d.id][b] - CAT_TOTALS[d.id][a])[0];
      return '<article class="card dept-card">' +
        '<div class="dc-head"><b style="display:flex;align-items:center;gap:8px"><i style="width:8px;height:8px;border-radius:50%;background:' + d.color + '"></i>' + esc(d.name) + '</b>' +
        '<span class="status ' + (d.sla >= 92 ? 'resolved' : 'progress') + '">' + d.sla + '% SLA</span></div>' +
        '<div class="dc-stats"><div><b>' + d.resolved + '</b><span>resolved 30d</span></div>' +
        '<div><b>' + d.avgHours + 'h</b><span>avg fix time</span></div>' +
        '<div><b>' + open + '</b><span>open now</span></div></div>' +
        '<div class="sub" style="font-size:11px;color:#8aa0ad;margin-bottom:6px">Top category · ' + esc(D.categoryLabel[top] || '—') + ' · ' + d.team + ' field staff</div>' +
        '<div class="meter" style="margin-bottom:6px"><i style="width:' + d.sla + '%;background:' + d.color + '"></i></div>' +
        '<button class="link-btn" data-godept="' + d.id + '">Open ' + esc(d.short) + ' queue →</button>' +
        '</article>';
    }).join('');

    document.querySelectorAll('[data-godept]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.getAttribute('data-godept');
        document.querySelector('[data-dept="' + id + '"]').click();
        showView('incidents');
      });
    });
  }

  /* ---------- map ---------- */
  function makePins() {
    return D.locations.map((l) => {
      const open = openAt(l.id).filter((i) => !dept || i.dept === dept);
      return {
        id: l.id, name: l.name, area: l.area, x: l.x, y: l.y,
        open: open.length,
        hi: open.some((i) => i.priority === 'hi')
      };
    }).filter((p) => {
      if (mapFilter === 'open') return p.open > 0;
      if (mapFilter === 'high') return p.open > 0 && p.hi;
      return true;
    });
  }

  function renderMaps() {
    const pins = makePins();
    CV.mapSVG($('miniMap'), { compact: true, pins: pins, onPin: (id) => openMap(id) });
    CV.mapSVG($('bigMap'), { compact: false, pins: pins, active: selectedLoc, onPin: (id) => selectLoc(id) });
    $('mapPinCount').textContent = pins.filter((p) => p.open).length + ' hotspots · ' + sum(pins.map((p) => p.open)) + ' open reports' + (dept ? ' · ' + deptOf(dept).name : '');
  }

  function renderMapSide() {
    $('mapLocList').innerHTML = D.locations.map((l) => {
      const o = openAt(l.id).filter((i) => !dept || i.dept === dept).length;
      return '<div data-mloc="' + l.id + '" role="button" tabindex="0" style="cursor:pointer;' + (selectedLoc === l.id ? 'outline:1px solid rgba(45,212,191,.6)' : '') + '">' +
        '<span>' + esc(l.area) + '</span><b style="color:' + (o ? '#fbbf24' : '#86efac') + ';font-size:10.5px">' + (o ? o + ' open' : 'clear') + '</b></div>';
    }).join('');

    document.querySelectorAll('[data-mloc]').forEach((el) => {
      el.addEventListener('click', () => selectLoc(el.getAttribute('data-mloc')));
    });

    if (!selectedLoc) {
      $('mapDetail').innerHTML = '<h4>Pick a hotspot</h4><div class="sub">Tap any pin on the map to see its reports.</div>';
      $('fixBtn').disabled = true;
      $('fixBtn').textContent = 'Mark location fixed';
      return;
    }

    const l = loc(selectedLoc);
    const all = incidents.filter((i) => i.loc === selectedLoc);
    const open = all.filter((i) => i.status !== 'resolved');
    $('mapDetail').innerHTML = '<h4>' + esc(l.name) + '</h4>' +
      '<div class="sub">' + all.length + ' reports · ' + open.length + ' open · ' + sum(open.map((i) => i.confirmations)) + ' citizen confirmations</div>' +
      '<div class="rel-list">' + (all.length ? all.map((i) =>
        '<div><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(i.title) + '</span>' +
        '<span class="status ' + i.status + '">' + (i.status === 'resolved' ? 'Fixed' : i.status === 'progress' ? 'WIP' : 'Open') + '</span></div>'
      ).join('') : '<div>No reports at this location.</div>') + '</div>';

    $('fixBtn').disabled = !open.length;
    $('fixBtn').textContent = open.length
      ? 'Mark location fixed · close ' + open.length
      : 'Location already clear';
  }

  function selectLoc(id) {
    selectedLoc = id;
    renderMaps();
    renderMapSide();
  }

  function openMap(id) {
    mapOpen = true;
    selectedLoc = id || null;
    $('mapOverlay').classList.add('open');
    document.body.style.overflow = 'hidden';
    renderMaps();
    renderMapSide();
  }

  function closeMap() {
    mapOpen = false;
    $('mapOverlay').classList.remove('open');
    document.body.style.overflow = '';
  }

  function markFixed() {
    if (!selectedLoc) return;
    const open = openAt(selectedLoc);
    if (!open.length) return;
    open.forEach((i) => { i.status = 'resolved'; });
    D.feed.unshift({
      text: open.length + ' report' + (open.length > 1 ? 's' : '') + ' closed at ' + loc(selectedLoc).area,
      meta: (dept ? deptOf(dept).name : 'Operations') + ' · just now',
      tone: '#2dd4bf'
    });
    const area = loc(selectedLoc).area;
    selectedLoc = null;
    renderAll();
    toast('✔ Fixed at ' + area + ' · ' + open.length + ' report' + (open.length > 1 ? 's' : '') + ' closed automatically');
    confetti();
  }

  /* ---------- effects ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 4000);
  }

  function confetti() {
    const colors = ['#2dd4bf', '#f59e0b', '#38bdf8', '#22c55e', '#ec4899'];
    for (let i = 0; i < 54; i++) {
      const c = document.createElement('i');
      c.className = 'cf';
      c.style.cssText = 'left:' + (34 + Math.random() * 32) + '%;top:38%;background:' + colors[i % colors.length] +
        ';--dx:' + ((Math.random() - 0.5) * 620).toFixed(0) + 'px;animation-delay:' + (Math.random() * 0.25).toFixed(2) + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 2100);
    }
  }

  /* ---------- render all ---------- */
  function renderAll() {
    kpiMarkup();
    CV.area($('trendChart'), {
      labels: D.series.labels,
      height: 250,
      series: [
        { name: 'Resolved', color: '#2dd4bf', values: D.series.resolved },
        { name: 'Reported', color: '#f59e0b', values: D.series.reported, dash: true }
      ]
    });
    CV.area($('areaBig'), {
      labels: D.series.labels,
      height: 260,
      series: [
        { name: 'Resolved', color: '#2dd4bf', values: D.series.resolved },
        { name: 'Reported', color: '#f59e0b', values: D.series.reported, dash: true }
      ]
    });
    renderDonut('donutChart', 'donutLegend');
    renderDonut('donutBig', 'donutLegendBig');
    CV.hbars($('slaBars'), D.departments.filter((d) => !dept || d.id === dept).map((d) => ({ label: d.short, value: d.sla, color: d.color })));
    CV.hbars($('deptBars'), D.departments.map((d) => ({ label: d.short, value: d.resolved, color: d.color })));
    renderQueue();
    renderTable();
    renderLeaderboard();
    renderFeed();
    renderHeat();
    renderDeptCards();
    renderMaps();
    renderMapSide();
  }

  /* ---------- events ---------- */
  const sidebar = document.getElementById('sidebar');

  $('openMapNav').addEventListener('click', () => openMap());
  $('openMap').addEventListener('click', () => openMap());
  $('closeMap').addEventListener('click', closeMap);
  $('fixBtn').addEventListener('click', markFixed);
  $('mapOverlay').addEventListener('click', (e) => { if (e.target.id === 'mapOverlay') closeMap(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mapOpen) closeMap(); });

  document.querySelectorAll('[data-mfilter]').forEach((b) => {
    b.addEventListener('click', () => {
      mapFilter = b.getAttribute('data-mfilter');
      document.querySelectorAll('[data-mfilter]').forEach((x) => x.classList.toggle('on', x === b));
      renderMaps();
    });
  });

  document.querySelectorAll('#statusChips .chip').forEach((b) => {
    b.addEventListener('click', () => {
      statusFilter = b.getAttribute('data-status');
      document.querySelectorAll('#statusChips .chip').forEach((x) => x.classList.toggle('on', x === b));
      renderQueue();
      renderTable();
    });
  });

  $('globalSearch').addEventListener('input', (e) => {
    query = e.target.value;
    renderQueue();
    renderTable();
    if (query && $('view-overview').classList.contains('on')) {
      // keep the queue visible on overview; the full table is one click away
    }
  });
  $('globalSearch').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') showView('incidents');
  });

  bootChrome();
  renderAll();
})();
