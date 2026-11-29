const jwt = require('jsonwebtoken');

// Short-lived token for the "change your password" link in the email.
exports.signResetToken = (userId) =>
  jwt.sign({ id: String(userId), scope: 'reset' }, process.env.JWT_SECRET, { expiresIn: '30m' });

exports.verifyResetToken = (token) => {
  const data = jwt.verify(String(token || ''), process.env.JWT_SECRET);
  if (data.scope !== 'reset') throw new Error('Not a reset token');
  return data.id;
};
