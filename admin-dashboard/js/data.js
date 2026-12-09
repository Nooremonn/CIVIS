/* CIVIS — demo data for the admin dashboard (all dummy). */
(function () {
  const DEPTS = [
    { id: 'wasa', name: 'WASA Lahore', short: 'WASA', color: '#2dd4bf', sla: 94, avgHours: 14, resolved: 412, team: 68 },
    { id: 'works', name: 'Public Works', short: 'Works', color: '#38bdf8', sla: 88, avgHours: 19, resolved: 356, team: 54 },
    { id: 'traffic', name: 'Traffic Engineering', short: 'Traffic', color: '#f59e0b', sla: 91, avgHours: 11, resolved: 287, team: 41 },
    { id: 'parks', name: 'Parks & Horticulture', short: 'Parks', color: '#a78bfa', sla: 96, avgHours: 8, resolved: 163, team: 22 }
  ];

  const LOCATIONS = [
    { id: 'L1', name: '14-B Industrial Area, Gulberg III', area: 'Gulberg III', x: 250, y: 190 },
    { id: 'L2', name: 'Main Market, Model Town', area: 'Model Town', x: 480, y: 300 },
    { id: 'L3', name: 'Block C, Johar Town', area: 'Johar Town', x: 660, y: 400 },
    { id: 'L4', name: 'Main Boulevard, DHA Phase 5', area: 'DHA Phase 5', x: 400, y: 470 },
    { id: 'L5', name: 'Mall Road, near GPO', area: 'Mall Road', x: 600, y: 230 },
    { id: 'L6', name: 'Karim Block, Iqbal Town', area: 'Iqbal Town', x: 300, y: 420 },
    { id: 'L7', name: 'Tufail Road, Lahore Cantt', area: 'Lahore Cantt', x: 560, y: 500 },
    { id: 'L8', name: 'Garden Town Main Boulevard', area: 'Garden Town', x: 520, y: 370 }
  ];

  const INCIDENTS = [
    ['1042', 'Open manhole on main road', 'manhole', 'wasa', 'L1', 'hi', 'pending', 12, '15m ago', 'Ali Raza'],
    ['1050', 'Manhole cover missing near school', 'manhole', 'wasa', 'L1', 'hi', 'progress', 5, '40m ago', 'Hamza Tariq'],
    ['1044', 'Open manhole near vegetable market', 'manhole', 'wasa', 'L2', 'me', 'pending', 3, '2h ago', 'Sana Malik'],
    ['1052', 'Broken manhole cover, bike lane', 'manhole', 'wasa', 'L3', 'hi', 'pending', 7, '50m ago', 'Usman Javed'],
    ['1041', 'Streetlight broken at crossing', 'streetlight', 'traffic', 'L4', 'me', 'progress', 4, '2h ago', 'Fatima Noor'],
    ['1046', 'Streetlight flickering all night', 'streetlight', 'traffic', 'L4', 'lo', 'pending', 2, '6h ago', 'Bilal Ahmed'],
    ['1043', 'Minor pothole after rain', 'pothole', 'works', 'L5', 'lo', 'pending', 1, '5h ago', 'Zara Sheikh'],
    ['1049', 'Pothole on service lane', 'pothole', 'works', 'L5', 'me', 'pending', 3, '4h ago', 'Adeel Khan'],
    ['1053', 'Deep pothole swallowing tyres', 'pothole', 'works', 'L6', 'hi', 'pending', 9, '25m ago', 'Maryam Iqbal'],
    ['1055', 'Longitudinal road crack, 3 m', 'crack', 'works', 'L7', 'me', 'pending', 2, '3h ago', 'Hasan Ali'],
    ['1047', 'Fallen tree branch blocking footpath', 'tree', 'parks', 'L8', 'lo', 'pending', 1, '8h ago', 'Nida Aslam'],
    ['1054', 'Overgrown median reducing visibility', 'median', 'parks', 'L8', 'lo', 'progress', 2, '1d ago', 'Omar Farooq'],
    ['1038', 'Streetlight out for three nights', 'streetlight', 'traffic', 'L3', 'hi', 'resolved', 6, '2d ago', 'Ayesha Siddiqui'],
    ['1040', 'Pothole cluster patched', 'pothole', 'works', 'L6', 'lo', 'resolved', 4, '3d ago', 'Imran Baig'],
    ['1036', 'Manhole cover replaced', 'manhole', 'wasa', 'L2', 'hi', 'resolved', 11, '4d ago', 'Sana Malik']
  ].map(function (a) {
    return {
      id: 'RPT-' + a[0], title: a[1], category: a[2], dept: a[3], loc: a[4],
      priority: a[5], status: a[6], confirmations: a[7], age: a[8], reporter: a[9]
    };
  });

  const CATEGORY_LABEL = {
    manhole: 'Manhole hazard', pothole: 'Pothole', streetlight: 'Streetlight',
    crack: 'Road crack', tree: 'Tree / foliage', median: 'Median & green belt'
  };
  const CATEGORY_ICON = {
    manhole: '⚠', pothole: '◍', streetlight: '✦', crack: '〰', tree: '❧', median: '❋'
  };
  const CATEGORY_COLOR = {
    manhole: '#ef4444', pothole: '#f59e0b', streetlight: '#38bdf8',
    crack: '#a78bfa', tree: '#34d399', median: '#f472b6'
  };

  /* 30 days of series, deterministic. */
  const labels = [];
  const resolved = [];
  const reported = [];
  const today = new Date();
  for (let i = 29; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 864e5);
    labels.push(d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
    const wave = Math.sin(i * 0.55) * 7 + Math.cos(i * 0.23) * 5;
    const r = Math.round(54 + (29 - i) * 1.5 + wave + (i % 6 === 0 ? -9 : 0));
    const p = Math.round(46 + (29 - i) * 0.9 - wave * 0.5 + (i % 5 === 0 ? 8 : 0));
    resolved.push(Math.max(18, r));
    reported.push(Math.max(14, p));
  }

  const feed = [
    { text: 'Manhole cover replaced on Mall Road', meta: 'WASA Lahore · 6m ago', tone: '#2dd4bf' },
    { text: '3 reports auto-closed at Johar Town Block C', meta: 'Auto-routing engine · 22m ago', tone: '#38bdf8' },
    { text: 'AI flagged deep pothole, priority raised to HIGH', meta: 'Iqbal Town · 25m ago', tone: '#ef4444' },
    { text: 'Streetlight team dispatched to DHA Phase 5', meta: 'Traffic Engineering · 1h ago', tone: '#f59e0b' },
    { text: 'SLA warning: RPT-1044 approaching 6h limit', meta: 'Model Town · 1h ago', tone: '#a78bfa' },
    { text: 'Weekly ward briefing exported', meta: 'Admin · 3h ago', tone: '#34d399' }
  ];

  window.CIVIS_DATA = {
    admin: { name: 'Ayesha Khan', email: 'admin@civis.pk', role: 'City Administrator', initials: 'AK' },
    departments: DEPTS,
    locations: LOCATIONS,
    incidents: INCIDENTS,
    series: { labels: labels, resolved: resolved, reported: reported },
    categoryLabel: CATEGORY_LABEL,
    categoryIcon: CATEGORY_ICON,
    categoryColor: CATEGORY_COLOR,
    feed: feed
  };
})();
