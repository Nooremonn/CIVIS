require('dotenv').config();
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { mailStatus, verifyTransport } = require('./src/utils/mailer');

// Some shells export PORT=0; fall back to 5000 instead of a random port.
const configured = Number(process.env.PORT);
const PORT = Number.isInteger(configured) && configured > 0 ? configured : 5000;

connectDB().then(() => {
  // 0.0.0.0 lets your phone (same Wi-Fi) reach the server
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`CIVIS API running on port ${PORT}`);
    console.log(`Health check: http://localhost:${PORT}/health`);

    const mail = mailStatus();
    if (!mail.configured) {
      console.warn('Email delivery: OFF (EMAIL_USER / EMAIL_PASS not set) - codes go to the app.');
    } else {
      verifyTransport()
        .then(() => console.log(`Email delivery: ON via ${mail.transport} as ${mail.sender}`))
        .catch((err) => console.error(`Email delivery: LOGIN FAILED (${err.message}) - check EMAIL_PASS`));
    }
  });

  const shutdown = async () => {
    server.close();
    await connectDB.stop().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
});
