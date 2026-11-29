const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

const isValidEmail = (email) =>
  typeof email === 'string' && email.trim().length <= 254 && EMAIL_RE.test(email.trim());

const PASSWORD_RULES = [
  { test: (p) => p.length >= 8, message: 'at least 8 characters' },
  { test: (p) => /[a-z]/.test(p), message: 'a lowercase letter' },
  { test: (p) => /[A-Z]/.test(p), message: 'an uppercase letter' },
  { test: (p) => /\d/.test(p), message: 'a number' },
  { test: (p) => /[^A-Za-z0-9]/.test(p), message: 'a symbol (like ! @ # $)' },
];

// Returns the list of rules a password does not satisfy (empty = strong).
const passwordIssues = (password) => {
  const value = typeof password === 'string' ? password : '';
  return PASSWORD_RULES.filter((rule) => !rule.test(value)).map((rule) => rule.message);
};

exports.EMAIL_RE = EMAIL_RE;
exports.PASSWORD_RULES = PASSWORD_RULES;
exports.isValidEmail = isValidEmail;
exports.passwordIssues = passwordIssues;
exports.isStrongPassword = (password) => passwordIssues(password).length === 0;
