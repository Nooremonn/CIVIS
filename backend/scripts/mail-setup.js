// One-time setup: proves the sender works, then writes the settings into backend/.env
// so OTP codes go to the inbox instead of the app.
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

// Every entry is free: Brevo gives 300 emails/day, Gmail App Passwords have no fee.
const PROVIDERS = {
  1: {
    key: 'brevo',
    name: 'Brevo',
    host: 'smtp-relay.brevo.com',
    port: '587',
    secure: 'false',
    userPrompt: 'Brevo SMTP login (Settings > SMTP & API > SMTP, like 9xxxxx@smtp-brevo.com): ',
    passPrompt: 'Brevo SMTP key (same page, looks like xsmtpsib-...): ',
  },
  2: {
    key: 'gmail',
    name: 'Gmail',
    userPrompt: 'Gmail address: ',
    passPrompt: 'Gmail App Password (16 characters): ',
  },
  3: {
    key: 'custom',
    name: 'SMTP server',
    userPrompt: 'SMTP login / username: ',
    passPrompt: 'SMTP password: ',
  },
};

(async () => {
  console.log('\nCIVIS email setup');
  console.log('Codes are shown in the app because EMAIL_USER / EMAIL_PASS are empty.');
  console.log('Nothing here costs money.\n');
  console.log('  1) Brevo      free 300 emails/day  (sender must be verified in Brevo first)');
  console.log('  2) Gmail      free, needs an App Password (https://myaccount.google.com/apppasswords)');
  console.log('  3) Other      any SMTP server\n');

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

  const choice = (await readValue('Send with [1/2/3]: ')) || '1';
  const provider = PROVIDERS[choice] || PROVIDERS[1];

  const sender = (await readValue('From address (the sender shown to users): ')).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender)) {
    console.error('That is not a valid email address.');
    process.exit(1);
  }

  let login;
  let host = provider.host;
  let port = provider.port;
  let secure = provider.secure;
  if (provider.key === 'gmail') {
    login = sender; // Gmail always sends as the signed-in account
  } else if (provider.key === 'custom') {
    login = await readValue(provider.userPrompt);
    host = await readValue('SMTP host (e.g. smtp.example.com): ');
    port = (await readValue('SMTP port [587]: ')) || '587';
    secure = String(port) === '465' ? 'true' : 'false';
  } else {
    login = await readValue(provider.userPrompt);
    if (!login.includes('@')) login = `${login}@smtp-brevo.com`;
  }

  const secret = (await readValue(provider.passPrompt, { secret: true })).replace(/\s+/g, '');
  rl.close();

  if (secret.length < 8) {
    console.error('That password / key is too short. Copy the full value.');
    process.exit(1);
  }
  if (!login) {
    console.error('The SMTP login is required.');
    process.exit(1);
  }

  // Use the new values in this process, then prove them before saving anything:
  // a rejected login must not leave broken credentials in backend/.env.
  process.env.EMAIL_USER = login;
  process.env.EMAIL_PASS = secret;
  process.env.EMAIL_SERVICE = provider.key === 'gmail' ? 'gmail' : '';
  process.env.SMTP_HOST = host || '';
  process.env.SMTP_PORT = port || '';
  process.env.SMTP_SECURE = secure || '';
  process.env.MAIL_FROM = `"CIVIS" <${sender}>`;

  const { verifyTransport, sendOtpEmail, mailStatus } = require('../src/utils/mailer');

  console.log(`\nTransport: ${mailStatus().transport}`);
  try {
    await verifyTransport();
    console.log('SMTP login OK');
  } catch (err) {
    console.error('\nSMTP login FAILED:', err.message);
    console.error('Nothing was saved, so the app keeps working as it is.');
    if (provider.key === 'brevo') {
      console.error('Brevo: use the SMTP login and SMTP key from Settings > SMTP & API (not your web password).');
    }
    if (provider.key === 'gmail') {
      console.error('Gmail: needs 2-Step Verification and a 16-character App Password, not your login password.');
    }
    process.exit(1);
  }

  const result = await sendOtpEmail(sender, '123456');
  if (!result.delivered) {
    console.error('\nLogin worked but the test email was refused:', result.reason);
    if (provider.key === 'brevo') {
      console.error('Brevo refuses sends until the From address is a verified sender:');
      console.error('Settings > Senders, Domains & Dedicated IPs > Senders > Add a sender.');
    }
    console.error('Nothing was saved, so the app keeps working as it is.');
    process.exit(1);
  }

  let env = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  env = upsertEnv(env, 'EMAIL_USER', login);
  env = upsertEnv(env, 'EMAIL_PASS', secret);
  env = upsertEnv(env, 'EMAIL_SERVICE', provider.key === 'gmail' ? 'gmail' : '');
  env = upsertEnv(env, 'SMTP_HOST', host || '');
  env = upsertEnv(env, 'SMTP_PORT', port || '');
  env = upsertEnv(env, 'SMTP_SECURE', secure || '');
  env = upsertEnv(env, 'MAIL_FROM', `"CIVIS" <${sender}>`);
  fs.writeFileSync(ENV_PATH, env);
  console.log(`\nSaved the ${provider.name} settings to backend/.env.`);
  console.log(`Test email sent to ${sender} — check the inbox (and spam).`);
  console.log('The running API picks the values up on its next send, so register in the app now:');
  console.log('the OTP arrives by email and the "YOUR CODE" box disappears from the screen.\n');
})();
