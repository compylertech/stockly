// Hospitality sample workspace. Data matches the reference build.
import { DAY, isoDay, type OrgConfig, type WorkspaceState } from "../lib/domain";
import { item, line, reusableItem, startTemplate, user, type ItemRow } from "./builder";
import { generateHistory } from "./history";

export function buildHospitality(id: string, name: string, short: string): WorkspaceState {
  const cfg: OrgConfig = {
    id,
    name,
    short,
    template: "hospitality",
    industry: "Hospitality",
    tagline: "From the bar store to the Solarium, the laundry room to Mira 1.",
    currency: "GHS",
    timezone: "Africa/Accra",
    locale: "en-GB",
    labels: {
      consumables: "Stock",
      department: "Department",
      departments: "Departments",
      location: "Store",
      locations: "Stores",
      space: "Room",
      spaces: "Rooms",
      checklist: "Inspection",
      checklists: "Inspections",
      checklistsNav: "Rooms & inspections",
      reusable: "Linen",
      reusableNav: "Laundry & linen",
      assetsNav: "Equipment",
      recipesNav: "Recipes & kits",
    },
    modules: { reusables: true, checklists: true, assets: true, recipes: true },
    departments: ["Restaurant & Bar", "Kitchen", "Laundry", "Reception", "Housekeeping"],
    locations: [
      { id: "l1", name: "Main Store" },
      { id: "l2", name: "Kitchen Store" },
      { id: "l3", name: "Bar Store" },
      { id: "l4", name: "Laundry Store" },
      { id: "l5", name: "Reception Desk" },
      { id: "l6", name: "Solarium" },
    ],
    units: ["kg", "g", "L", "ml", "bottle", "pcs", "pack", "roll", "crate"],
    roles: [
      { key: "mgmt", label: "General Manager", lead: true, perms: ["approval.decide", "issue.report", "issue.manage", "catalogue.manage", "space.manage"] },
      {
        key: "sup",
        label: "Department Supervisor",
        lead: true,
        perms: [
          "stock.receive",
          "stock.use",
          "stock.transfer",
          "stock.return",
          "stock.all_depts",
          "catalogue.manage",
          "count.submit",
          "approval.decide",
          "reusable.move",
          "reusable.receive",
          "checklist.submit",
          "issue.report",
          "issue.manage",
          "asset.manage",
          "space.manage",
          "room.supply",
        ],
      },
      {
        key: "store",
        label: "Stores / Receiving",
        perms: ["stock.receive", "stock.transfer", "stock.return", "stock.all_depts", "catalogue.manage", "count.submit", "reusable.receive"],
      },
      { key: "staff", label: "Kitchen / Bar staff", perms: ["stock.use", "count.submit", "issue.report"] },
      { key: "laundry", label: "Laundry staff", perms: ["stock.use", "count.submit", "reusable.move", "issue.report"] },
      { key: "hk", label: "Housekeeping", perms: ["checklist.submit", "reusable.move", "issue.report", "room.supply"] },
      { key: "rec", label: "Reception", perms: ["stock.use", "count.submit", "issue.report", "checklist.view"] },
      { key: "maint", label: "Maintenance", perms: ["asset.manage", "issue.manage", "issue.report"] },
      {
        key: "admin",
        label: "System administrator",
        lead: true,
        perms: ["settings.manage", "space.manage", "catalogue.manage", "asset.manage", "reusable.receive", "issue.report"],
      },
    ],
    moveTypes: [
      { key: "receive", label: "Receive", perm: "stock.receive", to: true },
      { key: "issue", label: "Issue / use", perm: "stock.use", from: true },
      { key: "sale", label: "Sale", perm: "stock.use", from: true },
      { key: "waste", label: "Waste / breakage", perm: "stock.use", from: true, approval: "always", reason: true },
      { key: "transfer", label: "Transfer", perm: "stock.transfer", from: true, to: true },
      { key: "ret", label: "Return to supplier", perm: "stock.return", from: true },
    ],
    reusableStates: [
      { key: "Clean store", color: "#0F6E6E", home: true },
      { key: "In rooms", color: "#2F6FB0", issued: true },
      { key: "Dirty", color: "#D9A23B" },
      { key: "Washing", color: "#7CC4C0" },
      { key: "Damaged / repair", color: "#D92D20" },
      { key: "Lost (written off)", color: "#98A2B3", writeOff: true },
    ],
    reusableQuick: [
      { from: "Dirty", to: "Washing", label: "Wash all dirty" },
      { from: "Washing", to: "Clean store", label: "Return washed" },
    ],
    checklistTypes: ["Pre-check-in", "Post-checkout", "Routine"],
    checklistTemplates: [
      {
        key: "guest-room",
        name: "Standard guest room",
        lines: [
          ["Bedroom TV", 1],
          ["TV remote", 1],
          ["TV guard", 1],
          ["AC unit", 1],
          ["AC remote", 1],
          ["Fridge", 1],
          ["Iron", 1],
          ["Bedside lamp", 2],
          ["Chair", 2],
          ["Amenity kit", 1],
        ].map(line),
      },
      {
        key: "solarium",
        name: "Solarium",
        lines: [
          ["Lounge chair", 8],
          ["Side table", 4],
          ["Ceiling fan", 2],
          ["Bluetooth speaker", 1],
        ].map(line),
      },
    ],
    spaces: [
      { id: "r1", name: "Mira 1", kind: "Guest room", template: "guest-room" },
      { id: "r2", name: "Mira 2", kind: "Guest room", template: "guest-room" },
      { id: "r3", name: "Mira 3", kind: "Guest room", template: "guest-room" },
      { id: "r5", name: "Mira 4", kind: "Guest room", template: "guest-room" },
      { id: "r4", name: "Solarium", kind: "Solarium", template: "solarium" },
    ],
    issueAreas: ["Laundry", "Reception", "Kitchen", "Restaurant & Bar"],
    assetPlaces: ["Laundry", "Main Store", "Reception"],
    assetCategories: ["Television", "Air conditioner", "Refrigerator", "Laundry machine", "Small appliance", "Fan", "Furniture"],
    spaceKinds: ["Guest room", "Suite", "Solarium", "Public area"],
  };
  const users = (
    [
      ["u1", "Ama Mensah", "mgmt", "All departments"],
      ["u2", "Efua Sarpong", "sup", "All departments"],
      ["u3", "Kofi Asante", "store", "Stores"],
      ["u4", "Esi Owusu", "staff", "Kitchen"],
      ["u5", "Yaw Boateng", "staff", "Restaurant & Bar"],
      ["u6", "Akua Darko", "laundry", "Laundry"],
      ["u7", "Abena Ofori", "hk", "Housekeeping"],
      ["u8", "Kwame Adjei", "rec", "Reception"],
      ["u9", "Kojo Nkrumah", "maint", "Maintenance"],
      ["u10", "Dela Kumah", "admin", "IT"],
      ["u11", "Nana Yeboah", "staff", "Kitchen"],
      ["u12", "Mawuli Tetteh", "staff", "Restaurant & Bar"],
      ["u13", "Adjoa Mensah", "hk", "Housekeeping"],
    ] as [string, string, string, string][]
  ).map(user);
  const items = (
    [
      ["i1", "KIT-RICE", "Rice (long grain)", "Kitchen", "kg", 10, 0, "l2", 22],
      ["i2", "KIT-OIL", "Cooking oil", "Kitchen", "L", 3, 0, "l2", 45],
      ["i3", "KIT-TOM", "Tomatoes", "Kitchen", "kg", 5, 0, "l2", 18],
      ["i4", "BAR-CLB", "Club Beer 330 ml", "Restaurant & Bar", "bottle", 24, 1, "l3", 14],
      ["i5", "BAR-TON", "Tonic water 330 ml", "Restaurant & Bar", "bottle", 12, 1, "l3", 9],
      ["i6", "LAU-DET", "Laundry detergent", "Laundry", "L", 5, 0, "l4", 38],
      ["i7", "LAU-BLE", "Chlorine bleach", "Laundry", "L", 2, 0, "l4", 25],
      ["i8", "REC-KEY", "Key cards", "Reception", "pcs", 20, 0, "l5", 6],
      ["i9", "REC-ROL", "Receipt rolls", "Reception", "roll", 5, 0, "l5", 12],
      ["i10", "AM-SOAP", "Guest soap 30 g", "Housekeeping", "pcs", 50, 0, "l1", 3],
      ["i11", "AM-SHAM", "Shampoo 30 ml", "Housekeeping", "pcs", 50, 1, "l1", 4],
      ["i12", "AM-DENT", "Dental kit", "Housekeeping", "pcs", 30, 0, "l1", 5],
      ["i13", "AM-KIT", "Room amenity kit", "Housekeeping", "kit", 10, 0, "l1", 0],
    ] as ItemRow[]
  ).map(item);
  const ritems = (
    [
      ["L1", "Bath towel", "Large"],
      ["L6", "Bath towel", "Medium"],
      ["L2", "Bedsheet", "King"],
      ["L5", "Bedsheet", "Queen"],
      ["L3", "Pillowcase", "Standard"],
      ["L4", "Duvet cover", "Queen"],
    ] as [string, string, string][]
  ).map(reusableItem);
  const assets = (
    [
      ["A-0001", 'Samsung 43" TV', "Mira 1", "SN-TV-88231", "Working", false, "Television", 3200],
      ["A-0002", "LG split AC 1.5 HP", "Mira 1", "SN-AC-10442", "Working", true, "Air conditioner", 6800],
      ["A-0003", "Hisense fridge", "Mira 1", "", "Working", true, "Refrigerator", 2900],
      ["A-0004", 'Samsung 43" TV', "Mira 2", "SN-TV-88232", "Working", true, "Television", 3200],
      ["A-0005", "LG washing machine 15 kg", "Laundry", "SN-WM-2201", "Not working", true, "Laundry machine", 14500],
      ["A-0006", "Tumble dryer", "Laundry", "", "Working", true, "Laundry machine", 11e3],
      ["A-0007", "Steam iron", "Laundry", "", "Working", true, "Small appliance", 650],
      ["A-0008", "Ceiling fan", "Solarium", "", "Working", true, "Fan", 900],
    ] as [string, string, string, string, string, boolean, string, number][]
  ).map(([code, name, where, serial, cond, inst, category, cost]) => ({ code, name, where, serial, cond, inst, category, cost, hist: [] }));
  const { s, ago, move, reusable, opening, check, now, finish } = startTemplate(cfg, users, items, ritems, assets, [
    {
      id: "rc3",
      name: "Room amenity kit",
      kind: "kit",
      dept: "Housekeeping",
      output: "i13",
      active: true,
      activatedBy: "u1",
      lines: [
        { item: "i10", qty: 2 },
        { item: "i11", qty: 2 },
        { item: "i12", qty: 1 },
      ],
    },
    {
      id: "rc1",
      name: "Jollof rice (plate)",
      kind: "menu",
      dept: "Kitchen",
      active: true,
      activatedBy: "u2",
      lines: [
        { item: "i1", qty: 0.15 },
        { item: "i2", qty: 0.02 },
        { item: "i3", qty: 0.08 },
      ],
    },
    {
      id: "rc2",
      name: "Tomato stew (portion)",
      kind: "menu",
      dept: "Kitchen",
      active: false,
      lines: [
        { item: "i3", qty: 0.12 },
        { item: "i2", qty: 0.015 },
      ],
    },
  ]);

  move("receive", "i1", 25, { to: "l2", ts: ago(6), ref: "GRN-1001" });
  move("issue", "i1", 3.5, { from: "l2", ts: ago(5), actor: "u4", reason: "Lunch preparation" });
  move("receive", "i2", 10, { to: "l2", ts: ago(6), ref: "GRN-1001B" });
  move("issue", "i2", 2, { from: "l2", ts: ago(4), actor: "u4", reason: "Frying" });
  move("receive", "i3", 12, { to: "l2", ts: ago(3), ref: "GRN-1004" });
  move("issue", "i3", 4, { from: "l2", ts: ago(2), actor: "u4", reason: "Stew base" });
  move("waste", "i3", 2, { from: "l2", ts: ago(0, 5), actor: "u4", reason: "Spoiled in cold room", status: "pending" });
  for (const [item, qty] of [
    ["i1", 3],
    ["i2", 0.4],
    ["i3", 1.6],
  ] as const)
    move("recipe", item, qty, { from: "l2", ts: ago(1, 2), actor: "u4", ref: "POS-DAY-1117", reason: "20 × Jollof rice (plate)" });
  move("receive", "i4", 50, { to: "l3", ts: ago(10), ref: "GRN-1002", batch: "B-1001", expiry: "2027-03-31" });
  move("sale", "i4", 12, { from: "l3", ts: ago(8), actor: "u5", ref: "POS-DAY-1116", batch: "B-1001" });
  move("waste", "i4", 1, { from: "l3", ts: ago(8), actor: "u5", batch: "B-1001", reason: "Bottle dropped and broken at counter", approver: "u2" });
  move("receive", "i4", 24, { to: "l3", ts: ago(3), ref: "GRN-1005", batch: "B-1002", expiry: isoDay(now + 18 * DAY) });
  move("receive", "i5", 6, { to: "l3", ts: ago(9), ref: "GRN-1003", batch: "B-1003", expiry: "2027-06-30" });
  move("receive", "i6", 20, { to: "l4", ts: ago(7), ref: "GRN-1006" });
  move("issue", "i6", 4, { from: "l4", ts: ago(1), actor: "u6", ref: "WASH-0412", reason: "Wash cycles, towels and sheets" });
  move("receive", "i7", 5, { to: "l4", ts: ago(7), ref: "GRN-1006B" });
  move("issue", "i7", 1, { from: "l4", ts: ago(1), actor: "u6", reason: "Whites wash" });
  move("receive", "i8", 50, { to: "l5", ts: ago(12), ref: "GRN-0990" });
  move("issue", "i8", 8, { from: "l5", ts: ago(2), actor: "u8", reason: "Issued to guests, not returned" });
  move("receive", "i9", 20, { to: "l5", ts: ago(12), ref: "GRN-0991" });
  move("issue", "i9", 3, { from: "l5", ts: ago(2), actor: "u8" });
  move("receive", "i10", 200, { to: "l1", ts: ago(9), ref: "GRN-1010" });
  move("receive", "i11", 200, { to: "l1", ts: ago(9), ref: "GRN-1010B", batch: "B-SHAM-1", expiry: "2027-09-30" });
  move("receive", "i12", 100, { to: "l1", ts: ago(9), ref: "GRN-1010C" });
  for (const [item, qty, batch] of [
    ["i10", 60, ""],
    ["i11", 60, "B-SHAM-1"],
    ["i12", 30, ""],
  ] as const)
    move("kit-use", item, qty, { from: "l1", ts: ago(4), actor: "u2", batch, ref: "KIT-0001", reason: "30 × Room amenity kit" });
  move("kit-make", "i13", 30, { to: "l1", ts: ago(4), actor: "u2", ref: "KIT-0001", reason: "Assembled from 3 components" });
  // Three kits into each guest room, each a supply tagged with its room.
  for (const [space, hours, actor] of [
    ["r1", 30, "u7"],
    ["r2", 28, "u13"],
    ["r3", 27, "u7"],
    ["r5", 26, "u13"],
  ] as const)
    move("issue", "i13", 3, { from: "l1", ts: ago(0, hours), actor, space, ref: `RM-${space}-K1`, reason: "Placed after checkout" });
  move("adjust", "i5", 1, {
    from: "l3",
    ts: ago(1),
    actor: "u5",
    batch: "B-1003",
    ref: "C-1",
    reason: "Count #C-1 variance (counted 5, expected 6)",
    status: "pending",
  });
  s.counts.push({
    id: "c1",
    no: "C-1",
    ts: ago(1),
    actor: "u5",
    loc: "l3",
    lines: [
      { item: "i4", batch: "B-1001", exp: 37, cnt: 37 },
      { item: "i4", batch: "B-1002", exp: 24, cnt: 24 },
      { item: "i5", batch: "B-1003", exp: 6, cnt: 5 },
    ],
  });
  opening("L1", 100, "Clean store", ago(70));
  reusable("L1", 50, "Clean store", "In rooms", { ts: ago(3), actor: "u7" });
  reusable("L1", 20, "In rooms", "Dirty", { ts: ago(1), actor: "u7" });
  reusable("L1", 10, "Clean store", "Damaged / repair", { ts: ago(2), actor: "u6", reason: "Frayed edges" });
  opening("L2", 60, "Clean store", ago(70));
  reusable("L2", 24, "Clean store", "In rooms", { ts: ago(3), actor: "u7" });
  reusable("L2", 8, "In rooms", "Dirty", { ts: ago(1), actor: "u7" });
  reusable("L2", 8, "Dirty", "Washing", { ts: ago(0, 3), actor: "u6" });
  opening("L6", 60, "Clean store", ago(70));
  reusable("L6", 20, "Clean store", "In rooms", { ts: ago(3), actor: "u7" });
  opening("L5", 40, "Clean store", ago(70));
  reusable("L5", 12, "Clean store", "In rooms", { ts: ago(3), actor: "u7" });
  opening("L3", 120, "Clean store", ago(70));
  reusable("L3", 48, "Clean store", "In rooms", { ts: ago(3), actor: "u7" });
  opening("L4", 40, "Clean store", ago(70));
  reusable("L4", 16, "Clean store", "In rooms", { ts: ago(3), actor: "u7" });
  reusable("L4", 1, "In rooms", "Lost (written off)", { ts: ago(0, 6), actor: "u7", status: "pending", ref: "Mira 2", reason: "Not found after checkout" });
  check("r1", 4, "Post-checkout", "u7", {
    "TV remote": { f: 0 },
    "Bedroom TV": { i: false, note: "TV on stand, not wall-mounted" },
    "TV guard": { f: 0, note: "Not observed" },
  });
  check("r2", 3, "Pre-check-in", "u7", {});
  check("r5", 2, "Pre-check-in", "u7", {});
  check("r4", 50, "Routine", "u7", {});
  s.counts.push({
    id: "c2",
    no: "C-2",
    ts: ago(2),
    actor: "u6",
    kind: "reusable",
    loc: "Clean store",
    status: "Submitted",
    lines: [
      { item: "L1", batch: "", exp: 40, cnt: 40 },
      { item: "L2", batch: "", exp: 36, cnt: 36 },
      { item: "L3", batch: "", exp: 72, cnt: 72 },
      { item: "L4", batch: "", exp: 24, cnt: 24 },
    ],
  });
  s.counts.push({
    id: "c3",
    no: "C-3",
    ts: ago(6),
    actor: "u9",
    kind: "asset",
    loc: "Mira 2",
    status: "Submitted",
    lines: [{ item: "A-0004", batch: "", exp: 1, cnt: 1, found: true, cond: "Working" }],
  });
  s.inc.push({
    id: "x" + ++s.seq,
    no: s.seq,
    ts: ago(1),
    area: "Laundry",
    item: "LG washing machine 15 kg",
    kind: "Not working",
    qty: 1,
    detail: "Drum does not spin · asset A-0005",
    by: "u6",
    src: "Staff report",
    status: "In repair",
    hist: [{ ts: ago(0, 20), by: "u9", note: "Technician booked" }],
  });
  generateHistory(s, {
    fromDay: 91,
    toDay: 0,
    receiver: "u3",
    flows: [
      { item: "i1", loc: "l2", type: "issue", min: 1.5, max: 3.5, step: 0.5, actors: ["u4", "u11"], reason: "Kitchen prep" },
      { item: "i2", loc: "l2", type: "issue", min: 0.3, max: 1, step: 0.1, actors: ["u4", "u11"] },
      { item: "i3", loc: "l2", type: "issue", min: 1, max: 3, step: 0.5, actors: ["u4", "u11"], reason: "Stew base" },
      { item: "i4", loc: "l3", type: "sale", min: 4, max: 16, actors: ["u5", "u12"], ref: "POS" },
      { item: "i5", loc: "l3", type: "sale", min: 1, max: 5, actors: ["u5", "u12"], prob: 0.8, ref: "POS" },
      { item: "i6", loc: "l4", type: "issue", min: 0.5, max: 1.5, step: 0.5, actors: ["u6"], reason: "Wash cycles" },
      { item: "i7", loc: "l4", type: "issue", min: 0.2, max: 0.6, step: 0.1, actors: ["u6"], prob: 0.7 },
      { item: "i8", loc: "l5", type: "issue", min: 1, max: 3, actors: ["u8"], prob: 0.6, reason: "Issued to guests" },
      { item: "i9", loc: "l5", type: "issue", min: 1, max: 1, actors: ["u8"], prob: 0.4 },
      { item: "i10", loc: "l1", type: "issue", spaces: ["r1", "r2", "r3", "r5"], min: 4, max: 12, actors: ["u7", "u13"], prob: 0.9, reason: "Room turnovers" },
      { item: "i11", loc: "l1", type: "issue", spaces: ["r1", "r2", "r3", "r5"], min: 4, max: 12, actors: ["u7", "u13"], prob: 0.9, reason: "Room turnovers" },
      { item: "i12", loc: "l1", type: "issue", spaces: ["r1", "r2", "r3", "r5"], min: 2, max: 6, actors: ["u7", "u13"], prob: 0.9, reason: "Room turnovers" },
    ],
    waste: [
      {
        item: "i3",
        loc: "l2",
        type: "waste",
        actors: ["u4", "u11"],
        approvers: ["u2", "u1"],
        every: 4,
        min: 1,
        max: 3,
        reasons: ["Spoiled in cold room", "Bruised on delivery", "Overripe"],
      },
      {
        item: "i4",
        loc: "l3",
        type: "waste",
        actors: ["u5", "u12"],
        approvers: ["u2", "u1"],
        every: 8,
        min: 1,
        max: 3,
        reasons: ["Bottle dropped at counter", "Broken in crate"],
      },
      { item: "i1", loc: "l2", type: "waste", actors: ["u11"], approvers: ["u2"], every: 13, min: 1, max: 2, reasons: ["Weevils found in bag"] },
      {
        item: "i10",
        loc: "l1",
        type: "waste",
        actors: ["u7", "u13"],
        approvers: ["u2"],
        every: 11,
        min: 3,
        max: 8,
        reasons: ["Wet packaging", "Damaged in trolley"],
      },
    ],
    counts: [
      { loc: "l2", items: ["i1", "i2", "i3"], actor: "u4", approver: "u2", every: 14 },
      { loc: "l3", items: ["i4", "i5"], actor: "u12", approver: "u2", every: 10 },
      { loc: "l4", items: ["i6", "i7"], actor: "u6", approver: "u2", every: 21 },
      { loc: "l5", items: ["i8", "i9"], actor: "u8", approver: "u1", every: 21 },
    ],
    checks: { spaces: ["r1", "r2", "r3", "r5"], actors: ["u7", "u13"], prob: 0.7, findingEvery: 8, fixer: "u2", types: ["Pre-check-in", "Post-checkout"] },
    cycle: { items: ["L1", "L2", "L3"], states: ["Clean store", "In rooms", "Dirty", "Washing"], actors: ["u7", "u13", "u6"], min: 6, max: 16 },
    losses: {
      items: ["L1", "L3", "L6"],
      every: 6,
      min: 1,
      max: 3,
      actors: ["u7", "u13", "u6"],
      approvers: ["u2"],
      reasons: ["Not found after checkout", "Stained beyond repair", "Torn in wash"],
    },
  });
  return finish();
}
