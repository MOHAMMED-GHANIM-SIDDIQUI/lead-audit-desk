// Three rules for a sales desk:
//   1. A lead goes into the system on the day it arrives.
//   2. Somebody calls within 48 hours.
//   3. A lost lead has a reason written down.
// A date that cannot be read is never guessed. It gets its own group, so a person can fix it.

import { parseCsv } from "./csv.js";
import { DAY, guessDayFirst, readDate } from "./dates.js";

export const ENTRY = ["Same day", "Next day", "Later", "Dates to fix"];
export const CALL = ["Called in time", "Called late", "Never called", "Still has time", "Dates to fix"];
export const REASON = ["Reason written", "No reason", "Not lost"];

const FIELDS = {
  id: ["lead", "lead id", "id", "lead no", "enquiry no", "enquiry id", "ref"],
  team: ["team", "owner", "sales person", "salesperson", "assigned to", "branch"],
  received: ["received on", "received", "enquiry date", "lead date", "created on", "date"],
  entered: ["entered on", "entered", "added on", "logged on"],
  called: ["first call on", "first call", "first follow up", "first contact", "followed up on"],
  status: ["status", "stage", "lead status"],
  reason: ["reason lost", "lost reason", "reason", "remarks"],
};
const NEEDED = ["received", "called"];

export function guessColumns(header) {
  const names = header.map((h) => h.toLowerCase().replace(/[^a-z]+/g, " ").trim());
  const columns = {};
  for (const [field, words] of Object.entries(FIELDS)) {
    const word = words.find((w) => names.includes(w));
    columns[field] = word ? names.indexOf(word) : -1;
  }
  return columns;
}

export function readLeads(text, { columns, dayFirst } = {}) {
  const [header, ...rows] = parseCsv(text);
  if (!rows.length) throw new Error("This file has no rows under the headings.");
  const at = columns ?? guessColumns(header);
  const missing = NEEDED.filter((f) => at[f] < 0);
  if (missing.length) throw Object.assign(new Error(`Which column says when a lead was ${missing.join(" and ")}?`), { header, columns: at });

  const guess = guessDayFirst(rows.slice(0, 5000).map((r) => r[at.received]));
  const order = dayFirst ?? guess.dayFirst;
  const n = rows.length;
  const teams = [];
  const teamIds = new Map();
  const table = {
    n, header, columns: at, dayFirst: order, dayFirstSure: dayFirst !== undefined || guess.sure, teams, ids: new Array(n),
    team: new Uint16Array(n), received: new Float64Array(n), entered: new Float64Array(n), called: new Float64Array(n),
    entry: at.entered >= 0, reasons: at.status >= 0 && at.reason >= 0, lost: new Uint8Array(n),
  };
  const EMPTY = Infinity; // typed arrays cannot hold null
  rows.forEach((row, i) => {
    const name = (at.team < 0 ? "" : row[at.team]?.trim()) || "No team";
    if (!teamIds.has(name)) teamIds.set(name, teams.push(name) - 1);
    table.team[i] = teamIds.get(name);
    table.ids[i] = (at.id < 0 ? "" : row[at.id]) || `Row ${i + 2}`;
    table.received[i] = readDate(row[at.received], order) ?? NaN; // a lead always arrived some time
    table.entered[i] = at.entered < 0 ? EMPTY : readDate(row[at.entered], order) ?? EMPTY;
    table.called[i] = readDate(row[at.called], order) ?? EMPTY;
    const lost = at.status >= 0 && /\b(lost|dead|closed lost)\b/i.test(row[at.status] ?? "");
    table.lost[i] = lost ? (at.reason >= 0 && row[at.reason]?.trim() ? 1 : 2) : 0;
  });
  return table;
}

const dayOf = (minutes) => Math.floor(minutes / DAY);

export function entryState(received, entered) {
  if (Number.isNaN(received) || Number.isNaN(entered) || entered === Infinity || entered < received) return 3;
  return Math.min(dayOf(entered) - dayOf(received), 2);
}

export function callState(received, called, limit, asOf) {
  if (Number.isNaN(received) || Number.isNaN(called) || called < received) return 4;
  if (called === Infinity) return asOf - received <= limit ? 3 : 2;
  return called - received <= limit ? 0 : 1;
}

export function audit(table, { hours = 48, asOf } = {}) {
  if (!Number.isFinite(asOf)) throw new Error("Say what time it is now (asOf), so waiting leads can be judged.");
  const { n } = table;
  const entry = new Uint8Array(n);
  const call = new Uint8Array(n);
  const reason = new Uint8Array(n);
  const counts = { entry: [0, 0, 0, 0], call: [0, 0, 0, 0, 0], reason: [0, 0, 0] };
  for (let i = 0; i < n; i++) {
    counts.entry[(entry[i] = entryState(table.received[i], table.entered[i]))]++;
    counts.call[(call[i] = callState(table.received[i], table.called[i], hours * 60, asOf))]++;
    counts.reason[(reason[i] = [2, 0, 1][table.lost[i]])]++;
  }
  return { hours, asOf, entry, call, reason, counts };
}

// The share called in time, by team and week. Weeks with fewer than `least` leads stay empty.
export function byWeek(table, report, least = 10) {
  let start = Infinity;
  for (const r of table.received) if (r < start) start = r;
  const monday = dayOf(start) - ((dayOf(start) + 3) % 7); // 1 Jan 1970 was a Thursday
  const total = table.teams.map(() => []);
  const good = table.teams.map(() => []);
  let weeks = 0;
  for (let i = 0; i < table.n; i++) {
    if (report.call[i] > 2) continue; // still has time, or dates to fix
    const w = Math.floor((dayOf(table.received[i]) - monday) / 7);
    const t = table.team[i];
    total[t][w] = (total[t][w] ?? 0) + 1;
    good[t][w] = (good[t][w] ?? 0) + (report.call[i] === 0);
    if (w >= weeks) weeks = w + 1;
  }
  return {
    monday: monday * DAY, weeks,
    teams: table.teams.map((name, t) => ({ name, share: Array.from({ length: weeks }, (_, w) => (total[t][w] >= least ? good[t][w] / total[t][w] : null)) })),
  };
}

// The longest run of weeks in which one team did much worse than its own normal.
export function worstRun({ monday, teams }, drop = 0.15) {
  let worst = null;
  for (const { name, share } of teams) {
    const known = share.filter((s) => s !== null).sort((a, b) => a - b);
    const normal = known[known.length >> 1];
    for (let w = 0, from = -1; w <= share.length; w++) {
      const low = w < share.length && share[w] !== null && share[w] < normal - drop;
      if (low && from < 0) from = w;
      if (!low && from >= 0) {
        if (w - from >= 2 && w - from > (worst?.weeks ?? 0)) {
          const run = share.slice(from, w);
          worst = { team: name, from: monday + from * 7 * DAY, week: from, weeks: w - from, share: run.reduce((a, b) => a + b) / run.length, normal };
        }
        from = -1;
      }
    }
  }
  return worst;
}

// Who to call first: the leads nobody has called, longest wait first.
export function chase(table, report, { team, limit = Infinity } = {}) {
  const t = team === undefined ? -1 : table.teams.indexOf(team);
  const list = [];
  for (let i = 0; i < table.n; i++) if (report.call[i] === 2 && (team === undefined || table.team[i] === t)) list.push(i);
  list.sort((a, b) => table.received[a] - table.received[b]);
  return list.slice(0, limit).map((i) => ({ id: table.ids[i], team: table.teams[table.team[i]], received: table.received[i], daysWaiting: Math.floor((report.asOf - table.received[i]) / DAY) }));
}
