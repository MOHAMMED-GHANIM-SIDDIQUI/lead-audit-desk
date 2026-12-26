<a href="https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/"><picture><source media="(prefers-color-scheme: dark)" srcset="images/header-dark.svg"><img src="images/header-light.svg" width="100%" alt="Lead Audit Desk. Checks 60,000 sales leads for missed follow-ups."></picture></a>

A browser tool that checks a sales lead export against follow-up rules and lists the leads that were never called back. The sample file has 60,000 leads, and each dot on the live page is one of them.

**[Live demo](https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/)** &nbsp; [![Tests](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/lead-audit-desk/actions/workflows/tests.yml/badge.svg)](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/lead-audit-desk/actions/workflows/tests.yml)

<a href="https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/"><picture><source media="(prefers-color-scheme: dark)" srcset="images/demo-dark.webp"><img src="images/demo.webp" width="100%" alt="60,000 dots grouped into called in time, called late and never called"></picture></a>

## Rules checked

1. A lead is entered in the system **on the day it arrives**.
2. The first call is made **within 48 hours**.
3. A lost lead has **a recorded reason**.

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

The drop in the North team is found by comparing each team with its own usual week.

## Using your own file

Open a CSV on [the live page](https://mohammed-ghanim-siddiqui.github.io/lead-audit-desk/). It is processed in your browser and is not uploaded. If a column cannot be matched automatically, the page asks you to select it.

## How it works

```mermaid
flowchart LR
    A[CSV file] --> B[Read the rows]
    B --> C[Match the headings]
    C --> D[Read the dates]
    D --> E[Check three rules]
    E --> F[Dot chart]
    E --> G[Trend by team and week]
    E --> H[Who to call first]
```

The file is read in a background worker so the page stays responsive, and the dots are written directly to the canvas pixels to keep the animation smooth.

```js
import { readLeads, audit, chase } from "./src/audit.js";

const table = readLeads(csvText);
const report = audit(table, { hours: 48, asOf });
report.counts.call;                          // [51404, 4218, 3823, 276, 279]
chase(table, report, { team: "North" });     // longest wait first
```

## Handling of common data problems

| Case | Common behaviour | In this tool |
| --- | --- | --- |
| 31/02/2026 | Converted to 3 March | Listed under "Dates to fix" |
| A lead from an hour ago with no call | Counted as missed | Shown as still within time |
| 04/03/2026 | One country's format is assumed | Detected from the rest of the file, or the user is asked |
| Text that starts with `=` | Can run as a formula in Excel | Escaped in the exported list |
| Entered at 00:05 for a lead at 23:50 | Counted as the same day | Counted as the next day, because the date changed |

## Running it

Requires Node 20 or later. There are no packages to install.

```bash
npm test        # 12 tests
npm run demo    # 60,000 made-up leads
```

## Related work

I built a lead management tool for Birkan's sales team that opens an export of about 60,000 leads in roughly 3 seconds and checks similar rules. This repository is a smaller, separate version with generated leads. It contains no customer data.

## Limitations

- The 48-hour limit is counted on the clock, including Sundays and holidays.
- Only CSV files are supported. Excel files need to be saved as CSV first.
- Results depend on the dates entered. A call that was made but not recorded appears as never called.

## Other projects

I am the only engineer on the Birkan Engineering project, for a glass and solar manufacturer. The company's code is private, so I have rebuilt some of the main ideas as small public projects with sample data. They were developed with AI coding agents.

| Project | Description | Demo |
| --- | --- | --- |
| [Glass Cut Planner](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/glass-cut-planner) | Cutting plans for glass orders | [Open](https://mohammed-ghanim-siddiqui.github.io/glass-cut-planner/) |
| [Gate Ledger](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/gate-ledger) | Offline attendance tracking | [Open](https://mohammed-ghanim-siddiqui.github.io/gate-ledger/) |
| [WhatsApp Sender Guard](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/whatsapp-sender-guard) | Prevents duplicate messages | [Open](https://mohammed-ghanim-siddiqui.github.io/whatsapp-sender-guard/) |
| [Order Intake AI](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/order-intake-ai) | Order extraction with source checking | [Open](https://mohammed-ghanim-siddiqui.github.io/order-intake-ai/) |
| [Solar Gap Finder](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/solar-gap-finder) | Separates plant faults from missing readings | [Open](https://mohammed-ghanim-siddiqui.github.io/solar-gap-finder/) |
| [Resume Evidence Match](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/resume-evidence-match) | Resume matching with evidence | [Open](https://mohammed-ghanim-siddiqui.github.io/resume-evidence-match/) |
| [Safe Publish](https://github.com/MOHAMMED-GHANIM-SIDDIQUI/safe-publish) | Website publishing with rollback | [Open](https://mohammed-ghanim-siddiqui.github.io/safe-publish/) |

[Mohammed Ghanim Siddiqui](https://github.com/MOHAMMED-GHANIM-SIDDIQUI) | [Portfolio](https://mohammed-ghanim-siddiqui.github.io/) | [MIT licence](LICENSE)
