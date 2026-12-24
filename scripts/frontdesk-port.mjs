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
  ...["Dashboard", "FrontDesk", "Bookings", "Guests", "RoomStatus", "RoomAssignments", "AddNewBooking", "BookingDetails", "GuestDetails", "RoomDetails", "AddNewRoom", "LoyaltyPrograms", "LoyaltyProgramDetails", "AddNewProgram", "Attendance", "Staff", "Housekeeping", "TasksMaintenance", "ShiftScheduling", "PaymentsInvoices", "RevenueOverview", "Reports", "AccountSettings", "OrganisationSettings"].map((p) => `pages/${p}.tsx`),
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
const PORTED = ["/", "/front-desk", "/bookings", "/guests", "/loyalty-programs", "/room-status", "/room-assignments", "/staff", "/guest-directory", "/attendance", "/housekeeping", "/tasks-maintenance", "/shift-scheduling", "/revenue-overview", "/payments-invoices", "/reports"];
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
  t = t.replace(/"Welcome Pearl! 👋"/g, "`Welcome ${who.firstName}! 👋`");
  t = t.replace('subtitle: "Insert page description here."', 'subtitle: "Take a reservation: the dates, the rooms that are free in them, and the guest."');
  // The title is looked up by the exact address, so a room's, booking's or guest's own page fell back to "Dashboard".
  const fallback = 'return routes[pathname] || "Dashboard";';
  if (!t.includes(fallback)) throw new Error("the page title fallback was not found");
  return t.replace(fallback, `const detail = [["/room/", "Room Details"], ["/booking/", "Booking Details"], ["/guest/", "Guest Details"], ["/loyalty-program/", "Loyalty Program"], ["/add-new-room", "Add New Room"], ["/add-new-program", "Add New Program"]].find(([prefix]) => pathname.startsWith(prefix));\n  return routes[pathname] || (detail && detail[1]) || "Dashboard";`);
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
for (const rel of ["pages/OrganisationSettings.tsx", "pages/BookingDetails.tsx", "pages/GuestDetails.tsx", "pages/Reports.tsx"]) {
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
// The rooms are shown a page at a time: 12 in the grid, 10 in the list, 5 in each Kanban column. A page past the end
// (the rooms were reloaded and there are fewer) shows the last one.
const swap = (t, from, to) => {
  if (!t.includes(from)) throw new Error(`not found: ${from}`);
  return t.replace(from, () => to);
};
edit("components/Pagination.tsx", (t) => {
  // A page size the screen has fixed has no size picker.
  t = swap(t, "onItemsPerPageChange: (itemsPerPage: number) => void;", "onItemsPerPageChange?: (itemsPerPage: number) => void;");
  t = swap(t, `<div className="flex items-center gap-2 order-2 sm:order-3">`, `{onItemsPerPageChange && <div className="flex items-center gap-2 order-2 sm:order-3">`);
  t = t.replace(/(<\/Select>\s*<\/div>)/, "$1}");
  // The icon buttons and the size picker are named, for readers of the screen.
  for (const [icon, name] of [["ChevronsLeft", "First page"], ["ChevronLeft", "Previous page"], ["ChevronRight", "Next page"], ["ChevronsRight", "Last page"]]) {
    t = swap(t, `<button \n          className="w-9 h-9 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-white"\n          disabled={`, `<button \n          aria-label="${name}"\n          className="w-9 h-9 flex items-center justify-center border border-gray-200 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-white"\n          disabled={`);
    void icon;
  }
  return swap(t, '<SelectTrigger className="w-32 h-9 border-gray-200 cursor-pointer">', '<SelectTrigger aria-label="Rows per page" className="w-32 h-9 border-gray-200 cursor-pointer">');
});
edit("pages/RoomStatus.tsx", (t) => {
  t = `import { Pagination } from "../components/Pagination";\n` + t;
  t = swap(t, "  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'kanban'>('grid');\n", `  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'kanban'>('grid');
  const [page, setPage] = useState({ grid: 1, list: 1 });
  const pageOf = (view, size) => {
    const total = Math.max(1, Math.ceil(mockRooms.length / size));
    const current = Math.min(page[view], total);
    return { current, total, size, from: (current - 1) * size, to: current * size, go: (n) => setPage({ ...page, [view]: n }) };
  };
  const grid = pageOf("grid", 12);
  const list = pageOf("list", 10);
`);
  t = swap(t, "{mockRooms.map((room) => (\n            <div\n", "{mockRooms.slice(grid.from, grid.to).map((room) => (\n            <div\n");
  t = swap(t, "<RoomListView rooms={transformedRooms} />", "<RoomListView rooms={transformedRooms.slice(list.from, list.to)} />");
  return swap(t, "      {viewMode === 'kanban' && <RoomKanbanView rooms={transformedRooms} />}\n", `      {viewMode === 'kanban' && <RoomKanbanView rooms={transformedRooms} />}

      {viewMode !== 'kanban' && (() => {
        const shown = viewMode === 'grid' ? grid : list;
        return (
          <div className="mt-6">
            <Pagination currentPage={shown.current} totalPages={shown.total} onPageChange={shown.go} itemsPerPage={shown.size} />
          </div>
        );
      })()}
`);
});
edit("components/RoomKanbanView.tsx", (t) => {
  t = `import { useState } from "react";\n` + t;
  t = swap(t, "  const navigate = useNavigate();\n", "  const navigate = useNavigate();\n  const [pages, setPages] = useState({});\n");
  t = swap(t, "const statusRooms = groupedRooms[status];\n", `const statusRooms = groupedRooms[status];
          const total = Math.max(1, Math.ceil(statusRooms.length / 5));
          const current = Math.min(pages[status] ?? 1, total);
          const go = (n) => setPages({ ...pages, [status]: n });
`);
  t = swap(t, "{statusRooms.map((room) => (", "{statusRooms.slice((current - 1) * 5, current * 5).map((room) => (");
  const end = /(\n {16}\)\)\}\n {14}<\/div>\n)( {12}<\/div>\n)/;
  if (!end.test(t)) throw new Error("the end of a Kanban column was not found");
  return t.replace(end, (_, cards, close) => `${cards}
              {total > 1 && (
                <nav aria-label={config.label + " pages"} className="mt-3 flex items-center justify-between text-sm text-gray-600">
                  <button type="button" aria-label={"Previous " + config.label + " rooms"} disabled={current === 1} onClick={() => go(current - 1)} className="rounded border border-gray-200 bg-white px-2.5 py-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">Previous</button>
                  <span>{current + " of " + total}</span>
                  <button type="button" aria-label={"Next " + config.label + " rooms"} disabled={current === total} onClick={() => go(current + 1)} className="rounded border border-gray-200 bg-white px-2.5 py-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">Next</button>
                </nav>
              )}
${close}`);
});
const ROOM_PAGE = String.raw`// The grid shows small copies; the full photo opens on click. Photos kept on Cloudinary are resized there.
const thumb = (url) => url.replace("/image/upload/", "/image/upload/w_480,h_480,c_fill,q_auto,f_auto/");

const HOUSEKEEPING = { CLEAN: "Clean", DIRTY: "Dirty", CLEANING: "Being cleaned", INSPECTED: "Inspected" };

export default function RoomDetails() {
  const { roomId } = useParams();
  const live = useRoomDetail(roomId);
  return (
    <Pending live={live} what="the room">
      <RoomDetailsView room={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <p className="block text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-gray-900">{children || "-"}</p>
    </div>
  );
}

function Card({ title, note, action, children }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h2 className="text-gray-900">{title}</h2>
          {note && <p className="text-sm text-gray-500 mt-1">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function Buttons({ busy, onSave, onCancel }) {
  return (
    <div className="mt-6 flex gap-3">
      <Button disabled={busy} onClick={onSave} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Save</Button>
      <Button disabled={busy} variant="outline" onClick={onCancel} className="cursor-pointer">Cancel</Button>
    </div>
  );
}

function RoomDetailsView({ room, reload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  // Which part is being edited: "room", "type" or "amenities".
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [catalog, setCatalog] = useState([]);
  if (!room) return null;
  const kind = room.kind;
  const sharedNote = kind ? "Shared by every " + kind.name + " room." : undefined;

  const act = async (run) => {
    setBusy(true);
    setProblem("");
    try {
      await run();
      reload();
      return true;
    } catch (e) {
      setProblem(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const change = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const begin = (part) => {
    setProblem("");
    if (part === "room")
      setForm({
        name: room.number,
        floor: room.floor ? String(room.floor) : "",
        kind: kind ? kind.id : "",
        availability: room.status === "maintenance" ? "MAINTENANCE" : "AVAILABLE",
        housekeeping: room.housekeeping ?? "CLEAN",
        ...(kind && { basePrice: String(kind.basePrice), maxGuests: String(kind.maxGuests), bedName: kind.bed.name, bedCount: String(kind.bed.count) }),
      });
    if (part === "type")
      setForm({ slogan: kind.slogan, description: kind.description, highlights: kind.highlights.join("\n"), basePrice: String(kind.basePrice), maxGuests: String(kind.maxGuests), bedName: kind.bed.name, bedCount: String(kind.bed.count) });
    if (part === "amenities") {
      setForm({ amenityIds: kind.amenityIds });
      act(async () => setCatalog(await loadAmenities()));
    }
    setEditing(part);
  };
  const finish = async (run) => {
    if (await act(run)) setEditing(null);
  };
  const saveRoomForm = () =>
    finish(async () => {
      const moved = kind && form.kind !== kind.id;
      // Rate, guests and bed belong to the room type: only what was changed is sent there, and never while the room is changing type.
      const shared = {};
      if (kind && !moved) {
        const rate = Number(form.basePrice);
        const sleeps = Number(form.maxGuests);
        const beds = Number(form.bedCount);
        if (rate !== Number(kind.basePrice)) {
          if (form.basePrice.trim() === "" || !(rate >= 0)) throw new Error("Enter the rate a night.");
          shared.basePrice = rate;
        }
        if (sleeps !== Number(kind.maxGuests)) {
          if (!Number.isInteger(sleeps) || sleeps < 1 || sleeps > 50) throw new Error("Sleeps must be a whole number from 1 to 50.");
          shared.maxGuests = sleeps;
        }
        if (form.bedName !== kind.bed.name || beds !== Number(kind.bed.count)) {
          if (form.bedName.trim() === "" || !Number.isInteger(beds) || beds < 1 || beds > 10) throw new Error("Enter the bed and how many there are (1 to 10).");
          shared.bed = { name: form.bedName.trim(), count: beds };
        }
      }
      await saveRoom(room.id, { name: form.name, ...(form.floor.trim() !== "" && { floor: Number(form.floor) }), ...(moved && { kind: form.kind }) });
      if (!occupied && form.availability !== (room.status === "maintenance" ? "MAINTENANCE" : "AVAILABLE")) await setRoomStatus(room.id, form.availability);
      if (form.housekeeping !== (room.housekeeping ?? "CLEAN") && form.housekeeping !== "DIRTY") await setHousekeeping(room.id, form.housekeeping);
      if (Object.keys(shared).length) await saveRoomType(kind.id, shared);
    });
  const saveTypeForm = () =>
    finish(() =>
      saveRoomType(kind.id, {
        slogan: form.slogan,
        description: form.description,
        highlights: form.highlights.split("\n"),
        basePrice: Number(form.basePrice),
        maxGuests: Number(form.maxGuests),
        bed: { name: form.bedName, count: Number(form.bedCount) },
      }),
    );
  const saveAmenities = () => finish(() => saveRoomType(kind.id, { amenityIds: form.amenityIds }));
  const toggle = (id) => setForm({ ...form, amenityIds: form.amenityIds.includes(id) ? form.amenityIds.filter((x) => x !== id) : [...form.amenityIds, id] });
  const onPhoto = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (file) act(() => addRoomTypePhoto(kind.id, file));
  };
  const access = useAccess();
  const editButton = (part, label) => !access.editRooms ? null : (
    <Button variant="outline" size="sm" disabled={busy || editing !== null} onClick={() => begin(part)} className="cursor-pointer">{label}</Button>
  );

  const occupied = room.status === "occupied";
  const status = room.status.charAt(0).toUpperCase() + room.status.slice(1);
  const groups = [];
  for (const a of catalog) {
    let g = groups.find((x) => x.group === a.group);
    if (!g) groups.push((g = { group: a.group, items: [] }));
    g.items.push(a);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/room-status")} aria-label="Back to rooms" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-gray-900">{room.number}</h1>
              <p className="text-sm text-gray-600">{room.type}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className={pillClass(roomTone(room.status))}>{"• " + status}</span>
            <DropdownMenu>
              {/* A plain trigger: the prototype's Button does not pass the menu its ref, so as the trigger it left the menu off-screen. */}
              <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-md border border-teal-700 bg-white px-4 text-sm text-teal-700 hover:bg-teal-50 cursor-pointer disabled:opacity-50">
                Change Status
                <svg className="w-4 h-4" fill="none" viewBox="0 0 20 20">
                  <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {!occupied && room.status !== "available" && <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setRoomStatus(room.id, "AVAILABLE"))}>Back in service</DropdownMenuItem>}
                {!occupied && room.status !== "maintenance" && <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setRoomStatus(room.id, "MAINTENANCE"))}>Out of service</DropdownMenuItem>}
                <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setHousekeeping(room.id, "CLEANING"))}>Cleaning started</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setHousekeeping(room.id, "CLEAN"))}>Marked clean</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onClick={() => act(() => setHousekeeping(room.id, "INSPECTED"))}>Inspected</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="p-8 max-w-7xl">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}

        {(room.images.length > 0 || kind) && (
          <Card
            title="Photos"
            note={sharedNote}
            action={
              kind && (
                <label className={"inline-flex items-center gap-2 rounded-md border border-gray-200 px-3 py-1.5 text-sm text-gray-900 " + (busy ? "opacity-50" : "cursor-pointer hover:bg-gray-50")}>
                  <Upload className="w-4 h-4" />
                  Add photo
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={onPhoto} className="sr-only" />
                </label>
              )
            }
          >
            <div className="grid grid-cols-3 md:grid-cols-6 gap-6">
              {room.images.map((image, index) => (
                <div key={image.id} className="relative aspect-square rounded-lg overflow-hidden bg-gray-100">
                  <a href={image.url} target="_blank" rel="noreferrer" className="block w-full h-full">
                    <ImageWithFallback src={thumb(image.url)} alt={room.type + " photo " + (index + 1)} className="w-full h-full object-cover" />
                  </a>
                  {kind && room.images.length > 1 && (
                    <button
                      aria-label={"Remove photo " + (index + 1)}
                      disabled={busy}
                      onClick={() => window.confirm("Remove this photo from every " + kind.name + " room?") && act(() => removeRoomTypePhoto(kind.id, image.id))}
                      className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-gray-700 shadow hover:bg-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card title="Room Details" note={kind ? "Sleeps, bed and rate are shared by every " + kind.name + " room." : undefined} action={editing === null && editButton("room", "Edit room")}>
          {editing === "room" ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl">
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-name">Room name</label>
                  <Input id="room-name" value={form.name} onChange={change("name")} maxLength={150} className="bg-white border-gray-200" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-floor">Floor</label>
                  <Input id="room-floor" type="number" min="-5" max="200" step="1" value={form.floor} onChange={change("floor")} className="bg-white border-gray-200" />
                </div>
                {kind && (
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="room-kind">Room type</label>
                    <select id="room-kind" value={form.kind} onChange={change("kind")} className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900">
                      {room.kinds.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                    </select>
                    {form.kind !== kind.id && <p className="mt-1 text-xs text-gray-500">The room takes on the new type's rate, guests and bed.</p>}
                  </div>
                )}
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-availability">Availability status</label>
                  <select id="room-availability" value={form.availability} onChange={change("availability")} disabled={occupied} className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900 disabled:opacity-60">
                    <option value="AVAILABLE">Available</option>
                    <option value="MAINTENANCE">Out of service</option>
                  </select>
                  {occupied && <p className="mt-1 text-xs text-gray-500">A guest is in this room. Check them out first.</p>}
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="room-housekeeping">Housekeeping</label>
                  <select id="room-housekeeping" value={form.housekeeping} onChange={change("housekeeping")} className="h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900">
                    {room.housekeeping === "DIRTY" && <option value="DIRTY" disabled>Dirty</option>}
                    <option value="CLEANING">Being cleaned</option>
                    <option value="CLEAN">Clean</option>
                    <option value="INSPECTED">Inspected</option>
                  </select>
                </div>
              </div>
              {kind && (
                <fieldset disabled={form.kind !== kind.id} className="mt-6 max-w-xl border-t border-gray-200 pt-4 disabled:opacity-60">
                  <p className="mb-4 text-sm text-gray-600">
                    {form.kind !== kind.id ? "Save the new room type first to change its rate, guests or bed." : "Changing these changes every " + kind.name + " room, not only this one."}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-price">{"Rate a night (" + kind.currency + ")"}</label>
                      <Input id="room-price" type="number" min="0" step="0.01" value={form.basePrice} onChange={change("basePrice")} className="bg-white border-gray-200" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-guests">Sleeps (guests)</label>
                      <Input id="room-guests" type="number" min="1" max="50" step="1" value={form.maxGuests} onChange={change("maxGuests")} className="bg-white border-gray-200" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-bed">Bed</label>
                      <Input id="room-bed" value={form.bedName} onChange={change("bedName")} maxLength={50} className="bg-white border-gray-200" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-900 mb-1" htmlFor="room-beds">Number of beds</label>
                      <Input id="room-beds" type="number" min="1" max="10" step="1" value={form.bedCount} onChange={change("bedCount")} className="bg-white border-gray-200" />
                    </div>
                  </div>
                </fieldset>
              )}
              <Buttons busy={busy} onSave={saveRoomForm} onCancel={() => setEditing(null)} />
            </>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Field label="Room">{room.number}</Field>
              <Field label="Room type">{room.type}</Field>
              <Field label="Floor">{room.floor ? String(room.floor) : ""}</Field>
              <Field label="Availability status">{status}</Field>
              <Field label="Housekeeping">{HOUSEKEEPING[room.housekeeping] ?? ""}</Field>
              <Field label="Sleeps">{room.maxGuests ? room.maxGuests + (room.maxGuests === 1 ? " guest" : " guests") : ""}</Field>
              <Field label="Bed">{room.bed}</Field>
              <Field label="Rate">{room.rate}</Field>
            </div>
          )}
        </Card>

        {(room.slogan || room.description || room.highlights.length > 0 || kind) && (
          <Card title={kind ? "About " + kind.name : "About this room"} note={sharedNote} action={kind && editing === null && editButton("type", "Edit room type")}>
            {editing === "type" ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl mb-6">
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-price">{"Rate a night (" + kind.currency + ")"}</label>
                    <Input id="type-price" type="number" min="0" step="0.01" value={form.basePrice} onChange={change("basePrice")} className="bg-white border-gray-200" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-guests">Sleeps (guests)</label>
                    <Input id="type-guests" type="number" min="1" max="50" step="1" value={form.maxGuests} onChange={change("maxGuests")} className="bg-white border-gray-200" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-bed">Bed</label>
                    <Input id="type-bed" value={form.bedName} onChange={change("bedName")} maxLength={50} placeholder="King-size" className="bg-white border-gray-200" />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor="type-beds">Number of beds</label>
                    <Input id="type-beds" type="number" min="1" max="10" step="1" value={form.bedCount} onChange={change("bedCount")} className="bg-white border-gray-200" />
                  </div>
                </div>
                <div className="mb-6">
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="type-slogan">Tagline</label>
                  <Input id="type-slogan" value={form.slogan} onChange={change("slogan")} maxLength={200} className="bg-white border-gray-200" />
                </div>
                <div className="mb-6">
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="type-description">Description</label>
                  <Textarea id="type-description" rows={4} value={form.description} onChange={change("description")} maxLength={2000} className="bg-white border-gray-200" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1" htmlFor="type-highlights">Highlights (one on each line, up to 10)</label>
                  <Textarea id="type-highlights" rows={4} value={form.highlights} onChange={change("highlights")} className="bg-white border-gray-200" />
                </div>
                <Buttons busy={busy} onSave={saveTypeForm} onCancel={() => setEditing(null)} />
              </>
            ) : (
              <>
                {room.slogan && <p className="text-gray-900 mb-1">{room.slogan}</p>}
                {room.description && <p className="text-sm text-gray-600">{room.description}</p>}
                {room.highlights.length > 0 && (
                  <ul className="mt-4 list-disc pl-5 text-sm text-gray-600 space-y-1">
                    {room.highlights.map((h) => <li key={h}>{h}</li>)}
                  </ul>
                )}
              </>
            )}
          </Card>
        )}

        {(room.amenities.length > 0 || kind) && (
          <Card title="Room Amenities" note={sharedNote} action={kind && editing === null && editButton("amenities", "Edit amenities")}>
            {editing === "amenities" ? (
              <>
                {catalog.length === 0 ? (
                  <p className="text-sm text-gray-600">Loading the amenities…</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {groups.map((g) => (
                      <fieldset key={g.group}>
                        <legend className="text-sm text-gray-900 mb-2">{g.group}</legend>
                        <div className="space-y-2">
                          {g.items.map((a) => (
                            <label key={a.id} className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                              <Checkbox checked={form.amenityIds.includes(a.id)} onCheckedChange={() => toggle(a.id)} />
                              {a.name}
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                )}
                <Buttons busy={busy || catalog.length === 0} onSave={saveAmenities} onCancel={() => setEditing(null)} />
              </>
            ) : room.amenities.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {room.amenities.map((group) => (
                  <div key={group.category}>
                    <p className="text-sm text-gray-900 mb-2">{group.category}</p>
                    <ul className="space-y-1 text-sm text-gray-600">
                      {group.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-600">No amenities have been added yet.</p>
            )}
          </Card>
        )}

        <Card title="Guest Details">
          {room.stay ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Field label="Full name">{room.stay.name}</Field>
              <Field label="Email">{room.stay.email}</Field>
              <Field label="Phone number">{room.stay.phone}</Field>
              <Field label="Booking">{room.stay.booking}</Field>
              <Field label="Check-in">{room.stay.checkIn}</Field>
              <Field label="Check-out">{room.stay.checkOut}</Field>
            </div>
          ) : (
            <p className="text-sm text-gray-600">No guest is staying in this room.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
`;

const ADD_BOOKING_PAGE = String.raw`const todayIso = () => new Date().toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const nightsOf = (from, to) => Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000);
const money = (currency, amount) => (currency || "GHS") + " " + amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SELECT = "h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 disabled:opacity-60";
const NO_ROOM = { key: 0, kind: "", unitId: "", adults: "2" };
// Opens the calendar from a click anywhere on the field; typing a date still works.
const openPicker = (e) => { try { e.currentTarget.showPicker(); } catch { /* the browser has no picker, or it is already open */ } };

export default function AddNewBooking() {
  const navigate = useNavigate();
  const { current } = useProperty();
  // A day chosen on the calendar arrives as the check-in, for one night, with its room.
  const [asked] = useSearchParams();
  const [checkInDate, setCheckInDate] = useState(asked.get("checkIn") || "");
  const [checkOutDate, setCheckOutDate] = useState(asked.get("checkIn") ? addDays(asked.get("checkIn"), 1) : "");
  const [rooms, setRooms] = useState([{ ...NO_ROOM, key: 1 }]);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [checkInTime, setCheckInTime] = useState("14:00");
  const [checkOutTime, setCheckOutTime] = useState("12:00");
  const [countryCode, setCountryCode] = useState("GH");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [region, setRegion] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("");
  const [requests, setRequests] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [made, setMade] = useState(null);

  const nights = checkInDate && checkOutDate && checkOutDate > checkInDate ? nightsOf(checkInDate, checkOutDate) : 0;
  // The rooms offered are the property's, and which of them are free once the dates are known.
  const options = useBookingOptions(nights > 0 ? checkInDate : "", nights > 0 ? checkOutDate : "");
  const kinds = options.data;
  const kindOf = (id) => kinds.find((k) => k.id === id);
  // With dates the room type carries what the rates make of the stay; without, its base rate a night.
  const costOf = (id) => (kindOf(id) ? (kindOf(id).total ?? kindOf(id).rate * nights) : 0);
  const roomOf = (row) => kindOf(row.kind)?.rooms.find((r) => r.id === row.unitId);
  const wantedRoom = useRef(asked.get("room"));
  useEffect(() => {
    const kind = kinds.find((k) => k.rooms.some((r) => r.id === wantedRoom.current));
    if (!kind) return;
    setRooms([{ ...NO_ROOM, key: 1, kind: kind.id, unitId: wantedRoom.current }]);
    wantedRoom.current = null;
  }, [kinds]);

  const setCheckIn = (value) => {
    setCheckInDate(value);
    if (checkOutDate && value && checkOutDate <= value) setCheckOutDate("");
  };
  const setDuration = (value) => {
    const n = parseInt(value, 10);
    if (checkInDate && n > 0) setCheckOutDate(addDays(checkInDate, n));
  };
  // A room type that sleeps fewer than the guests entered lowers them to what it sleeps.
  const change = (key, field, value) => setRooms((all) => all.map((r) => {
    if (r.key !== key) return r;
    const next = { ...r, [field]: value, ...(field === "kind" && { unitId: "" }) };
    const sleeps = field === "kind" && kindOf(value) ? kindOf(value).maxGuests : 0;
    if (sleeps > 0 && (parseInt(next.adults, 10) || 0) > sleeps) next.adults = String(sleeps);
    return next;
  }));
  const addRoom = () => setRooms((all) => [...all, { ...NO_ROOM, key: Math.max(...all.map((r) => r.key)) + 1 }]);
  const removeRoom = (key) => setRooms((all) => (all.length > 1 ? all.filter((r) => r.key !== key) : all));

  const reset = () => {
    setCheckInDate("");
    setCheckOutDate("");
    setRooms([{ ...NO_ROOM, key: 1 }]);
    setFirstName("");
    setLastName("");
    setEmail("");
    setCheckInTime("14:00");
    setCheckOutTime("12:00");
    setCountryCode("GH");
    setPhoneNumber("");
    setAddress("");
    setCity("");
    setRegion("");
    setPostalCode("");
    setCountry("");
    setRequests("");
    setProblem("");
    setMade(null);
  };

  const subtotal = rooms.reduce((sum, r) => sum + (kindOf(r.kind) && r.unitId ? costOf(r.kind) : 0), 0);
  const currency = (kinds.find((k) => k.currency) || {}).currency;
  const guests = rooms.reduce((sum, r) => sum + (parseInt(r.adults, 10) || 0), 0);

  const mistake = () => {
    if (!checkInDate || !checkOutDate) return "Choose the check-in and check-out dates.";
    if (checkInDate < todayIso()) return "The check-in date can't be in the past.";
    if (nights < 1) return "Check-out must be after check-in.";
    if (nights > 60) return "A stay can be up to 60 nights.";
    for (const r of rooms) if (r.unitId && kindOf(r.kind)?.minStay > nights) return roomOf(r).name + " needs at least " + kindOf(r.kind).minStay + " nights from " + checkInDate + ".";
    for (const r of rooms) {
      if (!r.unitId) return "Choose a room for each row.";
      const adults = parseInt(r.adults, 10);
      const sleeps = kindOf(r.kind) ? kindOf(r.kind).maxGuests : 0;
      if (!(adults >= 1)) return "Each room needs at least one guest.";
      if (sleeps > 0 && adults > sleeps) return roomOf(r).name + " sleeps " + sleeps + ".";
      if (roomOf(r) && !roomOf(r).free) return roomOf(r).name + " is already booked in those dates.";
    }
    if (!firstName.trim() || !lastName.trim()) return "Enter the guest's first and last name.";
    if (!phoneNumber.trim()) return "Enter the guest's phone number.";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "That email address isn't valid. Fix it, or leave it blank.";
    return "";
  };

  const save = async () => {
    const message = mistake();
    setProblem(message);
    if (message) return;
    setBusy(true);
    try {
      const phone = phoneNumber.trim() ? (dialOf(countryCode) + " " + phoneNumber.trim()).slice(0, 20) : "";
      setMade(
        await createBooking({
          property: current ? current.id : undefined,
          checkIn: checkInDate,
          checkOut: checkOutDate,
          checkInTime,
          checkOutTime,
          rooms: rooms.map((r) => ({ unitId: r.unitId, adults: parseInt(r.adults, 10) })),
          guest: { firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim(), phone, address: address.trim(), city: city.trim(), region: region.trim(), postalCode: postalCode.trim(), country },
          specialRequests: requests,
        }),
      );
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };

  // The header's Save and Reset buttons tell the page by an event; the latest handlers are used.
  const latest = useRef({ save, reset });
  latest.current = { save, reset };
  useEffect(() => {
    const onSave = () => latest.current.save();
    const onReset = () => latest.current.reset();
    window.addEventListener("save-booking-form", onSave);
    window.addEventListener("reset-booking-form", onReset);
    return () => {
      window.removeEventListener("save-booking-form", onSave);
      window.removeEventListener("reset-booking-form", onReset);
    };
  }, []);

  if (made)
    return (
      <div className="p-6">
        <div role="status" className="max-w-xl rounded-lg border border-gray-200 bg-white p-8">
          <h3 className="text-gray-900 mb-2">Booking made</h3>
          <p className="text-sm text-gray-600">
            {"Booking " + made.number + " is confirmed for " + made.guest + "."}
            {made.newGuest ? " They have been added as a guest; nothing was sent to them." : ""}
          </p>
          <div className="mt-6 flex gap-3">
            <Button className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer" onClick={() => navigate("/bookings")}>View bookings</Button>
            <Button variant="outline" className="cursor-pointer" onClick={reset}>Add another booking</Button>
          </div>
        </div>
      </div>
    );

  return (
    <div className="p-6">
      {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <Label htmlFor="check-in" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Check in</Label>
                <Input id="check-in" type="date" min={todayIso()} value={checkInDate} onChange={(e) => setCheckIn(e.target.value)} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="check-out" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Check out</Label>
                <Input id="check-out" type="date" min={checkInDate ? addDays(checkInDate, 1) : todayIso()} value={checkOutDate} onChange={(e) => setCheckOutDate(e.target.value)} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="duration" className="text-gray-700 text-sm mb-2 block">Duration (nights)</Label>
                <Input id="duration" type="number" min="1" max="60" value={nights > 0 ? nights : ""} onChange={(e) => setDuration(e.target.value)} placeholder="0" className="border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="check-in-time" className="text-gray-700 text-sm mb-2 block">Check-in time</Label>
                <Input id="check-in-time" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value || "14:00")} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
              <div>
                <Label htmlFor="check-out-time" className="text-gray-700 text-sm mb-2 block">Check-out time</Label>
                <Input id="check-out-time" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value || "12:00")} onClick={openPicker} className="cursor-pointer border border-gray-300" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-gray-900">Rooms</h3>
              <Button onClick={addRoom} className="cursor-pointer bg-[#E5F0EE] hover:bg-[#D0E5E1] text-brand border-0" size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add another room
              </Button>
            </div>
            {nights === 0 && <p className="mb-4 text-sm text-gray-500">Choose the dates first, to see which rooms are free.</p>}
            {options.error && kinds.length === 0 && <p role="alert" className="mb-4 text-sm text-pill-danger-fg">{options.error}</p>}
            <div className="space-y-4">
              {rooms.map((row) => {
                const kind = kindOf(row.kind);
                const taken = rooms.filter((r) => r.key !== row.key).map((r) => r.unitId);
                return (
                  <div key={row.key} className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] gap-4 items-end">
                    <div>
                      <Label htmlFor={"kind-" + row.key} className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Room Type</Label>
                      <select id={"kind-" + row.key} value={row.kind} onChange={(e) => change(row.key, "kind", e.target.value)} className={SELECT}>
                        <option value="">Select room type</option>
                        {kinds.map((k) => <option key={k.id} value={k.id}>{k.rate ? k.name + " (" + money(k.currency, k.rate) + ")" : k.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor={"room-" + row.key} className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Room</Label>
                      <select id={"room-" + row.key} value={row.unitId} onChange={(e) => change(row.key, "unitId", e.target.value)} disabled={!kind} className={SELECT}>
                        <option value="">Select room</option>
                        {kind && kind.rooms.map((r) => (
                          <option key={r.id} value={r.id} disabled={!r.free || taken.includes(r.id)}>{r.free ? r.name : r.name + (r.occupied && nights === 0 ? " (occupied)" : " (booked)")}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <Label htmlFor={"adults-" + row.key} className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Number of Guests</Label>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="outline" size="sm" aria-label="One fewer guest" disabled={(parseInt(row.adults, 10) || 1) <= 1} onClick={() => change(row.key, "adults", String(Math.max(1, (parseInt(row.adults, 10) || 1) - 1)))} className="cursor-pointer h-9 w-9 p-0">-</Button>
                        <Input id={"adults-" + row.key} inputMode="numeric" value={row.adults} onChange={(e) => change(row.key, "adults", e.target.value.replace(/\D/g, "").slice(0, 2))} className="border border-gray-300 text-center" />
                        <Button type="button" variant="outline" size="sm" aria-label="One more guest" disabled={(parseInt(row.adults, 10) || 1) >= (kind && kind.maxGuests ? kind.maxGuests : 20)} onClick={() => change(row.key, "adults", String((parseInt(row.adults, 10) || 0) + 1))} className="cursor-pointer h-9 w-9 p-0">+</Button>
                      </div>
                    </div>
                    <div>
                      {rooms.length > 1 && (
                        <Button onClick={() => removeRoom(row.key)} variant="ghost" size="sm" className="cursor-pointer text-red-500 hover:text-red-700 hover:bg-red-50">
                          <X className="w-4 h-4 mr-2" />
                          Remove
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Guest Information</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="first-name" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">First name</Label>
                  <Input id="first-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={100} placeholder="Enter first name" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="last-name" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Last name</Label>
                  <Input id="last-name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={100} placeholder="Enter last name" className="border border-gray-300" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="guest-email" className="text-gray-700 text-sm mb-2 block">Email <span className="text-gray-400 font-normal">(optional)</span></Label>
                  <Input id="guest-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} placeholder="Enter email address" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-phone" className="text-gray-700 text-sm mb-2 block after:content-['*'] after:ml-1 after:text-red-600">Phone number</Label>
                  <div className="flex gap-2">
                    <select aria-label="Country code" value={countryCode} onChange={(e) => setCountryCode(e.target.value)} className={SELECT + " w-52"}>
                      {COUNTRIES.map((c) => <option key={c.iso} value={c.iso}>{c.name} ({c.dial})</option>)}
                    </select>
                    <Input id="guest-phone" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} maxLength={14} placeholder="Enter phone number" className="border border-gray-300" />
                  </div>
                </div>
              </div>
              <div>
                <Label htmlFor="guest-address" className="text-gray-700 text-sm mb-2 block">Address <span className="text-gray-400 font-normal">(optional)</span></Label>
                <Input id="guest-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={255} placeholder="Street and number" className="border border-gray-300" />
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <Label htmlFor="guest-city" className="text-gray-700 text-sm mb-2 block">City</Label>
                  <Input id="guest-city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={100} placeholder="City" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-region" className="text-gray-700 text-sm mb-2 block">Region or state</Label>
                  <Input id="guest-region" value={region} onChange={(e) => setRegion(e.target.value)} maxLength={100} placeholder="Region or state" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-postal" className="text-gray-700 text-sm mb-2 block">Postal code</Label>
                  <Input id="guest-postal" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} maxLength={20} placeholder="Postal code" className="border border-gray-300" />
                </div>
                <div>
                  <Label htmlFor="guest-country" className="text-gray-700 text-sm mb-2 block">Country</Label>
                  <select id="guest-country" value={country} onChange={(e) => setCountry(e.target.value)} className={SELECT}>
                    <option value="">Select country</option>
                    {COUNTRIES.map((c) => <option key={c.iso} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <Label htmlFor="requests" className="text-gray-700 text-sm mb-2 block">Special requests <span className="text-gray-400 font-normal">(optional)</span></Label>
                <textarea id="requests" rows={3} value={requests} onChange={(e) => setRequests(e.target.value)} maxLength={1000} placeholder="Anything the guest has asked for" className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Booking Summary</h3>
            <div className="space-y-3">
              <div>
                <p className="text-sm text-gray-500 mb-1">Guest Name</p>
                <p className="text-sm text-gray-900">{(firstName + " " + lastName).trim() || "Not specified"}</p>
              </div>
              <div className="border-t pt-3">
                <p className="text-sm text-gray-500 mb-1">Check-in</p>
                <p className="text-sm text-gray-900">{checkInDate ? new Date(checkInDate + "T00:00:00").toLocaleDateString() : "Not selected"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Check-out</p>
                <p className="text-sm text-gray-900">{checkOutDate ? new Date(checkOutDate + "T00:00:00").toLocaleDateString() : "Not selected"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Duration</p>
                <p className="text-sm text-gray-900">{nights > 0 ? nights + " night" + (nights > 1 ? "s" : "") : "Not calculated"}</p>
              </div>
              <div className="border-t pt-3">
                <p className="text-sm text-gray-500 mb-1">Rooms</p>
                <p className="text-sm text-gray-900">{rooms.map((r) => (roomOf(r) ? roomOf(r).name : "")).filter(Boolean).join(", ") || "None chosen"}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-1">Guests</p>
                <p className="text-sm text-gray-900">{guests + " guest" + (guests === 1 ? "" : "s")}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-gray-200">
            <h3 className="text-gray-900 mb-4">Price Summary</h3>
            <div className="space-y-2">
              {rooms.filter((r) => r.unitId && kindOf(r.kind)).map((r) => (
                <div key={r.key} className="flex justify-between text-sm">
                  <span className="text-gray-600">{roomOf(r).name + " x " + nights + " night" + (nights === 1 ? "" : "s")}</span>
                  <span className="text-gray-900">{money(kindOf(r.kind).currency, costOf(r.kind))}</span>
                </div>
              ))}
              <div className="border-t pt-2 mt-2">
                <div className="flex justify-between">
                  <span className="text-gray-900">Total</span>
                  <span className="text-gray-900">{money(currency, subtotal)}</span>
                </div>
              </div>
            </div>
          </div>

          <Button disabled={busy} className="w-full bg-teal-700 hover:bg-teal-800 text-white cursor-pointer" onClick={save}>
            {busy ? "Booking…" : "Book Room"}
          </Button>
          <Button type="button" variant="outline" disabled={busy} className="w-full cursor-pointer" onClick={reset}>
            Clear form
          </Button>
          <p className="text-xs text-gray-500">Fields marked * are required.</p>
        </div>
      </div>
    </div>
  );
}
`;

// Add New Booking takes a real booking: dates, rooms free in them, the guest, and a stay in each room. The prototype's extras, payment method and coupon are left out
// (nothing is kept for them yet), and its fixed room types and numbers are the property's own.
edit("pages/AddNewBooking.tsx", (t) => {
  const head = "export default function AddNewBooking() {";
  if (!t.includes(head)) throw new Error("AddNewBooking was not found");
  return (
    `import { createBooking, useBookingOptions, useProperty } from "../../data/frontdesk";\nimport { COUNTRIES, dialOf } from "../../countries";\nimport { useSearchParams } from "react-router-dom";\n` +
    t.slice(0, t.indexOf(head)).replace("import { useState, useEffect } from 'react';", "import { useEffect, useRef, useState } from 'react';") +
    ADD_BOOKING_PAGE
  );
});

const BOOKING_PAGE = String.raw`const STATE_TONE = { Received: "success", "Not paid yet": "warning", "Awaiting confirmation": "warning", Failed: "danger" };
const INPUT = "h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";

// The booking's money: what has come in, recording more at the desk, and a Paystack checkout for the guest to pay.
function Payments({ bookingId, cancelled, onChange }) {
  const live = useBookingPayments(bookingId);
  const [open, setOpen] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [note, setNote] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const summary = live.data[0];
  const show = (panel) => {
    setOpen(panel);
    setAmount(summary.owed.toFixed(2));
    setMethod("CASH");
    setNote("");
    // One key to a form, so pressing Save twice records the money once.
    setKey(crypto.randomUUID());
    setProblem("");
    setNotice("");
  };
  const run = async (work, said) => {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      const after = await work();
      setOpen("");
      setNotice(said(after));
      live.reload();
      onChange();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  const sum = Number(amount);
  const save = () =>
    open === "record"
      ? run(() => recordPayment({ id: bookingId, amount: sum, method, note, key }), () => "Payment recorded.")
      : run(() => createPaymentLink(bookingId, sum), () => "Payment link ready. Send it to the guest, then check the payment.");
  const check = (p) => run(() => checkPayment(bookingId, p.id), (after) => (after.payments.find((x) => x.id === p.id)?.status === "Received" ? "Payment received." : "Paystack hasn't received this payment yet."));
  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      setProblem("The link couldn't be copied. Open it and copy the address.");
    }
  };

  return (
    <div className="bg-white rounded-lg p-6 border border-line mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-gray-900">Payments</h2>
        {summary && !cancelled && summary.owed > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => show("record")} className="cursor-pointer">Record payment</Button>
            {summary.onlineEnabled && <Button variant="outline" onClick={() => show("link")} className="cursor-pointer">Paystack link</Button>}
          </div>
        )}
      </div>
      {notice && <p role="status" className="mb-3 text-sm text-brand">{notice}</p>}
      {(problem || live.error) && <p role="alert" className="mb-3 text-sm text-pill-danger-fg">{problem || live.error}</p>}
      {open && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-sm text-gray-900" htmlFor="pay-amount">{"Amount (" + summary.currency + ")"}</label>
            <input id="pay-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={INPUT} />
          </div>
          {open === "record" && (
            <>
              <div>
                <label className="mb-1 block text-sm text-gray-900" htmlFor="pay-method">Method</label>
                <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)} className={INPUT}>
                  <option value="CASH">Cash</option>
                  <option value="MOBILE_MONEY">Mobile money</option>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CREDIT_CARD">Card</option>
                  <option value="CHECK">Cheque</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-900" htmlFor="pay-note">Note</label>
                <input id="pay-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
              </div>
            </>
          )}
          <Button disabled={busy || !(sum > 0)} onClick={save} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">{open === "record" ? "Save payment" : "Create link"}</Button>
          <Button variant="ghost" onClick={() => setOpen("")} className="cursor-pointer">Close</Button>
        </div>
      )}
      {summary && summary.payments.length === 0 && <p className="text-sm text-gray-500">No payment yet.</p>}
      {summary && summary.payments.length > 0 && (
        <ul className="divide-y">
          {summary.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span className="text-gray-900">{p.amount + " · " + p.method + " · " + p.date + (p.note ? " · " + p.note : "")}</span>
              <span className="flex items-center gap-2">
                <span className={pillClass(STATE_TONE[p.status] || "neutral")}>{p.status}</span>
                {p.online && p.status === "Not paid yet" && (
                  <>
                    {p.checkoutUrl && <a href={p.checkoutUrl} target="_blank" rel="noopener noreferrer" className="text-brand underline">Open checkout</a>}
                    {p.checkoutUrl && <Button variant="ghost" onClick={() => copy(p.checkoutUrl)} className="cursor-pointer">Copy link</Button>}
                    <Button variant="outline" disabled={busy} onClick={() => check(p)} className="cursor-pointer">Check payment</Button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs text-gray-500 block mb-1">{label}</label>
      <p className="text-sm text-gray-900">{children || "-"}</p>
    </div>
  );
}

export default function BookingDetails() {
  const { bookingId } = useParams();
  const live = useBookingDetail(bookingId);
  return (
    <Pending live={live} what="the booking">
      <BookingDetailsView booking={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function BookingDetailsView({ booking: loaded, reload }) {
  // A room move just made, shown over what was loaded until the fresh booking arrives.
  const [moved, setMoved] = useState(null);
  const booking = moved && moved.from === loaded ? { ...loaded, stays: loaded.stays.map((st) => (st.id === moved.id ? { ...st, room: moved.room, roomType: moved.roomType, moveTo: [] } : st)) } : loaded;
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!booking) return null;
  const actions = actionsFor(booking.status);
  // Which panel is open ("cancel" or "move"), what the person has chosen in it, and what the last action said.
  const [panel, setPanel] = useState(null);
  const [reason, setReason] = useState("GUEST_REQUEST");
  const [details, setDetails] = useState("");
  const [notify, setNotify] = useState(booking.canEmail);
  const [moves, setMoves] = useState({});
  const [sureMove, setSureMove] = useState("");
  const access = useAccess();
  const [notice, setNotice] = useState("");
  const [warnings, setWarnings] = useState([]);
  const run = async (work) => {
    setBusy(true);
    setProblem("");
    setNotice("");
    setWarnings([]);
    try {
      await work();
      reload();
      return true;
    } catch (e) {
      setProblem(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const act = (action) => run(() => doBooking(booking.id, action));
  const sendEmail = (kind) => run(async () => setNotice((kind === "REMINDER" ? "Reminder" : "Receipt") + " sent to " + (await emailBooking(booking.id, kind)).to + "."));
  const moveRoom = (stay) =>
    run(async () => {
      await moveStay(stay.id, moves[stay.id]);
      // Show the new room now: reading the whole booking again takes a few seconds.
      const room = stay.moveTo.find((r) => r.id === moves[stay.id]);
      setMoved({ from: loaded, id: stay.id, room: room.name, roomType: room.roomType });
      setMoves({ ...moves, [stay.id]: "" });
      setNotice("Moved to the new room.");
      setPanel(null);
    });
  const doCancel = async () => {
    const result = await run(async () => {
      const done = await cancelBooking({ id: booking.id, reason, details, notify });
      setNotice(
        "Booking cancelled. " +
          (done.refundDue ? "A refund of " + done.refund + " is due to the guest" + (done.late ? " (" + done.kept + " is kept under the policy)" : "") + ". The refund is recorded here, not paid out." : "Nothing was paid, so nothing is refunded.") +
          (done.emailed ? " The guest has been emailed." : ""),
      );
      setWarnings(done.warnings);
    });
    if (result) setPanel(null);
  };
  const upcoming = ["Awaiting confirmation", "Confirmed", "Due in"].includes(booking.status);
  const movable = booking.stays.some((stay) => stay.moveTo.length > 0);
  const { payment } = booking;

  return (
    <div className="bg-surface-subtle min-h-full">
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/bookings")} aria-label="Back to bookings" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-gray-900">{"Booking #" + booking.number}</h1>
                <span className={pillClass(bookingTone(booking.status))}>{"• " + booking.status}</span>
              </div>
              {booking.confirmationCode && <p className="text-sm text-gray-600">{"Confirmation code " + booking.confirmationCode}</p>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {(actions.length > 0 || booking.cancellation) && (
              <DropdownMenu>
                <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-md border border-teal-700 bg-white px-4 text-sm text-teal-700 hover:bg-teal-50 cursor-pointer disabled:opacity-50">
                  Change Status
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 20 20">
                    <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {actions.map(({ action, label }) => (
                    <DropdownMenuItem key={action} className="cursor-pointer" onClick={() => act(action)}>{label}</DropdownMenuItem>
                  ))}
                  {booking.cancellation && <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => { setPanel("cancel"); setNotify(booking.canEmail); }}>Cancel booking</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-md bg-teal-700 px-4 text-sm text-white hover:bg-teal-800 cursor-pointer disabled:opacity-50">
                More Actions
                <svg className="w-4 h-4" fill="none" viewBox="0 0 20 20">
                  <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                {access.moveRooms && <DropdownMenuItem disabled={!movable} className="cursor-pointer" onClick={() => setPanel("move")}>Re-assign room</DropdownMenuItem>}
                <DropdownMenuItem disabled={!upcoming || !booking.canEmail} className="cursor-pointer" onClick={() => sendEmail("REMINDER")}>Send booking reminder</DropdownMenuItem>
                <DropdownMenuItem disabled={!booking.canEmail} className="cursor-pointer" onClick={() => sendEmail("RECEIPT")}>Send receipt</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="p-6">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg border border-pill-success-line bg-pill-success-bg px-4 py-3 text-sm text-pill-success-fg">{notice}</p>}
        {warnings.map((w) => <p key={w} role="alert" className="mb-4 rounded-lg border border-pill-warning-line bg-pill-warning-bg px-4 py-3 text-sm text-pill-warning-fg">{w}</p>)}

        {panel === "cancel" && booking.cancellation && (
          <div className="mb-6 rounded-lg border border-red-200 bg-white p-6">
            <h2 className="text-gray-900 mb-1">{"Cancel booking #" + booking.number}</h2>
            <p className="text-sm text-gray-600 mb-4">
              {booking.cancellation.policy}
              {booking.cancellation.deadline ? ". The free cancellation period ends " + booking.cancellation.deadline + "." : "."}
            </p>
            <p className={"mb-4 rounded-lg px-4 py-3 text-sm " + (booking.cancellation.late ? "bg-amber-50 text-amber-900" : "bg-green-50 text-green-900")}>
              {!booking.cancellation.hasPaid
                ? "Nothing has been paid, so nothing is refunded."
                : booking.cancellation.late
                  ? "This is after the free cancellation period. Of " + booking.cancellation.paid + " paid, " + booking.cancellation.refund + " goes back to the guest and " + booking.cancellation.kept + " is kept."
                  : "This is within the free cancellation period: all of the " + booking.cancellation.paid + " paid goes back to the guest."}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
              <div>
                <label className="block text-sm text-gray-900 mb-1" htmlFor="cancel-reason">Reason</label>
                <select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
                  {CANCEL_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-900 mb-1" htmlFor="cancel-details">Notes (optional)</label>
                <input id="cancel-details" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900" />
              </div>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={notify && booking.canEmail} disabled={!booking.canEmail} onChange={(e) => setNotify(e.target.checked)} />
              {booking.canEmail ? "Email the guest to tell them" : "The guest has no email address to tell"}
            </label>
            <div className="mt-6 flex gap-3">
              <Button disabled={busy} onClick={doCancel} className="bg-red-600 hover:bg-red-700 text-white cursor-pointer">Cancel booking</Button>
              <Button disabled={busy} variant="outline" onClick={() => setPanel(null)} className="cursor-pointer">Keep booking</Button>
            </div>
          </div>
        )}

        {panel === "move" && (
          <div className="mb-6 rounded-lg border border-line bg-white p-6">
            <h2 className="text-gray-900 mb-1">Re-assign room</h2>
            <p className="text-sm text-gray-600 mb-4">Move a stay that has not started to a room that is free in its dates. The stay keeps its rate.</p>
            <div className="space-y-4">
              {booking.stays.filter((stay) => stay.moveTo.length > 0).map((stay) => (
                <div key={stay.id} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] items-end gap-4 max-w-3xl">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">{stay.dates}</p>
                    <p className="text-sm text-gray-900">{stay.room + (stay.roomType ? " (" + stay.roomType + ")" : "")}</p>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor={"move-" + stay.id}>Move to</label>
                    <select id={"move-" + stay.id} value={moves[stay.id] || ""} onChange={(e) => (setMoves({ ...moves, [stay.id]: e.target.value }), setSureMove(""))} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
                      <option value="">Choose a room</option>
                      {stay.moveTo.map((r) => <option key={r.id} value={r.id}>{r.roomType ? r.name + " (" + r.roomType + ")" : r.name}</option>)}
                    </select>
                  </div>
                  <Button disabled={busy || !moves[stay.id] || sureMove === stay.id} onClick={() => setSureMove(stay.id)} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Move</Button>
                  {sureMove === stay.id && moves[stay.id] && (
                    <div role="alertdialog" aria-label="Confirm the room change" className="md:col-span-3 rounded-md border border-amber-300 bg-amber-50 p-3">
                      <p className="text-sm text-gray-900">{"Move this stay from " + stay.room + " to " + (stay.moveTo.find((r) => r.id === moves[stay.id])?.name ?? "the new room") + " for " + stay.dates + "?"}</p>
                      <div className="mt-2 flex gap-2">
                        <Button disabled={busy} onClick={() => (setSureMove(""), moveRoom(stay))} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Yes, move</Button>
                        <Button variant="outline" disabled={busy} onClick={() => setSureMove("")} className="cursor-pointer">No, keep the room</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-6">
              <Button variant="outline" onClick={() => setPanel(null)} className="cursor-pointer">Close</Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Guest Details</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="First Name">{booking.guest.firstName}</Field>
                <Field label="Last Name">{booking.guest.lastName}</Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Email Address">{booking.guest.email}</Field>
                <Field label="Phone Number">{booking.guest.phone}</Field>
              </div>
              <Field label="Special requests">{booking.specialRequests}</Field>
              {booking.internalNotes && <Field label="Internal notes">{booking.internalNotes}</Field>}
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Dates of stay</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Check In">{booking.checkIn}</Field>
                <Field label="Check out">{booking.checkOut}</Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Nights">{String(booking.nights)}</Field>
                <Field label="Guests">{booking.adults + (booking.adults === 1 ? " adult" : " adults") + (booking.children ? ", " + booking.children + (booking.children === 1 ? " child" : " children") : "")}</Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Booking source">{booking.source}</Field>
                <Field label="Cancellation policy">{booking.cancellationPolicy}</Field>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-line">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-gray-900">Payment summary</h2>
              {payment.status && <span className={pillClass(payment.owing ? "warning" : "success")}>{payment.status}</span>}
            </div>
            <div className="space-y-3">
              {payment.lines.map((line) => (
                <div key={line.label} className="flex justify-between text-sm">
                  <span className="text-gray-600">{line.label}</span>
                  <span className="text-gray-900">{line.amount}</span>
                </div>
              ))}
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total</span>
                  <span className="text-gray-900">{payment.total}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-green-50 rounded-lg p-3">
                  <p className="text-xs text-gray-600 mb-1">Paid</p>
                  <p className="text-green-700">{payment.paid}</p>
                </div>
                <div className={(payment.owing ? "bg-red-50" : "bg-gray-50") + " rounded-lg p-3"}>
                  <p className="text-xs text-gray-600 mb-1">Balance</p>
                  <p className={payment.owing ? "text-red-700" : "text-gray-700"}>{payment.balance}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Payments bookingId={booking.id} cancelled={booking.status === "Cancelled"} onChange={reload} />

        <BookingLoyalty bookingId={booking.id} cancelled={booking.status === "Cancelled"} onChange={reload} />

        <div className="bg-white rounded-lg p-6 border border-line">
          <h2 className="text-gray-900 mb-4">Accommodation details</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 pl-6 pr-4 text-sm text-gray-600">Dates</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Adults</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Children</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room type</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room rate</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Status</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Checked in</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Checked out</th>
                </tr>
              </thead>
              <tbody>
                {booking.stays.map((stay, i) => (
                  <tr key={i} className="border-b">
                    <td className="py-3 pl-6 pr-4 text-sm text-gray-900">{stay.dates}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.adults}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.children}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.roomType || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.room}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.rate || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.status || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.arrived || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.left || "-"}</td>
                  </tr>
                ))}
                {booking.stays.length === 0 && (
                  <tr><td colSpan={9} className="py-6 text-center text-sm text-gray-500">No room has been added to this booking.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
`;

// A booking's page shows the booking: its guest, dates, payment and the stay in each room, from the core API. Change Status offers what the Bookings screen does.
// The prototype's "More Actions" (re-assign room, send reminder, send receipt) are left out until they do something. The Bookings list links by the booking's id, not its number.
edit("pages/BookingDetails.tsx", (t) => {
  const head = "export default function BookingDetails() {";
  if (!t.includes(head)) throw new Error("BookingDetails was not found");
  return (
    `import { CANCEL_REASONS, Pending, actionsFor, cancelBooking, doBooking, emailBooking, moveStay, useAccess, useBookingDetail, checkPayment, createPaymentLink, recordPayment, useBookingPayments } from "../../data/frontdesk";\nimport { bookingTone } from "../lib/status-tone";\nimport BookingLoyalty from "../../loyalty/BookingLoyalty";\nimport { Button } from "../components/ui/button";\nimport { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";\nimport { ChevronLeft } from "lucide-react";\n` +
    t.slice(0, t.indexOf(head)) +
    BOOKING_PAGE
  );
});
edit("pages/Bookings.tsx", (t) => {
  const link = "navigate(`/booking/${booking.id}`)";
  if (!t.includes(link)) throw new Error("the booking link was not found");
  return t.replaceAll(link, "navigate(`/booking/${booking.bookingId}`)");
});

// A room's page shows the room: its photos, details, amenities and who is in it, from the core API (the prototype's page is one fixed sample).
edit("pages/RoomDetails.tsx", (t) => {
  const head = "export default function RoomDetails() {";
  if (!t.includes(head)) throw new Error("RoomDetails was not found");
  return (
    `import { Pending, addRoomTypePhoto, loadAmenities, removeRoomTypePhoto, saveRoom, saveRoomType, setHousekeeping, setRoomStatus, useAccess, useRoomDetail } from "../../data/frontdesk";\nimport { Textarea } from "../components/ui/textarea";\nimport { X } from "lucide-react";\nimport { pillClass, roomTone } from "../lib/status-tone";\nimport { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";\n` +
    t.slice(0, t.indexOf(head)) +
    ROOM_PAGE
  );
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

// The revenue bars.
edit("pages/Dashboard.tsx", (t) => {
  const bars = /<ResponsiveContainer[^>]*>\s*<BarChart\s+data=\{revenueData\}[\s\S]*?<\/BarChart>\s*<\/ResponsiveContainer>/;
  if (!bars.test(t)) throw new Error("the revenue bars were not found");
  return `import { BarsChart } from "@stockly/ui/BarsChart";\n` + t.replace(bars, "<BarsChart data={revenueData} ticks={[0, 20, 40, 60, 80, 100]} />");
});

console.log(`${files.size} source files, ${assets.size} images -> ${relative(process.cwd(), OUT)}`);
// The filters work on what was really loaded: room types and channels that exist, the statuses the desk's rows carry, and a date picker.
const DESK_STATUSES = ["Awaiting confirmation", "Confirmed", "Due in", "Check in", "Due out", "Checked out", "Cancelled"];
const filters = (rows, row) => (t) => {
  const options = (all, list) => {
    const block = new RegExp(`<SelectItem value="all">${all}</SelectItem>[\\s\\S]*?(\\n\\s*</SelectContent>)`);
    if (!block.test(t)) throw new Error(`the ${all} options were not found`);
    t = t.replace(block, (_, end) => `<SelectItem value="all">${all}</SelectItem>\n              {${list}.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}${end}`);
  };
  options("All Rooms", "typeOptions");
  options("All Status", JSON.stringify(DESK_STATUSES));
  options("All Channels", "channelOptions");
  t = swap(t, '  const [dateFilter, setDateFilter] = useState("");\n', `  const [dateFilter, setDateFilter] = useState("");\n  const typeOptions = [...new Set(${rows}.flatMap((r) => r.roomTypes))].sort();\n  const channelOptions = [...new Set(${rows}.map((r) => r.source))].sort();\n`);
  const type = new RegExp(`${row}\\.room\\.toLowerCase\\(\\)\\.includes\\(roomType\\.toLowerCase\\(\\)\\);`);
  if (!type.test(t)) throw new Error("the room type filter was not found");
  t = t.replace(type, `${row}.roomTypes.includes(roomType);`);
  t = swap(t, `${row}.status.toLowerCase().replace(" ", "") === statusFilter.toLowerCase();`, `${row}.status === statusFilter;`);
  const channel = new RegExp(`${row}\\.source\\.toLowerCase\\(\\) === channel\\.toLowerCase\\(\\)[^;]*;`);
  if (!channel.test(t)) throw new Error("the channel filter was not found");
  t = t.replace(channel, `${row}.source === channel;`);
  const deps = "[searchQuery, roomType, statusFilter, channel, dateFilter]";
  t = swap(t, `});\n  }, ${deps});`, `});\n  }, [${rows}, searchQuery, roomType, statusFilter, channel, dateFilter]);`);
  const date = /type="text"(\s*)placeholder="DD \/ MM \/ YYYY"/;
  if (!date.test(t)) throw new Error("the date filter was not found");
  t = t.replace(date, (_, gap) => `type="date"${gap}aria-label="Arriving or leaving on"`);
  // The date box was too narrow and pushed to the edge: its end (the year) was cut off. Wider, and moved in a little.
  return swap(t, '<div className="relative w-full sm:w-40">', '<div className="relative w-full sm:w-52 sm:mr-2">');
};
edit("pages/Bookings.tsx", filters("mockBookings", "booking"));
edit("pages/Guests.tsx", filters("mockGuests", "guest"));

edit("pages/RoomStatus.tsx", (t) => {
  t = swap(t, "  const [page, setPage] = useState({ grid: 1, list: 1 });\n", `  const [page, setPage] = useState({ grid: 1, list: 1 });
  const wanted = searchQuery.trim().toLowerCase();
  const shownRooms = mockRooms.filter((r) =>
    (!wanted || [r.number, r.type, r.guest].some((v) => String(v ?? "").toLowerCase().includes(wanted))) &&
    (roomTypeFilter === "all" || r.type === roomTypeFilter) &&
    (statusFilter === "all" || r.status === statusFilter));
  // A new search or filter starts from the first page.
  const filtering = (set) => (value) => {
    set(value);
    setPage({ grid: 1, list: 1 });
  };
`);
  t = swap(t, "Math.ceil(mockRooms.length / size)", "Math.ceil(shownRooms.length / size)");
  t = swap(t, "{mockRooms.slice(grid.from, grid.to)", "{shownRooms.slice(grid.from, grid.to)");
  t = swap(t, "const transformedRooms = mockRooms.map(", "const transformedRooms = shownRooms.map(");
  t = swap(t, "onChange={(e) => setSearchQuery(e.target.value)}", "onChange={(e) => filtering(setSearchQuery)(e.target.value)}");
  t = swap(t, "onValueChange={setRoomTypeFilter}", "onValueChange={filtering(setRoomTypeFilter)}");
  t = swap(t, "onValueChange={setStatusFilter}", "onValueChange={filtering(setStatusFilter)}");
  const types = /<SelectItem value="luxury">Luxury Suite<\/SelectItem>\s*<SelectItem value="standard">Standard Room<\/SelectItem>/;
  if (!types.test(t)) throw new Error("the sample room types were not found");
  t = t.replace(types, `{[...new Set(mockRooms.map((r) => r.type))].sort().map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}`);
  return swap(t, "      {viewMode === 'grid' && (\n", `      {shownRooms.length === 0 && mockRooms.length > 0 && <p className="py-8 text-center text-sm text-muted-foreground">No rooms match these filters.</p>}

      {viewMode === 'grid' && (
`);
});

const GUEST_PAGE = String.raw`import { Pending, actionsFor, doBooking, useGuestDetail } from "../../data/frontdesk";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useNavigate, useParams } from "../../compat/router";
import { Button } from "../components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { bookingTone, pillClass } from "../lib/status-tone";

function Field({ label, children }) {
  return (
    <div>
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-gray-900 break-words">{children || "-"}</p>
    </div>
  );
}

export default function GuestDetails() {
  const { guestId } = useParams();
  const live = useGuestDetail(guestId);
  return (
    <Pending live={live} what="guest">
      <GuestView guest={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function GuestView({ guest, reload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!guest) return null;
  const { stay, payment } = guest;
  const actions = actionsFor(stay.status);
  const act = async (action) => {
    setBusy(true);
    setProblem("");
    try {
      await doBooking(stay.bookingId, action);
      reload();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="bg-surface-subtle min-h-full">
      <div className="bg-white border-b border-line px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/guests"))} aria-label="Back to guests" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
            <ChevronLeft className="w-5 h-5 text-gray-700" />
          </button>
          <h1 className="text-gray-900">{guest.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {actions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center rounded-md border border-teal-700 bg-white px-4 text-sm text-teal-700 hover:bg-teal-50 cursor-pointer disabled:opacity-50">Change status</DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {actions.map(({ action, label }) => (
                  <DropdownMenuItem key={action} className="cursor-pointer" onClick={() => act(action)}>{label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button onClick={() => navigate("/booking/" + stay.bookingId)} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Open booking</Button>
        </div>
      </div>
      <div className="p-6">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
        <div className="mb-6">
          <section aria-label="Guest details" className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Guest Details</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Field label="First Name">{guest.firstName}</Field>
              <Field label="Last Name">{guest.lastName}</Field>
              <Field label="Email Address">{guest.email}</Field>
              <Field label="Phone Number">{guest.phone}</Field>
              <Field label="Address">{guest.address}</Field>
              <Field label="City">{guest.city}</Field>
              <Field label="Region or state">{guest.region}</Field>
              <Field label="Postal code">{guest.postalCode}</Field>
              <Field label="Country">{guest.country}</Field>
              <Field label="Comment">{guest.comment}</Field>
            </div>
          </section>
        </div>
        <h2 className="mb-3 text-gray-900">Bookings <span className="text-sm text-gray-500">({guest.bookings.length})</span></h2>
        <section aria-label="Bookings" className="bg-white rounded-lg border border-line overflow-x-auto mb-6">
          <Table>
            <TableHeader>
              <TableRow>
                {["Booking", "Booked on", "Room", "Check in", "Check out", "Guests", "Amount", "Status"].map((h) => <TableHead key={h}>{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {guest.bookings.map((b) => (
                <TableRow key={b.bookingId} onClick={() => navigate("/booking/" + b.bookingId)} className="cursor-pointer">
                  <TableCell>{b.id}</TableCell>
                  <TableCell>{b.bookedOn}</TableCell>
                  <TableCell>{b.room}</TableCell>
                  <TableCell>{b.checkIn}</TableCell>
                  <TableCell>{b.checkOut}</TableCell>
                  <TableCell>{b.guests || "-"}</TableCell>
                  <TableCell>{b.amount}</TableCell>
                  <TableCell><span className={pillClass(bookingTone(b.status))}>{b.status}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section aria-label="Recent stay" className="bg-white rounded-lg p-6 border border-line">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-gray-900">{stay.status === "Checked out" || stay.status === "Cancelled" ? "Recent stay" : "Current or next stay"}</h2>
              <span className={pillClass(bookingTone(stay.status))}>{stay.status}</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Check in">{stay.checkIn}</Field>
              <Field label="Check out">{stay.checkOut}</Field>
              <Field label="Nights">{stay.nights}</Field>
              <Field label="Booking source">{stay.source}</Field>
              <Field label="Room type">{stay.roomType}</Field>
              <Field label="Room">{stay.room}</Field>
              <Field label="Checked in at">{stay.arrived || "-"}</Field>
              <Field label="Checked out at">{stay.left || "-"}</Field>
            </div>
          </section>
          <section aria-label="Payment summary" className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Payment summary</h2>
            <dl className="space-y-2 text-sm">
              {payment.lines.map((line) => (
                <div key={line.label} className="flex justify-between gap-4"><dt className="text-gray-500">{line.label}</dt><dd className="text-gray-900">{line.amount}</dd></div>
              ))}
              <div className="flex justify-between gap-4 border-t border-line pt-2"><dt className="text-gray-900">Total</dt><dd className="text-gray-900">{payment.total}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-gray-500">Paid</dt><dd className="text-gray-900">{payment.paid}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-gray-500">Balance</dt><dd className="text-gray-900">{payment.balance}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
`;

// Screens that still show sample figures are out of the menus until they are connected (src/compat/unfinished.ts).
edit("components/Sidebar.tsx", (t) => `import { hidden } from "../../compat/unfinished";\n` + swap(t, "s.items.filter((i) => ported.has(i.path))", "s.items.filter((i) => ported.has(i.path) && !hidden(i.path))"));
edit("components/Header.tsx", (t) => {
  t = `import { hidden } from "../../compat/unfinished";\n` + t;
  for (const path of ["/account-settings", "/organisation-settings"]) {
    const item = new RegExp(`<DropdownMenuItem className="cursor-pointer" onClick=\\{\\(\\) => navigate\\('${path}'\\)\\}>[\\s\\S]*?</DropdownMenuItem>`);
    if (!item.test(t)) throw new Error(`the menu item for ${path} was not found`);
    t = t.replace(item, (found) => `{!hidden("${path}") && (\n              ${found}\n              )}`);
  }
  return t;
});
edit("AppLayout.tsx", (t) => {
  t = `import { hidden } from "../compat/unfinished";\n` + t;
  const add = /actions: \(\s*<Button\s+className="[^"]*"\s+onClick=\{\(\) => navigate\('\/add-new-room'\)\}[\s\S]*?<\/Button>\s*\),/;
  if (!add.test(t)) throw new Error("the Add New Room button was not found");
  return t.replace(add, (found) => found.replace("actions: (", 'actions: hidden("/add-new-room") ? null : ('));
});

// The Guests list opens the guest's own page, and a booking's room from its menu.
edit("pages/Guests.tsx", (t) => {
  const link = "navigate(`/guest/${guest.id}`)";
  if (!t.includes(link)) throw new Error("the guest link was not found");
  t = t.replaceAll(link, "navigate(guest.guestId ? `/guest/${guest.guestId}` : `/booking/${guest.bookingId}`)");
  return swap(t, `<DropdownMenuItem className="cursor-pointer">\n                            Room details`, `<DropdownMenuItem className="cursor-pointer" disabled={!guest.roomId} onClick={() => navigate(\`/room/\${guest.roomId}\`)}>\n                            Room details`);
});

// A guest's page is their own: details, the stay that matters now with what it costs, and all their bookings here (the prototype's is one made-up person).
edit("pages/GuestDetails.tsx", (t) => {
  if (!t.includes("export default function GuestDetails()")) throw new Error("GuestDetails was not found");
  return GUEST_PAGE;
});

// Adding a room: a name, one of the property's room types (which carries rate, guests, bed and amenities), a floor and its state.
const ADD_ROOM_PAGE = String.raw`import { Pending, createRoom, useProperty, useRoomTypes } from "../../data/frontdesk";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useNavigate } from "../../compat/router";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";

const SELECT = "h-9 w-full rounded-md border border-gray-200 bg-white px-3 text-sm text-gray-900";

export default function AddNewRoom() {
  const live = useRoomTypes();
  return (
    <Pending live={live} what="room types">
      <AddRoomView types={live.data} />
    </Pending>
  );
}

function AddRoomView({ types }) {
  const navigate = useNavigate();
  const { current } = useProperty();
  const [form, setForm] = useState({ name: "", kind: "", floor: "", status: "AVAILABLE", housekeeping: "CLEAN" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const change = (field) => (e) => setForm({ ...form, [field]: e.target.value });
  const chosen = types.find((t) => t.id === form.kind);

  const save = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.kind) return setProblem("Enter the room's name and choose its type.");
    setBusy(true);
    setProblem("");
    try {
      const made = await createRoom({ property: current.id, kind: form.kind, name: form.name, ...(form.floor.trim() !== "" && { floor: Number(form.floor) }), status: form.status, housekeeping: form.housekeeping });
      if (made.warning) window.alert(made.warning);
      navigate("/room/" + made.id);
    } catch (e) {
      setProblem(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 px-6 h-[72px] flex items-center gap-3">
        <button onClick={() => navigate("/room-status")} aria-label="Back to rooms" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
          <ChevronLeft className="w-5 h-5 text-gray-700" />
        </button>
        <h1 className="text-gray-900">Add New Room</h1>
      </div>
      <form onSubmit={save} noValidate className="p-6 max-w-3xl">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
        {types.length === 0 && <p className="mb-4 text-sm text-gray-600">This property has no room types yet, so a room can't be added here.</p>}
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-gray-900 mb-6">Room Details</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-name">Room name or number</label>
              <Input id="new-name" value={form.name} onChange={change("name")} maxLength={150} className="bg-white border-gray-200" />
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-kind">Room type</label>
              <select id="new-kind" value={form.kind} onChange={change("kind")} className={SELECT}>
                <option value="">Choose a room type</option>
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {chosen && <p className="mt-1 text-xs text-gray-500">{[chosen.rate, "sleeps " + chosen.maxGuests, chosen.bed && chosen.bed + " bed"].filter(Boolean).join(" · ") + ". The room takes these from its type."}</p>}
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-floor">Floor</label>
              <Input id="new-floor" type="number" min="-5" max="200" step="1" value={form.floor} onChange={change("floor")} className="bg-white border-gray-200" />
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-status">Availability status</label>
              <select id="new-status" value={form.status} onChange={change("status")} className={SELECT}>
                <option value="AVAILABLE">Available</option>
                <option value="MAINTENANCE">Out of service</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-900 mb-1" htmlFor="new-housekeeping">Housekeeping</label>
              <select id="new-housekeeping" value={form.housekeeping} onChange={change("housekeeping")} className={SELECT}>
                <option value="CLEAN">Clean</option>
                <option value="CLEANING">Being cleaned</option>
                <option value="INSPECTED">Inspected</option>
              </select>
            </div>
          </div>
        </div>
        <div className="mt-6 flex gap-3">
          <Button type="submit" disabled={busy || types.length === 0} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Add room</Button>
          <Button type="button" variant="outline" onClick={() => navigate("/room-status")} className="cursor-pointer">Cancel</Button>
        </div>
      </form>
    </div>
  );
}
`;
edit("pages/AddNewRoom.tsx", (t) => {
  if (!t.includes("export default function AddNewRoom()")) throw new Error("AddNewRoom was not found");
  return ADD_ROOM_PAGE;
});

// The Front Desk calendar and Room Assignments are one view of the property's rooms and stays. Front Desk opens the booking a stay
// belongs to and takes a new one on an empty day; Room Assignments moves a stay that has not started to another free room.
const CALENDAR_PAGE = (name, assign) => {
  const open = assign ? "() => setPicked(stay.id)" : "() => navigate(\"/booking/\" + stay.bookingId)";
  return `import { MonthPicker, RoomTimeline } from "@stockly/ui";
import { useState } from "react";
import { useNavigate } from "../../compat/router";
import { Baby, Search, Users } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toneSurface } from "../lib/status-tone";
${assign ? "" : 'import DailyView from "../../daily/DailyView";\n'}import { ${assign ? "moveStay, useAccess, " : ""}Pending, useCalendar } from "../../data/frontdesk";

const TONES = { confirmed: "success", "checked-in": "info", "checked-out": "neutral", reserved: "warning" };
const dateOf = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const isoOf = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const shown = (iso) => dateOf(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default function ${name}() {
  const live = useCalendar();
  return (
    <Pending live={live} what="the calendar">
      <${name}View calendar={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function ${name}View({ calendar, reload }) {
  const navigate = useNavigate();
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [channel, setChannel] = useState("all");
  const [collapsed, setCollapsed] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
${assign ? "" : '  const [view, setView] = useState("month");\n'}${assign ? `  const [picked, setPicked] = useState("");
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [sure, setSure] = useState(false);
  const access = useAccess();
  const [notice, setNotice] = useState("");
` : ""}  if (!calendar) return null;

  const channels = [...new Set(calendar.stays.map((s) => s.channel))].sort();
  const stays = calendar.stays.filter((s) => channel === "all" || s.channel === channel);
  const wanted = search.trim().toLowerCase();
  // A search keeps a room by its own name, or by the name of a guest staying in it.
  const found = (room) => !wanted || room.name.toLowerCase().includes(wanted) || stays.some((s) => s.roomId === room.id && s.guest.toLowerCase().includes(wanted));
  const categories = calendar.types
    .filter((t) => type === "all" || t.name === type)
    .map((t) => ({ name: t.name, rooms: t.rooms.filter(found) }))
    .filter((t) => t.rooms.length > 0);
${assign ? `  const rooms = calendar.types.flatMap((t) => t.rooms);
  const stay = calendar.stays.find((s) => s.id === picked);
  const roomName = (id) => rooms.find((r) => r.id === id)?.name ?? "";
  const pick = (id) => {
    setPicked(id);
    setTarget("");
    setSure(false);
    setProblem("");
    setNotice("");
  };
  const move = async () => {
    setBusy(true);
    setProblem("");
    try {
      await moveStay(stay.id, target);
      setNotice(stay.guest + " moved to " + roomName(target) + ".");
      setPicked("");
      reload();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
      setSure(false);
    }
  };
` : ""}
  return (
    <div className="bg-surface-subtle min-h-full p-8">
${assign ? "" : `      <div role="tablist" aria-label="Calendar view" className="mb-6 flex gap-2 border-b border-gray-200">
        {[["month", "General view"], ["day", "Daily view"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className={"-mb-px cursor-pointer border-b-2 px-4 py-2 text-sm " + (view === key ? "border-teal-700 text-teal-800" : "border-transparent text-gray-500 hover:text-gray-700")}>{label}</button>
        ))}
      </div>
      {view === "day" ? <DailyView calendar={calendar} stays={stays} onOpen={(id) => navigate("/booking/" + id)} onNew={() => navigate("/add-new-booking")} /> : (
      <>
`}      <div className="mb-6">
        <MonthPicker
          year={year}
          month={month}
          onYear={(step) => setYear(year + step)}
          onMonth={(m, y) => (setMonth(m), setYear(y))}
          yearClassName="border-brand bg-teal-700 text-white hover:bg-teal-800"
          monthClassName="border-green-200 bg-green-50 text-brand"
          arrowClassName="text-brand"
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-4">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input aria-label="Search guests and rooms" placeholder="Search guests or rooms..." value={search} onChange={(e) => setSearch(e.target.value)} className="bg-white pl-9" />
        </div>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger aria-label="Room type" className="w-48 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Room Types</SelectItem>
            {calendar.types.map((t) => <SelectItem key={t.name} value={t.name}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger aria-label="Booking channel" className="w-48 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Channels</SelectItem>
            {channels.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
${assign ? `
      {notice && <div role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-brand">{notice}</div>}
      {!stay && <p className="mb-4 text-sm text-gray-600">Choose a stay to move it to another room.</p>}
      {stay && (
        <div className="mb-4 rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-sm text-gray-900">{stay.guest + ", " + roomName(stay.roomId) + ", " + shown(stay.from) + " to " + shown(stay.to)}</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            {stay.moveTo.length > 0 && access.moveRooms ? (
              <>
                <div>
                  <label className="mb-1 block text-sm text-gray-900" htmlFor="assign-room">Move to</label>
                  <select id="assign-room" value={target} onChange={(e) => (setTarget(e.target.value), setSure(false))} className="h-9 w-64 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
                    <option value="">Choose a room</option>
                    {stay.moveTo.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <Button disabled={busy || !target || sure} onClick={() => setSure(true)} className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800">Move</Button>
              </>
            ) : (
              <p className="text-sm text-gray-600">{!access.moveRooms ? "You do not have permission to move guests to another room." : stay.status === "checked-in" || stay.status === "checked-out" ? "This stay has already started, so it keeps its room." : "No other room is free in these dates."}</p>
            )}
            <Button variant="outline" onClick={() => navigate("/booking/" + stay.bookingId)} className="cursor-pointer">Open booking</Button>
            <Button variant="ghost" onClick={() => pick("")} className="cursor-pointer">Close</Button>
          </div>
          {sure && target && (
            <div role="alertdialog" aria-label="Confirm the room change" className="mt-3 rounded-md border border-amber-300 bg-amber-50 p-3">
              <p className="text-sm text-gray-900">{"Move " + stay.guest + " from " + roomName(stay.roomId) + " to " + roomName(target) + " for " + shown(stay.from) + " to " + shown(stay.to) + "?"}</p>
              <div className="mt-2 flex gap-2">
                <Button disabled={busy} onClick={move} className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800">Yes, move</Button>
                <Button variant="outline" disabled={busy} onClick={() => setSure(false)} className="cursor-pointer">No, keep the room</Button>
              </div>
            </div>
          )}
          {problem && <p role="alert" className="mt-3 text-sm text-pill-danger-fg">{problem}</p>}
        </div>
      )}
` : ""}
      {categories.length === 0 ? (
        <p className="rounded-lg border border-gray-200 bg-white p-8 text-center text-sm text-gray-600">{calendar.types.length ? "No rooms match." : "This property has no rooms yet."}</p>
      ) : (
        <RoomTimeline
          year={year}
          month={month}
          categories={categories}
          expanded={categories.map((c) => c.name).filter((n) => !collapsed.includes(n))}
          onToggle={(n) => setCollapsed(collapsed.includes(n) ? collapsed.filter((c) => c !== n) : [...collapsed, n])}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
          selectedDayClassName="bg-teal-800 text-white"
          hoverDayClassName="hover:bg-teal-700 hover:text-white"
${assign ? "" : `          canAdd={(date) => isoOf(date) >= isoOf(new Date())}
          onAdd={channel === "all" ? (roomId, date) => navigate("/add-new-booking?room=" + roomId + "&checkIn=" + isoOf(date)) : undefined}
`}          stays={stays.map((stay) => ({
            id: stay.id,
            roomId: stay.roomId,
            start: dateOf(stay.from),
            end: dateOf(stay.to),
            className: toneSurface(TONES[stay.status]),
            onClick: ${assign ? "() => pick(stay.id)" : open},
            children: (
              <>
                <div className="mb-1 truncate text-gray-900">{stay.guest}</div>
                <div className="flex items-center gap-3 text-gray-600">
                  <div className="flex items-center gap-1"><Users className="h-3 w-3" /><span>{stay.adults}</span></div>
                  <div className="flex items-center gap-1"><Baby className="h-3 w-3" /><span>{stay.children}</span></div>
                </div>
              </>
            ),
          }))}
        />
      )}
${assign ? "" : `      </>
      )}
`}    </div>
  );
}
`;
};
for (const [name, assign] of [["FrontDesk", false], ["RoomAssignments", true]]) {
  edit(`pages/${name}.tsx`, (t) => {
    if (!t.includes(`export default function ${name}()`)) throw new Error(`${name} was not found`);
    return CALENDAR_PAGE(name, assign);
  });
}

// Payments are the property's booking payments. The prototype's invoice tab and its add forms are left out: nothing raises booking
// invoices, and money is recorded on the booking it is for.
const PAYMENTS_PAGE = String.raw`import { useState } from "react";
import { useNavigate } from "../../compat/router";
import { Search } from "lucide-react";
import { Input } from "../components/ui/input";
import { Pagination } from "../components/Pagination";
import { toneClass } from "../lib/status-tone";
import { PILL } from "@stockly/ui";
import { Pending, usePayments } from "../../data/frontdesk";

const TONE = { Received: "success", "Not paid yet": "warning", "Awaiting confirmation": "warning", Failed: "danger" };
const SELECT = "h-9 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";
const HEAD = "px-4 py-3 text-left text-sm text-gray-600";
const CELL = "px-4 py-3 text-sm text-gray-900";

export default function PaymentsInvoices() {
  const live = usePayments();
  return (
    <Pending live={live} what="payments">
      <PaymentsView payments={live.data} />
    </Pending>
  );
}

function PaymentsView({ payments }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [method, setMethod] = useState("all");
  const [page, setPage] = useState(1);
  const wanted = search.trim().toLowerCase();
  const found = payments.filter((p) => (status === "all" || p.status === status) && (method === "all" || p.method === method) && (!wanted || [p.guest, p.number, p.bookingNumber].some((v) => v.toLowerCase().includes(wanted))));
  const pages = Math.max(1, Math.ceil(found.length / 10));
  const current = Math.min(page, pages);
  const choices = (field) => [...new Set(payments.map((p) => p[field]))].sort();
  const count = (state) => payments.filter((p) => p.status === state).length;
  const tiles = [["Received", count("Received")], ["Awaiting confirmation", count("Awaiting confirmation")], ["Open payment links", count("Not paid yet")]];
  const filter = (set) => (e) => (set(e.target.value), setPage(1));

  return (
    <div className="bg-surface-subtle min-h-full p-8">
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-line bg-white p-4">
            <p className="text-sm text-gray-600">{label}</p>
            <p className="text-2xl text-gray-900">{value}</p>
          </div>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input aria-label="Search payments" placeholder="Search guest or number..." value={search} onChange={filter(setSearch)} className="bg-white pl-9" />
        </div>
        <select aria-label="Status" value={status} onChange={filter(setStatus)} className={SELECT}>
          <option value="all">All statuses</option>
          {choices("status").map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        <select aria-label="Method" value={method} onChange={filter(setMethod)} className={SELECT}>
          <option value="all">All methods</option>
          {choices("method").map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full">
          <thead>
            <tr className="border-b">
              {["Payment", "Booking", "Guest", "Date", "Amount", "Method", "Status"].map((h) => <th key={h} className={HEAD}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {found.slice((current - 1) * 10, current * 10).map((p) => (
              <tr key={p.id} className="border-b">
                <td className={CELL}>{p.number}</td>
                <td className={CELL}><button onClick={() => navigate("/booking/" + p.bookingId)} className="cursor-pointer text-brand underline">{p.bookingNumber}</button></td>
                <td className={CELL}>{p.guest}</td>
                <td className={CELL}>{p.date}</td>
                <td className={CELL}>{p.amount}</td>
                <td className={CELL}>{p.method}</td>
                <td className={CELL}><span className={PILL + " " + toneClass(TONE[p.status] || "neutral")}>{p.status}</span></td>
              </tr>
            ))}
            {found.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-gray-500">{payments.length ? "No payment matches." : "No payment has been taken yet."}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-4"><Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={10} /></div>
    </div>
  );
}
`;
edit("pages/PaymentsInvoices.tsx", (t) => {
  if (!t.includes("export default function PaymentsInvoices()")) throw new Error("PaymentsInvoices was not found");
  return PAYMENTS_PAGE;
});
edit("AppLayout.tsx", (t) => swap(t, `actions: (
            <>
              <AddPaymentModal />
              <AddInvoiceModal />
            </>
          ),`, "actions: null,"));

// Add Task makes a ticket of type TASK for the property. The prototype's room, assignee and attachment are left out: nothing keeps them yet.
const TASK_MODAL = String.raw`import { X } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { createTask, useProperty } from "../../data/frontdesk";

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const FIELD = "h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";

export default function CreateTaskModal({ isOpen, onClose }: CreateTaskModalProps) {
  const { current } = useProperty();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState("medium");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!isOpen) return null;
  const save = async () => {
    if (!title.trim()) return setProblem("Give the task a title.");
    setBusy(true);
    setProblem("");
    try {
      await createTask({ property: current ? current.id : undefined, title, description, priority, due });
      setTitle("");
      setDescription("");
      setDue("");
      onClose();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40" onClick={onClose} />
      <div role="dialog" aria-label="Create Task" className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-gray-900">Create Task</h2>
          <button onClick={onClose} aria-label="Close" className="cursor-pointer rounded p-1 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm text-gray-900" htmlFor="task-title">Title</label>
            <input id="task-title" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-900" htmlFor="task-description">Description</label>
            <textarea id="task-description" maxLength={500} value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[80px] w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm text-gray-900" htmlFor="task-due">Due date</label>
              <input id="task-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className={FIELD} />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-900" htmlFor="task-priority">Priority</label>
              <select id="task-priority" value={priority} onChange={(e) => setPriority(e.target.value)} className={FIELD}>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>
          {problem && <p role="alert" className="text-sm text-pill-danger-fg">{problem}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={onClose} className="cursor-pointer">Cancel</Button>
          <Button disabled={busy} onClick={save} className="cursor-pointer bg-teal-700 text-white hover:bg-teal-800">Create task</Button>
        </div>
      </div>
    </>
  );
}
`;
edit("components/CreateTaskModal.tsx", () => TASK_MODAL);

// The dashboard's cards, charts, reviews, channels and schedule come from the property's own figures.
edit("lib/status-tone.ts", (t) => swap(t, '  Cancelled: "danger",\n};', '  Cancelled: "danger",\n  "Awaiting confirmation": "warning",\n  "Due in": "success",\n  "Check in": "info",\n  "Due out": "info",\n  "Checked out": "neutral",\n};'));
edit("components/Cards.tsx", (t) => {
  t = swap(t, "export default function Cards() {", "export default function Cards({ cards, onOpen }) {");
  let i = 0;
  t = t.replace(/value: "[^"]*",\s*title: "[^"]*",\s*metric: "[^"]*",\s*change: "[^"]*",\s*trend: "(?:up|down)",/g, () => `value: cards[${i}].value, title: cards[${i}].title, note: cards[${i++}].note,`);
  if (i !== 5) throw new Error("the dashboard cards were not found");
  const a = t.indexOf('<div className="content-stretch flex gap-2 md:gap-3 items-start relative shrink-0 w-full mt-auto">');
  const b = t.indexOf("{card.change}</p>", a);
  if (a < 0 || b < 0) throw new Error("the card trend was not found");
  const end = t.indexOf("</div>", b) + "</div>".length;
  t = t.slice(0, a) + `<p className="mt-auto leading-[1.5] text-ink-muted text-xs md:text-sm">{card.note}</p>` + t.slice(end);
  // A card opens the list behind it (the dashboard passes onOpen): it can be reached by keyboard as well as by mouse.
  return swap(t, `<div className="content-stretch flex flex-col gap-2 md:gap-3 items-start relative shrink-0 w-full sm:w-[calc(50%-1rem)] lg:w-[210px] xl:w-[210px] self-stretch">`, `<div
                role={onOpen ? "button" : undefined}
                tabIndex={onOpen ? 0 : undefined}
                aria-label={onOpen ? card.title + ": show the list" : undefined}
                onClick={onOpen ? () => onOpen(index) : undefined}
                onKeyDown={onOpen ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(index)) : undefined}
                className={"content-stretch flex flex-col gap-2 md:gap-3 items-start relative shrink-0 w-full sm:w-[calc(50%-1rem)] lg:w-[210px] xl:w-[210px] self-stretch" + (onOpen ? " cursor-pointer rounded-lg hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700" : "")}
              >`);
});
edit("components/ScheduleCard.tsx", (t) => {
  t = swap(t, "export default function ScheduleCard({\n  bookings = [],\n}: ScheduleCardProps) {", "export default function ScheduleCard({\n  bookings = [],\n  tasks = [],\n}: ScheduleCardProps) {");
  t = swap(t, "  bookings?: Booking[];\n", "  bookings?: Booking[];\n  tasks?: Task[];\n");
  t = swap(t, "useState(27);", "useState(new Date().getDate());");
  t = swap(t, "    new Date(2025, 0, 27),\n  );", "    new Date(),\n  );");
  t = swap(t, "    new Date(2025, 0, 1),\n  ); // January 2025", "    new Date(new Date().getFullYear(), new Date().getMonth(), 1),\n  );");
  t = swap(t, "      24 + weekOffset,", "      (currentMonth.getMonth() === new Date().getMonth() && currentMonth.getFullYear() === new Date().getFullYear() ? new Date().getDate() - 2 : 1) + weekOffset,");
  t = t.replace(/const allTasks: Task\[\] = \[[\s\S]*?\n  \];\n/, "const allTasks: Task[] = tasks;\n");
  if (!t.includes("const allTasks: Task[] = tasks;")) throw new Error("the sample tasks were not found");
  t = t.replace(/    const isOnSelectedDate = task\.date\.getDate\(\)[\s\S]*?selectedFullDate\.getFullYear\(\);\n/, "");
  t = swap(t, "return isOnSelectedDate && matchesSearch", "return matchesSearch");
  t = swap(t, `const bookingStatuses = ["Confirmed", "Reserved", "Checked in", "Checked-out", "Under Maintenance", "Cancelled"];`, `const bookingStatuses = ["Awaiting confirmation", "Confirmed", "Due in", "Check in", "Due out", "Checked out", "Cancelled"];`);
  t = swap(t, `const taskStatuses = ["pending", "completed"];`, `const taskStatuses = [...new Set(allTasks.map((task) => task.status))];`);
  t = swap(t, `<span className={pillClass(task.status === "completed" ? "success" : "neutral")}>\n                    {task.status === "completed" ? "Completed" : "Pending"}`, `<span className={pillClass("neutral")}>\n                    {task.status.charAt(0).toUpperCase() + task.status.slice(1)}`);
  t = swap(t, "No tasks scheduled for this day", "No open tasks");
  t = swap(t, '  date: Date;\n  priority: "high" | "medium" | "low";\n  status: "pending" | "completed";', '  date: Date | null;\n  priority: "high" | "medium" | "low";\n  status: string;');
  return t;
});
edit("pages/Dashboard.tsx", (t) => {
  const head = "export default function Dashboard() {";
  if (!t.includes(head)) throw new Error("Dashboard was not found");
  for (const name of ["roomAvailabilityData", "bookingsData", "housekeepingData", "revenueData", "bookingChannelsData", "guestReviews", "bookingsList"]) {
    const block = new RegExp(`  const ${name}(?:: [\\w\\[\\]]+)? = \\[[\\s\\S]*?\\n  \\];\\n`);
    if (!block.test(t)) throw new Error(`the sample ${name} was not found`);
    t = t.replace(block, "");
  }
  t = t.replace(head, `export default function Dashboard() {
  const live = useDashboard();
  return (
    <Pending live={live} what="the dashboard">
      <DashboardView dash={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

const dayLabel = (iso) => iso.slice(8, 10) + "." + iso.slice(5, 7) + "." + iso.slice(2, 4);
const nightsBetween = (from, to) => Math.max(1, Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86400000));
const localDate = (iso) => new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const AVATARS = ["#FFB800", "#60D5EC", "#FF9F40"];
const CHANNEL_LOOK = { ota: ["#4169E1", Globe], walkin: ["#60D5EC", Users], website: ["#4ADE80", Monitor] };
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** The left axis marks five steps up to the largest month, rounded up to a round figure. */
const niceTicks = (values) => {
  const top = Math.max(...values, 0);
  const unit = Math.pow(10, Math.max(0, String(Math.ceil(top)).length - 1));
  const max = Math.max(unit, Math.ceil(top / unit) * unit);
  return [0, 1, 2, 3, 4, 5].map((i) => (max / 5) * i);
};

function DashboardView({ dash, reload }) {
  const [openCard, setOpenCard] = useState(null);
  const bookingRows = useBookings().data;
  // A task added from anywhere in the app is read again here.
  useEffect(() => {
    window.addEventListener(TASKS_CHANGED, reload);
    return () => window.removeEventListener(TASKS_CHANGED, reload);
  }, [reload]);
  const { rooms, bookings, money, tasks, reviews } = dash;
  const roomAvailabilityData = [
    { id: "room-available", name: "Total rooms available", value: rooms.available, color: "#FF9F40" },
    { id: "room-booked", name: "Booked", value: rooms.occupied, color: "#C939D6" },
    { id: "room-maintenance", name: "Under maintenance", value: rooms.outOfService, color: "#4ADE80" },
  ];
  const bookingsData = [
    { id: "booking-new", name: "New", value: bookings.awaiting, color: "#2196F3" },
    { id: "booking-confirmed", name: "Confirmed", value: bookings.confirmed, color: "#4FC3F7" },
    { id: "booking-checkin", name: "Check In", value: bookings.inHouse, color: "#FF9F40" },
    { id: "booking-checkout", name: "Check Out", value: bookings.departedLastWeek, color: "#4ADE80" },
  ];
  const cleanedPct = rooms.clean + rooms.pending === 0 ? 0 : Math.round((rooms.clean * 100) / (rooms.clean + rooms.pending));
  const housekeepingData = [
    { id: "housekeeping-cleaned", name: "Cleaned", value: cleanedPct, color: "#4ADE80" },
    { id: "housekeeping-pending", name: "Pending", value: rooms.clean + rooms.pending === 0 ? 0 : 100 - cleanedPct, color: "#7C3AED" },
  ];
  const revenueData = money.months.map((value, i) => ({ id: "rev-" + MONTH_NAMES[i], month: MONTH_NAMES[i], value }));
  const channelTotal = dash.channels.reduce((sum, c) => sum + c.value, 0);
  const bookingChannelsData = dash.channels.map((c) => {
    const [color, Icon] = CHANNEL_LOOK[c.key];
    return { id: "channel-" + c.key, name: c.name, value: c.value, color, icon: <Icon style={{ color }} /> };
  });
  const guestReviews = reviews.recent.map((r, i) => ({ name: r.guest, initial: r.guest.charAt(0).toUpperCase(), review: r.text, avatar: AVATARS[i % AVATARS.length] }));
  const bookingsList = bookingRows
    .filter((b) => b.status !== "Cancelled")
    .map((b) => ({
      name: b.name,
      dates: dayLabel(b.checkIn) + " - " + dayLabel(b.checkOut) + " (" + nightsBetween(b.checkIn, b.checkOut) + " NIGHTS)",
      room: b.room + (b.roomNumber && b.roomNumber !== "-" ? " (" + b.roomNumber + ")" : ""),
      via: b.source,
      status: b.status,
      startDate: localDate(b.checkIn),
      endDate: localDate(b.checkOut),
    }));
  const taskCards = tasks.items.map((x) => ({ title: x.title, description: x.due ? "Due " + dayLabel(x.due) : "No due date", date: x.due ? localDate(x.due) : null, priority: x.priority, status: x.status }));
  const cards = [
    { value: String(bookings.arrivalsToday), title: "Arrivals Today", note: bookings.inHouse + " in the house" },
    { value: String(rooms.available), title: "Available Rooms", note: "of " + rooms.total + " rooms" },
    { value: String(rooms.occupied), title: "Occupied Rooms", note: rooms.outOfService + " out of service" },
    { value: String(tasks.open), title: "Pending Tasks", note: "open tasks" },
    { value: money.today, title: "Revenue Today", note: "payments received" },
  ];`);
  t = `import { useEffect, useState } from "react";\nimport { Pending, TASKS_CHANGED, useBookings, useDashboard } from "../../data/frontdesk";\n` + t;
  t = swap(t, "<Cards />", `<Cards cards={cards} onOpen={setOpenCard} />\n      {openCard !== null && <CardModal card={openCard} dash={dash} onClose={() => setOpenCard(null)} />}`);
  t = `import { CardModal } from "../../dashboardExtras";\n` + t;
  const centre = /(text-4xl font-semibold text-gray-900">\s*)80(\s*<\/div>)/;
  if (!centre.test(t)) throw new Error("the donut centres were not found");
  t = t.replace(centre, "$1{rooms.total - rooms.outOfService}$2").replace(centre, "$1{bookingsData.reduce((sum, x) => sum + x.value, 0)}$2");
  t = swap(t, "85%", "{cleanedPct}%");
  t = swap(t, '{" "}', '{" "}'); // keeps the next swaps unambiguous
  t = swap(t, 'Last Year{" "}', 'This year{" "}');
  t = swap(t, "$96,000.00", "{money.owing}");
  t = swap(t, "$24,000.00", "{money.owingPast}");
  t = swap(t, "Overdue Invoices", "Owing from past stays");
  t = t.replace(/\s*<span className="text-xs text-red-600 bg-red-50 px-2 py-0\.5 rounded">\s*-\d%\s*<\/span>/g, "");
  t = swap(t, "ticks={[0, 20, 40, 60, 80, 100]}", "ticks={niceTicks(money.months)}");
  t = swap(t, '<span className="text-3xl">3.6/5</span>', '<span className="text-3xl">{reviews.average == null ? "-" : reviews.average + "/5"}</span>');
  t = swap(t, "(Overall 4.5)", '({reviews.count} {reviews.count === 1 ? "review" : "reviews"})');
  t = swap(t, "{guestReviews.map(", '{guestReviews.length === 0 && <p className="text-sm text-gray-500">No reviews yet.</p>}\n                    {guestReviews.map(');
  t = swap(t, 'Last Week{" "}', 'Last 30 days{" "}');
  t = swap(t, '<div className="text-4xl">30</div>', '<div className="text-4xl">{channelTotal}</div>');
  t = swap(t, "<ScheduleCard bookings={bookingsList} />", "<ScheduleCard bookings={bookingsList} tasks={taskCards} />");
  return t;
});

// Revenue Overview and Reports read the property's report (project-x workflows/statistics, hotel/{id}/report). The screens are written by hand in
// src/reports; the prototype's pages are only handed to them. Housekeeping and Inventory reports have no data yet, so they are not offered.
edit("pages/RevenueOverview.tsx", (t) => {
  if (!t.includes("export default function RevenueOverview()")) throw new Error("RevenueOverview was not found");
  return `export { default } from "../../reports/RevenueOverview";\n`;
});
edit("pages/Reports.tsx", (t) => {
  if (!t.includes("export default function Reports()")) throw new Error("Reports was not found");
  return `import { useOutletContext } from "../../compat/router";
import ReportsView from "../../reports/Reports";

export default function Reports() {
  const { selectedReport } = useOutletContext();
  return <ReportsView report={selectedReport} />;
}
`;
});
// The report menu keeps all five reports: Housekeeping and Inventory are written by hand in src/reports.
edit("AppLayout.tsx", (t) => swap(t, "useState('Select report')", "useState('Financial Report')"));

// Loyalty Programs is the hotel's one programme (project-x workflows/hospitality/loyalty), written by hand in src/loyalty: the prototype's list of
// programs, its details page and its Add New Program form all show or change that one programme.
edit("pages/LoyaltyPrograms.tsx", (t) => {
  if (!t.includes("export default function LoyaltyPrograms()")) throw new Error("LoyaltyPrograms was not found");
  return `export { default } from "../../loyalty/Program";\n`;
});
edit("pages/LoyaltyProgramDetails.tsx", (t) => {
  if (!t.includes("export default function LoyaltyProgramDetails()")) throw new Error("LoyaltyProgramDetails was not found");
  return `export { default } from "../../loyalty/Program";\n`;
});
edit("pages/AddNewProgram.tsx", (t) => {
  if (!t.includes("export default function AddNewProgram()")) throw new Error("AddNewProgram was not found");
  return `export { default } from "../../loyalty/ProgramForm";\n`;
});

// The programme page carries its own Edit button (administrators only), so the header's "Add New Program" goes: there is only the one programme.
edit("AppLayout.tsx", (t) => {
  const button = /(subtitle: "Manage your hotel's loyalty programs and rewards with ease",\s*)actions: \(\s*<Button[\s\S]*?Add New Program\s*<\/Button>\s*\),/;
  if (!button.test(t)) throw new Error("the Add New Program button was not found");
  return t.replace(button, `subtitle: "Points guests earn for their stays, the tiers they reach and the rewards they spend",\n          actions: null,`);
});

// Attendance reads the HR attendance records (project-x workflows/hospitality/attendance), a screen written by hand in src/staff. The prototype's
// details pop-up, whose labels do not match its fields, is replaced by one that shows the record.
edit("pages/Attendance.tsx", (t) => {
  if (!t.includes("export default function Attendance()")) throw new Error("Attendance was not found");
  return `export { default } from "../../staff/Attendance";\n`;
});

// Staff lists the people with what HR holds on them (project-x workflows/hospitality/directory), a screen written by hand in src/staff. Adding a person
// and who may sign in are the Users tab's work (Organisation Settings), which the screen points to, and the prototype's attendance tab is the Attendance screen.
edit("pages/Staff.tsx", (t) => {
  if (!t.includes("export default function Staff()")) throw new Error("Staff was not found");
  return `export { default } from "../../staff/Staff";\n`;
});

// Housekeeping is every room's cleaning state with what is due in or out today (the rooms and bookings already read), a screen written by hand in
// src/housekeeping. The prototype's priority and note columns have no place in project-x yet, so they are not drawn.
edit("pages/Housekeeping.tsx", (t) => {
  if (!t.includes("export default function Housekeeping()")) throw new Error("Housekeeping was not found");
  return `export { default } from "../../housekeeping/Housekeeping";\n`;
});

// Tasks & Maintenance: tasks are tickets of type TASK that point at the property, maintenance is the property's work orders; a screen written by hand in
// src/tasks. The prototype's date-range blocking, attachments and closing notes have no place in project-x, so they are not drawn.
edit("pages/TasksMaintenance.tsx", (t) => {
  if (!t.includes("export default function TasksMaintenance()")) throw new Error("TasksMaintenance was not found");
  return `export { default } from "../../tasks/TasksMaintenance";\n`;
});

// Shift Scheduling is the month's roster (project-x workflows/hospitality/shifts, the hotel_shifts table), a screen written by hand in src/shifts. The
// prototype's Add Shift button lives in the layout's header, which is not drawn for this page, so the screen has its own.
edit("pages/ShiftScheduling.tsx", (t) => {
  if (!t.includes("export default function ShiftScheduling()")) throw new Error("ShiftScheduling was not found");
  return `export { default } from "../../shifts/ShiftScheduling";\n`;
});

// Account Settings is the signed-in person's own details and password (src/settings), not the prototype's sample "Sophia Williams". The prototype's
// Notification tab and Delete Account have nothing behind them and are left out.
edit("pages/AccountSettings.tsx", (t) => {
  if (!t.includes("export default function AccountSettings()")) throw new Error("AccountSettings was not found");
  return `export { default } from "../../settings/AccountSettings";\n`;
});

// Organisation Settings opens on the hotel's own details (src/settings), tab by tab as each is connected; the prototype's sample tabs are not shown.
edit("pages/OrganisationSettings.tsx", (t) => {
  if (!t.includes("export default function OrganisationSettings()")) throw new Error("OrganisationSettings was not found");
  return `export { default } from "../../settings/OrganisationSettings";\n`;
});

console.log("packages:", [...new Set([...files].flatMap((f) => [...readFileSync(f, "utf8").matchAll(/from\s+["']((?:@[\w-]+\/)?[\w.-]+)(?:@[\d.]+)?["']/g)].map((m) => m[1])))].sort().join(" "));
void readdirSync;

// Add New Booking: the header keeps only Cancel. Book Room and Clear form sit beside the form, so Save is not mistaken for a second confirm button.
edit("AppLayout.tsx", (t) => swap(t, "          actions: (\n            <>\n              <Button \n                variant=\"outline\"\n                className=\"cursor-pointer h-9\"\n                onClick={() => {\n                  // Reset logic will be handled in the AddNewBooking component\n                  window.dispatchEvent(new CustomEvent('reset-booking-form'));\n                }}\n              >\n                Reset\n              </Button>\n              <Button \n                variant=\"outline\"\n                className=\"cursor-pointer h-9 border-brand text-brand hover:bg-brand/10\"\n                onClick={() => navigate(-1)}\n              >\n                Cancel\n              </Button>\n              <Button \n                className=\"bg-teal-700 hover:bg-teal-800 text-white cursor-pointer h-9\"\n                onClick={() => {\n                  // Save logic will be handled in the AddNewBooking component\n                  window.dispatchEvent(new CustomEvent('save-booking-form'));\n                }}\n              >\n                Save\n              </Button>\n            </>\n          ),", "          // One way to make the booking (Book Room, beside the form) and one to leave; clearing the form is beside Book Room.\n          actions: (\n            <Button\n              variant=\"outline\"\n              className=\"cursor-pointer h-9 border-brand text-brand hover:bg-brand/10\"\n              onClick={() => navigate(-1)}\n            >\n              Cancel\n            </Button>\n          ),"));

// The dashboard header's Select Date and Export buttons did nothing; they become a date and an Export of that day's report.
edit("AppLayout.tsx", (t) => swap(swap(t, "              <Button variant=\"outline\" className=\"cursor-pointer h-9\">\n                <Calendar className=\"w-4 h-4 mr-2\" />\n                Select Date\n              </Button>\n              <Button variant=\"outline\" className=\"cursor-pointer h-9\">\n                <Download className=\"w-4 h-4 mr-2\" />\n                Export\n              </Button>\n", "              <ExportControls />\n"), "import { Button } from", `import { ExportControls } from "../dashboardExtras";\nimport { Button } from`));

// Add New Room is offered only to those who may add rooms; the server still decides.
edit("AppLayout.tsx", (t) => {
  t = swap(t, "import { useIdentity } from \"../compat/identity\";", "import { useIdentity } from \"../compat/identity\";\nimport { useAccess } from \"../data/frontdesk\";");
  t = swap(t, "  const who = useIdentity();\n", "  const who = useIdentity();\n  const access = useAccess();\n");
  t = swap(t, "actions: hidden(\"/add-new-room\") ? null : (", "actions: hidden(\"/add-new-room\") || !access.addRooms ? null : (");
  return t;
});

// The dashboard greets by the time of day instead of naming the prototype.
edit("AppLayout.tsx", (t) => {
  t = t.split("title: \"ESP Hotel Dashboard\",\n          subtitle: `Welcome ${who.firstName}! 👋`,").join("title: `${greeting()}, ${who.firstName}`,\n          subtitle: \"Here is how the hotel is doing today.\",");
  return swap(t, "export default function AppLayout() {", "/** What to say on arriving: by the hour of the day on the desk's own clock. */\nconst greeting = (hour = new Date().getHours()) => (hour < 12 ? \"Good Morning\" : hour < 17 ? \"Good Afternoon\" : \"Good Evening\");\n\nexport default function AppLayout() {");
});

// The product is written FrontDesk.
edit("components/Sidebar.tsx", (t) => t.replace(/>Frontdesk</g, ">FrontDesk<"));

// Guest Directory: every guest with name, phone and email and nothing about bookings, beside Staff (a screen written by hand in src/staff).
edit("components/Sidebar.tsx", (t) => {
  t = swap(t, "  UserCog,\n", "  UserCog,\n  BookUser,\n");
  return swap(t, "        {\n          icon: <Clock className=\"w-4 h-4\" />,\n          label: \"Attendance\",", "        {\n          icon: <BookUser className=\"w-4 h-4\" />,\n          label: \"Guest Directory\",\n          path: \"/guest-directory\",\n        },\n        {\n          icon: <Clock className=\"w-4 h-4\" />,\n          label: \"Attendance\",");
});
edit("AppLayout.tsx", (t) => {
  t = swap(t, "    \"/staff\": \"Staff\",\n", "    \"/staff\": \"Staff\",\n    \"/guest-directory\": \"Guest Directory\",\n");
  return swap(t, "      case \"/attendance\":", "      case \"/guest-directory\":\n        return {\n          title: \"Guest Directory\",\n          subtitle: \"Everyone who has stayed, with their phone and email\",\n          actions: null,\n        };\n      case \"/attendance\":");
});
