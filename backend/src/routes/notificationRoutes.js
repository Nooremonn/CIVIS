const router = require('express').Router();
const auth = require('../middleware/auth');
const { listNotifications, unreadCount, markAllRead } = require('../controllers/notificationController');

router.use(auth);

router.get('/', listNotifications);
router.get('/unread-count', unreadCount);
router.post('/read', markAllRead);

module.exports = router;
