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
| Revenue Overview | Sample | All figures; Export does nothing |
| Reports | Sample | All reports; date pickers and Export do nothing |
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
| 7 | Revenue Overview and Reports | `property-expenses` exists; **no hotel reporting endpoint found**; depends on step 5 |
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
