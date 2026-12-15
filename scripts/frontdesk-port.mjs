// Brings the Frontdesk prototype's screens into apps/frontdesk/src/proto, unchanged apart from what the suite needs:
//   react-router -> the suite's router (hash, under /frontdesk), versioned imports -> plain ones, figma:asset -> the copied image.
// The prototype is only ever read. Run again after the prototype changes:  node scripts/frontdesk-port.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = "/Users/dquaidoo/Desktop/code/proj/internal/PE/ESP/frontend/src";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "apps/frontdesk/src/proto");

/** The screens brought over, and the page chrome around them. Everything they import comes with them. */
const ENTRY = [
  "AppLayout.tsx",
  ...["Dashboard", "FrontDesk", "Bookings", "Guests", "RoomStatus", "RoomAssignments", "AddNewBooking", "BookingDetails", "GuestDetails", "RoomDetails", "AddNewRoom", "AccountSettings", "OrganisationSettings"].map((p) => `pages/${p}.tsx`),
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
const PORTED = ["/", "/front-desk", "/bookings", "/guests", "/room-status", "/room-assignments"];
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

console.log(`${files.size} source files, ${assets.size} images -> ${relative(process.cwd(), OUT)}`);
console.log("packages:", [...new Set([...files].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/from\s+["']((?:@[\w-]+\/)?[\w.-]+)(?:@[\d.]+)?["']/g)].map((m) => m[1])))].sort().join(" "));
void readdirSync;
