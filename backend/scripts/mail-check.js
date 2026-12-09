// Verifies the mail credentials and sends a test OTP.
// Usage: npm run mail:check                      (sends to MAIL_FROM / EMAIL_USER)
//        npm run mail:check -- you@gmail.com
require('dotenv').config();
const { verifyTransport, mailStatus, sendOtpEmail } = require('../src/utils/mailer');

const fromAddress = () => {
  const value = (process.env.MAIL_FROM || '').trim();
  const match = /<([^>]+)>/.exec(value);
  return match ? match[1].trim() : value;
};

const to = process.argv[2] || fromAddress() || process.env.EMAIL_USER;

(async () => {
  const status = mailStatus();
  console.log('Email settings:', JSON.stringify(status));

  if (!status.configured) {
    console.error('\nNo mail credentials in backend/.env, so nothing can be sent.');
    console.error('Brevo: Settings -> SMTP & API -> API keys -> Generate API key, then put');
    console.error('it in backend/.env as BREVO_API_KEY and set MAIL_FROM to a verified sender.');
    process.exit(1);
  }

  try {
    await verifyTransport();
    console.log(status.transport === 'brevo-api' ? 'Brevo API key OK' : 'SMTP login OK');
  } catch (err) {
    console.error('Credentials FAILED:', err.message);
    process.exit(1);
  }

  if (!to) {
    console.error('No recipient: pass one, e.g. npm run mail:check -- you@gmail.com');
    process.exit(1);
  }

  const result = await sendOtpEmail(to, '123456');
  console.log(
    result.delivered
      ? `Test email sent to ${to} (${result.transport})`
      : `Not delivered: ${result.reason}`
  );
  process.exit(result.delivered ? 0 : 1);
})();
