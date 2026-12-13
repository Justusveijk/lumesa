// Time of day, in one place: when a reminder may arrive, and which meal it is right now.

/** Reminders never arrive between these hours (local time). */
export const QUIET_FROM = 22;
export const QUIET_UNTIL = 10;
/** Where a reminder that would land at night goes instead: lunchtime. */
export const LUNCH_HOUR = 12;
export const LUNCH_MINUTE = 30;

/**
 * When a reminder planned for `target` should really arrive. A time between 22:00 and 10:00
 * moves to the next 12:30 after it; any other time stays as it is.
 */
export function outsideQuietHours(target: Date): Date {
  const h = target.getHours();
  if (h >= QUIET_UNTIL && h < QUIET_FROM) return target;
  const moved = new Date(target);
  if (h >= QUIET_FROM) moved.setDate(moved.getDate() + 1);
  moved.setHours(LUNCH_HOUR, LUNCH_MINUTE, 0, 0);
  return moved;
}

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'late';

/**
 * Which meal people are most likely at, from the clock. Before 11:00 breakfast, until 16:30
 * lunch, until 23:00 dinner, after that a late bite. Used for any wording that names a meal.
 */
export function mealNow(now: Date = new Date()): Meal {
  const m = now.getHours() * 60 + now.getMinutes();
  if (m >= 4 * 60 && m < 11 * 60) return 'breakfast';
  if (m >= 11 * 60 && m < 16 * 60 + 30) return 'lunch';
  if (m >= 16 * 60 + 30 && m < 23 * 60) return 'dinner';
  return 'late';
}

/** "tonight" in the evening, "today" or "now" earlier: for wording like "Drinking tonight?". */
export const partOfDay = (now: Date = new Date()): 'today' | 'tonight' => (now.getHours() >= 17 || now.getHours() < 4 ? 'tonight' : 'today');
