const nodemailer = require('nodemailer');

const mailConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

const mailStatus = () => ({
  configured: mailConfigured(),
  sender: process.env.EMAIL_USER || null,
  transport: process.env.SMTP_HOST ? `${process.env.SMTP_HOST}:${process.env.SMTP_PORT || 587}` : process.env.EMAIL_SERVICE || 'gmail',
});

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
    console.log('          Set EMAIL_USER and EMAIL_PASS in backend/.env to deliver it by email.\n');
    return { delivered: false, reason: 'EMAIL_USER / EMAIL_PASS are not set' };
  }
  try {
    const info = await createTransport().sendMail({ from: from(), to, subject, text, html });
    console.log(`[mail] ${kind} sent to ${to} (${info.messageId})`);
    return { delivered: true, messageId: info.messageId };
  } catch (err) {
    // Never fail signup because the mail server refused: report it and fall back to the code.
    console.error(`[mail] could not send ${kind} to ${to}: ${err.message}`);
    return { delivered: false, reason: err.message };
  }
}

// Checks the SMTP login at boot so a wrong App Password shows up immediately.
async function verifyTransport() {
  if (!mailConfigured()) return false;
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

exports.mailConfigured = mailConfigured;
exports.mailStatus = mailStatus;
exports.verifyTransport = verifyTransport;
