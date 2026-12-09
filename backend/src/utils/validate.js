// Local part, then a domain with at least one dot and a real-looking TLD.
const EMAIL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

const isValidEmail = (email) => {
  if (typeof email !== 'string') return false;
  const value = email.trim();
  if (!value || value.length > 254) return false;
  if (value.includes('..')) return false;
  const [local, domain] = value.split('@');
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.endsWith('-')) return false;
  return EMAIL_RE.test(value);
};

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
