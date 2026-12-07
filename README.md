# Stockly

Multi-organisation inventory and asset portal, and the first app in a small suite. Client-side only: state lives in the browser behind a store interface that a backend can replace.

The suite is built with Module Federation: a **shell** loads each app at run time and an app switcher at the top right moves between them. **Stockly** is complete as a demo and runs against the server; **POS** is a till (menu, cash/card/mobile money, receipts, price setting) that keeps selling offline and sends its sales when the server is back.

## Run

```bash
nvm use            # Node 22 (20.19 or later)
npm install
npm run dev        # shell on http://127.0.0.1:5173, Stockly on 5174, POS on 5175
npm run build      # type-check and build everything into dist/
npm run preview    # serve the built dist/
npm test           # engine unit tests (Vitest)
npm run e2e        # browser tests through the shell (Playwright; first time: npx playwright install chromium)
```

One app can run on its own, without the switcher: `npm run dev -w @stockly/app` (or `@stockly/pos`).

## Layout

| Path | Holds |
| --- | --- |
| `apps/shell` | The host: picks an app from the address, loads it, copes when one fails |
| `apps/stockly` | The inventory app. `src/remote.tsx` is what the shell loads |
| `apps/pos` | The till (`remote.tsx`, `Till.tsx`, `Sales.tsx`, `api.ts`), with its offline queue (`lib/queue.ts`, `lib/tillSync.ts`) |
| `packages/ui` | App switcher and shared look (`base.css`) |
| `packages/contracts` | Types the shell and apps agree on. Apps never import each other |
| `services/bff-stock` | Staff sign-in and server reads for Stockly |
| `scripts/` | Shared federation settings, the combined dev server, the service worker generator |
| `e2e/` | Browser tests for the whole suite |

Inside `apps/stockly`:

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
| `src/components/`, `src/layouts/`, `src/pages/` | UI kit, page layout, screens |
| `tests/` | Unit tests |

## Rules for apps in the suite

- Addresses use the URL hash. `#/pos` belongs to POS; everything else belongs to Stockly.
- Stockly generates unscoped Tailwind utilities. Every other app scopes its utilities under `[data-app="…"]` (see `apps/pos/src/styles.css`), because loaded styles stay in the page and would otherwise override each other.
- React and React DOM are shared as single copies (`scripts/federation.ts`).
- Tailwind scans only the folders listed in each stylesheet.

## Staff sign-in

`services/bff-stock` is Stockly's own server. It signs staff in against the core API (project-x) and keeps the tokens in an encrypted cookie the page cannot read. Open **Sign in with a staff account** on the first screen. The demo workspaces are unaffected.

Signing in opens the ordinary Stockly screens on that organisation's records. Someone with accounts in several organisations is asked which one. Each organisation's name, template, currency and time zone come from its `stockly` row in `workspace_settings`.

**New organisations.** After tenant sign-up, the first administrator to sign in is asked to set the workspace up. This creates the template's departments, stores and `STOCKLY_*` roles, once. What each template ability allows is decided by the core API.

**Staff and items.** An administrator adds people on the **Staff** page. HR onboards them (account and employment record), with a Stockly role and their stores, and they are emailed a link to `/reset-password` on this app, valid for an hour. Items are added and edited in the Stock catalogue; opening stock is an ordinary receipt.

**HR decides who may use Stockly.** Ending someone's employment, on the Staff page or anywhere in HR, removes their Stockly roles and stores and signs them out; an account with nothing else is switched off. Employees and accounts without a Stockly role can be given one; rehiring is confirmed explicitly. A suspension signs them out and keeps them out until it is lifted, keeping their role and stores; an account that also does other work (an administrator) is not held. Leave changes nothing. The host serving the built app must answer `/reset-password` with the app, and the core API's email address for the organisation must point here.

**On the server so far:** Overview, Stock (on hand, ledger, catalogue), use, receipt, transfers, returns, write-offs and reversals with approval, stock counts, recipes and kits, rooms, checklists and room supplies, issues, equipment and its register, linen, reports and the audit trail, workspace setup and staff. Still hidden for staff: settings beyond the Staff page, and the demo's approval limits. These stay hidden until the server supports it.

```bash
BACKEND_URL=http://127.0.0.1:8083 npm run dev     # starts the BFF with everything else
```

`npm run dev` also reads these settings from a `.env` file in the repository root, which git ignores. Rights come from the server: used (`INVENTORY_RECORD_USE`), received (`INVENTORY_RECORD_RECEIPT`), asking for a write-off (`INVENTORY_WRITEOFF_REQUEST`), approving one (`APPROVAL_REQUEST_DECIDE`). Each submission carries an id, so sending it again records nothing more. Quantities are whole numbers of an item's small unit; the item's `metadata.factor` says how many make one displayed unit.

| Setting | Meaning |
| --- | --- |
| `BACKEND_URL` | The core API. Required. HTTPS unless on this machine; `localhost` is read as `127.0.0.1` |
| `TENANT` | Tenant for someone the core API's directory doesn't list (default `default`) |
| `SESSION_SECRET` | At least 32 random characters. Required in production |
| `NODE_ENV=production` | Marks the cookie `Secure` |
| `SESSION_HOURS` | Longest a sign-in lasts (default 12) |
| `TRUST_PROXY=true` | Only behind a proxy that sets `X-Forwarded-For` |

It needs core API changes that are **not deployed yet** (`auth/me`, the stock workflows, `workspace/stockly` and its set-up, migrations V186–V196). In production the BFF and the built apps must share one address, with `/api/bff` routed to the BFF.

## Offline

The till keeps selling with no connection and sends its sales when the server is back. To try it: `npm run build && npm run preview`, open <http://127.0.0.1:4173/#/pos>, then stop the server and reload. The service worker is only registered in a built app, not in `npm run dev`.

- The shell and POS are cached as one matched set; every file is checked against the build's list before the set is used. Stockly is not cached.
- A new version takes over only after every tab of the suite has closed. This applies to the shell for Stockly users too.
- A till should be opened at `#/pos`; the bare address opens Stockly, which needs the server.
- The service worker stays with the address it was installed on. Before using port 4173 for another project, remove it in the browser's developer tools (Application → Service workers).

## Deploy

Everything runs on one Cloudflare Worker named `stockly` (`wrangler.jsonc`): it serves `dist/` (the shell at `/`, the apps under `/remotes/`) and runs the BFF at `/api/bff` (`worker/index.ts`, the same code as `services/bff-stock`). Cloudflare's build runs `npm run build` and then `npm run deploy`.

Before the first deploy, set the session secret (32 or more random characters) in Workers → stockly → Settings → Variables and Secrets, or with `npx wrangler secret put SESSION_SECRET`. The core API address and tenant are plain variables in `wrangler.jsonc`. Without the secret, `/api/bff` answers "The server isn't set up yet" and nothing else is affected.

Offline use needs HTTPS (or `127.0.0.1`), and `sw.js` must not be cached for long by the host. Open a till at `/#/pos`. Fonts load from Google Fonts.

To try the Worker on this machine: `npm run build`, then `npx wrangler dev --ip 127.0.0.1 --var BACKEND_URL:http://127.0.0.1:8083 --var NODE_ENV:development`.

If your hosts file maps `localhost` anywhere unusual, use `127.0.0.1`.

## What the tests cover

| Suite | Covers |
| --- | --- |
| `apps/stockly/tests/` | Ledger rules, approvals, counts, recipes, report figures against the ledger, regressions |
| `e2e/foundation`, `roles` | Every sample user's sidebar, pages, redirects and hidden actions |
| `e2e/inventory`, `operations`, `reports` | The gate flow of each delivery phase, and layout at 390, 768 and 1440 px |
| `e2e/accessibility` | axe WCAG 2.1 A and AA on every page, tab and dialog, and on a phone |
| `e2e/resilience` | Two tabs, blocked storage, an unreadable record |
| `e2e/suite` | Switching apps, styles after switching, an app that fails to load |
| `services/bff-stock/tests` | Cookie, refusals, renewal, origin check, throttling |
| `e2e/server` | Staff sign-in screens, with the BFF stood in for |
| `e2e/offline` | Server shut down and browser restarted, sales sent once, two tabs, a half-finished update |

Automated checks don't replace a pass with a real screen reader and real phones. Neither has been done.

## Status

All five delivery phases (Foundation, Inventory, Operations, Reporting, Quality) are built.

## Known limits

- The switcher lists every app to everyone; sign-in and permissions are still inside Stockly.
- Apps can be replaced one at a time on the host, but there is no version check between the shell and an app.
- Offline support is a trial: no installable app, no offline sign-in, no real server.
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

## Selling offline (POS)

When the till can't reach the server, a sale is saved on the till (IndexedDB, written to disk before the receipt shows) under the till's own receipt number, with the prices the customer was shown. It is sent again every few seconds and when the connection returns, oldest first, with its own id, so a sale whose answer was lost is never made twice.

The server takes the sale's time and the till's prices, but only a price the dish has really had (price changes keep the old price), and only a time within the last 14 days. A sale it refuses, for example for want of stock by then, is kept as "held for review" and shown on the Sales tab. After a reload with no connection the till carries on as whoever was last signed in, with the last menu it saw; the server checks every sale again, so this grants nothing. Signing out forgets the person, never the waiting sales.

Not covered: stock is only taken when a sale is sent, so two tills can sell the last portion; the shell and POS must have been loaded once with a connection (the existing offline cache); there is no shift or cash count.

## Tills and shifts (POS)

A till has a name; a manager adds them on the Shifts tab. Nobody sells until they open a shift: they pick a till and say how much cash is in the drawer (the float). A till and a person each have one open shift at a time. Every sale is stamped with the shift that was open for its seller when it was made, so a sale made offline and sent after the shift closed still belongs to the shift it happened in; the shift then shows how many sales reached the server after it closed.

Closing is a blind count: the cashier counts the drawer (float included) and only then sees what the sales said should be there (float plus cash taken, less change given). A difference is kept, never corrected, and needs a reason. A shift can't be closed on a till that still holds sales waiting to be sent. A manager sees every shift; a cashier sees their own.

Shifts are kept apart from HR attendance on purpose: attendance records whether someone was at work, a shift records who held which till with how much cash. Attendance can't carry a shift today (a second shift on the same day overwrites the first, a night shift can't clock out after midnight, and records can be edited).

## Voids and refunds (POS)

On a sale in the Sales tab, **Void or refund** asks for approval; nothing changes until a second person who may approve decides it (never the person who asked). A cashier can take back their own sales, a manager anyone's. Approvers see the waiting requests at the top of the Sales tab.

- **Void:** the sale should never have been rung up. Only while its shift is still open. The sale is cancelled, its payments stop counting in the shift, and its ingredients go back into stock (a reversal entry per ingredient, so reports count neither the use nor the return).
- **Refund:** pays a finished sale back, by cash, card or mobile money. The food was made, so stock is not put back. The money comes out of the drawer of whoever asked, in the shift they have open when it is approved (approval is refused until they open one), so a refund of an old sale never changes a shift that was already counted.

A sale can be taken back once, and only one request can wait for it. The shift summary shows refunds paid back and voided sales; expected cash includes both. Putting refunded food back in stock is not covered.

## Tax (POS)

Prices at the till are what the customer pays, tax included. A manager picks a **tax group** on the POS Tax tab; its taxes (from the core system's tax module) are taken out of each price. With none chosen, prices are final and no tax shows.

The taxes are worked out in the order of their priority. A tax marked compound is worked out on the price before tax plus the taxes before it, as Ghana's VAT on top of the levies is. Taking tax out of an inclusive price uses one divisor for the whole stack, not one per tax, and the parts always add back to the price to the pesewa (any rounding left goes to the last tax). Each line is split on its own total, so a receipt's lines add up to the sale.

A sale keeps the tax as it was worked out when it was made (name, rate and amount on each line), so a later change of rate never moves an old sale. The Tax tab's report adds those up between two dates: collected, refunded (a refunded sale takes its tax back) and due; voided sales are left out. A sale made offline is taxed when it reaches the server, with the rates in force then. The receipt for an offline sale shows no tax until it has been sent.

### Part refunds

A refund can cover part of a sale: choose how many of each line to pay back (everything not yet refunded is the default), and the screen shows what it comes to. It is approved like any refund, and the sale stays open to further refunds until every line is back, when it becomes Refunded. Only one request can wait for a sale at a time, and each refund is checked again when it is approved, against what has been refunded since.

The tax goes back in proportion to what is refunded, and whoever refunds the last of a line takes whatever is left of what was paid for it and of its tax, so the refunds of a line always add up exactly to what was collected. A sale with something refunded cannot be voided: refund the rest instead. The tax report counts the tax each refund took back. Shift cash allows for each refund in the shift it is paid out in.

## Long histories (ledger and reports)

A workspace opens on the newest 2,000 stock movements and the newest 200 audit entries. Nothing older is dropped silently:

- **Ledger.** The Movement ledger says how many of the movements in all it is showing ("the newest 2,000 of 14,310") and has **Show older**, which loads 2,000 more at a time, up to 50,000.
- **Reports.** A report loads the movements and audit entries of its own period, and of the period before it for the comparison, whatever their number, up to 50,000 movements and 5,000 audit entries a read. If a period holds more than that, the screen says so and the figures cover the newest; choose a shorter period for exact ones. Leaving Reports puts the workspace back to its newest 2,000, so every refresh after that is light.
- **How.** `GET /api/bff/workspace` takes `from`, `to` (ISO instants) and `limit`; the core's stock snapshot and audit endpoints take the same, bound as parameters. The figures themselves are still worked out in the browser, but from complete data for the period; moving the sums to the server is possible later if a period ever outgrows one read. Current stock balances never depended on the movements, and are not affected.

## Retail items (POS)

A stock item can be sold at the till as it is, such as a bottle of water: a manager opens **Retail items** in the POS, gives it a price and puts it on sale; one sale takes one displayed unit of it out of stock. Taking it off sale hides it from the till and keeps its price and its sales history, so putting it back is one click.

Underneath, an item on sale is a catalogue product with the item as its one part, the same shape as a dish, so its price, tax, receipt, void, refund and offline sale are the ordinary ones and need nothing of their own. It does not wait for an approver as a recipe does (it only ever takes the item it is named after), and it is kept out of the Recipes list. The till marks it "Retail". Selling needs the stores the person works from to hold the item; one that is out of stock is refused with the usual "not enough" message.

### Setting up tax rates and groups (POS)

The Tax tab has a **Tax rates and groups** section for people whose role holds the ability "Set up tax rates and groups for the till" (it gives the tax module's own rights over rates and groups, and nothing of its own). It uses the tax module's own endpoints, so there is no second copy of any rate.

- **Rates.** Add a rate (name, percentage, the order it is worked out in, whether it is worked out on top of the rates before it, and the dates it is in force), change one, or untick "In use" to retire it without losing it. Two rates cannot share a name. A rate keeps its code and type once made; the code is made from the name.
- **Groups.** Make a group of rates, or change the rates in one. Which group the till uses is chosen above, as before.
- **What a change touches.** New sales only. A sale keeps the tax it was made with, so changing or retiring a rate never moves an old sale or the tax report for it. Retiring every rate in the group the till uses is refused at the till's choice of group, and a group with nothing in force cannot be chosen.

## The way in

**Sign-in is the first screen** (`/#/`): email or username and password, with a "Forgot password?" placeholder, on the left, and the generic hero on the right. Nothing is shown before it.

- **After signing in.** The password is tried in every workspace the person's email is registered in (the server never says which ones until it has checked), and what comes back is only the workspaces they belong to, each with their role there. With one, they go straight to its Overview. With more, they choose on a "Choose a workspace" screen (card per workspace: name, template, their role there). With none, they are told they haven't been added to a workspace yet.
- **Switching.** A person with more than one workspace has a **Switch workspace** button in the profile area at the bottom of the sidebar (and on the workspace card above it). It goes back to the picker without signing out or asking for the password again: the other workspaces' means of opening are kept in the same sealed, HttpOnly cookie (as far as its size allows; past a few, the extra ones are opened by signing in again).
- **Create a workspace** is offered on the picker only to someone who administers a workspace, and explains that a new organisation is set up through the platform's sign-up.
- **Demo mode** is a switch at the top right (next to "Inventory & asset control"), off by default and remembered in this browser. On, the sign-in disappears: choose a template (Hospitality or Warehouse & distribution), then a staff profile, then Continue goes to Overview with a "Demo" badge in the header. The hero follows the chosen template. Switching it off puts the demo selection away and brings the sign-in back. Signing out leaves the switch as it was.

Accounts for trying the real sign-in are in `e2e/fixtures/accounts.ts` (the ones the test server's seed creates): `kofi.asante@elysium.example` belongs to one workspace; `ama.mensah@elysium.example` is General Manager at Elysium and Receiving clerk at Gryd. The password the seed gives them all is in that file; it is for the test server only.
