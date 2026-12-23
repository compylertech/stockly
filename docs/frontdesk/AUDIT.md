# Frontdesk integration audit

First written 2026-12-16 and corrected 2026-12-23 (the tables below were out of date). Taken from reading the code (`apps/frontdesk`, `services/bff-stock`) and project-x's controllers, not from clicking through every screen.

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
| Revenue Overview | Real (steps 7, 12) | Revenue, occupancy, RevPAR, ADR, gross operating profit and GOPPAR from the property's report; Export saves a CSV. Market penetration index is left out (needs competitor data nobody keeps) |
| Reports | Real (steps 7, 12) | Financial, Occupancy, Housekeeping, Inventory and Daily (front desk) reports |
| Loyalty Programs (list, details, new) | Live (step 9, 11) | One programme: earning, tiers, rewards (amount off or a free night, with a last day), points at check-out, taken back on cancellation |
| Account Settings | Live (8a) | Profile and password. No Notification tab (nothing sends staff notifications) |
| Organisation Settings | Live (8b-8d) | Hotel information, room types and rates, cancellation rule and words, users, roles. No Meals or General Settings tab (see step 12) |

Across all screens: the header's search, notifications and language menu are sample.

Housekeeping, Tasks & Maintenance, Staff, Attendance and Shift Scheduling are now built (step 10 and its notes below). Inventory and POS are the Stockly and POS apps' own screens and stay out; the Inventory report reads stock but does not change it.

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
| 8 | Organisation and Account Settings, in four parts (see Step 8 research). **8a Account Settings done 2026-12-18** (local, not yet live-checked); **8b Hotel Information done 2026-12-21** (checked live on Elysium); **8c Users and Roles done 2026-12-21**; **8d Room types and Rates built 2026-12-21** (live-checked) | `users`, `roles`, `properties`, `property-rates` exist; new: phone and email on the property, a hotel user invite, a cancellation-policy page, rates in booking prices |
| 9 | ~~Loyalty Programs~~ **Done 2026-12-21** | One programme; points at check-out; new `workflows/hospitality/loyalty` |
| 10 | Screens not brought over: research done 2026-12-21, see below. **10a to 10e built 2026-12-21** (Attendance, Staff, Housekeeping, Tasks & Maintenance, Shift Scheduling) | Attendance and Staff have `hr/*`; maintenance has `work-orders`; housekeeping is the room's own status; shift scheduling has no backend |

| 11 | **Follow-ups built 2026-12-22 and 23** (see "Follow-ups" at the end): staff details can be cleared, comment authors, housekeeping priority and note, rooms out of service between two dates that bookings respect, rates price every booking, the cancellation rule is the hotel's own, loyalty free nights, expiry and take-back | project-x V218 and V219, new endpoints |
| 12 | **Reports and Revenue Overview 2026-12-23:** Housekeeping and Inventory reports, gross operating profit and GOPPAR | None (BFF reads existing endpoints) |

"Exists" means a controller is there, not that it has been tried against these screens.

## Decisions needed

1. ~~Unfinished screens~~ **Hidden 2026-12-16** (`apps/frontdesk/src/compat/unfinished.ts`): out of the menus, and Frontdesk opens on Bookings. Each comes back as it is connected. To show them: `localStorage.setItem("frontdesk:unfinished", "show")`.
2. ~~Payments~~ **Both** (owner, 2026-12-16): by hand at the desk, and Paystack links.
3. ~~Housekeeping and maintenance~~ **Work orders for jobs, two small fields on rooms for priority and note, and a `room_blocks` table for out-of-service dates** (decided and built 2026-12-22).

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

## Step 8 research: Account Settings and Organisation Settings (2026-12-18)

Both screens are hidden and fully sample: the forms start filled with "Sophia Williams" and nothing saves.

### Account Settings (Profile, Privacy and Security, Notification)

| Piece | project-x | Gap |
|---|---|---|
| Profile: first and last name, email, phone, role | `GET /api/v1/users/me`; `PUT /api/v1/users/{id}` | None. Role is read-only (given by an administrator). Photo upload: media module exists, not wired; leave out at first |
| Change Password | `POST /api/v1/credentials/user/{userId}/change-password` with current, new (8+), confirm | None; the BFF must refuse a change for anyone but the signed-in user |
| Delete Account | `DELETE /api/v1/users/{id}` | **Leave out**: a hotel front desk should not delete its own login; an administrator deactivates people |
| Notification (email, push, SMS toggles) | none | No place to keep them. Hide the tab until there is one |

### Organisation Settings (five tabs)

| Tab | project-x | Gap |
|---|---|---|
| Hotel Information (name, description, address, contact) | `PUT /api/v1/properties/{id}`; address is a linked record (address1, city, region, country, postal code) | Property has no phone or email field: contact block has nowhere to save (or goes into the property's metadata). Hotel Preview card is just the form echoed back |
| Room type & Rate: Room type | room types are property units of type `ROOM_TYPE` (Add New Room and Edit room already change their rate, guests and bed) | Add, rename and remove a room type from here is new |
| Room type & Rate: Rate | `/api/v1/property-rates` (name, dates, days of week, price, minimum stay, active; per property or per room) | **Check whether booking prices use these rates**; today the desk prices from the room type's own rate |
| Room type & Rate: Cancellation policies | none; the policy is a fixed rule in the BFF (free until 48 hours before check-in, half refunded after) | Needs a decision: show the fixed rule read-only, or build policies in project-x |
| Room type & Rate: Meals | none | No module. Hide |
| Users | `GET/POST /api/v1/users`, `PATCH .../activate`, `.../deactivate`, roles by `POST .../{id}/roles` | Lists every user in the organisation, not only hotel staff. Inviting someone (account, temporary password, email) has a workflow only for Stockly staff (`workflows/workspace/stockly/staff`), which asks for inventory permissions |
| Roles & Permissions | `/api/v1/roles` (create, update, delete, add and remove permissions) and `/api/v1/permissions` | Works as a generic role editor; the prototype's matrix of hotel-specific permissions does not map onto it one to one |
| General Settings (email notifications, language and region, guest communication, data management) | none | Nothing to save to. Hide the tab. Currency already comes from the property |

### Proposed order (each its own step; none needs new backend code except where marked)

1. **8a Account Settings:** Profile and Change Password real; Notification tab and Delete Account removed.
2. **8b Hotel Information:** name, description, address saved to the property; contact only if you choose a place for it.
3. **8c Users and Roles:** list, activate, deactivate and change role; inviting needs a decision.
4. **8d Room types and Rates:** room types list and edit; rates against `property-rates`, after checking they affect prices.
5. **Left hidden or removed:** Cancellation policies (decision), Meals, General Settings.

### Decisions needed

1. Contact phone and email: add fields to the property in project-x, or drop them from the screen?
2. Inviting a user: a hotel version of the Stockly staff workflow (new backend), or only list and edit people who already have accounts?
3. Cancellation policy: show the fixed rule read-only, or build editable policies (new backend)?
4. Do property rates need to drive booking prices (changes pricing on a live hotel), or stay informational?

### Step 8 decisions (owner, 2026-12-18)

1. **Contact phone and email:** add fields to the property in project-x (8b).
2. **Inviting a user:** use the invite email that exists, enriched if needed. Finding: `POST /api/v1/users` by a signed-in admin already makes the user with a temporary password and a reset token (`ADMIN_INVITE`); 8c checks that this sends the email, then adds the role and a hotel-worded message.
3. **Cancellation policy:** use the storefront's written-pages module (`/api/v1/admin/storefront/pages/{slug}`, public read at `/api/v1/storefront/pages/{slug}`). Its slugs are a fixed list, so a `cancellation-policy` page must be added to it (8d). That page is the *wording*; the refund arithmetic (free until 48 hours before check-in, half back after) is still fixed in the BFF, so editing the page does not change what is refunded. To make the numbers editable too, the page would need to carry them.
4. **Property rates:** they drive booking prices (8d). This changes how a live hotel is priced, so it needs its own design (how overlapping rates, days of the week, minimum stay and priority combine) and a go-ahead before it is switched on.

### 8a as built (2026-12-18)

Account Settings (`apps/frontdesk/src/settings`) shows the signed-in person from `GET /api/v1/users/me`, saves first name, last name and phone (`PUT /api/v1/users/{id}`, sending only those), and changes the password (`/api/v1/credentials/user/{id}/change-password`). Email and role are read-only. The Notification tab and Delete Account are gone. After saving, the top bar still shows the old name until the page is reloaded.

### 8b as built (2026-12-21)

Organisation Settings now opens on Hotel Information (`apps/frontdesk/src/settings/OrganisationSettings.tsx`): name, description, address and contact, with a live preview. The prototype's other tabs stay hidden until 8c and 8d. project-x gained `properties.contact_phone` and `contact_email` (migration V217, on the entity and the create, update and read DTOs). Saving changes the property and its address in place, or creates the address if the hotel has none. The prototype's phone country code and "contact street address" are gone: one phone field, and the address is the hotel's.

Checked live on Elysium: contact saved and read back, a malformed email refused (400), an address created, changed and deleted.

**Deploy note (found while applying V217):** tenant migrations run as each tenant's own database role. In `tenant_ometsey` and `tenant_owusuwaa`, `collection_launches` had been created by `postgres`, so V215 failed there ("must be owner of table") and V216 and V217 could not follow. The owner was changed to the tenant role in both (2026-12-21, with the owner's go-ahead); V215-V217 then applied on ometsey, owusuwaa, gryd, lodge and elysium. About 22 other tables in each of those two databases were still owned by `postgres`; on 2026-12-22, with the owner's go-ahead, all of them (21 tables and one sequence in `tenant_ometsey`, 23 and one in `tenant_owusuwaa`) were given to the tenant role, so none is left. The Elysium, Gryd, Lodge, Primeeval, Primeval LTP and AddTech databases have the same kind of tables owned by `postgres` and have not been touched. `acme` has no migration history table and fails every time (separate, older problem).

## Step 8c research: Users and Roles (2026-12-21)

**What Elysium has now** (live read): 15 users, all active, none of them guests yet. 14 hold one of the Stockly job roles (General Manager, Supervisor, Stores, Kitchen/Bar, Laundry, Housekeeping, Reception, Maintenance, Administrator); two are administrators. 39 roles exist: module roles (`PROPERTY_MODULE_*`, `TICKET_MODULE_*` and so on) and the nine `STOCKLY_*` job roles. Guests are stored as users too (a booking registers the guest as a user without a login), so the Users tab must list only people who hold a staff role, never every user.

**The gap that matters:** the `STOCKLY_*` job roles carry inventory, POS and ticket permissions and **no booking, room or payment permissions**. `STOCKLY_REC` (Reception) has 11 permissions, none of them `BOOKING_*` or `PROPERTY_UNIT_*`. So today only administrators can actually work Frontdesk; a receptionist signed in to it would be refused on every screen. No role exists for the front desk.

**The permission model is regular**, which makes a hotel-friendly roles screen possible: 904 permissions named `AREA_READ`, `_WRITE`, `_UPDATE`, `_DELETE`, `_ADMIN`. Areas the front desk cares about: `BOOKING_*` (35), `BOOKING_GUEST_*`, `BOOKING_CANCELLATION_*`, `BOOKING_PAYMENT_*`, `BILLING_PAYMENT_*`, `PROPERTY_UNIT_*` (rooms), `PROPERTY_RATE_*`, `PROPERTY_EXPENSE_*`, `PROPERTY_REVIEW_*`, `LOYALTY_*`, `AUTH_USER_*`.

**The invite email today** is the password-reset email: subject "Password Reset Request", "We received a request to reset your password... If you did not ask for this, ignore this email", and the link **works for 1 hour**. A new hire who opens it the next morning finds it dead. The resend button in the Stockly staff screen sends the same reset email.

| Piece | Source | Gap |
|---|---|---|
| Users list: name, email, roles, active | `GET /api/v1/users` (filter to staff roles) | "Last Active" has no data; leave it out |
| Change a person's roles | `POST/DELETE /api/v1/users/{id}/roles` | None |
| Deactivate / activate | `PATCH /api/v1/users/{id}/deactivate`, `/activate` | None. A person must not be able to deactivate themselves or the last administrator |
| Invite | `POST /api/v1/users` by a signed-in admin makes the person with a temporary password and emails a reset link | **Enrich:** a dedicated invitation email (hotel name, "you have been invited", link valid 3 days) and a Resend that sends the same. Backend change: new template, longer-lived link, one new resend endpoint |
| Roles list and permissions | `/api/v1/roles`, `/api/v1/permissions` | No hotel roles. A roles screen by area and level (None, View, Edit, Full) maps onto the permission names above |

### Decisions needed

1. **Hotel roles:** create three starting roles, **Front Desk** (bookings, guests, payments, rooms: view and edit), **Hotel Manager** (those, plus rates, expenses, reports, reviews, users: full) and **Housekeeping** (rooms view, housekeeping status), each editable by area and level from this screen? Or only let administrators use Frontdesk for now?
2. **Existing staff** keep their Stockly role; to give one of them Frontdesk access they are given a hotel role as well (a person can hold several). Agreed?
3. **The invite email change reaches every tenant** (storefront staff invites too), because it is one shared code path: "You have been invited to <shop name>", link valid 3 days. Agreed, or hotel-only?
4. **Who may see the Users and Roles tabs:** administrators only (the roles and users permissions), or hotel managers too?

### Step 8c decisions (owner, 2026-12-21) and what was built

Decisions: create the three hotel roles; existing staff keep their Stockly role and get a hotel role as well; the new invite email is **hotel-only** (other tenants' admin-created users still get the password-reset email); the Users and Roles tabs are **administrators only**.

**project-x** (workflow `workflows/hospitality/staff`, `GET/POST /api/v1/workflows/hotel-staff/...`, all `hasRole('ADMIN')`):
- `UserCreationMode.HOTEL_INVITE`: same as `ADMIN_INVITE` (temporary password, flagged), but sends `UserCredentialService.generateInviteToken` and the new "Welcome aboard" email (`email/staff-invite-email`, subject "You're invited to {shop name}"), link good for **3 days** (reset links stay 1 hour). Same 60 s cooldown against refilling an inbox.
- The three roles `HOTEL_FRONT_DESK`, `HOTEL_MANAGER`, `HOTEL_HOUSEKEEPING` are created the first time the roles are asked for (not by a migration, so storefront tenants do not get them). Starting levels are in `HotelRoles`. A role's reach is a level per area (None, View, Edit, Full; Hotel settings has no View): Bookings, Guests, Payments, Rooms, Rates, Expenses, Reviews, Hotel settings. Edit = read, write, update; Full adds delete and admin. The screen only adds or removes the permission names it controls, so anything added to a role by hand stays.
- The people list shows users holding any role other than the base role, so guests never appear. Roles given from the screen are the hotel roles and the `STOCKLY_*` job roles; anything else (Administrator) is left as it is.
- A person with a hotel role (and switched on) gets an active place on the hotel (Hotel Manager is a property manager, the others property staff), which the property rules need for non-administrators; with no hotel role, or switched off, it is switched off.
- Guards: you cannot switch yourself off, nor the last active administrator.
- Tests: `HotelRolesTest` (6), invite template test; BFF 115 tests; e2e 48.

**Frontdesk:** Organisation Settings gains **Users** (list, Invite User, Edit roles, Resend invite, Switch off/on) and **Roles and Permissions** (a level per area for each hotel role), both shown to administrators only (`admin` on the account).

## Step 8d research: Room types and Rates (2026-12-21)

**Room types today.** A room type is a property unit of type `ROOM_TYPE` with the rooms under it (`parent_unit_id`). Elysium has 8: six real (1-Bedroom Classic 1,500; Deluxe (Balcony) 2,600; Premier 1,900; 2-Bedroom Suite 3,300; Penthouse 5,500; Studio Suites 1,200, all GHS) and two test ones ("Test Executive", "Test Suite") that had already been removed (soft-deleted) on 17 December together with their 5 rooms, 2 rates and 4 channel test bookings. A first read missed that because it did not filter removed rows. The desk already edits a type's description, rate, guests, bed, highlights and amenities from Edit room; what is new here is adding, renaming and removing a type, and seeing the number of rooms under it (the prototype's table).

**Rates today.** `property_rates`: name, dates, days of the week, price, per night/week/month, minimum stay, priority, active; either for the whole property or for one room type. Elysium has none now (two test ones were removed on 17 December). **Nothing in booking uses them.** The only reader is the channel manager's calendar (`AiosellCalendar.price`), which already has a rule: of the active nightly rates covering a date (and its day of the week), the highest priority wins, then the one starting latest; a room type's own rate first, then a property-wide rate, then the type's base price. The desk prices a stay from the room's (or type's) base price only, so today the desk and the channel manager can disagree.

**Proposed pricing design (needs go-ahead before it is switched on).** Use the channel manager's rule for the desk too, so both agree: price each night by that rule, and the booking's room total is the sum of its nights. A stay stores one `ratePerNight`; with varying nights it would store the average and keep the exact total in the stay's base price. A minimum stay on a rate would refuse bookings shorter than it. The booking form would show the total with a line when a rate applies. Weekly/monthly rates stay informational.

**Not built from the prototype:** Meals (no module) and the Cancellation policies sub-tab, which becomes a written page on the storefront pages module (`cancellation-policy`), as decided; the refund arithmetic stays in the BFF.

### Questions for the owner

1. The two "Test" rates and the "Test Executive" and "Test Suite" room types look like test data on the real hotel. Remove them, or leave them?
2. Removing a room type: refuse while it has rooms (recommended), or also remove its rooms?
3. Switch rates on for desk pricing as designed above, or build the screens first and switch pricing on later?

### Step 8d decisions (owner, 2026-12-21) and what was built

Decisions: remove the test data (it was already removed on 17 December, nothing to do); refuse to remove a room type that still has rooms; **rates drive desk prices now**.

- **Pricing** (`services/bff-stock/src/pricing.ts`): each night is priced by the channel manager's rule (active nightly rates covering the night and its weekday; highest priority, then latest start; a room's own, then its room type's, then a hotel-wide rate, then the base price). A stay is sent with `basePrice` = the sum of its nights and `ratePerNight` = the average. The rate on the first night sets a minimum stay, and a shorter booking is refused with a sentence. Add New Booking shows the total by the rates. The BFF reads rates with one call (`by-property`), so a rate must carry its property: rates made on the Rate tab always do; a rate created straight against the core API with only a room type would be missed (the channel manager reads those too).
- **Not covered:** bookings made on the storefront, and the channel manager's pushes, are not changed by this; the channel manager already used the same rule.
- **Room type tab:** list with room counts and rate, add, rename, remove (refused while it holds rooms; removing one deletes the rates kept for it). **Rate tab:** list, add, edit (a rate keeps its room type), remove; a minimum stay or day filter cannot be cleared to "none" by the core API, so 1 night and "every day" are sent instead.
- **Cancellation policy tab** (administrators): edits the storefront page `cancellation-policy` (new slug in project-x), read through the admin pages list because Elysium has no storefront enabled (the public read is refused). Refunds still follow the fixed rule. Meals is not built.
- Tests: BFF 122, e2e 51. Live on Elysium (throwaway "Zz" room type, room, rates and booking, all removed after): 3-7 June with a 1,500 base rate and a 2,000 Friday-Saturday rate priced 7,000 in the options and on the booking; a 1-night stay was refused for a 2-night minimum; a room type with a room was refused; the policy page saved and was reverted. A removed booking leaves its guest's email taken (soft delete).
- The live test backend is slow over the tunnel (3 to 7 s a call), so a request making many core calls can time out locally.

## Step 9 research: Loyalty Programs (2026-12-21)

**The screens** (hidden: `/loyalty-programs`): a list of programs (name, tier levels, points required, rewards offered, status), a details page (overview, tier table, rewards table, member and redemption counts, earning-points text, terms, a list of member guests) and Add New Program (name and details, tier rows of name, points and perks, reward rows of name and points, an earning-points text, terms).

**What project-x has** (`/api/v1/loyalty/*`): **no "program"**. It has one flat set per organisation: tiers (name, points threshold, multiplier, active), earn/redeem rules (points per currency spent, minimum spend, cap), rewards (name, type coupon/voucher/gift card/discount, points cost, value, expiry, active), accounts (a customer's balance, lifetime points and tier), a ledger of points in and out, and redemptions. Elysium has none of these yet (all six tables empty).

| Prototype | project-x | Gap |
|---|---|---|
| Program (list, status, terms, earning text) | none | No program record: one set of tiers, rules and rewards per organisation |
| Tier rows (name, points, perks) | tiers: name, threshold, multiplier, description | Matches; "perks" fit the description |
| Reward rows (name, points) | rewards: name, type, points cost, value | Matches; type and value must be chosen |
| Members, points redeemed, most popular reward | accounts, redemptions | Computable, but `customerId` points at a storefront customer, not a hotel guest |
| Earning points text | rules (points per currency) | The text could be made from the rule |

**The real gap:** nothing awards points for a hotel stay. Points are earned only through the storefront order path (`ORDER`, `MANUAL`, `REFUND`, `PROMOTION` ledger sources), and accounts hang off storefront customers; a hotel guest is a user with a booking. So the screens could be connected to the tiers, rewards and rules, but no guest would ever earn or spend a point at the desk.

### Decisions needed

1. **One program or many?** Show the hotel's single program (its tiers, rewards and earning rule, edited on one page) instead of a list of programs, since project-x has no program record. Or add a program record in project-x (new backend, then tiers and rewards would belong to a program).
2. **Awarding points for stays:** award points when a booking is paid or checked out (new backend: a rule applied to the room total, with the guest's account made on first stay), and let the desk redeem a reward against a booking? Or only manage tiers, rewards and rules for now, with no points moving?
3. **Members:** is a hotel guest's loyalty account to be linked to the guest's user, which needs `customerId` to accept a user, or is the loyalty feature left for the website's customers only?

### Step 9 built (2026-12-21)

Owner decisions: one programme; points for stays.

- **project-x** (`workflows/hospitality/loyalty`, `/api/v1/workflows/hotel-loyalty`): one programme kept on the organisation's loyalty tables (the earning rule `HOTEL-STAY-EARN` holds its name, earning text and terms; tiers and rewards carry `HOTEL-TIER-` / `HOTEL-REWARD-` codes so storefront ones are never touched). Points are given **at check-out** on the stay's total after discounts, times the guest's tier multiplier, rounded down (minimum spend and a per-stay cap honoured); the guest's account is made at their first check-out; once per booking. Balance and tier are kept up to date by this code, because nothing else in project-x updates them. At the desk a reward is spent on a booking: points are taken, its worth comes off the booking as a discount (`BookingService.applyDiscount`), a reward with no amount is a perk given by hand. Only administrators save the programme; anyone reading bookings sees it.
- **Stockly**: Loyalty Programs is the one programme (details, members) with an admin-only editor (Add New Program route); the booking page has a Loyalty panel (points, tier, what the stay will earn, Use reward).
- **Checked live** on Elysium with throwaway data (all removed, loyalty tables empty again): save, duplicate-tier refusal, 3-night stay of GH₵3,000 earned 300 points at check-out and made the account and tier, a second check-out gave nothing more, rewards spent (discount lines on the booking), too-big and too-few-points refusals, a reward with no amount.
- **Notes:** `loyalty_ledger_entries.source` has a database check (ORDER, MANUAL, REFUND, PROMOTION), so stay points are recorded as MANUAL with `kind: STAY` in the entry's metadata. Rewards in the form are "amount off the bill" only; no free-night or expiry date yet. A reward can be spent after check-out too. Cancelling a booking does not take back points already given.


## Step 10 research: the screens not brought over (2026-12-21)

The prototype has nine more screens. Five belong to the front desk's own work; four do not.

| Screen | What it shows | What project-x has | Gap |
|---|---|---|---|
| **Attendance** | staff id, name, role, date, check in, check out, time on site, Working / Check Out | `hr/attendance` (clock-in, clock-out, by user, search): date, clock-in and clock-out times, worked minutes, status Present/Absent/Late/Half day/On leave. Elysium has 4 records, all from the POS till kiosk | Matches. Roles come from the staff roles (step 8c) |
| **Staff** | id, name, email, role, hire date, active, add and edit form | `hr/employment-profiles` (job title, department, type, status, hire date) plus users. Elysium has 13 profiles in 6 departments (Housekeeping 2, Kitchen 2, Laundry 1, Reception 1, Restaurant & Bar 2, Spa 0), none with a job title or hire date | Overlaps the Users tab (who may sign in). This screen would be the HR side: job title, department, hire date. Adding a person should reuse the hotel invite |
| **Housekeeping** | per room: housekeeping status, priority High/Low, booking status, a note | A room's housekeeping state (clean, cleaning, dirty, inspected) is kept and the desk already sets it; check-out makes a room dirty. All 22 Elysium rooms read clean. Booking status can be worked out | **Priority** and **note** have no place today |
| **Tasks & Maintenance** | Tasks tab: housekeeping and guest-service tasks with room, assignee, priority, status, comments. Maintenance tab: a room blocked from a date to a date, with a type, description, status, closing notes | Tasks are tickets of type TASK (the Dashboard's Add Task already makes them). Maintenance fits `work-orders` (property, room, priority, scheduled, assignee, open/assign/start/hold/complete/cancel, items, photos). Elysium has none yet | **Blocking a room between two dates** has no equivalent: a work order has one scheduled time and a room can only be set out of service now. The prototype's comments on tasks need a check |
| **Shift Scheduling** | week grid of staff by Morning / Afternoon / Evening shifts | Nothing: the only "shift" in project-x is the POS till shift | New backend (a roster) |
| Channels, Reviews | empty pages (a few lines each) | Reviews: `property-reviews` (already on the Dashboard); channels: the Aiosell channel manager | Nothing to bring over; reviews could become a real screen later |
| Inventory Management, POS Terminal | stock and a till | Stockly and POS are their own apps in the suite | Not Frontdesk's; leave out |

### Proposed order (each its own step, each needs the owner's go-ahead)

1. **10a Attendance**, then **10b Staff**: the data and endpoints are there; no backend work except, perhaps, a clock-in button for staff on the screen.
2. **10c Housekeeping**: the room's status list; priority and note need two small fields (or leave those columns out).
3. **10d Tasks & Maintenance**: tasks as tickets, maintenance as work orders; "block a room from/to" needs a decision.
4. **10e Shift Scheduling**: a roster is new backend; build only if the hotel will use it.
5. Channels, Reviews, Inventory, POS: not brought over.

### Decisions needed

1. Is this order right, and should shift scheduling be built at all (new backend), or left out?
2. **Housekeeping:** add a priority and a note to rooms (two small fields in project-x), or show the status list without them?
3. **Maintenance:** use work orders, and treat "blocked from/to" as the work order's scheduled date plus the room's out-of-service status, or build real date blocking (new backend, bookings would have to respect it)?
4. **Staff:** keep the Users tab as the only place to add people, with this screen only listing them and editing job title, department and hire date?


### 10a Attendance built (2026-12-21)

- **project-x** `GET /api/v1/workflows/hotel-attendance?from=&to=` (needs `HR_ATTENDANCE_READ`): the HR attendance records for up to 92 days (500 rows) with each person's number, name, email and job (hotel role first, then the Stockly job). Clocking in and out stay on `POST /api/v1/hr/attendance/clock-in|clock-out`.
- **Screen** (`apps/frontdesk/src/staff/Attendance.tsx`): search, role, status and date filters (last 7 days to start), paging, a details pop-up, "Clock me in/out", and "Clock out" on someone else's open stretch. Prototype's fake details pop-up replaced.
- **Checked live** on Elysium (read; then one clock-in and clock-out of the test admin, removed afterwards): the 4 real records read correctly. Two of them (7 days and 13 days old, from the POS kiosk) were never clocked out; they read **Not closed** with no stay time, not "Working".
- **Who sees it:** the sidebar shows Attendance to everyone, but only people holding `HR_ATTENDANCE_READ` (administrators today) get the data; others see "no access". The hotel roles have no HR area yet; adding a "Staff and attendance" area to them is the way to give the Hotel Manager access.
- Also: the page-number buttons and rows-per-page picker (shared by every list) are now named for screen readers.

### 10b Staff built (2026-12-21)

- **project-x** `GET /api/v1/workflows/hotel-directory` (needs `HR_EMPLOYMENT_READ`): the departments and every person who holds a role other than the plain guest role or has an HR profile, with job title, department, kind of work, status and hire date.
- **BFF** `frontdesk/staff-directory` (read) and `frontdesk/staff-profile` (save): checks the department exists, job title length, kind of work, status, and a hire date that is a real day not in the future. Setting "Terminated" records today as the end date. A person with no HR profile yet gets one created.
- **Screen** (`apps/frontdesk/src/staff/Staff.tsx`): search, department and status filters (including "No HR details yet"), paging; administrators get an edit pencil and an "Invite Staff" link to Organisation Settings, the one place people are added.
- **Not checked live** against Elysium (tests and mocks only).
- **Known limits:** a department, job title or hire date that is set could not be cleared at first (fixed 2026-12-22, see Follow-ups). The Hotel Manager role has no HR area, so only administrators see this data.

### 10c Housekeeping built (2026-12-21)

- **No backend change.** The screen (`apps/frontdesk/src/housekeeping/Housekeeping.tsx`) reads the rooms and bookings the desk already reads: every room's cleaning state (Cleaning, Cleaned, Inspected, Dirty, or Out of service for a room taken out of use), what is due in or out of it today (Check in, Check out, In house, Vacant), and the guest. Search and room type, housekeeping status and booking status filters; paging.
- **Changing a room:** "Cleaning started", "Marked clean" or "Inspected", the same housekeeping call the room's page uses (a room is made Dirty by check-out, never by hand; a room out of service has no change menu).
- **Priority and note** were left out at first and added on 2026-12-22 (two nullable fields on a room; see Follow-ups).

### 10d Tasks & Maintenance built (2026-12-21)

- **No project-x change.** Tasks are tickets of type TASK that point at the property (the Dashboard's Add Task already makes them); maintenance is the property's work orders (`/api/v1/work-orders`).
- **Tasks tab:** search and assignee, status, priority filters; task id, room, name, kind (Housekeeping / Guest Services), due date, assignee, priority, status. Status is set from the row; the details pop-up changes priority and assignee and holds the comments (kept as internal ticket comments). "Add Task" takes name, kind, room number, due date, assignee, priority and description; the room and kind are kept in the ticket's metadata.
- **Maintenance tab:** job number, room, what and why, scheduled date, assignee, priority, status; the buttons shown are the ones the core API allows next. A job made with no assignee is open and can only be assigned or cancelled (the core API refuses to start an unassigned job); assigned, it can be started, held, completed or cancelled.
- **Assignees:** administrators choose from the hotel's staff; anyone else can only give work to themselves.
- **Left out at first, added 2026-12-22:** the "blocked from / to" dates (see Follow-ups). Still left out: attachments and closing notes (no place for them).
- **Checked live** on Elysium with throwaway data (all removed; tasks and work orders were empty before and after): a task made with room and kind, status/priority changes, a comment; work orders made open and assigned, unassigned start refused with a clear message, assign, start, hold, start, complete, cancel. One thing found and fixed: the core API refuses a task going from Done back to Pending, and its plain server error is now told as "can't be changed that way from where it stands".
- **Notes:** comment authors read "Someone" was wrong: the core API does return the author's name, but only when the comment is saved with the author's id, which the BFF did not send. Fixed 2026-12-22. Who may see these depends on ticket and work-order permissions, which the hotel roles have no area for yet.

### 10e Shift Scheduling built (2026-12-21)

- **No new table.** The roster lives on the resource module's schedules (reworked after the first version added a `hotel_shifts` table). A person is a resource of type PERSON linked to their user (made the first time they are given a shift, code `STAFF-<number>`, not bookable); a shift is one of its AVAILABILITY schedules titled Morning, Afternoon or Evening, hours in its start and end time, the note in its description. The schedule's start and end date hold the day itself as midnight UTC (a calendar day, not a moment).
- **project-x** (`workflows/hospitality/shifts`, `/api/v1/workflows/hotel-shifts`): `GET ?from=&to=` (up to 92 days) returns the staff who can be rostered (active people holding a role beyond the guest one) and the shifts; `POST` gives a person a shift over a run of up to 62 days (days that already hold that kind are left alone and counted); `PUT /{id}` changes kind, hours or note; `DELETE /{id}` removes. Needs the resource-schedule permissions (read, write, update, delete), which administrators hold. Only schedules that look like shifts (a person's availability titled as one) can be changed here; other resource schedules are left alone. Usual hours when none are given: Morning 07:00-15:00, Afternoon 15:00-23:00, Evening 23:00-07:00; an end before the start runs past midnight.
- **Screen** (`apps/frontdesk/src/shifts/ShiftScheduling.tsx`): month grid of staff by day with the kinds coloured, month stepper, search and role filter. Administrators get "Add Shift" (person, kind, first and last day, optional hours, note), an empty cell to add for that person and day, and a filled cell to change or remove. Others see the roster read-only.
- **Left out:** the prototype's fake staff and random shifts; leave and swaps between people. The resource module can also repeat a schedule weekly; the screen does not use that yet.

### Hotel roles: Staff and operations areas (2026-12-21)

- The Roles and Permissions tab has two new areas. **Staff and attendance** covers HR attendance, employment and departments and the resource schedules the roster is kept on; **Tasks and maintenance** covers tickets, their comments and work orders. Levels are the usual none / view / edit / full. Starting levels for a role set up from now on: Hotel Manager full in both; Front Desk and Housekeeping none for staff and edit for tasks and maintenance.
- **Roles that already exist keep what they hold**: the new areas read as "none" for Front Desk, Hotel Manager and Housekeeping until an administrator raises them on the Roles tab (nothing is granted automatically).
- A Hotel Manager is now offered the Staff edit pencil and the roster's changes (the server still decides what they may do); Invite Staff and the Users tab stay for administrators. Task assignees come from the staff list, which only administrators can read, so anyone else can only give work to themselves.
- Ticket changes are also subject to the ticket scope rules (`TICKET_EDIT`), which this change does not alter; if a manager is refused changing someone else's task, that is where to look.
- Fixed in the same pass: the Attendance page failed to load in production ("a.data.map is not a function") because the BFF's attendance route returned `{truncated, rows}` while the screen reads a list; it now returns the list. The browser tests had mocked the list shape, which hid it.

## Follow-ups (2026-12-22 and 23)

Everything here is committed locally in both repositories and **not pushed**. project-x migrations V218 and V219 have **not been applied to any database** yet (they apply when the backend next starts).

- **Staff details can be cleared.** project-x: `clearDepartment` and `clearHireDate` on the employment update (and a blank job title now clears it); setting and clearing the same field is refused. The BFF sends them only when the box is blank over a set value, and the screen says "Leave a box empty to take that detail away."
- **Comment authors.** The core API returns `authorName`, but only when the comment is saved with `authorId`; the BFF now looks up the signed-in person and sends it. Checked live on Elysium with a throwaway task (removed).
- **Housekeeping priority and note** (V218): `housekeeping_priority` (Low, Normal, High) and `housekeeping_note` on a room, `PATCH /api/v1/property-units/{id}/housekeeping-details`. The screen has Priority and Note columns and a "Priority and note" pop-up.
- **Rooms out of service between two dates** (V219, table `room_blocks`): `/api/v1/workflows/hotel-room-blocks` (list, make, release, release by work order). A block refuses a stay in the way, and a booking, a room move or an availability check refuses a blocked room (`UNIT_BLOCKED`). A hotel that makes no block sees no change. Maintenance jobs can carry the dates; completing or cancelling the job releases the room. The Maintenance screen has an "Out of service" column, "Block a room" and a panel of rooms out of service.
- **Rates price every booking.** The rule for which rate applies to a night (highest priority, then latest start; own room, then room type, then property-wide, then base price) is now one shared class (`RatePricing`) used by the channel calendar and by booking. A booking that arrives through the core API with **neither** a nightly rate nor a price (the storefront and website) is priced from the rates, and refused with `MIN_STAY` when the first night's rate needs more nights. A booking that comes with a price keeps it, so desk and channel bookings are unchanged.
- **The cancellation rule is the hotel's own.** Saved with the workspace (`PUT /api/v1/workflows/workspace/frontdesk/cancellation`, administrators): free hours before check-in (default 48), share refunded after that (default 50%) and the hour check-in opens (default 14). The BFF reads it for the booking's deadline and policy text and for the refund figure. Bookings already made keep the deadline they were given. Organisation Settings, Room type & Rate, Cancellation policy has a "What is refunded" card above the policy words. The money is still not moved from here: the refund is recorded as due.
- **Loyalty.** A reward can be a free night (worth the stay's total spread over its nights, capped by what is left to pay) and can have a last day (it is not offered after it). Cancelling a booking now takes back the points the stay earned (once) and gives back the points spent on rewards for it, each recorded as a reversal in the ledger. Points do not expire; only rewards do.
- **Reports.** Housekeeping report (rooms by cleaning state and priority, rooms out of service, housekeeping tasks by person, maintenance jobs) and Inventory report (items, stock value at cost, items at or below reorder level, value by department; a person who may not read stock is told so). Gross operating profit is revenue received less the expenses entered for the property, with its share of revenue and GOPPAR (that profit per available room-night). **Market penetration index is not built**: it compares the hotel with competitors, and no competitor figures exist anywhere.
- **Not built, and why.** *Meals*: nothing in project-x knows what a meal plan is (no field on a rate, room type or booking), so a list of plans would change no price and no bill. *Notification tab*: nothing sends a member of staff a notification, so a set of toggles would do nothing. *General Settings*: the one setting with an effect, the hour check-in opens, went into the cancellation rule; language and region, data management and guest-communication toggles have nothing behind them. Each needs the thing it controls built first (a meal plan on rates and bookings; staff notifications).
- **Service worker.** A new version is no longer applied silently: a bar offers "Update now" when a new worker is waiting. A page reload that was redirected (for example `/index.html` to `/`) no longer fails offline.
- **Shop identity.** Not part of Frontdesk, but done in the same stretch: a shop name and logo per tenant (platform migration V9), editable from Shoply Settings.
- **Guest emails (2026-12-23).** The guest is emailed by itself when a booking is made (received), confirmed, checked in, checked out and cancelled (`GuestEmailEvent`, sent after the booking is saved, so a failing email never undoes it). A booking made already confirmed (the desk's) gets the "confirmed" email only, not two. A booking with no guest email, or a draft, is skipped; each email sent is noted in the booking's history. Administrators switch each one on or off under Organisation Settings, Room type & Rate, Guest emails (all on until changed). The cancellation email follows the cancel pop-up's "tell the guest" box; the BFF no longer sends its own copy. Reminder and receipt are still sent by hand from Booking Details. Not live-tested: it needs a booking with a real email address.

