// Verifies the SMTP login and sends a test OTP.
// Usage: npm run mail:check            (sends to EMAIL_USER)
//        npm run mail:check -- you@gmail.com
require('dotenv').config();
const { verifyTransport, mailStatus, sendOtpEmail } = require('../src/utils/mailer');

const to = process.argv[2] || process.env.EMAIL_USER;

(async () => {
  const status = mailStatus();
  console.log('Email settings:', JSON.stringify(status));

  if (!status.configured) {
    console.error('\nEMAIL_USER and EMAIL_PASS are empty in backend/.env, so nothing can be sent.');
    console.error('Gmail: turn on 2-Step Verification, create an App Password, then put the');
    console.error('address in EMAIL_USER and the 16-character App Password in EMAIL_PASS.');
    process.exit(1);
  }

  try {
    await verifyTransport();
    console.log('SMTP login OK');
  } catch (err) {
    console.error('SMTP login FAILED:', err.message);
    process.exit(1);
  }

  if (!to) {
    console.error('No recipient: pass one, e.g. npm run mail:check -- you@gmail.com');
    process.exit(1);
  }

  const result = await sendOtpEmail(to, '123456');
  console.log(result.delivered ? `Test email sent to ${to}` : `Not delivered: ${result.reason}`);
  process.exit(result.delivered ? 0 : 1);
})();
