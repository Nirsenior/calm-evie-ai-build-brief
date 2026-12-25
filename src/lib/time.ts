// Local-date helpers. The daily plan is keyed by the household's local date,
// so a session started late at night lands on the right day for both users.

export function localDate(timezone = "Asia/Jerusalem", at: Date = new Date()): string {
  // en-CA gives YYYY-MM-DD
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return fmt.format(at);
}

export function localHour(timezone = "Asia/Jerusalem", at: Date = new Date()): number {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    hour12: false,
  });
  return parseInt(fmt.format(at), 10);
}

export function greeting(name: string, timezone = "Asia/Jerusalem"): string {
  const h = localHour(timezone);
  if (h < 12) return `בוקר טוב, ${name}`;
  if (h < 18) return `צהריים טובים, ${name}`;
  return `ערב טוב, ${name}`;
}

// "היום 20:10" style stamp in local time
export function timeStamp(date: Date, timezone = "Asia/Jerusalem"): string {
  const fmt = new Intl.DateTimeFormat("he-IL", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return fmt.format(date);
}

export function daysAgo(n: number, timezone = "Asia/Jerusalem"): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return localDate(timezone, d);
}
