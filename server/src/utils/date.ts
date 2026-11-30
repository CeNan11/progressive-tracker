/**
 * Date and cycle rotation helpers that use local dates (avoiding UTC day-shift)
 * and support irregular, non-calendar-bound workout schedules.
 */

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDateStringDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return getLocalDateString(d);
}

export function getDateStringMonthsAgo(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return getLocalDateString(d);
}

export function getDaysSince(dateStr: string): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;

  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = today.getTime() - target.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}

/**
 * Determine the next index in a repeating workout rotation (e.g. Arms, Back, Legs, Rest, Arms, Back)
 * based on the sequence of recent completed/rest sessions rather than calendar dates.
 * Uses suffix matching so duplicate split names (like Arms on day 1 and day 5) advance accurately.
 */
export function getNextCycleIndex(
  schedule: { workout_type: string }[],
  recentSessionsDesc: { workout_type: string }[]
): number {
  if (schedule.length === 0) return 0;
  if (recentSessionsDesc.length === 0) return 0;

  // Chronological order (oldest -> newest) of recent sessions
  const recentAsc = [...recentSessionsDesc].reverse().map(s => s.workout_type.toLowerCase());
  const cycleTypes = schedule.map(s => s.workout_type.toLowerCase());
  const n = cycleTypes.length;

  // Try longest suffix match first (up to schedule length)
  const maxLen = Math.min(recentAsc.length, n);
  for (let len = maxLen; len >= 1; len--) {
    const suffix = recentAsc.slice(recentAsc.length - len);
    for (let endIdx = 0; endIdx < n; endIdx++) {
      let matches = true;
      for (let k = 0; k < len; k++) {
        const cycleIdx = ((endIdx - (len - 1 - k)) % n + n) % n;
        if (cycleTypes[cycleIdx] !== suffix[k]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return (endIdx + 1) % n;
      }
    }
  }

  return 0;
}
