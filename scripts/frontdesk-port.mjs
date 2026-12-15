// Brings the Frontdesk prototype's screens into apps/frontdesk/src/proto, unchanged apart from what the suite needs:
//   react-router -> the suite's router (hash, under /frontdesk), versioned imports -> plain ones, figma:asset -> the copied image.
// The prototype is only ever read. Run again after the prototype changes:  node scripts/frontdesk-port.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// FRONTDESK_SRC overrides the prototype (e.g. a patched copy), so the prototype folder itself is never written to.
const SRC = process.env.FRONTDESK_SRC ?? "/Users/dquaidoo/Desktop/code/proj/internal/PE/ESP/frontend/src";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "apps/frontdesk/src/proto");

/** The screens brought over, and the page chrome around them. Everything they import comes with them. */
const ENTRY = [
  "AppLayout.tsx",
  ...["Dashboard", "FrontDesk", "Bookings", "Guests", "RoomStatus", "RoomAssignments", "AddNewBooking", "BookingDetails", "GuestDetails", "RoomDetails", "AddNewRoom", "LoyaltyPrograms", "LoyaltyProgramDetails", "AddNewProgram", "PaymentsInvoices", "RevenueOverview", "Reports", "AccountSettings", "OrganisationSettings"].map((p) => `pages/${p}.tsx`),
];

const EXT = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"];
const find = (base) => EXT.map((e) => base + e).find((p) => existsSync(p) && statSync(p).isFile());

const files = new Set();
const assets = new Set();
const walk = (file) => {
  if (files.has(file)) return;
  files.add(file);
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(/(?:from|import)\s+["']([^"']+)["']/g)) {
    const spec = m[1];
    if (spec.startsWith("figma:asset/")) assets.add(spec.slice("figma:asset/".length));
    else if (spec.startsWith(".")) {
      const target = find(resolve(dirname(file), spec));
      if (target) (/\.(tsx?|jsx?)$/.test(target) ? walk : (f) => assets.add(relative(SRC, f)))(target);
      else console.warn("not found:", relative(SRC, file), spec);
    }
  }
};
for (const e of ENTRY) walk(join(SRC, e));

rmSync(OUT, { recursive: true, force: true });
const put = (rel, text) => {
  const to = join(OUT, rel);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, text);
};

for (const file of files) {
  const rel = relative(SRC, file);
  const depth = rel.split("/").length - 1;
  const up = depth ? "../".repeat(depth) : "./";
  let text = readFileSync(file, "utf8");
  // "pkg@1.2.3" -> "pkg" (the prototype's build aliased these)
  text = text.replace(/(from\s+|import\s+)(["'])((?:@[\w-]+\/)?[\w.-]+)@\d[\w.]*\2/g, "$1$2$3$2");
  text = text.replace(/(from\s+)(["'])react-router\2/g, `$1$2${up}../compat/router$2`);
  text = text.replace(/(["'])figma:asset\/([\w.]+)\1/g, `$1${up}assets/$2$1`);
  // The prototype is brought over as it is: its unused names and loose types are not ours to tidy.
  put(rel, "// @ts-nocheck\n" + text);
}
for (const a of assets) {
  const from = a.includes("/") ? join(SRC, a) : join(SRC, "assets", a);
  const rel = a.includes("/") ? a : join("assets", a);
  mkdirSync(dirname(join(OUT, rel)), { recursive: true });
  copyFileSync(from, join(OUT, rel));
}
// What the suite changes about the prototype's chrome: the signed-in person instead of one made-up one, the app switcher, sign-out,
// and a sidebar that lists only the screens brought over.
const PORTED = ["/", "/front-desk", "/bookings", "/guests", "/loyalty-programs", "/room-status", "/room-assignments", "/revenue-overview", "/payments-invoices", "/reports"];
const edit = (rel, fn) => {
  const to = join(OUT, rel);
  const before = readFileSync(to, "utf8").replace(/^\/\/ @ts-nocheck\n/, "");
  const after = fn(before);
  if (after === before) console.warn("unchanged:", rel);
  writeFileSync(to, "// @ts-nocheck\n" + after);
};
const addIdentity = (text, signature) => text.replace(signature, `${signature}\n  const who = useIdentity();`);
edit("components/Sidebar.tsx", (t) => {
  t = `import { useIdentity } from "../../compat/identity";\n` + t;
  t = addIdentity(t, "}: SidebarProps) {");
  t = t.replace("const menuSections: MenuSection[] = [", "const allSections: MenuSection[] = [");
  t = t.replace("\n  return (\n    <TooltipProvider>", `\n  const ported = new Set(${JSON.stringify(PORTED)});\n  const menuSections = allSections.map((s) => ({ ...s, items: s.items.filter((i) => ported.has(i.path)) })).filter((s) => s.items.length);\n\n  return (\n    <TooltipProvider>`);
  t = t.replace(/Pearl Adzoko/g, "{who.name}").replace(/>(\s*)Admin(\s*)</g, ">$1{who.role}$2<").replace(/>(\s*)PA(\s*)</g, ">$1{who.initials}$2<");
  t = t.replace(/>(\s*)Elysium(\s*)</g, ">$1{who.organisation}$2<").replace("<p>Elysium Hotel Management</p>", "<p>{who.organisation} Hotel Management</p>");
  return t;
});
// The organisation card is the property switcher (apps/frontdesk/src/data/PropertySwitcher.tsx).
edit("components/Sidebar.tsx", (t) => {
  const a = t.indexOf("{/* Organisation, as Stockly's workspace card */}");
  const b = t.indexOf("{/* Menu Sections */}");
  if (a < 0 || b < a) throw new Error("the sidebar's organisation card was not found");
  return `import { PropertySwitcher } from "../../data/PropertySwitcher";\n` + t.slice(0, a) + "<PropertySwitcher collapsed={isCollapsed} organisation={who.organisation} />\n\n        " + t.slice(b);
});
edit("components/Header.tsx", (t) => {
  t = `import { AppSwitcher } from "@stockly/ui";\nimport { useIdentity } from "../../compat/identity";\n` + t;
  t = addIdentity(t, "}: HeaderProps) {");
  t = t.replace(/Pearl Adzoko/g, "{who.name}").replace(/>(\s*)Admin(\s*)</g, ">$1{who.role}$2<").replace(/>(\s*)PA(\s*)</g, ">$1{who.initials}$2<");
  t = t.replace("navigate('/logout')", "who.signOut()");
  t = t.replace('<div className="flex items-center gap-3">\n          <DropdownMenu>', '<div className="flex items-center gap-3">\n          <AppSwitcher />\n          <DropdownMenu>');
  return t;
});
edit("AppLayout.tsx", (t) => {
  t = `import { useIdentity } from "../compat/identity";\n` + t;
  t = addIdentity(t, "export default function AppLayout() {");
  return t.replace(/"Welcome Pearl! 👋"/g, "`Welcome ${who.firstName}! 👋`");
});

// Menus, selects and popovers are drawn inside the app's root (see compat/portal.ts), where the app's styles are.
for (const rel of ["dropdown-menu", "popover", "tooltip", "select"].map((n) => `components/ui/${n}.tsx`)) {
  edit(rel, (t) => `import { useAppRoot } from "../../../compat/portal";\n` + t.replace(/<(\w+Primitive)\.Portal>/g, "<$1.Portal container={useAppRoot()}>"));
}

// Every status pill is the suite's one pill (packages/ui/src/pill.ts): the same size, shape and border in every app, in pixels so Frontdesk's 14px root
// does not shrink it. The prototype's own status helpers, inline pill spans and Badge all end up there.
edit("lib/status-tone.ts", (t) => {
  t = `import { PILL } from "@stockly/ui";\n` + t;
  return t.replace(/export const pillClass = \(tone: Tone\) =>\s*`[^`]*`;/, "export const pillClass = (tone: Tone) => `${toneClass(tone)} ${PILL}`;");
});
edit("components/ui/badge.tsx", (t) => t.replace("rounded-md border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1", "rounded-[6px] border px-[8px] py-[2px] text-[12px] leading-[16px] font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-[6px]"));
for (const rel of ["pages/Bookings.tsx", "pages/Guests.tsx"]) edit(rel, (t) => t.replace("} text-xs`}", "}`}"));
for (const rel of ["pages/OrganisationSettings.tsx", "pages/BookingDetails.tsx", "pages/GuestDetails.tsx", "pages/Reports.tsx", "pages/LoyaltyProgramDetails.tsx"]) {
  edit(rel, (t) => {
    let n = 0;
    t = t.replace(/className="([^"]*)"/g, (m, cls) => {
      const tone = /\bbg-pill-(\w+)-bg\b/.exec(cls)?.[1] ?? (/\bbg-gray-(100|200)\b/.test(cls) && /\bpx-[23]/.test(cls) ? "neutral" : null);
      if (!tone || !/\brounded(-full|-md)?\b/.test(cls) || !/\btext-(xs|sm)\b/.test(cls) || /\b(w-|h-|flex-1)/.test(cls.replace("inline-flex", ""))) return m;
      n++;
      return `className={pillClass("${tone}")}`;
    });
    return n ? `import { pillClass } from "../lib/status-tone";\n` + t : t;
  });
}

edit("pages/LoyaltyPrograms.tsx", (t) => {
  t = t.replace('"bg-green-50 text-green-600 border-green-200"', 'toneClass("success")').replace('"bg-red-50 text-red-600 border-red-200"', 'toneClass("neutral")').replace('"bg-gray-50 text-gray-600 border-gray-200"', 'toneClass("neutral")');
  // The prototype prints program.name, but its data calls it programName: the name column was empty.
  if (!t.includes("{program.name}")) throw new Error("the program name cell was not found");
  return `import { toneClass } from "../lib/status-tone";\n` + t.replace("} text-xs`}", "}`}").replace("{program.name}", "{program.programName}");
});
edit("pages/LoyaltyProgramDetails.tsx", (t) => {
  const pill = /className=\{`inline-flex items-center gap-1\.5 px-2\.5 py-1 rounded-full text-sm border \$\{\s*guest\.status === 'VIP'\s*\? '[^']*'\s*: '[^']*'\s*\}`\}/;
  if (!pill.test(t)) throw new Error("the guest status pill was not found");
  return t.replace(pill, "className={pillClass(guest.status === 'VIP' ? 'brand' : 'success')}");
});
// Live data: rooms, bookings and guests come from the core API (apps/frontdesk/src/data/frontdesk.tsx) instead of the prototype's sample arrays.
// Each screen becomes a thin wrapper that loads, then hands the rows to the prototype's own screen unchanged.
const sample = (t, name, type) => {
  const array = new RegExp(`const ${name}: ${type}\\[\\] = \\[[\\s\\S]*?\\n\\];\\n`);
  if (!array.test(t)) throw new Error(`the sample ${name} were not found`);
  return t.replace(array, "");
};
const live = (t, { screen, hook, rows, what, extra = "" }) => {
  const head = `export default function ${screen}() {`;
  if (!t.includes(head)) throw new Error(`${screen} was not found`);
  return t.replace(head, `export default function ${screen}() {\n  const live = ${hook}();\n  return (\n    <Pending live={live} what="${what}">\n      <${screen}View ${rows}={live.data} reload={live.reload} />\n    </Pending>\n  );\n}\n\nfunction ${screen}View({ ${rows}, reload }) {${extra}`);
};
const dataImport = (names) => `import { ${names} } from "../../data/frontdesk";\n`;
edit("pages/RoomStatus.tsx", (t) => {
  t = sample(t, "mockRooms", "Room");
  const count = "const count = (status: Room['status']) => mockRooms.filter((r) => r.status === status).length;\nconst stats = [";
  if (!t.includes(count) || !t.includes("];\nconst ICON_TILE")) throw new Error("the room tiles were not found");
  t = t.replace(count, "const makeStats = (mockRooms: Room[]) => {\n  const count = (status: Room['status']) => mockRooms.filter((r) => r.status === status).length;\n  return [").replace("];\nconst ICON_TILE", "];\n};\nconst ICON_TILE");
  return dataImport("Pending, useRooms") + live(t, { screen: "RoomStatus", hook: "useRooms", rows: "mockRooms", what: "rooms", extra: "\n  const stats = makeStats(mockRooms);" });
});
edit("pages/Bookings.tsx", (t) => dataImport("Pending, useBookings") + live(sample(t, "mockBookings", "Booking"), { screen: "Bookings", hook: "useBookings", rows: "mockBookings", what: "bookings" }));
edit("pages/Guests.tsx", (t) => {
  const room = `                          <DropdownMenuItem className="cursor-pointer">\n                            Room details\n                          </DropdownMenuItem>`;
  if (!t.includes(room)) throw new Error("the guest menu was not found");
  t = t.replace(room, room + `\n                          {actionsFor(guest.status).map(({ action, label }) => (\n                            <DropdownMenuItem key={action} className="cursor-pointer" onClick={() => doBooking(guest.bookingId, action).then(reload).catch((e) => window.alert(e.message))}>\n                              {label}\n                            </DropdownMenuItem>\n                          ))}`);
  return dataImport("Pending, actionsFor, doBooking, useBookings") + live(sample(t, "mockGuests", "Guest"), { screen: "Guests", hook: "useBookings", rows: "mockGuests", what: "guests" });
});

// Payments and invoices draw their status from a helper that returns a tone's colours: the pill's size comes from the suite's one pill.
edit("pages/PaymentsInvoices.tsx", (t) => {
  const pill = /className=\{`inline-flex items-center gap-1\.5 px-2\.5 py-1 rounded-full text-xs border \$\{getStatusColor\(/g;
  if (!pill.test(t)) throw new Error("the payment status pills were not found");
  return `import { PILL } from "@stockly/ui";\n` + t.replace(pill, "className={`${PILL} ${getStatusColor(");
});

// The prototype's charts and calendar strip are the suite's shared ones (packages/ui): a ring or gauge of coloured parts, and a month with a row of days.
edit("pages/Dashboard.tsx", (t) => {
  let n = 0;
  t = t.replace(/<ResponsiveContainer[^>]*>\s*<PieChart>\s*<Pie\s+data=\{(\w+)\}([\s\S]*?)>\s*\{\1\.map\([\s\S]*?<\/Pie>\s*<\/PieChart>\s*<\/ResponsiveContainer>/g, (_m, data, attrs) => (n++, `<DonutChart data={${data}}${attrs} />`));
  if (n !== 4) console.warn("expected 4 rings in the dashboard, found", n);
  return `import { DonutChart } from "@stockly/ui/DonutChart";\n` + t;
});
edit("components/ScheduleCard.tsx", (t) => {
  const a = t.indexOf("{/* Calendar Header */}");
  const b = t.indexOf("{/* Search */}");
  if (a < 0 || b < a) throw new Error("the Schedule card's calendar was not found");
  const strip = `<DayStrip
          month={monthYearText}
          onMonth={(step) => (step < 0 ? handlePreviousMonth() : handleNextMonth())}
          days={dates.map((d, i) => ({ key: \`\${d.day}-\${i}\`, label: d.label, day: d.day, selected: selectedDate === d.day }))}
          onWeek={(step) => (step < 0 ? handlePreviousWeek() : handleNextWeek())}
          onSelect={(i) => handleDateSelect(dates[i].day, dates[i].fullDate)}
          selectedClassName="bg-brand text-white"
        />

        `;
  return `import { DayStrip } from "@stockly/ui";\n` + t.slice(0, a) + strip + t.slice(b);
});

// The revenue bars; the month and year picker and the room calendar of the Front Desk page; and its sample stays, dated in the current month
// (the prototype's are January 2025, so on any other month the calendar opens empty).
edit("pages/Dashboard.tsx", (t) => {
  const bars = /<ResponsiveContainer[^>]*>\s*<BarChart\s+data=\{revenueData\}[\s\S]*?<\/BarChart>\s*<\/ResponsiveContainer>/;
  if (!bars.test(t)) throw new Error("the revenue bars were not found");
  return `import { BarsChart } from "@stockly/ui/BarsChart";\n` + t.replace(bars, "<BarsChart data={revenueData} ticks={[0, 20, 40, 60, 80, 100]} />");
});
edit("pages/FrontDesk.tsx", (t) => {
  const a = t.indexOf("{/* Month Selector */}");
  const b = t.indexOf("{/* Search and Filters */}");
  const c = t.indexOf("{/* Calendar Grid */}");
  const d = t.lastIndexOf("    </div>\n  );\n}");
  if (a < 0 || b < a || c < b || d < c) throw new Error("the Front Desk calendar was not found");
  const picker = `<MonthPicker
          year={selectedYear}
          month={selectedMonth}
          onYear={(step) => setSelectedYear(selectedYear + step)}
          onMonth={(m, y) => (setSelectedMonth(m), setSelectedYear(y))}
          yearClassName="border-brand bg-teal-700 text-white hover:bg-teal-800"
          monthClassName="border-green-200 bg-green-50 text-brand"
          arrowClassName="text-brand"
        />
      </div>

      `;
  const grid = `<RoomTimeline
        year={selectedYear}
        month={selectedMonth}
        categories={roomCategories}
        expanded={expandedCategories}
        onToggle={toggleCategory}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        selectedDayClassName="bg-teal-800 text-white"
        hoverDayClassName="hover:bg-teal-700 hover:text-white"
        stays={bookings.map((booking) => ({
          id: booking.id,
          roomId: booking.roomId,
          start: booking.startDate,
          end: booking.endDate,
          className: getStatusColor(booking.status),
          children: (
            <>
              <div className="text-gray-900 mb-1">{booking.guestName}</div>
              <div className="flex items-center gap-3 text-gray-600">
                <div className="flex items-center gap-1"><Users className="w-3 h-3" /><span>{booking.adults}</span></div>
                <div className="flex items-center gap-1"><Baby className="w-3 h-3" /><span>{booking.children}</span></div>
              </div>
            </>
          ),
        }))}
      />
`;
  const head = t.slice(0, a).replace(/<div>\s*$/, "");
  let out = head + "<div>\n        " + picker.replace(/\n      $/, "") + t.slice(b, c) + grid + t.slice(d);
  out = out.replace(/new Date\(2025, 0, /g, "new Date(today.getFullYear(), today.getMonth(), ");
  // It opens showing the whole month, not only the stays that include today.
  out = out.replace("useState<Date | null>(today)", "useState<Date | null>(null)");
  return `import { MonthPicker, RoomTimeline } from "@stockly/ui";\n` + out;
});

console.log(`${files.size} source files, ${assets.size} images -> ${relative(process.cwd(), OUT)}`);
console.log("packages:", [...new Set([...files].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/from\s+["']((?:@[\w-]+\/)?[\w.-]+)(?:@[\d.]+)?["']/g)].map((m) => m[1])))].sort().join(" "));
void readdirSync;
