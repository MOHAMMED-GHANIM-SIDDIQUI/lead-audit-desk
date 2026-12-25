// 60,000 made-up leads for a made-up company, as a messy CSV. No real person is in here.
import { toCsv } from "./csv.js";
import { DAY, readDate } from "./dates.js";

export const START = readDate("2026-01-05"); // a Monday
export const WEEKS = 26;
export const AS_OF = START + WEEKS * 7 * DAY - 6 * 60; // Sunday evening, week 26

const TEAMS = [
  { name: "North", share: 0.2, inTime: 0.88, sameDay: 0.92, reason: 0.88 },
  { name: "South", share: 0.18, inTime: 0.9, sameDay: 0.93, reason: 0.9 },
  { name: "East", share: 0.12, inTime: 0.82, sameDay: 0.86, reason: 0.84 },
  { name: "West", share: 0.17, inTime: 0.85, sameDay: 0.9, reason: 0.87 },
  { name: "Online", share: 0.23, inTime: 0.95, sameDay: 0.99, reason: 0.93 },
  { name: "Dealers", share: 0.1, inTime: 0.74, sameDay: 0.7, reason: 0.6 },
];
const SOURCES = ["Website", "WhatsApp", "Phone", "Trade fair", "Referral"];
const REASONS = ["Price", "Bought elsewhere", "No reply after three calls", "Not needed now", "Size not made", 'Wanted 10 mm, "extra clear"'];

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const two = (n) => String(n).padStart(2, "0");
function write(minutes, slashes) {
  const d = new Date(minutes * 60000);
  const [y, m, day, time] = [d.getUTCFullYear(), two(d.getUTCMonth() + 1), two(d.getUTCDate()), `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`];
  return slashes ? `${day}/${m}/${y} ${time}` : `${y}-${m}-${day} ${time}`;
}

export function makeLeads(n = 60000, seed = 7) {
  const r = random(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const times = Array.from({ length: n }, () => {
    let week, day;
    do week = Math.floor(r() * WEEKS); while (r() > 0.62 + 0.3 * Math.sin(week / 3.1) * 0.6 + week * 0.007);
    do day = Math.floor(r() * 7); while (r() > [1, 0.96, 0.92, 0.95, 0.9, 0.7, 0.28][day]);
    return Math.round(START + (week * 7 + day) * DAY + (9 + 10.5 * ((r() + r()) / 2)) * 60);
  }).filter((t) => t < AS_OF).sort((a, b) => a - b);
  while (times.length < n) times.push(AS_OF - 30);

  const rows = times.map((received, i) => {
    let x = r();
    const team = TEAMS.find((t) => (x -= t.share) < 0) ?? TEAMS[0];
    const week = Math.floor((received - START) / (7 * DAY));
    // The story in the data: North lost two people in mid April and fell behind for four weeks.
    const inTime = team.name === "North" && week >= 14 && week <= 17 ? 0.41 : team.inTime;

    let entered = received + 5 + r() * 90;
    if (r() > team.sameDay) entered = received + DAY * (r() < 0.6 ? 1 : 2 + r() * 5);
    let called = received + (0.4 + r() ** 1.7 * 46) * 60;
    if (r() > inTime) called = r() < 0.55 ? received + (50 + r() ** 1.5 * 190) * 60 : Infinity;
    if (r() < 0.003) called = received - 600; // someone typed the wrong day
    if (called > AS_OF) called = Infinity;

    const lost = r() < 0.34;
    const slashes = r() < 0.05;
    const broken = r() < 0.0015;
    return [
      `L-${String(i + 1).padStart(5, "0")}`, team.name, pick(SOURCES), broken ? pick(["31/02/2026", "last week", "2026-13-04"]) : write(received, slashes),
      write(entered, slashes), called === Infinity ? "" : write(called, slashes), lost ? "Lost" : r() < 0.3 ? "Won" : "Open", lost && r() < team.reason ? pick(REASONS) : "",
    ];
  });
  return toCsv([["Lead", "Team", "Source", "Received on", "Entered on", "First call on", "Status", "Reason lost"], ...rows]);
}
