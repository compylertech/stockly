# Brief: give Frontdesk (the Elysium prototype) Stockly's look

## Goal

Restyle the Frontdesk / Elysium hotel prototype so it looks like the rest of the suite (Stockly), then carry the result into `apps/frontdesk` with the existing port script.

The component structure, layouts and spacing do not change. Only these change:
- colours, type, status pills
- the sidebar and top bar around each page
- the Room status cards

The restyle is already done and checked. Your job is to apply it and carry it into the suite, not to redesign anything.

Reference screens: https://claude.ai/artifact/7JFkwQzt8hig81M1Ts3mBY. On every page of that canvas the "Current" row is the old look and the "Stockly look" row is the target.

## Files you are given

| File | What it is |
|---|---|
| `elysium-stockly-look.patch` | The whole change as a git diff against the original prototype (`src/` only). Checked with `git apply --check` against the original. |
| `elysium-frontend-stockly-look.zip` | The full restyled prototype, if you would rather replace the folder than apply the patch. |
| `frontdesk-theme-additions.css` | The CSS variables and `@theme` entries the restyled pages need, prepared for `apps/frontdesk`'s stylesheet (step 3). |

## Steps

### 1. Apply the change to the prototype

The prototype lives at `/Users/dquaidoo/Desktop/code/proj/internal/PE/ESP/frontend`. It is the `SRC` of `scripts/frontdesk-port.mjs`.

```sh
cd /Users/dquaidoo/Desktop/code/proj/internal/PE/ESP/frontend
git checkout -b stockly-look
git apply /path/to/elysium-stockly-look.patch
npm install && npm run build   # must build with no errors
npm run dev                    # compare a few screens with the canvas
```

If the prototype has changed since the patch was made and `git apply` refuses, use `git apply --3way`, or compare file by file with the zip. Don't re-do the restyle by hand.

### 2. Run the port again

```sh
cd <suite repo root>
node scripts/frontdesk-port.mjs
```

It must finish with no `unchanged:` or `not found:` warnings, and with no `expected 4 rings` message.

The restyle deliberately keeps every string the script searches for:
- `}: SidebarProps) {`
- `const menuSections: MenuSection[] = [`
- the `<TooltipProvider>` return
- `Pearl Adzoko`, `>Admin<`, `>PA<`, `>Elysium<` and `<p>Elysium Hotel Management</p>`
- the `<DropdownMenu>` line in `Header.tsx`
- the dashboard's charts
- the Schedule card's `{/* Calendar Header */}` and `{/* Search */}` markers
- the Front Desk calendar markers

A dry run of the script against the restyled source gave no warnings and copied 46 files. The new `lib/status-tone.ts` comes across with them, because the pages import it.

### 3. Add the theme to `apps/frontdesk`

The port copies `.tsx` files only, so the prototype's `styles/globals.css` does not come across. Open `apps/frontdesk/src/styles.css` and add what `frontdesk-theme-additions.css` lists:

- **Shared colours:** `@stockly/ui/base.css` already defines `--primary`, `--foreground`, `--border` and the rest. Keep those from the suite and don't redefine them with different values.
- **What to add:**
  - The shadcn variables the prototype's `components/ui` need and `base.css` does not set: `--card-foreground`, `--popover*`, `--accent-foreground`, `--destructive*`, `--ring`, `--input*`, `--switch-background` and `--sidebar*`.
  - The Elysium aliases: `--brand`, `--brand-hover`, `--ink`, `--ink-muted`, `--ink-subtle`, `--line` and `--surface-subtle`.
  - The `--pill-*` tokens.
  - `--font-ui-family`.
  - Their `--color-*` and `--font-*` entries in `@theme inline`.
  - The `font-display` utility.
- **Scoping:** if the app scopes its styles under `[data-app="frontdesk"]` (as `apps/tickets/src/styles.css` does), put the variables under that selector, not `:root`.
- **Keep:** the existing `@source` lines and anything else the app's stylesheet already has.

### 4. Check

- `apps/frontdesk` builds, and the shell loads it at `#/frontdesk`.
- The ported screens (Dashboard, Front Desk, Bookings, Guests, Room status, Room assignments) look like the "Stockly look" row on the canvas.
- Spot-check that these show in teal, grey and the soft pill colours rather than black or unstyled:
  - buttons
  - the sidebar's active item
  - status pills
  - the Kanban column headers
  - dropdown menus

## What the change contains (so you can review it)

1. **Colour tokens instead of hard-coded hex.** About 2,700 classes like `text-[#525866]` and `border-[#e1e4ea]` became `text-ink-muted`, `border-line` and so on. Figma font names like `font-['Onest:Medium',sans-serif]` became `font-ui`. Status colours were left as they were in this step.
2. **`tailwind-merge` knows the new tokens** (`components/ui/utils.ts`). Without this, `cn("text-sm", "text-ink-muted")` drops `text-sm`, because it reads the colour name as a font size. If you add a token, add it there too.
3. **Stockly's values.** In `styles/globals.css`:
   - The shadcn variables take Stockly's colours from `packages/ui/base.css`.
   - The Elysium aliases point at them (`--brand: var(--primary)` and so on).
   - The font is Stockly's system face.
   - The radius stays at Elysium's `0.625rem`, so components keep their shape.
4. **Frame.** These match Stockly's `AppLayout`.
   - **Sidebar:**
     - The logo row is a teal "F" square with "Frontdesk".
     - Under it is an organisation card ("ES / Elysium / Hotel Management").
     - Group labels are small, spaced capitals.
     - The active item is solid `bg-primary`.
     - The profile is at the bottom.
   - **Top bar:**
     - 56px tall, and it stays at the top of the page.
     - The title uses `font-display`.
     - The icon buttons are quiet, with no boxes.
   - **Page background:** `#f6f7f9`, with white cards on it.
5. **One status pill style** (`lib/status-tone.ts`).
   - `toneClass(tone)`, `pillClass(tone)`, `toneSurface(tone)`, `bookingTone`, `priorityTone` and `roomTone`.
   - Six tones (success, warning, info, danger, neutral, brand). Each has a soft tint, darker text and a hairline border, from the `--pill-*` tokens.
   - The classes are written out in full so Tailwind finds them. Don't build them with template strings.
   - Every page's own status-colour function now returns these.
6. **Room status.**
   - **Grid:** cards are white with a status pill and a grey footer with the guest or "No guest".
   - **Stat tiles:** the label comes first, with a tinted icon. The tiles count the rooms on the page, so they add up.
   - **List:** the coloured left edge is gone.
   - **Kanban:** column headers use their status's pill colours.
7. **Schedule card (dashboard).** Cards are white, not tinted by status, with soft pills. Priority pills read "High priority" and so on.

## Rules for any follow-up work

- Don't change component structure or layout as part of this. It's a restyle.
- No new hard-coded hex colours in classes. Use the tokens (`ink`, `ink-muted`, `line`, `brand`, `primary`, `muted-foreground` and so on).
- A status shown as a pill or badge goes through `lib/status-tone.ts`. Pick a tone; don't write colours.
- Change the prototype, then run the port. Don't edit `apps/frontdesk/src/proto` by hand: the next port run overwrites it.
