const router = require('express').Router();
const adminAuth = require('../middleware/adminAuth');
const {
  login, listReports, updateStatus, stats,
} = require('../controllers/adminController');

router.post('/login', login);
router.get('/reports', adminAuth, listReports);
router.patch('/reports/:id/status', adminAuth, updateStatus);
router.get('/stats', adminAuth, stats);

module.exports = router;
