# Roadmap: password reset, tenant modules, and Ticketly inside the suite

Decisions taken (2026-12-09): Ticketly (`proj/internal/AT/ADTECH/frontend/v2`) is **rebuilt under `apps/tickets`** in this monorepo.
The ADTECH v2 folder is **read-only source**: nothing in it is changed, and it keeps running on its own for Addtech until the port replaces it.

## App kinds (decided 2026-12-10)
* **Main (native) apps** (Stockly, Ticketly): each has its **own branded sign-in page** (and its own forgot-password page) at its own address. They sign in to the
  same suite BFF, so it is one account, one session; Tickets' login is Ticketly's own design (`apps/tickets/src/pages/SignIn.tsx`, `Forgot.tsx`, `layouts/AuthLayout.tsx`).
  Someone who belongs to several organisations chooses one; one whose organisation lacks the app is sent to the first app it has.
* **Add-on apps** (POS): no branded login of their own; they use a small embedded sign-in inside the suite.
* Emailed set-password and confirm-email links still open the suite's Stockly-styled pages (`/reset-password`, `/verify-email`).
* Self-registration ("Create an account") is not offered anywhere yet.

## Frontdesk (`apps/frontdesk`, added 2026-12-15)
A main app (own branded sign-in and recovery page) for the hotel's front desk, from the Figma prototype at `proj/internal/PE/ESP/frontend` (read-only source).
* **Look**: the prototype's own screens, brought over by `node scripts/frontdesk-port.mjs` (the prototype is only read) into `apps/frontdesk/src/proto`: its layout, green `#0E6656` and 14px type, scoped to the app's root. Only the sign-in screens use the suite's kit (`packages/ui/src/kit.tsx`, also re-exported by Stockly) in the same green. Concierge-bell icon.
* **Screens** brought over: Dashboard, Front Desk, Bookings (+ details, add new), Guests (+ details), Room status (+ room details, add room), Room assignments, account and
  organisation settings. The sidebar lists only these; the prototype's staff, housekeeping, inventory, POS, finance and reports screens are left to the apps that have them
  (to bring more over, add them to `ENTRY` and `PORTED` in the script and to the routes in `remote.tsx`). The sidebar and header show the person signed in.
* **Data**: connected one screen at a time, through the suite's BFF (`services/bff-stock/src/frontdesk.ts`, routes `/api/bff/frontdesk/*`, the core API called as the signed-in person)
  and `apps/frontdesk/src/data/frontdesk.tsx`. The port script wraps each connected screen so it loads, then renders the prototype's own screen with the rows.
  * **Live**: Room Status (rooms of the hotel's property, with who is in the house), Bookings and Guests (the property's bookings; the guest menu confirms, checks in, checks out
    or marks a no-show). The BFF also has `POST frontdesk/room` (put a room in or out of service) for the room screens.
  * **Still the prototype's sample data**: loyalty, revenue, reports, settings.
  * **How the hotel is kept in the core API**: the hotel is a property (category Commercial, type Hotels & Rentals, subtype Hotel / Inn / Short Term); each kind of room is a `ROOM_TYPE` unit
    under it (rate, beds, guests, amenities, not bookable); each room is a unit under its type. A room's type on the screens is the room type it sits under. The new values
    (`HOTELS_AND_RENTALS`, `HOTEL`, `INN`, `SHORT_TERM`, `ROOM_TYPE`) are in project-x. `scripts/seed-elysium.mjs` loads Elysium's six room types and eleven rooms from elysiumsuites.com.
  * **Housekeeping**: a room's `housekeepingStatus` (CLEAN, DIRTY, CLEANING, INSPECTED) is kept on the unit apart from its availability (project-x tenant migration `V213`, `PATCH /property-units/{id}/housekeeping`).
    Booking check-out sets the room DIRTY. Frontdesk shows an empty room that is dirty or being cleaned as "cleaning"; occupied and out-of-service come first. The BFF has `POST frontdesk/housekeeping` for the Housekeeping screen.
  * **Switching property**: the sidebar card is the property switcher. It lists the organisation's hotels / inns / short-term lets (all its properties if it has none), remembers the choice per person, and rooms and bookings are read from the chosen one.
    Stockly's matching idea (switching between workspace templates for one organisation) needs several Stockly workspaces per organisation in the core API, which has one; not built.
  * **Front Desk calendar and Room Assignments** (live, 2026-12-16; `GET frontdesk/calendar`): the property's rooms by type and their stays (cancelled and no-show left out), by month, with search, room type and channel filters.
    On Front Desk a stay opens its booking, and an empty day from today on starts a booking with that room and check-in. On Room Assignments a stay that has not started can be moved to a room free in its dates.
  * **Payments** (live, 2026-12-16): the booking page records money taken at the desk (cash, mobile money, bank, card, cheque) or makes a Paystack checkout for the guest, and **Check payment** asks Paystack about it; the webhook also completes it.
    project-x `/api/v1/booking-payments` makes ordinary billing payments that name the booking, and each completed one is added to the booking's paid amount once. A desk user who may not confirm money leaves it "Awaiting confirmation".
    Payments & Invoices lists them; invoices are not raised for bookings. Refunds are still recorded only.
  * **Dashboard** (live, 2026-12-17; `GET frontdesk/dashboard`): project-x `GET /api/v1/workflows/statistics/hotel/{propertyId}` counts rooms, bookings, money received (completed booking payments), channels (last 30 days), reviews and open tasks in the database.
    Tasks are `tickets` of type TASK for the property: **Add Task** (header and Schedule card) makes one (`POST frontdesk/task`), the card and Tasks tab list the open ones. The prototype's task room, assignee and attachment are left out. The sidebar's Dashboard is the landing page again.
  * **Room page** (live, 2026-12-16): photos, details, amenities and the guest in the room. Edit room (name, floor, room type, availability, housekeeping, and the type's rate, guests and bed, which change every room of the type; only what changed is sent), Edit room type (rate, guests, bed, tagline,
    description, highlights; the rooms under it follow), Edit amenities (a picker over the core API's amenity catalog, `/api/v1/amenities`) and photos (upload and remove, on the room type).
  * **Add New Booking** (live, 2026-12-16): the dates, the property's room types and rooms (a room already booked in the dates is shown as booked and cannot be picked; the BFF applies the core API's own overlap
    rule, which counts a same-day turnover as a clash), the guest, and special requests. `POST frontdesk/booking-new` checks it, finds or adds the guest, makes the booking with a stay in each room at that room's rate, and
    confirms it. A guest who is not in the system is added through project-x `POST /api/v1/bookings/guests` (new; `BOOKING_WRITE`): a user with the client role (`CRM_CLIENT_USER`) and **no credentials**, so nothing is
    sent and they cannot sign in (the normal users API would email them an invitation). **Left out of the form until something keeps them:** the prototype's extras (booking add-ons exist in the core API), payment method
    and coupon code. **Not done yet:** the guest's address, children and infants, and a way to take a deposit.
  * **Booking Details** (live, 2026-12-16; `GET frontdesk/booking-detail?id=<booking id>`): the guest, dates, payment summary (rows of zero are left out) and a stay in each room with its room type. The Bookings list
    links by the booking's id, not its number. Change Status offers confirm, check in, check out, no-show, and **Cancel booking**. **More Actions**: Re-assign room, Send booking reminder, Send receipt.
    * **Cancellation policy** (owner, 2026-12-16: by the time of cancelling and the policy). Elysium's own site says "Cancellations are free up to 48 hours before check-in. Charges apply afterward." Each booking the desk takes records
      `cancellationPolicy` ("Free until 48 hours before check-in") and `cancellationDeadline` (check-in day 14:00 less 48 hours). Cancelling before the deadline refunds all that was paid; after it, half is kept (the core API's own
      late rule; the owner confirmed 50% on 2026-12-16). A booking with no deadline (made elsewhere) is never late. The page shows this outcome before the desk confirms.
    * **What cancelling does** (`POST frontdesk/booking-cancel`): records the cancellation (reason, who cancelled, refund and amount kept), cancels each stay (the core API frees a room only when its own stay is cancelled, not when the booking is),
      and emails the guest if the desk leaves the box ticked (default ticked when the guest has an email). The refund is **recorded as due, not paid out**: no money moves from here.
    * **Emails** go through project-x `POST /api/v1/bookings/{id}/email` (reminder, receipt, cancellation notice; recorded in the booking's history), sent from the organisation's own Gmail account
      (the same sender as the storefront's emails). **Not yet verified for Elysium**: if that account isn't set up the send fails, the desk is told, and a cancellation still stands.
    * **Re-assign room** is project-x `POST /api/v1/booking-units/{id}/move?unitId=`: a stay that has not started moves to a room of the same property that is free in its dates (same overlap rule as booking). It keeps its rate.
      The core API's older "assign unit" only annotates a stay and doesn't affect availability, so it is not used. Each move is written to the booking's history (`ROOM_MOVED`, who and from which room to which). The page shows the new room as soon as the move succeeds, then reads the booking again.
  * **Gotcha:** the prototype's `Button` does not pass its ref on, so `<DropdownMenuTrigger asChild><Button/>` opens its menu off the top of the page. Use a plain trigger (as the room and booking pages do) or a `<button>`.
  * **Deferred (owner, 2026-12-16): bringing over more prototype screens** (Housekeeping, Tasks & Maintenance, Staff, Attendance, Shift Scheduling, Channels, Reviews, Inventory Management, POS Terminal).
    Not started. Connecting the screens already brought over (Add New Booking, Booking and Guest details, dashboard) is the work that stays open.
* **Module**: `FRONTDESK` (platform `V8` adds it to Elysium's list). An organisation that has it offers Frontdesk to everyone in it.

## 1. Forgot / reset password  (done)
Backend (project-x) already had `POST /credentials/forgot-password`, `GET|POST /credentials/reset-password`, tokens hashed, one hour, single use, and the
password change bumps the token version (existing sessions die). Added: a 60 second cooldown so asking again sends nothing (no inbox flooding).
Stockly/POS: `POST /api/bff/forgot` (same answer whether or not an account exists; one email per organisation the address belongs to; 6 asks/hour/address,
3/hour/email), `GET /api/bff/password-link` (is an emailed link still usable), a Forgot password screen, an expired-link screen, POS links to it.
**Needs checking in production:** each tenant's `company_website` (platform `tenants` table) is where the emailed link points. Elysium must be
`https://portal.elysiumsuites.com`; Addtech must be the Ticketly address, or the link lands on the wrong app.

## 2. Tenant modules  (done)
Two layers, both required: the **tenant** has been given a module, and the **person's role** allows what they do (that already existed).
* Platform DB: `tenants.modules` (comma-separated STOCKLY, POS, TICKETING; migration `platform/V7`). **Empty means not set up, and then everything is allowed**,
  so no tenant that exists today loses anything. V7 fills in only Elysium (STOCKLY,POS) and Addtech `addtech-ghana-ltd` (TICKETING), and only when not already set.
  Anyone else is set by the platform operator: `PUT /api/v1/platform/tenants/{code}/modules` `{"modules":["STOCKLY","POS"]}` (empty list puts it back to "not set up").
* Exposed: `platform/auth/lookup` (per tenant) and `/workflows/auth/me` (`modules`).
* Enforced in project-x (`TenantFilter` -> `TenantModules`): `workflows/pos/**` needs POS; `workflows/stock|workspace|rooms|linen|equipment|maintenance|property` needs STOCKLY;
  `inventory/**` needs STOCKLY or POS (the till sells stock items); `tickets`, `ticket-*`, `workflows/ticketing/**` need TICKETING. Everything else (sign-in, HR, tax,
  approvals, CRM, notifications) belongs to every tenant. A closed module answers 403 `MODULE_NOT_ENABLED`. Changes show within 30 seconds.
* Front ends: `appsFor(me)` = organisation has it AND role allows it. Tickets is offered only to an organisation that has TICKETING by name. The BFF offers a
  person only organisations that have a part of this suite, and signing in lands on the first app they may use (`landingOf`).

## 3. Ticketly as `apps/tickets`  (built; see "Not yet" below)
A module-federation remote like Stockly and POS: `apps/tickets`, `#/tickets/...`, its look scoped to `[data-app="tickets"]`.
* **UI** was copied from `AT/ADTECH/frontend/v2` by script (imports rewritten), not retyped. Only the 12 shadcn components it uses came across. React Router replaces
  TanStack Router through `src/compat/router.tsx`, so screens still say `to: "/app/clients/$id", params: {id}`.
* **Data**: Ticketly's 11 server-function files (63 functions) are copied unchanged into `services/bff-stock/src/tickets/api` and run by the suite's BFF for the
  signed-in person (`POST /api/bff/tickets/rpc` with `{name, data}`), over a stand-in `createServerFn` and a stand-in backend client (`start.ts`, `api/backend.server.ts`).
  The browser side (`apps/tickets/src/lib/api/*.functions.ts`) is generated: same names and types, but each call is an rpc. To add or change a function, edit the copy
  in the BFF and regenerate the stub (see the header of a stub file).
* Also ported: attachment upload (`/api/bff/tickets/upload`, multipart, 12 MB) and the team and member Excel reports.
* The original `AT/ADTECH/frontend/v2` is untouched.

### Also brought over from Ticketly's own sign-in flows (done)
* **Keep me signed in**: a checkbox on Stockly's sign-in; the session lasts 30 days instead of the server's hours, and the core API is told (`rememberMe`).
* **Confirm your email** (`/verify-email?token&tenant`): a page for the emailed link with its four states (checking, confirmed, run out, couldn't check + try again).
* **Push notifications**: the suite's service worker now shows Web Push notifications and opens the screen they name (Ticketly's `/app/...` addresses become `#/tickets/...`).
  The backend needs its VAPID keys set for pushes to be sent.

### Not yet
* **Self-registration** (Ticketly's Register page): left out on purpose. The suite adds people by invitation into an organisation; open sign-up would need the organisation
  chosen and a role given, which is a policy decision.
* `defaultRole`: Ticketly keeps one role per person, the suite has a list. The screens pick `CRM_CLIENT_USER` (a client), then `ADMIN`, then `AUTH_MANAGER`, then the first role.
  That one role decides: whether someone is treated as a client (no reassign/resolve, no internal notes, no Clients/People/Reporting), and whether they may manage groups
  and employment details. Check it against real Addtech users.
* Each tenant's `company_website` (platform `tenants`) must point at the app its emails should open (Elysium: portal.elysiumsuites.com; Addtech: wherever Tickets lives). **Ask the owner.**
