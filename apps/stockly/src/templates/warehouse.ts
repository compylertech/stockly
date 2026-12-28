// Warehouse sample workspace. Data matches the reference build.
import { DAY, isoDay, type OrgConfig, type WorkspaceState } from "../lib/domain";
import { item, line, reusableItem, startTemplate, user, type ItemRow } from "./builder";
import { generateHistory } from "./history";

export function buildWarehouse(id: string, name: string, short: string): WorkspaceState {
  const cfg: OrgConfig = {
    id,
    name,
    short,
    template: "warehouse",
    industry: "Warehouse & distribution",
    tagline: "From the receiving dock to the cold room, every pallet and case accounted for.",
    currency: "GHS",
    timezone: "Africa/Accra",
    locale: "en-GB",
    labels: {
      consumables: "Stock",
      department: "Category",
      departments: "Categories",
      location: "Bin",
      locations: "Bins",
      space: "Zone",
      spaces: "Zones",
      checklist: "Safety check",
      checklists: "Safety checks",
      checklistsNav: "Zones & safety checks",
      reusable: "Returnable",
      reusableNav: "Pallets & crates",
      assetsNav: "Fleet & equipment",
      recipesNav: "Kits & bundles",
    },
    modules: { reusables: true, checklists: true, assets: true, recipes: true },
    departments: ["Dry goods", "Cold chain", "Packaging", "Fleet"],
    locations: [
      { id: "w1", name: "Receiving dock" },
      { id: "w2", name: "Zone A · Aisle 1" },
      { id: "w3", name: "Zone A · Aisle 2" },
      { id: "w4", name: "Zone B · Cold room" },
      { id: "w5", name: "Dispatch bay" },
      { id: "w6", name: "Fuel store" },
    ],
    units: ["bag", "case", "pack", "jerrycan", "roll", "L", "kg", "pcs"],
    roles: [
      { key: "mgr", label: "Warehouse manager", lead: true, perms: ["approval.decide", "catalogue.manage", "issue.report", "issue.manage", "space.manage"] },
      {
        key: "shift",
        label: "Shift supervisor",
        lead: true,
        perms: [
          "stock.receive",
          "stock.use",
          "stock.transfer",
          "stock.return",
          "stock.all_depts",
          "count.submit",
          "approval.decide",
          "reusable.move",
          "reusable.receive",
          "checklist.submit",
          "issue.report",
          "issue.manage",
          "asset.manage",
          "space.manage",
        ],
      },
      {
        key: "recv",
        label: "Receiving clerk",
        perms: ["stock.receive", "stock.transfer", "stock.return", "stock.all_depts", "catalogue.manage", "count.submit", "reusable.receive", "reusable.move"],
      },
      {
        key: "pick",
        label: "Picker / dispatcher",
        perms: ["checklist.view", "stock.use", "stock.transfer", "stock.all_depts", "count.submit", "reusable.move", "issue.report"],
      },
      { key: "cold", label: "Cold-chain operator", perms: ["stock.use", "count.submit", "checklist.submit", "issue.report"] },
      { key: "hse", label: "Safety officer", perms: ["checklist.submit", "issue.report"] },
      { key: "tech", label: "Fleet technician", perms: ["stock.use", "asset.manage", "issue.manage", "issue.report"] },
      {
        key: "admin",
        label: "System administrator",
        lead: true,
        perms: ["settings.manage", "space.manage", "catalogue.manage", "asset.manage", "reusable.receive", "issue.report"],
      },
    ],
    moveTypes: [
      { key: "receive", label: "Goods received", perm: "stock.receive", to: true },
      { key: "dispatch", label: "Dispatched to customer", perm: "stock.use", from: true, approval: { above: 200 } },
      { key: "use", label: "Internal use", perm: "stock.use", from: true },
      { key: "damage", label: "Damaged / write-off", perm: "stock.use", from: true, approval: "always", reason: true },
      { key: "transfer", label: "Move between bins", perm: "stock.transfer", from: true, to: true },
      { key: "ret", label: "Return to supplier", perm: "stock.return", from: true, approval: { above: 10 }, reason: true },
    ],
    reusableStates: [
      { key: "In yard", color: "#0F6E6E", home: true },
      { key: "Loaded / in transit", color: "#2F6FB0" },
      { key: "At customer", color: "#D9A23B", issued: true },
      { key: "In repair", color: "#D92D20" },
      { key: "Lost (written off)", color: "#98A2B3", writeOff: true },
    ],
    reusableQuick: [
      { from: "At customer", to: "In yard", label: "Mark all returned" },
      { from: "In repair", to: "In yard", label: "Back in service" },
    ],
    checklistTypes: ["Opening shift", "Closing shift", "Weekly audit"],
    checklistTemplates: [
      {
        key: "dry-zone",
        name: "Dry storage zone",
        lines: [
          ["Fire extinguisher", 2],
          ["First-aid kit", 1],
          ["Emergency exit sign", 2],
          ["Spill kit", 1],
          ["Racking load sign", 4],
        ].map(line),
      },
      {
        key: "cold-room",
        name: "Cold room",
        lines: [
          ["Temperature logger", 1],
          ["Door seal", 1],
          ["Thermal curtain", 1],
          ["Fire extinguisher", 1],
          ["Freezer suit", 2],
        ].map(line),
      },
      {
        key: "dock",
        name: "Loading dock",
        lines: [
          ["Dock leveller", 2],
          ["Wheel chocks", 4],
          ["Fire extinguisher", 2],
          ["Floor scale", 1],
        ].map(line),
      },
    ],
    spaces: [
      { id: "z1", name: "Zone A · Dry goods", kind: "Storage zone", template: "dry-zone" },
      { id: "z2", name: "Zone B · Cold room", kind: "Cold zone", template: "cold-room" },
      { id: "z3", name: "Receiving dock", kind: "Dock", template: "dock" },
      { id: "z4", name: "Dispatch bay", kind: "Dock", template: "dock" },
    ],
    issueAreas: ["Yard", "Fuel store", "Office"],
    assetPlaces: ["Yard", "Workshop"],
    assetCategories: ["Forklift", "Pallet jack", "Reach truck", "Refrigeration", "Dock equipment", "Scale", "IT equipment"],
    spaceKinds: ["Storage zone", "Cold zone", "Dock", "Yard"],
  };
  const users = (
    [
      ["v1", "Kwesi Appiah", "mgr", "All categories"],
      ["v2", "Adwoa Boakye", "shift", "All categories"],
      ["v3", "Yaw Darko", "recv", "Receiving"],
      ["v4", "Kofi Owusu", "pick", "Dispatch"],
      ["v5", "Akosua Frimpong", "cold", "Cold chain"],
      ["v6", "Nana Asare", "hse", "Health & safety"],
      ["v7", "Ebo Quaye", "tech", "Fleet"],
      ["v8", "Selorm Agbeko", "admin", "IT"],
      ["v9", "Kwabena Osei", "pick", "Dispatch"],
      ["v10", "Esi Amponsah", "cold", "Cold chain"],
    ] as [string, string, string, string][]
  ).map(user);
  const items = (
    [
      ["i1", "DG-RICE25", "Rice 25 kg bag", "Dry goods", "bag", 60, 0, "w2", 520],
      ["i2", "DG-OIL5", "Vegetable oil 5 L", "Dry goods", "jerrycan", 40, 1, "w3", 210],
      ["i3", "DG-WAT12", "Bottled water 500 ml × 12", "Dry goods", "pack", 150, 1, "w3", 28],
      ["i4", "CC-YOG", "Yoghurt 500 ml case", "Cold chain", "case", 25, 1, "w4", 145],
      ["i5", "PK-WRAP", "Stretch wrap roll", "Packaging", "roll", 10, 0, "w5", 95],
      ["i6", "PK-LBL", "Pallet labels", "Packaging", "pack", 5, 0, "w5", 40],
      ["i7", "FL-DSL", "Forklift diesel", "Fleet", "L", 80, 0, "w6", 14],
      ["i8", "BN-VAL", "Value bundle (oil + 2 water)", "Dry goods", "pack", 10, 0, "w5", 266],
      ["i9", "DG-TOMP", "Tomato paste case (50 × 70 g)", "Dry goods", "case", 20, 1, "w3", 180],
      ["i10", "BN-JOL", "Jollof party pack", "Dry goods", "pack", 5, 0, "w5", 910],
    ] as ItemRow[]
  ).map(item);
  const ritems = (
    [
      ["P1", "Wooden pallet", "1200 × 1000"],
      ["P2", "Plastic crate", "Large"],
      ["P5", "Plastic crate", "Small"],
      ["P3", "Cold box", "60 L"],
      ["P4", "Handheld scanner", "Zebra TC21"],
    ] as [string, string, string][]
  ).map(reusableItem);
  const assets = (
    [
      ["FL-01", "Toyota forklift 2.5 t", "Zone A · Dry goods", "TY-8FD25-4471", "Working", true],
      ["FL-02", "Electric pallet jack", "Dispatch bay", "EPJ-2093", "Working", true],
      ["FL-03", "Reach truck", "Zone A · Dry goods", "RT-1180", "Damaged", true],
      ["CR-01", "Cold room compressor", "Zone B · Cold room", "CMP-77310", "Working", true],
      ["DK-01", "Dock leveller", "Receiving dock", "", "Working", true],
      ["SC-01", "Platform scale 600 kg", "Receiving dock", "PS-6001", "Working", false],
    ] as [string, string, string, string, string, boolean][]
  ).map(([code, name, where, serial, cond, inst], index) => ({
    code,
    name,
    where,
    serial,
    cond,
    inst,
    category: ["Forklift", "Pallet jack", "Reach truck", "Refrigeration", "Dock equipment", "Scale"][index],
    hist: [],
  }));
  const { s, ago, move, reusable, opening, check, now, finish } = startTemplate(cfg, users, items, ritems, assets, [
    {
      id: "rc1",
      name: "Value bundle (oil + 2 water)",
      kind: "kit",
      dept: "Dry goods",
      output: "i8",
      active: true,
      activatedBy: "v2",
      lines: [
        { item: "i2", qty: 1 },
        { item: "i3", qty: 2 },
      ],
    },
    {
      id: "rc2",
      name: "Jollof party pack",
      kind: "kit",
      dept: "Dry goods",
      output: "i10",
      active: true,
      activatedBy: "v1",
      lines: [
        { item: "i1", qty: 1 },
        { item: "i2", qty: 1 },
        { item: "i9", qty: 1 },
      ],
    },
  ]);

  move("receive", "i1", 300, { to: "w2", ts: ago(9), ref: "GRN-5501" });
  move("dispatch", "i1", 180, { from: "w2", ts: ago(4), actor: "v4", ref: "DN-22014", reason: "Order 44102" });
  move("damage", "i1", 2, { from: "w2", ts: ago(0, 6), actor: "v4", reason: "Torn by forklift tine", status: "pending" });
  move("receive", "i2", 160, { to: "w3", ts: ago(11), ref: "GRN-5490", batch: "B-OIL-1", expiry: "2027-08-31" });
  move("dispatch", "i2", 85, { from: "w3", ts: ago(3), actor: "v4", ref: "DN-22010", batch: "B-OIL-1" });
  move("receive", "i3", 400, { to: "w3", ts: ago(8), ref: "GRN-5502", batch: "B-WAT-1", expiry: isoDay(now + 24 * DAY) });
  move("receive", "i3", 300, { to: "w3", ts: ago(2), ref: "GRN-5519", batch: "B-WAT-2", expiry: "2027-05-30" });
  move("dispatch", "i3", 260, { from: "w3", ts: ago(1), actor: "v4", ref: "DN-22031", batch: "B-WAT-1", approver: "v2" });
  move("receive", "i4", 60, { to: "w4", ts: ago(5), ref: "GRN-5511", batch: "B-YOG-7", expiry: isoDay(now + 6 * DAY) });
  move("dispatch", "i4", 38, { from: "w4", ts: ago(1), actor: "v5", ref: "DN-22029", batch: "B-YOG-7" });
  move("kit-use", "i2", 20, { from: "w3", ts: ago(1, 4), actor: "v4", batch: "B-OIL-1", ref: "KIT-0007", reason: "20 × Value bundle" });
  move("kit-use", "i3", 40, { from: "w3", ts: ago(1, 4), actor: "v4", batch: "B-WAT-2", ref: "KIT-0007", reason: "20 × Value bundle" });
  move("kit-make", "i8", 20, { to: "w5", ts: ago(1, 4), actor: "v4", ref: "KIT-0007", reason: "Assembled from components" });
  move("receive", "i9", 60, { to: "w3", ts: ago(6), ref: "GRN-5515", batch: "B-TOM-1", expiry: "2027-12-31" });
  for (const [item, qty, batch, from] of [
    ["i1", 8, "", "w2"],
    ["i2", 8, "B-OIL-1", "w3"],
    ["i9", 8, "B-TOM-1", "w3"],
  ] as const)
    move("kit-use", item, qty, { from, ts: ago(0, 7), actor: "v4", batch, ref: "KIT-0008", reason: "8 × Jollof party pack" });
  move("kit-make", "i10", 8, { to: "w5", ts: ago(0, 7), actor: "v4", ref: "KIT-0008", reason: "Assembled from 3 components" });
  move("receive", "i5", 30, { to: "w5", ts: ago(20), ref: "GRN-5400" });
  move("use", "i5", 22, { from: "w5", ts: ago(2), actor: "v4", reason: "Pallet wrapping, outbound" });
  move("receive", "i6", 12, { to: "w5", ts: ago(20), ref: "GRN-5400B" });
  move("use", "i6", 4, { from: "w5", ts: ago(2), actor: "v4" });
  move("receive", "i7", 400, { to: "w6", ts: ago(10), ref: "FUEL-0912" });
  move("use", "i7", 135, { from: "w6", ts: ago(1), actor: "v7", reason: "Forklift refuelling, week 47" });
  move("ret", "i2", 20, {
    from: "w3",
    ts: ago(0, 4),
    actor: "v3",
    batch: "B-OIL-1",
    reason: "Leaking caps, supplier recall",
    ref: "RTS-118",
    status: "pending",
  });
  opening("P1", 240, "In yard", ago(70));
  reusable("P1", 90, "In yard", "Loaded / in transit", { ts: ago(3), actor: "v4" });
  reusable("P1", 60, "Loaded / in transit", "At customer", { ts: ago(2), actor: "v4", ref: "Order 44102" });
  reusable("P1", 8, "In yard", "In repair", { ts: ago(4), actor: "v3", reason: "Broken deck boards" });
  opening("P2", 500, "In yard", ago(70));
  reusable("P2", 180, "In yard", "At customer", { ts: ago(3), actor: "v4", ref: "Order 44098" });
  opening("P5", 300, "In yard", ago(70));
  reusable("P5", 120, "In yard", "At customer", { ts: ago(2), actor: "v4", ref: "Order 44110" });
  opening("P3", 40, "In yard", ago(70));
  reusable("P3", 12, "In yard", "Loaded / in transit", { ts: ago(0, 8), actor: "v5" });
  opening("P4", 12, "In yard", ago(70));
  reusable("P4", 1, "In yard", "In repair", { ts: ago(5), actor: "v3", reason: "Cracked screen" });
  reusable("P2", 6, "At customer", "Lost (written off)", {
    ts: ago(0, 9),
    actor: "v4",
    status: "pending",
    ref: "Order 44098",
    reason: "Customer could not account for 6 crates",
  });
  check("z1", 5, "Opening shift", "v6", { "Fire extinguisher": { f: 1, note: "One unit removed for refill, no replacement" }, "Racking load sign": { f: 3 } });
  check("z2", 3, "Opening shift", "v5", { "Temperature logger": { w: false, note: "Logger shows no reading since 02:00" } });
  check("z3", 30, "Weekly audit", "v6", {});
  check("z4", 2, "Opening shift", "v6", {});
  s.counts.push({
    id: "c1",
    no: "C-1",
    ts: ago(40),
    actor: "v3",
    kind: "stock",
    loc: "w2",
    status: "Submitted",
    lines: [{ item: "i1", batch: "", exp: 300, cnt: 300 }],
  });
  s.counts.push({
    id: "c2",
    no: "C-2",
    ts: ago(3),
    actor: "v7",
    kind: "asset",
    loc: "Receiving dock",
    status: "Submitted",
    lines: [
      { item: "DK-01", batch: "", exp: 1, cnt: 1, found: true, cond: "Working" },
      { item: "SC-01", batch: "", exp: 1, cnt: 1, found: true, cond: "Working" },
    ],
  });
  s.inc.push({
    id: "x" + ++s.seq,
    no: s.seq,
    ts: ago(2),
    area: "Yard",
    item: "Reach truck RT-1180",
    kind: "Damaged",
    qty: 1,
    detail: "Mast chain worn; taken out of service",
    by: "v4",
    src: "Staff report",
    status: "In repair",
    hist: [{ ts: ago(1), by: "v7", note: "Parts ordered" }],
  });
  generateHistory(s, {
    fromDay: 91,
    toDay: 0,
    receiver: "v3",
    flows: [
      { item: "i1", loc: "w2", type: "dispatch", min: 5, max: 25, actors: ["v4", "v9"], ref: "DN" },
      { item: "i2", loc: "w3", type: "dispatch", min: 2, max: 10, actors: ["v4", "v9"], ref: "DN" },
      { item: "i3", loc: "w3", type: "dispatch", min: 10, max: 40, step: 5, actors: ["v4", "v9"], ref: "DN" },
      { item: "i9", loc: "w3", type: "dispatch", min: 1, max: 6, actors: ["v4", "v9"], prob: 0.7, ref: "DN" },
      { item: "i4", loc: "w4", type: "dispatch", min: 2, max: 8, actors: ["v5", "v10"], ref: "DN" },
      { item: "i5", loc: "w5", type: "use", min: 1, max: 3, actors: ["v4", "v9"], prob: 0.8, reason: "Pallet wrapping, outbound" },
      { item: "i6", loc: "w5", type: "use", min: 1, max: 1, actors: ["v4", "v9"], prob: 0.4 },
      { item: "i7", loc: "w6", type: "use", min: 10, max: 30, step: 5, actors: ["v7"], reason: "Forklift refuelling" },
    ],
    waste: [
      {
        item: "i4",
        loc: "w4",
        type: "damage",
        actors: ["v5", "v10"],
        approvers: ["v2", "v1"],
        every: 5,
        min: 1,
        max: 3,
        reasons: ["Past best-before", "Cold chain break", "Crushed case"],
      },
      {
        item: "i1",
        loc: "w2",
        type: "damage",
        actors: ["v4", "v9"],
        approvers: ["v2"],
        every: 10,
        min: 1,
        max: 2,
        reasons: ["Torn by forklift tine", "Water damage"],
      },
      {
        item: "i3",
        loc: "w3",
        type: "damage",
        actors: ["v9"],
        approvers: ["v1"],
        every: 8,
        min: 2,
        max: 6,
        reasons: ["Crushed in racking", "Leaking packs"],
      },
    ],
    counts: [
      { loc: "w3", items: ["i2", "i3", "i9"], actor: "v3", approver: "v2", every: 14 },
      { loc: "w4", items: ["i4"], actor: "v10", approver: "v2", every: 7 },
      { loc: "w2", items: ["i1"], actor: "v3", approver: "v1", every: 21 },
    ],
    checks: { spaces: ["z1", "z2", "z3", "z4"], actors: ["v6", "v5"], prob: 0.6, findingEvery: 7, fixer: "v2", types: ["Opening shift", "Closing shift"] },
    cycle: { items: ["P1", "P2", "P5"], states: ["In yard", "Loaded / in transit", "At customer"], actors: ["v4", "v9"], min: 10, max: 40 },
    losses: {
      items: ["P2", "P5", "P1"],
      every: 5,
      min: 2,
      max: 6,
      actors: ["v4", "v9"],
      approvers: ["v1"],
      reasons: ["Customer could not account for crates", "Broken beyond repair"],
    },
  });
  return finish();
}
