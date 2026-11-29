const User = require('../models/User');
const { verifyResetToken } = require('../utils/resetToken');
const { passwordIssues } = require('../utils/validate');

function page(title, body, status = 200) {
  return {
    status,
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${title} · CIVIS</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F7F7F5;font-family:'Segoe UI',Arial,sans-serif;padding:24px}
  .card{width:100%;max-width:420px;background:#fff;border:1px solid #D1D5DB;border-radius:16px;padding:28px}
  .brand{font-weight:700;letter-spacing:3px;color:#1B2735;font-size:18px}
  h1{font-size:20px;color:#1A1C1B;margin:16px 0 6px}
  p{color:#5B6068;font-size:14px;line-height:22px;margin:0 0 16px}
  label{display:block;font-size:13px;font-weight:600;color:#1A1C1B;margin:14px 0 6px}
  input{width:100%;padding:13px 14px;border:1px solid #D1D5DB;border-radius:12px;font-size:16px}
  input:focus{outline:2px solid #4A6984;border-color:#4A6984}
  button{width:100%;margin-top:20px;padding:15px;border:0;border-radius:12px;background:#1B2735;color:#fff;font-size:16px;font-weight:600;cursor:pointer}
  .err{background:#FEE2E2;color:#BA1A1A;padding:12px;border-radius:12px;font-size:13px;margin-bottom:8px}
  .ok{background:#DCFCE7;color:#166534;padding:12px;border-radius:12px;font-size:13px}
  .hint{font-size:12px;color:#5B6068;margin-top:14px}
</style>
</head>
<body><div class="card">
<div class="brand">CIVIS</div>
<h1>${title}</h1>
${body}
</div></body></html>`,
  };
}

const render = (res, title, body, status = 200) => {
  const out = page(title, body, status);
  res.status(out.status).type('html').send(out.html);
};

// GET /reset-password?token=...
exports.showResetPage = (req, res) => {
  try {
    verifyResetToken(req.query.token);
  } catch {
    return render(
      res,
      'Link expired',
      '<p>This password link is invalid or has expired. Open the CIVIS app and choose "Forgot password" to get a new one.</p>',
      400
    );
  }

  render(
    res,
    'Choose a new password',
    `<p>Set a new password for your CIVIS account.</p>
     <form method="POST" action="/reset-password">
       <input type="hidden" name="token" value="${String(req.query.token).replace(/"/g, '&quot;')}" />
       <label for="password">New password</label>
       <input id="password" name="password" type="password" autocomplete="new-password" required />
       <label for="confirm">Confirm new password</label>
       <input id="confirm" name="confirm" type="password" autocomplete="new-password" required />
       <button type="submit">Update password</button>
     </form>
     <p class="hint">Use at least 8 characters with upper and lower case letters, a number and a symbol.</p>`
  );
};

// POST /reset-password (the form above)
exports.submitResetPage = async (req, res) => {
  let userId;
  try {
    userId = verifyResetToken(req.body.token);
  } catch {
    return render(res, 'Link expired', '<p>This password link has expired. Request a new one from the app.</p>', 400);
  }

  const { password, confirm } = req.body;
  const error = (message) =>
    render(
      res,
      'Choose a new password',
      `<div class="err">${message}</div>
       <form method="POST" action="/reset-password">
         <input type="hidden" name="token" value="${String(req.body.token).replace(/"/g, '&quot;')}" />
         <label for="password">New password</label>
         <input id="password" name="password" type="password" required />
         <label for="confirm">Confirm new password</label>
         <input id="confirm" name="confirm" type="password" required />
         <button type="submit">Update password</button>
       </form>`,
      400
    );

  if (!password || password !== confirm) return error('The two passwords do not match.');
  const issues = passwordIssues(password);
  if (issues.length > 0) return error(`Choose a stronger password: add ${issues.join(', ')}.`);

  const user = await User.findById(userId);
  if (!user) return render(res, 'Account not found', '<p>This account no longer exists.</p>', 404);

  user.password = password;
  user.isVerified = true;
  user.resetOtpHash = undefined;
  user.resetOtpExpires = undefined;
  user.resetOtpAttempts = 0;
  await user.save();

  render(
    res,
    'Password updated',
    `<div class="ok">Your password has been changed.</div>
     <p class="hint">Open the CIVIS app and log in with your new password.</p>`
  );
};
