const router = require('express').Router();
const auth = require('../middleware/auth');
const {
  register,
  verifyOtp,
  resendOtp,
  login,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  requestPasswordChangeOtp,
  verifyPasswordChangeOtp,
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
// Forgot password: verify the emailed code first, then the new-password screen sets it
router.post('/verify-reset-otp', verifyResetOtp);
router.post('/reset-password', resetPassword);
// Password change: code to the signed-in address, verify it, then set the new one
router.post('/change-password/request', auth, requestPasswordChangeOtp);
router.post('/change-password/verify', auth, verifyPasswordChangeOtp);
router.post('/change-password', auth, changePassword);

// Account email change: code goes to the new address, then the account switches
router.post('/change-email', auth, requestEmailChange);
router.post('/change-email/verify', auth, verifyEmailChange);

module.exports = router;
