// Hazard -> department the report is routed to. Values match what the app shows.
const MAP = {
  pothole: 'Municipal Roads Department',
  crack: 'Municipal Roads Department',
  manhole_hazard: 'Water & Sanitation Agency',
  streetlight_broken: 'Street Lighting Department',
};

// Potholes and cracks on a highway go to the highway authority instead.
exports.departmentFor = (hazardType, roadType) => {
  if ((hazardType === 'pothole' || hazardType === 'crack') && roadType === 'highway') {
    return 'Highway Authority';
  }
  return MAP[hazardType] || 'Municipal Roads Department';
};

exports.DEPARTMENTS = [
  'Municipal Roads Department',
  'Highway Authority',
  'Water & Sanitation Agency',
  'Street Lighting Department',
];
