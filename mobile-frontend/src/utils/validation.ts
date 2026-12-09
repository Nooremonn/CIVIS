// Local part, then a domain with at least one dot and a real-looking TLD.
export const EMAIL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)*\.[A-Za-z]{2,}$/;

/** The one message the app shows when an email does not look real. */
export const EMAIL_ERROR = 'Add a correct email address, like name@gmail.com.';

export function isValidEmail(value: string) {
  const email = value.trim();
  if (email.length === 0 || email.length > 254) return false;
  if (email.includes('..')) return false;
  const [local, domain] = email.split('@');
  if (!local || !domain) return false;
  if (local.startsWith('.') || local.endsWith('.')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.endsWith('-')) return false;
  return EMAIL_RE.test(email);
}

/** Returns the message to show under an email field, or '' when it is fine. */
export function emailError(value: string) {
  return isValidEmail(value) ? '' : EMAIL_ERROR;
}

export const PASSWORD_RULES: { label: string; test: (p: string) => boolean }[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'A lowercase letter', test: (p) => /[a-z]/.test(p) },
  { label: 'An uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { label: 'A number', test: (p) => /\d/.test(p) },
  { label: 'A symbol (! @ # $ …)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export type PasswordStrength = {
  score: number; // 0-5 satisfied rules
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  color: string;
  percent: number; // 0-100 for the bar
  problems: string[]; // rules still missing
  isStrong: boolean;
};

export function passwordStrength(password: string): PasswordStrength {
  const problems = PASSWORD_RULES.filter((rule) => !rule.test(password)).map((rule) => rule.label);
  const score = PASSWORD_RULES.length - problems.length;

  const { label, color } =
    score <= 2
      ? { label: 'Weak' as const, color: '#BA1A1A' }
      : score === 3
      ? { label: 'Fair' as const, color: '#D98E04' }
      : score === 4
      ? { label: 'Good' as const, color: '#4A6984' }
      : { label: 'Strong' as const, color: '#2E7D32' };

  return {
    score,
    label,
    color,
    percent: Math.round((score / PASSWORD_RULES.length) * 100),
    problems,
    isStrong: problems.length === 0,
  };
}
