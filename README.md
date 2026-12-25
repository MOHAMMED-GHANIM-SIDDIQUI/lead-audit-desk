<a href="https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/"><picture><source media="(prefers-color-scheme: dark)" srcset="images/header-dark.svg"><img src="images/header-light.svg" width="100%" alt="Lead audit desk: who was never called?"></picture></a>

Reads 60,000 sales leads and shows who was never called back. Every dot on the live page is one lead. Pick a rule and the sheet cuts itself.

**[Open the live page](https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/)** &nbsp; [![Tests](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/lead-audit-desk/actions/workflows/tests.yml/badge.svg)](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/lead-audit-desk/actions/workflows/tests.yml)

<a href="https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/"><picture><source media="(prefers-color-scheme: dark)" srcset="images/demo-dark.webp"><img src="images/demo.webp" width="100%" alt="60,000 dots fly into separate panes: called in time, called late, never called"></picture></a>

## The three rules

1. A lead goes into the system **on the day it arrives**.
2. Somebody calls **within 48 hours**.
3. A lost lead has **a reason written down**.

```text
$ npm run demo
Read and checked 60,000 leads (5.1 MB) in 167 ms

First call
  Called in time    51404
  Called late        4218
  Never called       3823
  Still has time      276
  Dates to fix        279

North slipped for 4 weeks from 13 Apr: 43% called in time, against 88% normally.
```

Nobody tells it about North. It compares each team with its own usual week and points at the longest slip.

## Try your own list

Drop a CSV on [the live page](https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/). Your browser reads it, and nothing is sent anywhere. If it cannot match a column, it asks you.

## How it works

```mermaid
flowchart LR
    A[CSV file] --> B[Read the rows]
    B --> C[Match the headings]
    C --> D[Read the dates]
    D --> E[Check three rules]
    E --> F[Sheet of dots]
    E --> G[Slip by team and week]
    E --> H[Who to call first]
```

The reading runs in a background worker, so the page never freezes. The dots are written straight into the pixels, which keeps 60,000 of them moving at 60 frames a second.

```js
import { readLeads, audit, chase } from "./src/audit.js";

const table = readLeads(csvText);
const report = audit(table, { hours: 48, asOf });
report.counts.call;                          // [51404, 4218, 3823, 276, 279]
chase(table, report, { team: "North" });     // longest wait first
```

## Details that matter

| Case | What many tools do | What this does |
| --- | --- | --- |
| 31/02/2026 | Turns it into 3 March | Puts it in "Dates to fix" |
| A lead from an hour ago with no call | Counts it as missed | Says it still has time |
| 04/03/2026 | Assumes one country's order | Works it out from the rest of the file, or asks |
| A name that starts with `=` | Lets Excel run it | Makes it harmless in the saved list |
| Entered at 00:05 for a lead at 23:50 | "Within 24 hours, fine" | Next day, because the date changed |

## Run it

You need Node 20 or later. There is nothing to install.

```bash
npm test        # 12 tests
npm run demo    # 60,000 made-up leads
```

## Where it came from

I built a lead manager for a factory's sales team. It opens an export of about 60,000 leads in roughly 3 seconds in the browser, and checks the same kind of rules. This is a fresh, smaller version with made-up leads. No customer data is in here.

## Limits

- 48 hours means 48 hours on the clock. Sundays and holidays count.
- It reads CSV files, not Excel files. Save as CSV first.
- It trusts the dates people typed. If a call was made and not written down, it shows as never called.

## More from this series

I am the only engineer on a glass and solar manufacturer's AI and automation work. Their code is private, so I rebuilt the ideas that mattered most as small public projects, with AI coding agents and made-up data.

| Project | What it shows | Live |
| --- | --- | --- |
| [Glass cut planner](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/glass-cut-planner) | Cut an order with less waste | [Open](https://mohammed-ghanim-siddiqui.github.io/glass-cut-planner/) |
| [Gate ledger](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/gate-ledger) | Attendance on a broken network | [Open](https://mohammed-ghanim-siddiqui.github.io/gate-ledger/) |
| [WhatsApp sender guard](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/whatsapp-sender-guard) | Never message anyone twice | [Open](https://mohammed-ghanim-siddiqui.github.io/whatsapp-sender-guard/) |
| [Order intake AI](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/order-intake-ai) | Every value traced to its source | [Open](https://mohammed-ghanim-siddiqui.github.io/order-intake-ai/) |
| [Solar gap finder](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/solar-gap-finder) | A missing reading is not zero | [Open](https://mohammed-ghanim-siddiqui.github.io/solar-gap-finder/) |
| [Resume evidence match](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/resume-evidence-match) | Every score shows its proof | [Open](https://mohammed-ghanim-siddiqui.github.io/resume-evidence-match/) |
| [Safe publish](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/safe-publish) | No half-finished releases | [Open](https://mohammed-ghanim-siddiqui.github.io/safe-publish/) |

[Mohammed Ghanim Siddiqui](https://github.com/MOHAMMED-GHANIM-SIDDIQUI), forward deployed AI engineer. [MIT licence](LICENSE).
