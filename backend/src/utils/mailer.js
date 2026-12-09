const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const ENV_PATH = path.join(__dirname, '..', '..', '.env');
const HINT = 'Set BREVO_API_KEY (or EMAIL_USER + EMAIL_PASS) in backend/.env to deliver it by email.';

// Credentials are often added while the API is already running, so anything still
// empty is filled from backend/.env before use. Real environment values win.
function fillFromEnvFile() {
  let text;
  try {
    text = fs.readFileSync(ENV_PATH, 'utf8');
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = match[1];
    if (!/^(EMAIL_|SMTP_|MAIL_|BREVO_)/.test(key)) continue;
    const raw = match[2].trim();
    const quoted =
      (raw.startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'"));
    const value = quoted ? raw.slice(1, -1) : raw;
    if (value && !process.env[key]) process.env[key] = value;
  }
}

// An xkeysib- key means Brevo's HTTP API, which needs no SMTP login.
const useBrevoApi = () => {
  fillFromEnvFile();
  return Boolean(process.env.BREVO_API_KEY);
};

const mailConfigured = () => {
  if (useBrevoApi()) return true;
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
};

const mailStatus = () => {
  const brevo = useBrevoApi();
  const smtp = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
  return {
    configured: brevo || smtp,
    sender: process.env.MAIL_FROM || process.env.EMAIL_USER || null,
    transport: brevo
      ? 'brevo-api'
      : process.env.SMTP_HOST
        ? `${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}`
        : process.env.EMAIL_SERVICE || 'gmail',
  };
};

// Gmail by default (EMAIL_PASS must be an App Password), or any SMTP server via SMTP_HOST.
function createTransport() {
  const auth = { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS };
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: String(process.env.SMTP_SECURE) === 'true',
      auth,
    });
  }
  return nodemailer.createTransport({ service: process.env.EMAIL_SERVICE || 'gmail', auth });
}

// "CIVIS" <me@example.com>  ->  { name: 'CIVIS', email: 'me@example.com' }
function senderFrom() {
  const value = (process.env.MAIL_FROM || process.env.EMAIL_USER || '').trim();
  const match = /^"?([^"<]*?)"?\s*<\s*([^>]+)\s*>$/.exec(value);
  if (match) return { name: match[1].trim() || 'CIVIS', email: match[2].trim() };
  return { name: 'CIVIS', email: value };
}

async function sendViaBrevoApi(to, subject, text, html) {
  const sender = senderFrom();
  if (!sender.email) throw new Error('MAIL_FROM is empty, so there is no sender address');
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': process.env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
  });
  const body = await res.text();
  if (!res.ok) {
    let detail = body.slice(0, 200);
    try {
      const parsed = JSON.parse(body);
      if (parsed.message) detail = parsed.message;
    } catch {}
    throw new Error(`Brevo API ${res.status}: ${detail}`);
  }
  try {
    return JSON.parse(body).messageId;
  } catch {
    return undefined;
  }
}

const from = () => process.env.MAIL_FROM || `"CIVIS" <${process.env.EMAIL_USER}>`;

function template({ heading, intro, code, footer, cta = '' }) {
  return `
  <div style="font-family:Segoe UI,Arial,sans-serif;background:#F7F7F5;padding:28px">
    <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;border:1px solid #D1D5DB">
      <div style="font-size:20px;font-weight:700;color:#1B2735;letter-spacing:2px">CIVIS</div>
      <h2 style="color:#1A1C1B;font-size:20px;margin:18px 0 6px">${heading}</h2>
      <p style="color:#5B6068;font-size:14px;line-height:22px;margin:0 0 18px">${intro}</p>
      <div style="background:#F0F4F8;border-radius:12px;padding:18px;text-align:center;font-size:30px;letter-spacing:10px;font-weight:700;color:#1B2735">${code}</div>
      ${cta}
      <p style="color:#5B6068;font-size:13px;line-height:20px;margin:18px 0 0">${footer}</p>
      <p style="color:#9CA3AF;font-size:12px;margin-top:22px">If you did not request this, you can ignore this email.</p>
    </div>
  </div>`;
}

async function send(to, subject, text, html, kind, code, link) {
  if (!mailConfigured()) {
    console.log(`\n[DEV MODE] ${kind} for ${to}: ${code}`);
    if (link) console.log(`[DEV MODE] link: ${link}`);
    console.log(`          ${HINT}\n`);
    return { delivered: false, reason: 'No mail credentials are set in backend/.env' };
  }
  try {
    if (useBrevoApi()) {
      const messageId = await sendViaBrevoApi(to, subject, text, html);
      console.log(`[mail] ${kind} sent to ${to} via Brevo API (${messageId || 'accepted'})`);
      return { delivered: true, messageId, transport: 'brevo-api' };
    }
    const info = await createTransport().sendMail({ from: from(), to, subject, text, html });
    console.log(`[mail] ${kind} sent to ${to} (${info.messageId})`);
    return { delivered: true, messageId: info.messageId, transport: 'smtp' };
  } catch (err) {
    // Never fail signup because the mail server refused: report it and fall back to the code.
    console.error(`[mail] could not send ${kind} to ${to}: ${err.message}`);
    return { delivered: false, reason: err.message };
  }
}

// Checks the credentials up front so a bad key shows up immediately.
async function verifyTransport() {
  if (!mailConfigured()) return false;
  if (useBrevoApi()) {
    const res = await fetch('https://api.brevo.com/v3/account', {
      headers: { 'api-key': process.env.BREVO_API_KEY, accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`Brevo API ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return true;
  }
  await createTransport().verify();
  return true;
}

exports.sendOtpEmail = async (to, otp) => {
  const minutes = Number(process.env.OTP_EXPIRES_MINUTES) || 10;
  return send(
    to,
    'Your CIVIS verification code',
    `Your CIVIS verification code is ${otp}. It expires in ${minutes} minutes.`,
    template({
      heading: 'Verify your email',
      intro: `Use the code below to finish creating your CIVIS account. It expires in ${minutes} minutes.`,
      code: otp,
      footer: 'Enter this code in the app to activate your account.',
    }),
    'verification OTP',
    otp
  );
};

exports.sendPasswordResetEmail = async (to, otp, link) => {
  const minutes = Number(process.env.OTP_EXPIRES_MINUTES) || 10;
  const cta = link
    ? `<a href="${link}" style="display:block;margin-top:18px;padding:14px;background:#1B2735;color:#ffffff;text-align:center;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px">Change my password</a>
       <p style="color:#5B6068;font-size:12px;line-height:18px;margin:14px 0 0;word-break:break-all">Or open this link in your browser:<br />${link}</p>`
    : '';

  return send(
    to,
    'Reset your CIVIS password',
    `Your CIVIS password reset code is ${otp}. It expires in ${minutes} minutes.${link ? `\n\nChange your password: ${link}` : ''}`,
    template({
      heading: 'Reset your password',
      intro: `We received a request to reset the CIVIS password for this address. The link and code expire in ${minutes} minutes.`,
      code: otp,
      footer: 'Tap the button to set a new password, or enter the code in the CIVIS app.',
      cta,
    }),
    'password reset OTP',
    otp,
    link
  );
};

// Code sent to the NEW address when an account changes its email.
exports.sendEmailChangeEmail = async (to, otp, currentEmail) => {
  const minutes = Number(process.env.OTP_EXPIRES_MINUTES) || 10;
  return send(
    to,
    'Confirm your new CIVIS email',
    `Your CIVIS email change code is ${otp}. It expires in ${minutes} minutes.`,
    template({
      heading: 'Confirm your new email',
      intro: `A CIVIS account currently using ${currentEmail} wants to use this address instead. Enter the code below to confirm it. It expires in ${minutes} minutes.`,
      code: otp,
      footer: 'Enter this code in the app to finish the change. Until you confirm, the old address stays active.',
    }),
    'email change OTP',
    otp
  );
};

// Code sent to the signed-in address before a password change.
exports.sendPasswordChangeEmail = async (to, otp) => {
  const minutes = Number(process.env.OTP_EXPIRES_MINUTES) || 10;
  return send(
    to,
    'Confirm your CIVIS password change',
    `Your CIVIS password change code is ${otp}. It expires in ${minutes} minutes.`,
    template({
      heading: 'Confirm your password change',
      intro: `Enter the code below in the CIVIS app to confirm it is you. It expires in ${minutes} minutes.`,
      code: otp,
      footer: 'Your password stays the same until you enter this code and choose a new one.',
    }),
    'password change OTP',
    otp
  );
};

exports.mailConfigured = mailConfigured;
exports.mailStatus = mailStatus;
exports.verifyTransport = verifyTransport;
