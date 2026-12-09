/* ============================================================
   CIVIS — live data structures (no demo data)
   Reports are loaded from the backend at runtime.
   ============================================================ */
(function () {
  const HAZARDS = {
    pothole: { label: 'Pothole', icon: '◍', color: '#cf891c', soft: '#fbf1de', dept: 'roads' },
    crack: { label: 'Road crack', icon: '〰', color: '#6a5aa8', soft: '#eeebf8', dept: 'roads' },
    manhole_hazard: { label: 'Open manhole', icon: '⚠', color: '#c8493b', soft: '#fbe9e6', dept: 'manhole' },
    streetlight_broken: { label: 'Broken streetlight', icon: '✦', color: '#2c6e9b', soft: '#e6f0f7', dept: 'lighting' },
  };

  const DEPARTMENTS = [
    { id: 'roads', name: 'Municipal Roads Department', short: 'Roads', color: '#17798c',
      blurb: 'Carriageway repairs, potholes and surface cracking inside the city.', head: 'Eng. Bilal Aslam', slaHours: 36 },
    { id: 'lighting', name: 'Street Lighting Department', short: 'Lighting', color: '#2c6e9b',
      blurb: 'Streetlights, poles, feeders and night-time fault response.', head: 'Eng. Nadia Rauf', slaHours: 24 },
    { id: 'manhole', name: 'Manhole Department', short: 'Manhole', color: '#c8493b',
      blurb: 'Open manholes, missing covers, drainage and sewer line hazards.', head: 'Eng. Kamran Shah', slaHours: 12 },
  ];

  const SUBDEPTS = [
    { id: 'pothole', name: 'Pothole Repair Crew', dept: 'roads', hazards: ['pothole', 'crack'],
      staff: 18, vehicles: 4, slaHours: 36, tone: '#cf891c', lead: 'Umar Farooq', note: 'Potholes and road cracks' },
    { id: 'streetlight', name: 'Streetlight Maintenance', dept: 'lighting', hazards: ['streetlight_broken'],
      staff: 14, vehicles: 5, slaHours: 24, tone: '#2c6e9b', lead: 'Faisal Mehmood', note: 'Broken streetlights and poles' },
    { id: 'manhole', name: 'Manhole & Drainage Crew', dept: 'manhole', hazards: ['manhole_hazard'],
      staff: 22, vehicles: 6, slaHours: 8, tone: '#c8493b', lead: 'Imran Baig', note: 'Open manholes and covers' },
  ];

  function subFor(hazard) {
    if (hazard === 'pothole' || hazard === 'crack') return 'pothole';
    if (hazard === 'manhole_hazard') return 'manhole';
    if (hazard === 'streetlight_broken') return 'streetlight';
    return 'pothole';
  }

  function deptFor(name) {
    const n = (name || '').toLowerCase();
    if (n.includes('light')) return 'lighting';
    if (n.includes('manhole') || n.includes('water') || n.includes('sanitation')) return 'manhole';
    return 'roads';
  }

  function mapReport(r) {
    const loc = (r.location && Array.isArray(r.location.coordinates)) ? r.location.coordinates : [0, 0];
    const lon = Number(loc[0]) || 0;
    const lat = Number(loc[1]) || 0;
    const created = r.createdAt || new Date().toISOString();
    const updated = r.updatedAt || created;
    const resolvedInH = r.status === 'Resolved'
      ? Math.max(1, Math.round((new Date(updated) - new Date(created)) / 3600e3))
      : null;
    return {
      id: String(r._id),
      hazard: r.hazardType,
      area: lat.toFixed(4) + ', ' + lon.toFixed(4),
      street: (r.description && r.description.trim()) ? r.description.trim().slice(0, 46) : (HAZARDS[r.hazardType] ? HAZARDS[r.hazardType].label : r.hazardType),
      lat, lon,
      subId: subFor(r.hazardType),
      deptId: deptFor(r.assignedDepartment),
      assignedDepartment: r.assignedDepartment,
      status: r.status,
      priority: r.severity === 'high' ? 'high' : r.severity === 'medium' ? 'medium' : 'low',
      confirmations: r.confirmationCount || 1,
      reporter: (r.userId && r.userId.name) ? r.userId.name : 'Citizen',
      createdAt: created,
      hoursAgo: (Date.now() - new Date(created).getTime()) / 3600e3,
      resolvedInH,
      roadType: r.roadType || 'inner_city',
      description: r.description || '',
      confidence: r.confidence || 0,
      imageUrl: r.imageUrl,
    };
  }

  function buildSeries(days) {
    const labels = [], reported = [], resolved = [];
    const today = new Date();
    const reps = window.CIVIS.REPORTS || [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      labels.push(d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }));
      const key = d.toDateString();
      reported.push(reps.filter((r) => new Date(r.createdAt).toDateString() === key).length);
      resolved.push(reps.filter((r) => r.status === 'Resolved' && new Date(r.updatedAt || r.createdAt).toDateString() === key).length);
    }
    return { labels, reported, resolved };
  }

  window.CIVIS = {
    HAZARDS, DEPARTMENTS, SUBDEPTS, REPORTS: [],
    series: { labels: [], reported: [], resolved: [] },
    chat: [],
    admin: { name: 'City Administrator', role: 'City Administrator', initials: 'CA' },
    subFor, deptFor, mapReport, buildSeries,
    apiBase: localStorage.getItem('civis_api_base') || 'http://localhost:5000',
    adminEmail: localStorage.getItem('civis_admin_email') || 'admin@civis.pk',
    adminToken: localStorage.getItem('civis_admin_token') || '',
  };
})();
