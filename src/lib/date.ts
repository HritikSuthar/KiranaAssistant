const IST_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns YYYY-MM-DD in Asia/Kolkata (IST) regardless of server timezone.
 */
export function getISTDateString(date: Date = new Date()): string {
  return IST_DATE_FORMATTER.format(date);
}

/**
 * Returns the UTC ISO timestamp corresponding to 00:00:00 IST for a given date.
 */
export function getISTDayStartISO(date: Date = new Date()): string {
  const istDay = getISTDateString(date);
  return new Date(`${istDay}T00:00:00+05:30`).toISOString();
}

/**
 * Returns the UTC ISO timestamp N days ago at 00:00:00 IST.
 */
export function getISTLookbackStartISO(
  days: number,
  now: Date = new Date()
): string {
  const istTodayStart = new Date(getISTDayStartISO(now));
  const lookbackStart = new Date(
    istTodayStart.getTime() - Math.max(0, days - 1) * 24 * 60 * 60 * 1000
  );
  return lookbackStart.toISOString();
}
