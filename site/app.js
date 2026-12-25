import { CALL, chase, ENTRY, REASON } from "../src/audit.js";
import { toCsv } from "../src/csv.js";
import { DAY, showDate } from "../src/dates.js";
import { makeSheet } from "./sheet.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (n) => n.toLocaleString("en");
const dark = matchMedia("(prefers-color-scheme:dark)");
const worker = new Worker(new URL("worker.js", import.meta.url), { type: "module" });
const sheet = makeSheet($("sheet"), $("dots"), $("panes"));

let table, report, weeks, run, view = "all", team, own = false, timing = "", text = "";

const INK = () => (dark.matches
  ? { good: "#5CC9B2", late: "#C99A63", bad: "#F7B334", wait: "#6FB6D6", fix: "#9FB3B8", quiet: "#48746D" }
  : { good: "#1E7F6E", late: "#A8703A", bad: "#F2A516", wait: "#3F86A6", fix: "#71858B", quiet: "#8DB5A8" });

const VIEWS = {
  all: { label: "All leads", say: () => `${num(report.counts.call[2])} of them were never called. They are the bright ones. Pick a rule to pull them out.` },
  call: { label: "Called in time?", names: CALL, inks: ["good", "late", "bad", "wait", "fix"], tints: ["green", "bronze", "clear", "blue", "grey"],
    say: () => `${num(report.counts.call[2])} people asked and nobody called. That is 1 in ${Math.round(table.n / Math.max(report.counts.call[2], 1))}.` },
  entry: { label: "Entered the same day?", names: ENTRY, inks: ["good", "late", "bad", "fix"], tints: ["green", "bronze", "clear", "grey"], needs: () => table.entry,
    say: () => `${num(report.counts.entry[1] + report.counts.entry[2])} leads sat in a notebook or a chat overnight, or longer.` },
  reason: { label: "Lost with a reason?", names: REASON, order: [1, 0, 2], inks: ["good", "bad", "quiet"], tints: ["green", "clear", "frost"], needs: () => table.reasons,
    say: () => { const [a, b] = report.counts.reason; return a + b ? `${num(b)} leads were lost and nobody wrote down why. That is ${Math.round((100 * b) / (a + b))}% of all lost leads.` : "No lead is marked as lost."; } },
  team: { label: "By team", say: () => { const [name, share] = worstTeam(); return `${name} leaves the most people without a call: ${Math.round(share * 100)}% of its leads.`; } },
};

function worstTeam() {
  const all = table.teams.map(() => 0), never = table.teams.map(() => 0);
  for (let i = 0; i < table.n; i++) { all[table.team[i]]++; if (report.call[i] === 2) never[table.team[i]]++; }
  return table.teams.map((name, t) => [name, all[t] >= 20 ? never[t] / all[t] : 0]).sort((a, b) => b[1] - a[1])[0];
}

$("cuts").append(...Object.entries(VIEWS).map(([key, v]) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = v.label;
  b.dataset.view = key;
  b.onclick = () => { view = key; show(); };
  return b;
}));

function show(animate = true) {
  if (!report) return;
  const c = INK();
  const v = VIEWS[view];
  $("cuts").querySelectorAll("button").forEach((b) => { b.setAttribute("aria-pressed", b.dataset.view === view); b.hidden = VIEWS[b.dataset.view].needs?.() === false; });
  $("limit").style.visibility = ["entry", "reason"].includes(view) ? "hidden" : "";
  $("say").textContent = v.say() + (sheet.step > 1 ? ` Each dot stands for ${sheet.step} leads.` : "");
  if (v.names) {
    const key = view;
    const order = v.order ?? v.names.map((_, i) => i);
    const place = new Uint8Array(order.length);
    order.forEach((k, i) => (place[k] = i));
    sheet.cut(order.map((k) => ({ name: v.names[k], tint: v.tints[k], colour: c[v.inks[k]], count: report.counts[key][k] })), report[key].map((k) => place[k]), animate);
  } else {
    // Two groups for each pane, drawn as one: called, and never called.
    const many = view === "team" ? table.teams.map((name, t) => ({ name, t })).slice(0, 8) : [{ name: "Leads, in the order they arrived", t: -1 }];
    const tints = ["green", "blue", "bronze", "grey", "clear", "frost"];
    const counts = many.map(() => 0);
    const state = new Uint8Array(table.n);
    for (let i = 0; i < table.n; i++) { const p = view === "team" ? Math.min(table.team[i], many.length - 1) : 0; state[i] = p; counts[p]++; }
    sheet.cut(many.map((m, i) => ({ name: m.name, tint: tints[i % 6], colour: c.good, count: counts[i], mark: (lead) => (report.call[lead] === 2 ? c.bad : null) })), state, animate);
  }
}

/* ---------- pointing at a dot ---------- */
const point = (e) => {
  const box = $("sheet").getBoundingClientRect();
  const i = report ? sheet.at(e.clientX - box.left, e.clientY - box.top) : -1;
  $("tip").hidden = i < 0;
  if (i < 0) return;
  const got = table.received[i];
  $("tip").innerHTML = `<b>${esc(table.ids[i])}</b>, ${esc(table.teams[table.team[i]])}<br>${Number.isNaN(got) ? "Date cannot be read" : `Arrived ${showDate(got)}`}<br>${CALL[report.call[i]]}${report.call[i] < 2 ? `, after ${Math.max(1, Math.round((table.called[i] - got) / 60))} h` : ""}`;
  const w = $("tip").offsetWidth, h = $("tip").offsetHeight;
  const [x, y] = [e.clientX - box.left, e.clientY - box.top];
  $("tip").style.transform = `translate(${Math.min(Math.max(x + 14, 0), box.width - w)}px,${y > h + 20 ? y - h - 12 : y + 18}px)`;
};
$("sheet").onpointermove = point;
$("sheet").onpointerdown = point;
$("sheet").onpointerleave = () => ($("tip").hidden = true);

/* ---------- week by week, and the list ---------- */
function rest() {
  const title = run ? `${run.team} slipped for ${run.weeks} weeks` : "Week by week";
  $("slipTitle").textContent = title;
  $("slip").textContent = run
    ? `From ${showDate(run.from).split(",")[0]}, it called ${Math.round(run.share * 100)}% of its leads in time. Normally it manages ${Math.round(run.normal * 100)}%. The page found this by itself, by comparing each team with its own usual week.`
    : "Each bar is one week: the share of leads called in time. No team fell far below its own usual week.";
  $("weeks").innerHTML = weeks.teams.slice(0, 12).map(({ name, share }) => {
    const known = share.filter((s) => s !== null).sort((a, b) => a - b);
    const usual = known[known.length >> 1] ?? 0;
    const bars = share.map((s, w) => {
      const hit = run && run.team === name && w >= run.week && w < run.week + run.weeks;
      return s === null ? "" : `<rect x="${w * 10}" y="${100 - s * 100}" width="8" height="${s * 100}"${hit ? ' class="hit"' : ""}><title>Week from ${showDate(weeks.monday + w * 7 * DAY).split(",")[0]}: ${Math.round(s * 100)}%</title></rect>`;
    }).join("");
    return `<figure${run?.team === name ? ' class="it"' : ""}><figcaption><b>${esc(name)}</b><span>Usually ${Math.round(usual * 100)}%</span></figcaption><svg viewBox="0 0 ${Math.max(share.length * 10 - 2, 60)} 100" preserveAspectRatio="none" role="img" aria-label="${esc(name)}, share called in time for each week">${bars}</svg></figure>`;
  }).join("");
  $("teams").replaceChildren(...[undefined, ...table.teams.slice(0, 12)].map((name) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name ?? "Every team";
    b.setAttribute("aria-pressed", name === team);
    b.onclick = () => { team = name; rest(); };
    return b;
  }));
  const list = chase(table, report, { team, limit: 8 });
  $("list").innerHTML = list.map((l) => `<tr><td>${esc(l.id)}</td><td>${esc(l.team)}</td><td>${showDate(l.received)}</td><td><b>${l.daysWaiting} days</b></td></tr>`).join("") || `<tr><td colspan="4">Nobody is waiting here. Everyone has been called.</td></tr>`;
  const all = chase(table, report, { team }).length;
  $("save").textContent = all ? `Save all ${num(all)} as a file` : "Nothing to save";
  $("save").disabled = !all;
}
$("save").onclick = () => {
  const rows = chase(table, report, { team }).map((l) => [l.id, l.team, showDate(l.received), l.daysWaiting]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([toCsv([["Lead", "Team", "Arrived", "Days waiting"], ...rows])], { type: "text/csv" }));
  a.download = "leads-to-call.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

/* ---------- the worker ---------- */
worker.onmessage = ({ data }) => {
  if (data.type === "problem") return ask(data);
  const fresh = Boolean(data.table);
  if (fresh) {
    ({ table, own } = data);
    team = undefined;
    sheet.load(table.n);
    timing = `Your device read and checked ${num(table.n)} leads (${data.bytes > 1e5 ? `${(data.bytes / 1e6).toFixed(1)} MB` : `${Math.ceil(data.bytes / 1000)} KB`}) in ${data.readMs + data.checkMs < 10 ? "under 0.01" : ((data.readMs + data.checkMs) / 1000).toFixed(2)} seconds.`;
    $("speed").textContent = own ? timing : `${timing} All of them are made up.`;
    $("back").hidden = !own;
    $("map").hidden = !own;
    if (own) {
      ask({ header: table.header, columns: table.columns, message: `Reading dates as ${table.dayFirst ? "day/month/year" : "month/day/year"}.${table.dayFirstSure ? "" : " The file does not settle which comes first, so please check."}` });
      view = "call";
      $("sheet").scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }
  ({ report, weeks, run } = data);
  show();
  rest();
};
worker.onerror = () => ($("say").textContent = "This browser could not start the reader. Try a newer Chrome, Edge, Firefox or Safari.");
worker.postMessage({ type: "sample", hours: 48 });

$("hours").oninput = () => {
  const h = +$("hours").value;
  $("hoursText").textContent = `${h} hours`;
  if (view === "all" && report) view = "call";
  worker.postMessage({ type: "hours", hours: h });
};

/* ---------- your own file ---------- */
const wallClock = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) / 60000; };
const send = (extra = {}) => worker.postMessage({ type: "own", text, asOf: wallClock(), hours: +$("hours").value, ...extra });
async function open(file) {
  if (!file) return;
  if (file.size > 80e6) return void ($("dropText").textContent = "That file is over 80 MB. Split it and try again.");
  $("dropText").textContent = `Reading ${file.name}`;
  text = await file.text();
  send();
}
function ask({ message, header, columns }) {
  $("dropText").textContent = message;
  $("map").hidden = !header;
  if (!header) return;
  const fields = { id: "Lead number", team: "Team", received: "Arrived on", entered: "Entered on", called: "First call on", status: "Status", reason: "Reason lost" };
  $("map").innerHTML = Object.entries(fields).map(([f, label]) => `<label>${label}<select name="${f}"><option value="-1">Not in the file</option>${header.map((h, i) => `<option value="${i}"${columns[f] === i ? " selected" : ""}>${esc(h || `Column ${i + 1}`)}</option>`).join("")}</select></label>`).join("")
    + `<label>Dates are written<select name="order"><option value="">Work it out</option><option value="1">Day first</option><option value="0">Month first</option></select></label><button>Check again</button>`;
}
$("map").onsubmit = (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const columns = Object.fromEntries([...f].filter(([k]) => k !== "order").map(([k, v]) => [k, +v]));
  send({ columns, dayFirst: f.get("order") === "" ? undefined : f.get("order") === "1" });
};
$("file").onchange = (e) => { open(e.target.files[0]); e.target.value = ""; };
$("back").onclick = () => { $("dropText").textContent = "Drop a CSV file here"; $("map").hidden = true; worker.postMessage({ type: "sample", hours: +$("hours").value }); };
for (const type of ["dragover", "dragleave", "drop"]) $("drop").addEventListener(type, (e) => { e.preventDefault(); $("drop").classList.toggle("over", type === "dragover"); if (type === "drop") open(e.dataTransfer.files[0]); });

let width = innerWidth;
addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; show(false); } });
dark.addEventListener("change", () => show(false));
