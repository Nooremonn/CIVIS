export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

export function isValidEmail(value: string) {
  const email = value.trim();
  return email.length <= 254 && EMAIL_RE.test(email);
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
