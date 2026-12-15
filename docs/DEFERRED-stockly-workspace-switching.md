# Deferred: switching workspaces in Stockly

Raised 2026-12-15, **deferred** by the owner until it is wanted. Nothing is built.

## What was asked
In the sidebar, the organisation card at the top of Stockly should let a person switch between **workspace templates** (for example Hospitality, Warehouse & distribution) for their organisation.
The same card in Frontdesk switches between **properties**; that is built (`apps/frontdesk/src/data/PropertySwitcher.tsx`).

## Why it is not a small change
* The core API keeps **one Stockly workspace per organisation**: `/api/v1/workflows/workspace/stockly`, set up once (`POST /api/bff/workspace-setup`), with its template chosen at that moment.
* Stock, rooms, linen, equipment and settings are all stored against that one workspace, so a second template needs a second workspace with its own data, not a different view of the same data.
* Today's demo mode has two sample workspaces in the browser (`DEMO_WORKSPACES` in `apps/stockly/src/templates/index.ts`: Elysium hospitality, Volta warehouse); the real backend has no equivalent.

## The question to settle first
Does one organisation really run **two kinds of operation** (a hotel and a warehouse side), or is the wish **one workspace per property** (several hotels, same template)?

| If | Then |
| --- | --- |
| Several workspaces per organisation, any template | Workspaces become their own records in project-x (id, name, template); stock data is keyed by workspace id; the BFF sends the chosen workspace on each call; the Stockly card becomes the switcher. A large change across the Stockly workspace code. |
| One workspace per property (same template) | Key the workspace to a property, which already exists and already has a switcher in Frontdesk. Much smaller. |

## Where to start when it is picked up
* Backend: `project-x` `modules/workflows/workspace` (the Stockly workspace set-up and settings) and the stock modules that would need a workspace key.
* BFF: `services/bff-stock/src/bff.ts` (`workspace`, `setUp`, `workspaces`, `switchTo`); `workspaces` today lists *organisations*, not workspaces within one.
* Front end: the workspace card in Stockly's layout; reuse the pattern in `apps/frontdesk/src/data/PropertySwitcher.tsx`.
