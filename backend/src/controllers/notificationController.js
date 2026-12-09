const Notification = require('../models/Notification');

// GET /notifications?limit=50
exports.listNotifications = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit) || 50, 1), 100);
    const [notifications, unread] = await Promise.all([
      Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(limit),
      Notification.countDocuments({ userId: req.user._id, read: false }),
    ]);
    res.json({ unread, notifications });
  } catch (err) {
    next(err);
  }
};

// GET /notifications/unread-count
exports.unreadCount = async (req, res, next) => {
  try {
    const unread = await Notification.countDocuments({ userId: req.user._id, read: false });
    res.json({ unread });
  } catch (err) {
    next(err);
  }
};

// POST /notifications/read  -> marks everything as read
exports.markAllRead = async (req, res, next) => {
  try {
    await Notification.updateMany({ userId: req.user._id, read: false }, { $set: { read: true } });
    res.json({ message: 'Notifications marked as read', unread: 0 });
  } catch (err) {
    next(err);
  }
};
