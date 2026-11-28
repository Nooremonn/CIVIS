export const colors = {
  primary: '#1B2735',
  primaryDark: '#0F1822',
  steel: '#4A6984',
  accent: '#008080',
  background: '#F7F7F5',
  surface: '#FFFFFF',
  text: '#1A1C1B',
  textMuted: '#5B6068',
  border: '#D1D5DB',
  success: '#2E7D32',
  warning: '#D98E04',
  danger: '#BA1A1A',
  statusPending: '#D98E04',
  statusInProgress: '#4A6984',
  statusResolved: '#2E7D32',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

export const typography = {
  title: { fontSize: 28, fontWeight: '700' as const },
  heading: { fontSize: 20, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  caption: { fontSize: 13, fontWeight: '400' as const },
  button: { fontSize: 16, fontWeight: '600' as const },
};

export const shadow = {
  shadowColor: '#1B2735',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};