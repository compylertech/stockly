# Stockly

Multi-organisation inventory and asset portal. Client-side only: state lives in the browser behind a store interface that a backend can replace.

## Run

```bash
nvm use            # Node 22
npm install
npm run dev        # development server
npm run build      # type-check and build to dist/ (about 143 kB of JavaScript gzipped)
npm run preview    # serve the built dist/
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
| `src/pages/rooms/Room.tsx`, `SupplyDialog.tsx` | Room page and room supplies |
| `src/lib/metrics.ts` | Report periods, buckets and every report figure |
| `src/components/charts.tsx` | SVG and HTML charts |
| `src/lib/persist.ts`, `workspace.ts`, `migrate.ts` | Browser storage, creating and resetting workspaces, upgrades |
| `src/templates/` | Hospitality and warehouse templates, seeded history generator |
| `src/components/`, `src/layouts/`, `src/pages/` | UI kit, app shell, screens |
| `tests/`, `e2e/` | Unit tests and browser tests |

## Deploy

`npm run build`, then put `dist/` on any static host. Routes use the URL hash, so no server rewrites are needed. Fonts load from Google Fonts.

If your hosts file maps `localhost` anywhere unusual, serve with `--host 127.0.0.1`.

## What the tests cover

| Suite | Covers |
| --- | --- |
| `tests/` | Ledger rules, approvals, counts, recipes, report figures against the ledger, regressions |
| `e2e/foundation`, `roles` | Every sample user's sidebar, pages, redirects and hidden actions |
| `e2e/inventory`, `operations`, `reports` | The gate flow of each delivery phase, and layout at 390, 768 and 1440 px |
| `e2e/accessibility` | axe WCAG 2.1 A and AA on every page, tab and dialog, and on a phone |
| `e2e/resilience` | Two tabs, blocked storage, an unreadable record |

Automated checks don't replace a pass with a real screen reader and real phones. Neither has been done.

## Status

All five delivery phases (Foundation, Inventory, Operations, Reporting, Quality) are built.

## Known limits

- This is a client-side demo. There is no authentication: anyone with the page can sign in as anyone, and can edit the records in browser storage. Permissions guide the interface; they are not security until a backend enforces them.
- Records live in one browser. There is no sync or backup between devices.
- Two tabs stay in step, but two saves in the same instant are not merged.
- The Roles matrix and Movement rules tables are not paginated, though the PRD asks for every table to be.
- `npm audit` reports advisories in React Router 6, the version the PRD specifies, and in test tooling. The React Router ones concern redirects, server rendering and path matching of untrusted input; the app does none of the first two and its routes are fixed.

## Open questions for the client

- Sign-in method: email and password, a staff PIN on a shared tablet, or SSO?
- POS integration instead of manual "Record sale"?
- Which reports should be emailed on a schedule, and to whom?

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
- Issues can be assigned to anyone who manages issues (ticket STK-039 and the Elysium SRS; the PRD doesn't mention it).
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

Also changed: resetting a workspace needs its name typed, like deleting it; "Switch to" on the Team tab is offered only to administrators and only in the two demo workspaces; renaming a department also updates recipes; a resumed count draft can be submitted after a reload; filtering a count sheet by department keeps figures already typed.

Added from the client SRS: a posted movement can be reversed. The person who could have recorded it (or an approver) gives a reason, someone else approves, and an opposite entry cancels it. Both stay in the ledger and neither counts in use, loss or receipt figures, including for the period of the original. Count adjustments (count again instead) and recipe and kit entries can't be reversed.

Found in review and fixed (the reference build's code has most of these too):

- A second count can't raise a difference while one for the same line is still waiting, which would apply it twice.
- A count filtered by department is marked partial and leaves the area due.
- Changing a movement rule no longer reclassifies past movements in reports.
- Renaming units and places carries through to the records that use them.
- A location can't be removed while a waiting movement uses it.
- Equipment reported missing by a count can't be retired with the issue open.
- Removing a permission survives a reload.
- Open tabs pick up each other's changes, and a failed save says so.
- Resuming an equipment count draft no longer undoes a newer change of condition.
- A half-typed year in the report dates is refused.
- Reusable stock found in a count is no longer labelled a write-off.

Controls taken from the Elysium requirements, which the PRD doesn't ask for:

- Without all-department rights, a person counts only their own department's items. A store that also holds others stays due.
- Retiring equipment is a request that another person approves, whatever the reason.
- Equipment that is marked faulty or damaged opens a repair issue, unless one is already open. Someone other than the person who raised it resolves it, and it must be resolved before retirement.

Room page and room supplies (add-on PRD, tickets STK-055–062):

- Stock put into a room is an ordinary issue that records the room. Supplying needs `room.supply` or `stock.use`.
- Supply takes the item's own store first, soonest expiry first within each store (the reference orders batches by name).
- If no movement type can supply a room without approval or a reason, supplying is refused (the reference falls back to one that needs them).
- The room page also shows "Damaged" lines and who an issue is assigned to.
- A kit without a cost of its own is valued from its components everywhere: stock value, the catalogue, approvals, counts and Reports. So stock placed in rooms counts as stock used. The add-on and the reference apply this to rooms only.
- That value holds while the kit's recipe is paused or being edited, so past figures don't drop to zero.

Accessibility and layout:

- The red used for text on status pills is darker than the PRD's, which falls just short of 4.5:1.
- Green buttons are darker than the reference's so white text meets 4.5:1.
- Needs attention on the Summary shows every item, five to a page.
