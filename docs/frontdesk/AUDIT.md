# Frontdesk integration audit

As of 2026-12-16, STOCKLY `main` at `fc096e5`. Taken from reading the code (`apps/frontdesk`, `services/bff-stock`) and project-x's controllers, not from clicking through every screen.

**Live** = reads and writes real data. **Partial** = real data, with parts that are sample or do nothing. **Sample** = the prototype's made-up data; nothing is read or saved.

## Where each screen stands

| Screen | State | What is wrong or missing |
|---|---|---|
| Add New Booking | Live | — |
| Booking Details | Live | Records desk payments and Paystack links; refunds are not paid out from here |
| Room Details | Live | — |
| Room Status | Live | — |
| Bookings | Live | Lists only each booking's first room |
| Guests | Live | Built from bookings, so it lists a booking per row, not a guest per row |
| Guest Details | Live | Their stays at this property only; payments are recorded on the booking |
| Add New Room | Live | Adds a room to an existing room type; new room types can't be made here |
| Dashboard | Live | Trend lines under the cards left out; Overdue Invoices became "Owing from past stays"; tasks have no room or assignee |
| Front Desk (calendar) | Live | — |
| Room Assignments | Live | Moves stays that have not started; same calendar as Front Desk |
| Payments & Invoices | Live | The bookings' payments only; invoices left out, as nothing raises them for bookings |
| Revenue Overview | Real (step 7) | Revenue, occupancy and RevPAR/ADR from the property's report; Export saves a CSV |
| Reports | Real (step 7) | Financial, Occupancy and Daily (front desk) reports; Housekeeping and Inventory are not offered until they have data |
| Loyalty Programs (list, details, new) | Sample | Saves nothing; edit and delete do nothing |
| Account Settings | Sample | Shows "Sophia Williams", not the signed-in person; password change does nothing |
| Organisation Settings | Sample | Users, roles, room types and rates, policies and meals; saves nothing |

Across all screens: the header's search, notifications and language menu are sample, and "Add Task" saves nothing.

Housekeeping, Tasks & Maintenance, Staff, Attendance, Shift Scheduling, Inventory and POS are in the prototype's menu but not brought over, so they are hidden.

## Suggested order

Each step is small enough to build, test and ship on its own. The first ones fix things that mislead today.

| Step | Work | Backend |
|---|---|---|
| 1 | ~~Fix the filters on Room Status, Bookings and Guests~~ **Done 2026-12-16** | None needed |
| 2 | ~~Guest Details shows the real guest and their stays~~ **Done 2026-12-16** | None needed |
| 3 | ~~Add New Room creates a room~~ **Done 2026-12-16** | None needed |
| 4 | ~~Front Desk calendar and Room Assignments~~ **Done 2026-12-16** | None needed |
| 5 | ~~Record payments on a booking, then Payments & Invoices~~ **Done 2026-12-16** | New: `/api/v1/booking-payments` (`modules/workflows/booking`) |
| 6 | ~~Dashboard~~ **Done 2026-12-17** | New statistics workflow in project-x, `modules/workflows/statistics` (owner, 2026-12-16): counts from rooms and bookings, reviews from `property-reviews`; tasks need a decision. `GET /api/v1/workflows/statistics/hotel/{propertyId}`; tasks are tickets of type TASK. Research below |
| 7 | ~~Revenue Overview and Reports~~ **Done 2026-12-17** | New: `GET /api/v1/workflows/statistics/hotel/{propertyId}/report?from=&to=` (revenue, occupancy, expenses). Screens are hand-written in `apps/frontdesk/src/reports`. Not yet tried against live data (tunnel was down) |
| 8 | Organisation and Account Settings | `users`, `roles`, `properties`, `property-rates` exist |
| 9 | Loyalty Programs | `loyalty/*` exists; **check it matches the screens' tiers and rewards** |
| 10 | Screens not brought over | Staff and attendance have `hr/*`; housekeeping and maintenance have no dedicated module |

"Exists" means a controller is there, not that it has been tried against these screens.

## Decisions needed

1. ~~Unfinished screens~~ **Hidden 2026-12-16** (`apps/frontdesk/src/compat/unfinished.ts`): out of the menus, and Frontdesk opens on Bookings. Each comes back as it is connected. To show them: `localStorage.setItem("frontdesk:unfinished", "show")`.
2. ~~Payments~~ **Both** (owner, 2026-12-16): by hand at the desk, and Paystack links.
3. **Housekeeping and maintenance:** use project-x work orders (`work-orders`), or build a module?

## Step 6 research: Dashboard (2026-12-17)

What project-x has and what each Dashboard piece needs. The existing `workflows/statistics` is for landlords (rent, tenants, owners), not hotels, so a hotel one is new.

| Dashboard piece | Source | Gap |
|---|---|---|
| Cards: bookings today, available and occupied rooms | rooms (unit status, housekeeping) and bookings (arrivals) | None; counted in the new workflow |
| Cards: revenue today | completed booking payments (step 5) | Counted from payments, not booking totals |
| Cards: pending tasks, and the Schedule card's Tasks tab and Add Task | `tickets` of type TASK (the manager statistics already read them) | **Decision**: use tickets, see below |
| Room Availability donut | rooms by status | None |
| Bookings donut (new, confirmed, check in, check out) | bookings by status for the property (`/bookings/stats/status-counts/property/{id}`) | None |
| Housekeeping Progress donut | rooms' `housekeepingStatus` | None |
| Revenue chart | bookings by month (`/bookings/stats/monthly/property/{id}`: count and total by check-in month) or payments by month | Choose: booked or received. Payments received is the honest one |
| Total Pending Payments | sum of booking balances | None |
| Overdue Invoices | no booking invoices exist | Relabel as "Owing from past stays" (balance on checked-out bookings) |
| Booking Channels | bookings by source; the existing source counts are for all properties | Count per property in the new workflow |
| Guest satisfaction and Recent Review | `property-reviews` (`overallRating`, `title`, `content`; average and rating distribution queries exist; `/by-property/{id}`) | Needs an average and the latest few in one call; an empty property shows "No reviews yet" |
| Trend lines under the cards ("+1.01% this week") | none | Compare with the same measure a week ago, or leave them out |

Plan: one new `GET /api/v1/workflows/statistics/hotel/{propertyId}` in `modules/workflows/statistics` returning all of the above for a property (counts done in the database, so the Dashboard does not read every booking). The BFF adds one route and the port script replaces the sample arrays.

## Step 7 research: Revenue Overview and Reports (2026-12-17)

Both screens are hidden today. Every figure on them is sample data, and the date pickers and Export do nothing.

**Revenue Overview** has a metric picker (Revenue, Occupancy, Performance), a period picker, four cards and four charts (by month, by channel, by room type, year over year).

**Reports** has five reports: Financial, Occupancy, Housekeeping, Inventory, Daily. The Financial report's four cards all show "14" and its profit chart has no real structure.

What project-x has, and what each piece needs:

| Piece | Source | Gap |
|---|---|---|
| Revenue (cards, by month, year over year) | completed booking payments (step 5), same as the Dashboard | None; one query by month, two years |
| Revenue by channel | `bookings.source` and `channelName` | Booking source enum: DIRECT, WEBSITE, AIRBNB, BOOKING_COM, VRBO, EXPEDIA, PHONE, WALK_IN, CORPORATE, TRAVEL_AGENT. Prototype names (Direct, Booking.com, Expedia, Airbnb) map onto these |
| Revenue by room type | booking units joined to room types | None |
| Occupancy rate, rooms sold, average stay, by room type, by weekday | bookings' nights against room count | Computed per day from stays; **no existing endpoint** |
| ADR and RevPAR | revenue / rooms sold, revenue / rooms available | Computed from the two above |
| Expenses and profit and loss | `property-expenses` (category, amount, date, status) | Exists, but **the hotel has no screen to enter expenses**, so it starts empty |
| Gross operating profit, market penetration index | none | **No source.** MPI needs competitor data; leave out |
| Housekeeping report | rooms' housekeeping status only | Cleaning times, maintenance requests: no data until housekeeping is decided (decision 3) |
| Inventory report | stock module exists, not part of the hotel app | Not brought over; leave out |
| Daily report (front desk, housekeeping, F&B, ...) | arrivals, departures and payments for a date | Front Desk section only; the rest have no data |
| Export | none | Build as CSV in the browser; PDF is not worth it yet |

### Proposed scope (needs the owner's go-ahead)

1. **One reporting endpoint** next to the Dashboard one (`workflows/platform/statistics`): `GET .../statistics/hotel/{propertyId}/report?from=&to=`, returning revenue by month and channel and room type, occupancy by day, expenses by category and month. Everything the first four rows and the expenses row need.
2. **Revenue Overview** wired to it: Revenue and Occupancy metrics; the Performance view cut down to RevPAR and ADR (GOP and MPI removed).
3. **Reports:** Financial (revenue, expense, profit and loss) and Occupancy connected; Daily cut to Front Desk; Housekeeping and Inventory hidden until they have data.
4. **Date range and Export (CSV)** working on both.

Cards show no "vs last month" trend unless the previous period is computed too; the Dashboard dropped trends for the same reason.

### Step 7 as built (2026-12-17)

- **Revenue** is payments received (as the Dashboard). Revenue by room type is room revenue *booked* for stays starting in the range, because a payment belongs to a booking, not a room.
- **Occupancy** counts room-nights on confirmed, in-house and finished stays against all active rooms times days; a room taken out of service today still counts as available for past days. ADR is received / nights sold; RevPAR is received / nights available.
- **Trends** compare with the period of equal length just before; there is no "last month" label.
- **Expenses** read `property_expenses` (not draft, rejected or cancelled), by expense date. Nothing in the hotel app enters expenses yet, so Expense and Profit show zeros until something does.
- **Left out:** gross operating profit, market penetration index, Housekeeping and Inventory reports, daily sections other than Front Desk.
