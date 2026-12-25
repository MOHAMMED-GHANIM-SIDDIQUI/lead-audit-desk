import { audit, byWeek, CALL, chase, ENTRY, readLeads, REASON, worstRun } from "./audit.js";
import { showDate } from "./dates.js";
import { AS_OF, makeLeads } from "./synth.js";

const text = makeLeads();
const t0 = performance.now();
const table = readLeads(text);
const report = audit(table, { hours: 48, asOf: AS_OF });
const ms = performance.now() - t0;

console.log(`Read and checked ${table.n.toLocaleString("en")} leads (${(text.length / 1e6).toFixed(1)} MB) in ${Math.round(ms)} ms\n`);
for (const [title, names, counts] of [["Entered", ENTRY, report.counts.entry], ["First call", CALL, report.counts.call], ["Lost leads", REASON, report.counts.reason]]) {
  console.log(title);
  names.forEach((name, i) => console.log(`  ${name.padEnd(16)} ${String(counts[i]).padStart(6)}`));
}
const run = worstRun(byWeek(table, report));
console.log(`\n${run.team} slipped for ${run.weeks} weeks from ${showDate(run.from).split(",")[0]}: ${Math.round(run.share * 100)}% called in time, against ${Math.round(run.normal * 100)}% normally.\n`);
console.table(chase(table, report, { limit: 5 }).map((l) => ({ ...l, received: showDate(l.received) })));
