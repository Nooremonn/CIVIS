// One-time setup: writes the sender address + app password into backend/.env and
// proves they work, so OTP codes go to the inbox instead of the app.
// Usage: npm run mail:setup
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ENV_PATH = path.join(__dirname, '..', '.env');

function upsertEnv(content, key, value) {
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, 'm');
  if (pattern.test(content)) return content.replace(pattern, line);
  const trimmed = content.replace(/\s*$/, '');
  return `${trimmed}${eol}${line}${eol}`;
}

(async () => {
  console.log('\nCIVIS email setup');
  console.log('Codes are shown in the app because EMAIL_USER / EMAIL_PASS are empty.\n');
  console.log('Gmail: enable 2-Step Verification, then create an App Password at');
  console.log('https://myaccount.google.com/apppasswords and paste it below.\n');

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });

  // One line queue for every question: works whether the answers are typed or piped.
  const buffered = [];
  const waiting = [];
  let muted = false;
  rl.on('line', (line) => {
    if (waiting.length) waiting.shift()(line);
    else buffered.push(line);
  });

  const echo = rl._writeToOutput.bind(rl);
  rl._writeToOutput = (text) => {
    if (!muted) return echo(text);
    echo(text.replace(/[^\r\n]/g, '*'));
  };

  const readValue = async (question, { secret = false } = {}) => {
    process.stdout.write(question);
    muted = secret;
    const answer = await (buffered.length ? Promise.resolve(buffered.shift()) : new Promise((r) => waiting.push(r)));
    muted = false;
    process.stdout.write('\n');
    return answer.trim();
  };

  const address = (await readValue('Sender email address (the account that sends OTPs): ')).toLowerCase();
  const raw = await readValue('App password (16 characters, typed as stars): ', { secret: true });
  rl.close();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    console.error('That is not a valid email address.');
    process.exit(1);
  }

  const password = raw.replace(/\s+/g, '');
  if (password.length < 8) {
    console.error('That password is too short — paste the 16-character App Password.');
    process.exit(1);
  }

  let env = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  env = upsertEnv(env, 'EMAIL_USER', address);
  env = upsertEnv(env, 'EMAIL_PASS', password);
  fs.writeFileSync(ENV_PATH, env);
  console.log(`\nSaved EMAIL_USER and EMAIL_PASS to backend/.env (${address}).`);

  // Use the new values in this process too, then prove the login and send a test.
  process.env.EMAIL_USER = address;
  process.env.EMAIL_PASS = password;
  const { verifyTransport, sendOtpEmail, mailStatus } = require('../src/utils/mailer');

  console.log(`Transport: ${mailStatus().transport}`);
  try {
    await verifyTransport();
    console.log('SMTP login OK');
  } catch (err) {
    console.error('\nSMTP login FAILED:', err.message);
    console.error('Gmail needs an App Password (not your normal password) and 2-Step Verification on.');
    console.error('Any other provider: also set SMTP_HOST, SMTP_PORT, SMTP_SECURE and MAIL_FROM in backend/.env.');
    process.exit(1);
  }

  const result = await sendOtpEmail(address, '123456');
  if (!result.delivered) {
    console.error('\nLogin worked but the test email was refused:', result.reason);
    process.exit(1);
  }

  console.log(`\nTest email sent to ${address} — check the inbox (and spam).`);
  console.log('Now restart the API so it picks up the new values, then register in the app:');
  console.log('the OTP will arrive by email and the code box disappears from the app.\n');
})();
