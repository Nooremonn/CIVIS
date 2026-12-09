// Hazard -> department the report is routed to.
// Departments kept in sync with the admin dashboard.
const MAP = {
  pothole: 'Municipal Roads Department',
  crack: 'Municipal Roads Department',
  manhole_hazard: 'Manhole Department',
  streetlight_broken: 'Street Lighting Department',
};

// Everything roads-related (including highway potholes/cracks) goes to Municipal Roads.
exports.departmentFor = (hazardType, roadType) => {
  return MAP[hazardType] || 'Municipal Roads Department';
};

exports.DEPARTMENTS = [
  'Municipal Roads Department',
  'Street Lighting Department',
  'Manhole Department',
  // legacy values, kept so older reports still validate
  'Water & Sanitation Agency',
  'Highway Authority',
  'Roads (C&W)',
];
