const router = require('express').Router();
const { showResetPage, submitResetPage } = require('../controllers/passwordPageController');

// Opened straight from the link in the reset email.
router.get('/reset-password', showResetPage);
router.post('/reset-password', submitResetPage);

module.exports = router;
