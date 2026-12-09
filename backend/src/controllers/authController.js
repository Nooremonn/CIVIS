const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const { attachOtp } = require('../utils/otp');
const {
  sendOtpEmail,
  sendPasswordResetEmail,
  sendEmailChangeEmail,
  sendPasswordChangeEmail,
} = require('../utils/mailer');
const { isValidEmail, passwordIssues } = require('../utils/validate');
const { signResetToken } = require('../utils/resetToken');
const { notify } = require('../utils/notify');

const MAX_OTP_ATTEMPTS = 5;
const otpMinutes = () => Number(process.env.OTP_EXPIRES_MINUTES) || 10;

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, isVerified: u.isVerified });

const weakPasswordMessage = (issues) => `Choose a stronger password: add ${issues.join(', ')}.`;

// While no email account is configured, the code is useless in the server console only,
// so it is also returned to the app (never in production).
const devCode = (otp) => (process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {});

// POST /auth/register  -> creates unverified user and emails the OTP
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'name, email and password are required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Add a correct email address, like name@gmail.com.' });
    }
    const issues = passwordIssues(password);
    if (issues.length > 0) {
      return res.status(400).json({ message: weakPasswordMessage(issues), passwordIssues: issues });
    }

    let user = await User.findOne({ email: email.trim().toLowerCase() });
    if (user && user.isVerified) {
      return res.status(409).json({ message: 'Email already registered' });
    }
    if (user) {
      // registered earlier but never verified: let them start again
      user.name = name;
      user.password = password;
      user.phone = phone;
    } else {
      user = new User({ name, email, password, phone });
    }

    const otp = await attachOtp(user);
    await user.save();
    const mail = await sendOtpEmail(user.email, otp);

    res.status(201).json({
      message: mail.delivered
        ? `We emailed a 6-digit code to ${user.email}.`
        : 'Registered. Check your email for the 6-digit OTP.',
      email: user.email,
      mailDelivered: mail.delivered,
      ...(mail.delivered ? {} : devCode(otp)),
    });
  } catch (err) {
    next(err);
  }
};

// POST /auth/verify-otp  { email, otp }
exports.verifyOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ message: 'email and otp are required' });

    const user = await User.findOne({ email: email.toLowerCase() }).select('+otpHash +otpExpires +otpAttempts');
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isVerified) return res.status(400).json({ message: 'Already verified, please login' });
    if (!user.otpHash || !user.otpExpires) {
      return res.status(400).json({ message: 'No OTP requested. Use resend-otp.' });
    }
    if (user.otpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({ message: 'Too many wrong attempts. Request a new OTP.' });
    }
    if (user.otpExpires < new Date()) {
      return res.status(400).json({ message: 'OTP expired. Request a new one.' });
    }

    const ok = await bcrypt.compare(String(otp), user.otpHash);
    if (!ok) {
      user.otpAttempts += 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect OTP' });
    }

    user.isVerified = true;
    user.otpHash = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;
    await user.save();

    notify(user._id, {
      type: 'welcome',
      title: 'Welcome to CIVIS',
      body: 'Your email is verified. Report a hazard and it goes straight to the right department.',
    });

    res.json({ message: 'Email verified', token: signToken(user._id), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
};

// POST /auth/resend-otp  { email }
exports.resendOtp = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'email is required' });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isVerified) return res.status(400).json({ message: 'Already verified, please login' });

    const otp = await attachOtp(user);
    await user.save();
    const mail = await sendOtpEmail(user.email, otp);
    res.json({
      message: mail.delivered ? `A new code was emailed to ${user.email}` : 'A new OTP has been sent',
      mailDelivered: mail.delivered,
      ...(mail.delivered ? {} : devCode(otp)),
    });
  } catch (err) {
    next(err);
  }
};

// POST /auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'email and password are required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Add a correct email address, like name@gmail.com.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    if (!user.isVerified) {
      return res.status(403).json({ message: 'Email not verified. Please verify your OTP.' });
    }

    notify(user._id, {
      type: 'login',
      title: 'New sign-in',
      body: 'You signed in to your CIVIS account. If this was not you, change your password now.',
    });

    res.json({ token: signToken(user._id), user: publicUser(user) });
  } catch (err) {
    next(err);
  }
};

// POST /auth/forgot-password  { email }  -> emails a reset code
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!isValidEmail(email || '')) {
      return res.status(400).json({ message: 'Add a correct email address, like name@gmail.com.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return res.status(404).json({ message: 'No CIVIS account uses this email address.' });

    const otp = crypto.randomInt(100000, 1000000).toString();
    const minutes = otpMinutes();
    user.resetOtpHash = await bcrypt.hash(otp, 8);
    user.resetOtpExpires = new Date(Date.now() + minutes * 60 * 1000);
    user.resetOtpAttempts = 0;
    await user.save();

    // Link for the email: opens a page in the browser where they set a new password.
    const base = (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const link = `${base}/reset-password?token=${signResetToken(user._id)}`;

    const mail = await sendPasswordResetEmail(user.email, otp, link);
    res.json({
      message: mail.delivered
        ? `We emailed a reset link and code to ${user.email}.`
        : 'Reset link and code generated. Check the server console for them.',
      email: user.email,
      mailDelivered: mail.delivered,
      ...(mail.delivered ? {} : { ...devCode(otp), devResetLink: link }),
    });
  } catch (err) {
    next(err);
  }
};

// POST /auth/verify-reset-otp  { email, otp }  -> step before the new-password screen
exports.verifyResetOtp = async (req, res, next) => {
  try {
    const { email, otp } = req.body;
    if (!isValidEmail(email || '')) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!otp || String(otp).length !== 6) {
      return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );
    if (!user) return res.status(404).json({ message: 'No CIVIS account uses this email address.' });
    if (!user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'No reset code requested. Use "Forgot password" first.' });
    }
    if (user.resetOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({ message: 'Too many wrong attempts. Request a new code.' });
    }
    if (user.resetOtpExpires < new Date()) {
      return res.status(400).json({ message: 'That code expired. Request a new one.' });
    }

    const ok = await bcrypt.compare(String(otp), user.resetOtpHash);
    if (!ok) {
      user.resetOtpAttempts += 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect code' });
    }

    res.json({ message: 'Code verified. Choose your new password.', email: user.email });
  } catch (err) {
    next(err);
  }
};

// POST /auth/reset-password  { email, otp, password }
exports.resetPassword = async (req, res, next) => {
  try {
    const { email, otp, password } = req.body;
    if (!isValidEmail(email || '')) {
      return res.status(400).json({ message: 'Enter a valid email address.' });
    }
    if (!otp || String(otp).length !== 6) {
      return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    }
    const issues = passwordIssues(password);
    if (issues.length > 0) {
      return res.status(400).json({ message: weakPasswordMessage(issues), passwordIssues: issues });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );
    if (!user) return res.status(404).json({ message: 'No CIVIS account uses this email address.' });
    if (!user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'No reset code requested. Use "Forgot password" first.' });
    }
    if (user.resetOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({ message: 'Too many wrong attempts. Request a new code.' });
    }
    if (user.resetOtpExpires < new Date()) {
      return res.status(400).json({ message: 'That code expired. Request a new one.' });
    }

    const ok = await bcrypt.compare(String(otp), user.resetOtpHash);
    if (!ok) {
      user.resetOtpAttempts += 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect code' });
    }

    user.password = password;
    user.isVerified = true; // proving access to the inbox also verifies the email
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    user.resetOtpAttempts = 0;
    await user.save();

    res.json({ message: 'Password updated. You can log in with your new password.' });
  } catch (err) {
    next(err);
  }
};

// Checks a password-change code without using it up. Returns an error text or null.
const passwordCodeProblem = async (user, otp) => {
  if (!user.resetOtpHash || !user.resetOtpExpires) {
    return 'No code requested yet. Send a code to your email first.';
  }
  if (user.resetOtpAttempts >= MAX_OTP_ATTEMPTS) {
    return 'Too many wrong attempts. Send a new code.';
  }
  if (user.resetOtpExpires < new Date()) {
    return 'That code expired. Send a new one.';
  }
  const ok = await bcrypt.compare(String(otp), user.resetOtpHash);
  if (!ok) {
    user.resetOtpAttempts += 1;
    await user.save();
    return 'Incorrect code';
  }
  return null;
};

// POST /auth/change-password/request  (token)  -> emails a code to the signed-in address
exports.requestPasswordChangeOtp = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) return res.status(401).json({ message: 'User no longer exists' });

    const otp = crypto.randomInt(100000, 1000000).toString();
    const minutes = otpMinutes();
    user.resetOtpHash = await bcrypt.hash(otp, 8);
    user.resetOtpExpires = new Date(Date.now() + minutes * 60 * 1000);
    user.resetOtpAttempts = 0;
    await user.save();

    const mail = await sendPasswordChangeEmail(user.email, otp);
    res.json({
      message: mail.delivered
        ? `We emailed a 6-digit code to ${user.email}.`
        : 'Code generated. Check the server console for it.',
      email: user.email,
      mailDelivered: mail.delivered,
      ...(mail.delivered ? {} : devCode(otp)),
    });
  } catch (err) {
    next(err);
  }
};

// POST /auth/change-password/verify  (token)  { otp }  -> step before the new-password screen
exports.verifyPasswordChangeOtp = async (req, res, next) => {
  try {
    const { otp } = req.body;
    if (!otp || String(otp).length !== 6) {
      return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    }

    const user = await User.findById(req.user._id).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );
    if (!user) return res.status(401).json({ message: 'User no longer exists' });

    const problem = await passwordCodeProblem(user, otp);
    if (problem) return res.status(400).json({ message: problem });

    res.json({ message: 'Code verified. Choose your new password.', email: user.email });
  } catch (err) {
    next(err);
  }
};

// POST /auth/change-password  (token)  { otp, newPassword }  -> after /change-password/verify
exports.changePassword = async (req, res, next) => {
  try {
    const { otp, newPassword } = req.body;
    if (!otp || !newPassword) {
      return res.status(400).json({ message: 'otp and newPassword are required' });
    }

    const issues = passwordIssues(newPassword);
    if (issues.length > 0) {
      return res.status(400).json({ message: weakPasswordMessage(issues), passwordIssues: issues });
    }

    const user = await User.findById(req.user._id).select(
      '+password +resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );
    if (!user) return res.status(401).json({ message: 'User no longer exists' });

    const problem = await passwordCodeProblem(user, otp);
    if (problem) return res.status(400).json({ message: problem });

    if (await user.matchPassword(newPassword)) {
      return res.status(400).json({ message: 'Choose a password you have not used before.' });
    }

    user.password = newPassword;
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    user.resetOtpAttempts = 0;
    await user.save();

    notify(user._id, {
      type: 'account',
      title: 'Password changed',
      body: 'Your CIVIS password was updated from the app.',
    });

    res.json({ message: 'Password changed.' });
  } catch (err) {
    next(err);
  }
};

// POST /auth/change-email  (token)  { email }  -> sends an OTP to the new address
exports.requestEmailChange = async (req, res, next) => {
  try {
    const nextEmail = String(req.body.email || '').trim().toLowerCase();
    if (!isValidEmail(nextEmail)) {
      return res.status(400).json({ message: 'Add a correct email address, like name@gmail.com.' });
    }
    if (nextEmail === req.user.email) {
      return res.status(400).json({ message: 'That is already your email address.' });
    }
    const taken = await User.findOne({ email: nextEmail });
    if (taken) {
      return res.status(409).json({ message: 'Another CIVIS account already uses this email.' });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const minutes = otpMinutes();
    const user = await User.findById(req.user._id);
    user.pendingEmail = nextEmail;
    user.emailOtpHash = await bcrypt.hash(otp, 8);
    user.emailOtpExpires = new Date(Date.now() + minutes * 60 * 1000);
    user.emailOtpAttempts = 0;
    await user.save();

    const mail = await sendEmailChangeEmail(nextEmail, otp, user.email);
    res.json({
      message: mail.delivered
        ? `We emailed a 6-digit code to ${nextEmail}.`
        : 'Code generated. Check the server console for it.',
      email: nextEmail,
      currentEmail: user.email,
      mailDelivered: mail.delivered,
      ...(mail.delivered ? {} : devCode(otp)),
    });
  } catch (err) {
    next(err);
  }
};

// POST /auth/change-email/verify  (token)  { otp } -> switches the account to the new address
exports.verifyEmailChange = async (req, res, next) => {
  try {
    const { otp } = req.body;
    if (!otp) return res.status(400).json({ message: 'Enter the 6-digit code from your new email.' });

    const user = await User.findById(req.user._id).select('+emailOtpHash +emailOtpExpires +emailOtpAttempts');
    if (!user) return res.status(401).json({ message: 'User no longer exists' });
    if (!user.pendingEmail || !user.emailOtpHash || !user.emailOtpExpires) {
      return res.status(400).json({ message: 'No email change requested. Add the new address first.' });
    }
    if (user.emailOtpAttempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({ message: 'Too many wrong attempts. Start the change again.' });
    }
    if (user.emailOtpExpires < new Date()) {
      return res.status(400).json({ message: 'That code expired. Start the change again.' });
    }

    const ok = await bcrypt.compare(String(otp), user.emailOtpHash);
    if (!ok) {
      user.emailOtpAttempts += 1;
      await user.save();
      return res.status(400).json({ message: 'Incorrect code' });
    }

    user.email = user.pendingEmail;
    user.pendingEmail = undefined;
    user.emailOtpHash = undefined;
    user.emailOtpExpires = undefined;
    user.emailOtpAttempts = 0;
    user.isVerified = true;
    await user.save();

    notify(user._id, {
      type: 'account',
      title: 'Email updated',
      body: `Your account email is now ${user.email}.`,
    });

    res.json({
      message: `Email updated to ${user.email}.`,
      token: signToken(user._id),
      user: publicUser(user),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ message: 'Another CIVIS account already uses this email.' });
    }
    next(err);
  }
};
