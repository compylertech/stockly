# Stockly

Multi-organisation inventory and asset portal. Client-side only: state lives in the browser behind a store interface that a backend can replace.

## Run

```bash
nvm use            # Node 22
npm install
npm run dev        # development server
npm run build      # type-check and build to dist/ (runs from any static host)
npm test           # engine unit tests (Vitest)
npm run e2e        # browser tests (Playwright; first time: npx playwright install chromium)
```

## Layout

| Path | Holds |
| --- | --- |
| `src/lib/domain.ts` | Types, engine rules, projections, formatting, `pageAccess()` |
| `src/lib/actions.ts` | Every change to a workspace, with its rule checks and audit entry |
| `src/lib/store.tsx` | `StoreProvider`, `useStore()`, `useWs()` |
| `src/lib/inventory.ts` | Stock rows, count figures, theoretical vs actual |
| `src/lib/metrics.ts` | Report periods, buckets and every report figure |
| `src/components/charts.tsx` | SVG and HTML charts |
| `src/lib/persist.ts`, `workspace.ts`, `migrate.ts` | Browser storage, creating and resetting workspaces, upgrades |
| `src/templates/` | Hospitality and warehouse templates, seeded history generator |
| `src/components/`, `src/layouts/`, `src/pages/` | UI kit, app shell, screens |

## Status

| Phase | Tickets | State |
| --- | --- | --- |
| Foundation | STK-001–019 | Built |
| Inventory | STK-020–032 | Built; includes the linen and equipment count sheets |
| Operations | STK-033–041 | Built |
| Reporting | STK-042–049 | Built |
| Quality | STK-050–054 | Not started |

## Choices that differ from the reference build

Where the PRD and the reference build disagree, the PRD wins:

- The sidebar becomes a drawer below 1024 px.
- Settings has a Locale field.
- Dialogs trap focus and return it to the opener; tabs respond to arrow keys.
- Eyebrow letter spacing and card corner radius follow the PRD tokens.
- On hand shows one row per item with its batches listed under it.
- The movement ledger has type and status filters.
- Rejecting a request needs a note. Your own requests show disabled buttons.
- Count tiles are: counts this month, lines counted, net variance value, areas overdue.
- The recipe and kit dialog previews which batches will be taken.
- The item dialog has no explanatory text.
- The setup checklist includes the first count.
- Room cards say "View checklist" for everyone.
- Checklists have an "Intact" toggle that raises "Damaged", beside "Working" and "Installed". The PRD names Working and Intact but also lists "Not installed" as a finding, so Installed stays.
- Equipment tiles are: in service, value at cost, in repair (not working or damaged), retired.
- New asset codes are generated from the category (for example REF-001). Seeded codes keep their original form.
- Serial number and installation stay on equipment, although the PRD's dialog omits them: the sample data and equipment counts use both.
- Equipment details can be opened by view-only roles.
- Reports: "monthly" buckets are calendar months; days start at midnight in the workspace time zone.
- A change from nothing reads "Nothing in the previous period", not "100% up".
- Inspections are judged from their checklist lines, so a finding with a note still counts.
- A person's write-offs are compared with the average of the *others* in their department, in both Needs attention and their own report.
- Count accuracy by department follows the department of each counted item.
- Without approval or settings rights, other people's names are left out of the department views too.
- Money flow is shown as bars, since its four figures are not parts of one whole.
- CSV cells that a spreadsheet would run as a formula are prefixed with an apostrophe.
- Sample history is never dated later than now (sample revision 6).

One place the reference wins: approvers see every department in Recent movements. The PRD limits this to people who can act on all departments, which would leave the General Manager's list empty.

Also changed: resetting a workspace needs its name typed, like deleting it; "Switch to" on the Team tab is shown only to administrators; renaming a department also updates recipes; a resumed count draft can be submitted after a reload; filtering a count sheet by department keeps figures already typed.
