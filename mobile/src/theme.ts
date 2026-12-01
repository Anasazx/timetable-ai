// Same palette as the Angular frontend (styles.css)
export const colors = {
  ink: '#182230',
  muted: '#697586',
  line: '#e5e9f0',
  surface: '#ffffff',
  canvas: '#f5f7fb',
  accent: '#4f46e5',
  accentDark: '#3730a3',
  accentSoft: '#eef2ff',
  error: '#b42318',
  errorSoft: '#fff6f6',
  errorLine: '#ffd5d5',
  warning: '#855d00',
  warningSoft: '#fffaf0',
  success: '#18794e',
  successSoft: '#e8f7ed',
};

export const radius = { sm: 8, md: 12, lg: 18 };

export const DAYS = [
  { key: 'Lundi', label: 'Monday', short: 'Mon', weekday: 1 },
  { key: 'Mardi', label: 'Tuesday', short: 'Tue', weekday: 2 },
  { key: 'Mercredi', label: 'Wednesday', short: 'Wed', weekday: 3 },
  { key: 'Jeudi', label: 'Thursday', short: 'Thu', weekday: 4 },
  { key: 'Vendredi', label: 'Friday', short: 'Fri', weekday: 5 },
  { key: 'Samedi', label: 'Saturday', short: 'Sat', weekday: 6 },
  { key: 'Dimanche', label: 'Sunday', short: 'Sun', weekday: 0 },
] as const;

export function dayLabel(key: string): string {
  return DAYS.find((d) => d.key === key)?.label ?? key;
}
