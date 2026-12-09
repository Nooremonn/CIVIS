const Notification = require('../models/Notification');

const HAZARD_LABELS = {
  pothole: 'Pothole',
  crack: 'Road crack',
  manhole_hazard: 'Open or damaged manhole',
  streetlight_broken: 'Broken streetlight',
};

const hazardLabel = (hazard) => HAZARD_LABELS[hazard] || 'Hazard';

// Fire-and-forget: a notification must never break the action that caused it.
function notify(userId, { type, title, body, reportId }) {
  return Notification.create({ userId, type, title, body, reportId }).catch((err) => {
    console.warn('Notification not saved:', err.message);
  });
}

module.exports = { notify, hazardLabel };
