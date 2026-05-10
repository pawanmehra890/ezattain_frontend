/**
 * timezone.ts
 * Utilities for timezone-aware date/time formatting across the app.
 * Uses the Intl API (built-in, no extra dependency needed).
 */

/**
 * The browser's local IANA timezone, used as the default when the user
 * has not yet saved a preference in their profile.
 * Falls back to 'America/New_York' in non-browser environments (SSR).
 */
// export const DEFAULT_TIMEZONE: string =
//   typeof Intl !== 'undefined'
//     ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York'
//     : 'America/New_York';

export const DEFAULT_TIMEZONE:string = 'America/New_York';

export const TIMEZONE_LIST: { label: string; value: string }[] = [
  { label: 'Pacific/Midway (UTC-11:00)', value: 'Pacific/Midway' },
  { label: 'Pacific/Honolulu – Hawaii (UTC-10:00)', value: 'Pacific/Honolulu' },
  { label: 'America/Anchorage – Alaska (UTC-09:00)', value: 'America/Anchorage' },
  { label: 'America/Los_Angeles – Pacific Time (UTC-08:00)', value: 'America/Los_Angeles' },
  { label: 'America/Denver – Mountain Time (UTC-07:00)', value: 'America/Denver' },
  { label: 'America/Phoenix – Arizona (UTC-07:00)', value: 'America/Phoenix' },
  { label: 'America/Chicago – Central Time (UTC-06:00)', value: 'America/Chicago' },
  { label: 'America/New_York – Eastern Time (UTC-05:00)', value: 'America/New_York' },
  { label: 'America/Halifax – Atlantic Time (UTC-04:00)', value: 'America/Halifax' },
  { label: 'America/St_Johns – Newfoundland (UTC-03:30)', value: 'America/St_Johns' },
  { label: 'America/Sao_Paulo – Brasília (UTC-03:00)', value: 'America/Sao_Paulo' },
  { label: 'America/Argentina/Buenos_Aires (UTC-03:00)', value: 'America/Argentina/Buenos_Aires' },
  { label: 'Atlantic/Azores (UTC-01:00)', value: 'Atlantic/Azores' },
  { label: 'Atlantic/Cape_Verde (UTC-01:00)', value: 'Atlantic/Cape_Verde' },
  { label: 'Europe/London – GMT/BST (UTC+00:00)', value: 'Europe/London' },
  { label: 'Europe/Lisbon (UTC+00:00)', value: 'Europe/Lisbon' },
  { label: 'Africa/Abidjan – UTC (UTC+00:00)', value: 'Africa/Abidjan' },
  { label: 'Europe/Paris – Central European (UTC+01:00)', value: 'Europe/Paris' },
  { label: 'Europe/Berlin (UTC+01:00)', value: 'Europe/Berlin' },
  { label: 'Europe/Rome (UTC+01:00)', value: 'Europe/Rome' },
  { label: 'Africa/Lagos – West Africa (UTC+01:00)', value: 'Africa/Lagos' },
  { label: 'Europe/Athens – Eastern European (UTC+02:00)', value: 'Europe/Athens' },
  { label: 'Africa/Cairo (UTC+02:00)', value: 'Africa/Cairo' },
  { label: 'Africa/Johannesburg (UTC+02:00)', value: 'Africa/Johannesburg' },
  { label: 'Europe/Moscow (UTC+03:00)', value: 'Europe/Moscow' },
  { label: 'Asia/Riyadh – Arabia (UTC+03:00)', value: 'Asia/Riyadh' },
  { label: 'Africa/Nairobi (UTC+03:00)', value: 'Africa/Nairobi' },
  { label: 'Asia/Tehran (UTC+03:30)', value: 'Asia/Tehran' },
  { label: 'Asia/Dubai – Gulf (UTC+04:00)', value: 'Asia/Dubai' },
  { label: 'Asia/Baku (UTC+04:00)', value: 'Asia/Baku' },
  { label: 'Asia/Kabul (UTC+04:30)', value: 'Asia/Kabul' },
  { label: 'Asia/Karachi – Pakistan (UTC+05:00)', value: 'Asia/Karachi' },
  { label: 'Asia/Yekaterinburg (UTC+05:00)', value: 'Asia/Yekaterinburg' },
  { label: 'Asia/Kolkata – India (UTC+05:30)', value: 'Asia/Kolkata' },
  { label: 'Asia/Colombo – Sri Lanka (UTC+05:30)', value: 'Asia/Colombo' },
  { label: 'Asia/Kathmandu – Nepal (UTC+05:45)', value: 'Asia/Kathmandu' },
  { label: 'Asia/Dhaka – Bangladesh (UTC+06:00)', value: 'Asia/Dhaka' },
  { label: 'Asia/Almaty (UTC+06:00)', value: 'Asia/Almaty' },
  { label: 'Asia/Rangoon – Myanmar (UTC+06:30)', value: 'Asia/Rangoon' },
  { label: 'Asia/Bangkok – Indochina (UTC+07:00)', value: 'Asia/Bangkok' },
  { label: 'Asia/Jakarta (UTC+07:00)', value: 'Asia/Jakarta' },
  { label: 'Asia/Shanghai – China (UTC+08:00)', value: 'Asia/Shanghai' },
  { label: 'Asia/Singapore (UTC+08:00)', value: 'Asia/Singapore' },
  { label: 'Asia/Hong_Kong (UTC+08:00)', value: 'Asia/Hong_Kong' },
  { label: 'Australia/Perth (UTC+08:00)', value: 'Australia/Perth' },
  { label: 'Asia/Tokyo – Japan (UTC+09:00)', value: 'Asia/Tokyo' },
  { label: 'Asia/Seoul – Korea (UTC+09:00)', value: 'Asia/Seoul' },
  { label: 'Australia/Adelaide (UTC+09:30)', value: 'Australia/Adelaide' },
  { label: 'Australia/Darwin (UTC+09:30)', value: 'Australia/Darwin' },
  { label: 'Australia/Sydney – AEST (UTC+10:00)', value: 'Australia/Sydney' },
  { label: 'Australia/Brisbane (UTC+10:00)', value: 'Australia/Brisbane' },
  { label: 'Pacific/Guam (UTC+10:00)', value: 'Pacific/Guam' },
  { label: 'Australia/Lord_Howe (UTC+10:30)', value: 'Australia/Lord_Howe' },
  { label: 'Pacific/Noumea (UTC+11:00)', value: 'Pacific/Noumea' },
  { label: 'Pacific/Auckland – New Zealand (UTC+12:00)', value: 'Pacific/Auckland' },
  { label: 'Pacific/Fiji (UTC+12:00)', value: 'Pacific/Fiji' },
  { label: 'Pacific/Tongatapu (UTC+13:00)', value: 'Pacific/Tongatapu' },
  { label: 'Pacific/Apia – Samoa (UTC+13:00)', value: 'Pacific/Apia' },
];

/**
 * Format a date string/Date object using the given IANA timezone.
 * Returns date like "05/23/2025"
 */
export function formatDateInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return String(date);
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return String(date);
  }
}

/**
 * Format a date string/Date object as time using the given IANA timezone.
 * Returns time like "03:45 PM"
 */
export function formatTimeInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return String(date);
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return String(date);
  }
}

/**
 * Format a date string/Date object as full datetime using the given IANA timezone.
 * Returns like "05/23/2025, 03:45 PM"
 */
export function formatDateTimeInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return String(date);
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return String(date);
  }
}

/**
 * Get the current date in the given timezone as "MM-DD-YYYY" (matching the app's filter format).
 */
export function getTodayInTimezone(timezone: string = DEFAULT_TIMEZONE): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('month')}-${get('day')}-${get('year')}`;
}

/**
 * Get the current date as "YYYY-MM-DD" in the given timezone.
 * Used for <input type="date"> default values.
 */
export function getTodayISOInTimezone(timezone: string = DEFAULT_TIMEZONE): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Get current HH:mm in the given timezone.
 * Used for <input type="time"> default values.
 */
export function getNowTimeInTimezone(timezone: string = DEFAULT_TIMEZONE): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  const h = get('hour') === '24' ? '00' : get('hour');
  return `${h}:${get('minute')}`;
}

/**
 * Format as "MM/DD/YYYY HH:mm:ss" in the given timezone.
 * Replaces moment().format('MM/DD/YYYY HH:mm:ss') for PDF headers and display.
 */
export function formatFullDateTimeInTimezone(
  date: Date | string | undefined | null = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return String(date);
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d).replace(',', '');
  } catch {
    return String(date);
  }
}

/**
 * Format as "YYYYMMDD-HHmmss" in the given timezone.
 * Used for PDF filenames.
 */
export function formatFilenameTimestamp(
  date: Date | string | undefined | null = new Date(),
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const h = g('hour') === '24' ? '00' : g('hour');
    return `${g('year')}${g('month')}${g('day')}-${h}${g('minute')}${g('second')}`;
  } catch {
    return '';
  }
}

/**
 * Format as "MM-DD-YYYY HH:mm" for display in tables (replaces formatDateMDY).
 */
export function formatDateMDYInTimezone(
  dateString: string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!dateString) return '-';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return '-';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: '2-digit', day: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const h = g('hour') === '24' ? '00' : g('hour');
    return `${g('month')}-${g('day')}-${g('year')} ${h}:${g('minute')}`;
  } catch {
    return '-';
  }
}

/**
 * Format as "MMM DD, YYYY" (e.g. "Jan 05, 2025") in given timezone.
 */
export function formatDateLongInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: 'short', day: '2-digit', year: 'numeric',
    }).format(d);
  } catch {
    return '-';
  }
}

/**
 * Format as "MMM DD, YYYY HH:mm" in given timezone.
 */
export function formatDateTimeLongInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: 'short', day: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(d).replace(',', '');
  } catch {
    return '-';
  }
}

/**
 * Format as "MM-DD-YYYY HH:mm" (matching moment format 'MM-DD-YYYY HH:mm').
 */
export function formatDateTimeMMDDYYYYHHmmInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '-';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      month: '2-digit', day: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const h = g('hour') === '24' ? '00' : g('hour');
    return `${g('month')}-${g('day')}-${g('year')} ${h}:${g('minute')}`;
  } catch {
    return '-';
  }
}

/**
 * toLocaleString replacement — returns a locale-style datetime string in the given timezone.
 */
export function toLocaleStringInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '-';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleString('en-US', { timeZone: timezone });
  } catch {
    return '-';
  }
}

/**
 * Format as "YYYY-MM-DDTHH:mm" in the given timezone.
 * Used for <input type="datetime-local"> default/prefill values so the
 * shown wall-clock time matches the user's profile timezone, not browser OS time.
 */
export function formatDateTimeLocalInTimezone(
  date: Date | string | undefined | null,
  timezone: string = DEFAULT_TIMEZONE,
): string {
  if (!date) return '';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(d);
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
    const h = g('hour') === '24' ? '00' : g('hour');
    return `${g('year')}-${g('month')}-${g('day')}T${h}:${g('minute')}`;
  } catch {
    return '';
  }
}

/**
 * Shared timezone-aware arrive-time parser for attendance/clock-list pages.
 *
 * Returns { date: string, time: string } formatted in the user's profile timezone.
 *
 * Strategy:
 *  1. arriveTime is a numeric epoch ms (UTC) → convert via Intl to profile tz.
 *  2. arriveTimeStr is an ISO string with tz offset → parse as UTC, convert to profile tz.
 *  3. arriveTimeStr is "YYYY-MM-DD HH:mm:ss" wall-clock (old records) → treat as already local.
 */
export function parseArriveTimeInTimezone(
  arriveTimeStr: string | undefined,
  arriveTimeRaw: string | number | undefined,
  timezone: string = DEFAULT_TIMEZONE,
): { date: string; time: string } {
  // Case 1: numeric epoch ms
  const epochNum =
    typeof arriveTimeRaw === 'number'
      ? arriveTimeRaw
      : typeof arriveTimeRaw === 'string' && /^\d{10,13}$/.test(arriveTimeRaw.trim())
        ? Number(arriveTimeRaw)
        : null;

  if (epochNum !== null && !isNaN(epochNum)) {
    const d = new Date(epochNum);
    if (!isNaN(d.getTime())) {
      try {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false,
        }).formatToParts(d);
        const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
        const h = g('hour') === '24' ? '00' : g('hour');
        return {
          date: `${g('month')}-${g('day')}-${g('year')}`,
          time: `${h}:${g('minute')}:${g('second')}`,
        };
      } catch { /* fall through */ }
    }
  }

  // Case 2 / 3: fall back to arriveTimeStr
  const timeStr =
    arriveTimeStr || (typeof arriveTimeRaw === 'string' ? arriveTimeRaw : '') || '';
  if (!timeStr) return { date: '-', time: '-' };

  // Case 2: ISO string with timezone info
  if (timeStr.includes('T')) {
    try {
      const d = new Date(timeStr);
      if (!isNaN(d.getTime())) {
        const parts = new Intl.DateTimeFormat('en-US', {
          timeZone: timezone,
          year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', second: '2-digit',
          hour12: false,
        }).formatToParts(d);
        const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
        const h = g('hour') === '24' ? '00' : g('hour');
        return {
          date: `${g('month')}-${g('day')}-${g('year')}`,
          time: `${h}:${g('minute')}:${g('second')}`,
        };
      }
    } catch { /* fall through */ }
  }

  // Case 3: "YYYY-MM-DD HH:mm:ss" wall-clock string (legacy records stored in local time)
  if (timeStr.includes(' ') && timeStr.includes(':')) {
    const parts = timeStr.split(' ');
    const datePart = parts[0] || '-';
    const timePart = parts[1] || '-';
    if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
      const [y, m, d] = datePart.split('-');
      return { date: `${m}-${d}-${y}`, time: timePart };
    }
    return { date: datePart, time: timePart };
  }

  return { date: timeStr, time: '-' };
}
