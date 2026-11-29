const router = require('express').Router();
const auth = require('../middleware/auth');
const {
  register,
  verifyOtp,
  resendOtp,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  requestEmailChange,
  verifyEmailChange,
} = require('../controllers/authController');

router.post('/register', register);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', login);

// Password management
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/change-password', auth, changePassword);

// Account email change: code goes to the new address, then the account switches
router.post('/change-email', auth, requestEmailChange);
router.post('/change-email/verify', auth, verifyEmailChange);

module.exports = router;
