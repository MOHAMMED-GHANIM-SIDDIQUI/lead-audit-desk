import assert from "node:assert/strict";
import test from "node:test";
import { audit, byWeek, callState, chase, entryState, guessColumns, readLeads, worstRun } from "./audit.js";
import { parseCsv, toCsv } from "./csv.js";
import { guessDayFirst, readDate } from "./dates.js";
import { AS_OF, makeLeads } from "./synth.js";

const at = (text) => readDate(text);
const NOW = at("2026-03-10 12:00");
const HEAD = "Lead,Team,Received on,Entered on,First call on,Status,Reason lost\n";

test("CSV keeps commas, quotes and line breaks inside a cell", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi""\nthere"\r\n\r\n1,'), [["a", "b"], ["x, y", 'say "hi"\nthere'], ["1", ""]]);
  assert.deepEqual(parseCsv("\ufeffa;b\n1;2"), [["a", "b"], ["1", "2"]]);
  assert.throws(() => parseCsv('a,b\n"oops,1'), /Row 2/);
});

test("what is written can be read back", () => {
  const rows = [["a", 'b"c', "d,e"], ["", "line\nbreak", "z"]];
  assert.deepEqual(parseCsv(toCsv(rows)), rows);
});

test("a formula typed into a web form cannot run in Excel", () => {
  assert.equal(toCsv([["=HYPERLINK(1)", "+91", "ok"]]), "'=HYPERLINK(1),'+91,ok\r\n");
});

test("impossible dates are refused, not rolled forward", () => {
  assert.ok(Number.isNaN(readDate("31/02/2026")));
  assert.ok(Number.isNaN(readDate("2026-13-04")));
  assert.ok(Number.isNaN(readDate("last week")));
  assert.equal(readDate(""), null);
  assert.equal(readDate("04/03/2026 9:05 PM"), at("2026-03-04 21:05"));
  assert.equal(readDate("04/03/2026", false), at("2026-04-03"));
});

test("the day and month order comes from the data", () => {
  assert.deepEqual(guessDayFirst(["04/03/2026", "25/03/2026"]), { dayFirst: true, sure: true });
  assert.deepEqual(guessDayFirst(["04/03/2026", "03/25/2026"]), { dayFirst: false, sure: true });
  assert.equal(guessDayFirst(["04/03/2026"]).sure, false);
});

test("same day means the same date, not 24 hours", () => {
  assert.equal(entryState(at("2026-03-02 23:50"), at("2026-03-02 23:58")), 0);
  assert.equal(entryState(at("2026-03-02 23:50"), at("2026-03-03 00:05")), 1);
  assert.equal(entryState(at("2026-03-02 09:00"), at("2026-03-06 09:00")), 2);
  assert.equal(entryState(at("2026-03-02 09:00"), at("2026-03-01 09:00")), 3);
});

test("48 hours is exact, and a waiting lead is not a missed one", () => {
  const limit = 48 * 60;
  const got = at("2026-03-02 09:00");
  assert.equal(callState(got, at("2026-03-04 09:00"), limit, NOW), 0);
  assert.equal(callState(got, at("2026-03-04 09:01"), limit, NOW), 1);
  assert.equal(callState(got, Infinity, limit, NOW), 2);
  assert.equal(callState(at("2026-03-09 09:00"), Infinity, limit, NOW), 3);
  assert.equal(callState(got, at("2026-03-01 09:00"), limit, NOW), 4);
});

test("headings are matched by meaning, and a missing one is asked for", () => {
  assert.equal(guessColumns(["Enquiry No.", "Sales Person", "Enquiry Date", "First Follow-up"]).called, 3);
  assert.throws(() => readLeads("Lead,Team\n1,North"), (e) => /received and called/.test(e.message) && e.header.length === 2);
});

test("a lost lead needs a reason", () => {
  const table = readLeads(`${HEAD}1,N,2026-03-02,2026-03-02,2026-03-02,Lost,Price\n2,N,2026-03-02,2026-03-02,2026-03-02,Lost, \n3,N,2026-03-02,2026-03-02,2026-03-02,Won,`);
  assert.deepEqual(audit(table, { asOf: NOW }).counts.reason, [1, 1, 1]);
});

test("the chase list starts with the longest wait", () => {
  const table = readLeads(`${HEAD}1,N,2026-03-05,,,Open,\n2,S,2026-03-01,,,Open,\n3,N,2026-03-02,,2026-03-02,Open,`);
  const report = audit(table, { asOf: NOW });
  assert.deepEqual(chase(table, report).map((l) => [l.id, l.daysWaiting]), [["2", 9], ["1", 5]]);
  assert.deepEqual(chase(table, report, { team: "N" }).map((l) => l.id), ["1"]);
});

test("the report needs to know what time it is", () => {
  assert.throws(() => audit(readLeads(`${HEAD}1,N,2026-03-05,,,Open,`)), /asOf/);
});

test("60,000 leads: every one lands in exactly one group, and the bad month is found", () => {
  const table = readLeads(makeLeads());
  const report = audit(table, { hours: 48, asOf: AS_OF });
  assert.equal(table.n, 60000);
  for (const counts of Object.values(report.counts)) assert.equal(counts.reduce((a, b) => a + b), 60000);
  assert.ok(report.counts.call.every((c) => c > 0));
  const run = worstRun(byWeek(table, report));
  assert.deepEqual([run.team, run.week, run.weeks], ["North", 14, 4]);
});
