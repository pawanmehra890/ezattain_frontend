import { DEFAULT_TIMEZONE } from './timezone';

/**
 * Format a date string as "MM-DD-YYYY HH:mm" in the given IANA timezone.
 * Replaces the old timezone-unaware formatDateMDY throughout the app.
 */
export function formatDateMDY(dateString?: string, timezone: string = DEFAULT_TIMEZONE): string {
  if (!dateString) return '-';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '-';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const h = g('hour') === '24' ? '00' : g('hour');
    return `${g('month')}-${g('day')}-${g('year')} ${h}:${g('minute')}`;
  } catch {
    return '-';
  }
}
