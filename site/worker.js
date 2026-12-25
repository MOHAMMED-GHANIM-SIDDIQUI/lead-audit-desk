// The reading and checking happens here, so the page never freezes.
import { audit, byWeek, readLeads, worstRun } from "../src/audit.js";
import { AS_OF, makeLeads } from "../src/synth.js";

let table = null;
let asOf = AS_OF;

function check(hours) {
  const t0 = performance.now();
  const report = audit(table, { hours, asOf });
  const weeks = byWeek(table, report);
  return { report, weeks, run: worstRun(weeks), checkMs: performance.now() - t0 };
}

onmessage = ({ data }) => {
  try {
    if (data.type === "hours") return postMessage({ type: "report", ...check(data.hours) });
    const text = data.type === "sample" ? makeLeads() : data.text;
    asOf = data.type === "sample" ? AS_OF : data.asOf;
    const t0 = performance.now();
    table = readLeads(text, { columns: data.columns, dayFirst: data.dayFirst });
    const readMs = performance.now() - t0;
    postMessage({ type: "report", own: data.type !== "sample", table, readMs, bytes: text.length, ...check(data.hours) });
  } catch (error) {
    postMessage({ type: "problem", message: error.message, header: error.header, columns: error.columns });
  }
};
