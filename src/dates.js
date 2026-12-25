// Dates as people type them. Times are plain wall-clock minutes, with no time zone,
// because a lead entered "on the same day" means the same day on the office wall.

const ISO = /^(\d{4})-(\d\d?)-(\d\d?)(?:[ T](\d\d?):(\d\d))?/;
const SLASH = /^(\d\d?)[/.-](\d\d?)[/.-](\d{4})(?:,?\s+(\d\d?):(\d\d)(?::\d\d)?\s*([ap]m)?)?$/i;

export const DAY = 24 * 60;

// Minutes since 1970, or null for an empty cell, or NaN when it is not a real date.
export function readDate(text, dayFirst = true) {
  const value = text?.trim();
  if (!value) return null;
  let year, month, day, hour, minute, half;
  let m = ISO.exec(value);
  if (m) [, year, month, day, hour, minute] = m;
  else if ((m = SLASH.exec(value))) [, day, month, year, hour, minute, half] = dayFirst ? m : [m[0], m[2], m[1], ...m.slice(3)];
  else return NaN;
  hour = +(hour ?? 0);
  if (half) hour = (hour % 12) + (/p/i.test(half) ? 12 : 0);
  minute = +(minute ?? 0);
  const at = Date.UTC(year, month - 1, day, hour, minute);
  const back = new Date(at);
  // 31/02 would quietly become 3 March. Refuse it instead.
  if (back.getUTCMonth() !== month - 1 || back.getUTCDate() !== +day || hour > 23 || minute > 59) return NaN;
  return at / 60000;
}

// Is 04/03 the 4th of March or April 3rd? Look for a number above 12 and let it decide.
export function guessDayFirst(values) {
  let first = 0;
  let second = 0;
  for (const value of values) {
    const m = SLASH.exec(value?.trim() ?? "");
    if (!m) continue;
    if (+m[1] > 12) first++;
    if (+m[2] > 12) second++;
  }
  return { dayFirst: first >= second, sure: first > 0 !== second > 0 };
}

export const showDate = (minutes) =>
  new Date(minutes * 60000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
