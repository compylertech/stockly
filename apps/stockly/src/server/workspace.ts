// What the server holds, shaped as a Stockly workspace so the ordinary screens can show it.
import { TEMPLATES, buildWorkspace } from "../templates";
import {
  KIT_MAKE_TYPE,
  KIT_USE_TYPE,
  NEW_STOCK,
  RECIPE_TYPE,
  REVERSAL_TYPE,
  isWriteOffType,
  type Asset,
  type Count,
  type Item,
  type REvent,
  type Recipe,
  type Move,
  type MoveType,
  type Inspection,
  type Issue,
  type Permission,
  type Role,
  type WorkspaceState,
} from "../lib/domain";
import { type ServerWorkspace, type WorkspaceChoice, type WriteOff } from "./api";

// How the server marks what made a movement when it wasn't plain use or receipt.
const WRITE_OFF = "Write-off: ";
const REVERSAL = "Reversal: ";
const TRANSFER = "Transfer";
const RETURN = "Return to supplier";
const COUNT = "Count adjustment";
const ROOM_SUPPLY = "Room supply: ";
/** A role the screens use to list who can be given an issue. */
const HANDLER = "issue-handler";
/** Each is followed by the reference, then " · " and what was made. */
const MADE: [string, string][] = [
  ["Recipe: ", RECIPE_TYPE.key],
  ["Kit part: ", KIT_USE_TYPE.key],
  ["Kit made: ", KIT_MAKE_TYPE.key],
];
const unmarked = (reason: string, mark: string) => reason.slice(mark.length).replace(/^:\s*/, "");

/** The one type of each kind the server can carry out. */
function serverTypes(types: MoveType[]) {
  const found = {
    receive: types.find((t) => t.to && !t.from)!,
    use: types.find((t) => t.key === "issue" || t.key === "use")!,
    writeOff: types.find(isWriteOffType)!,
    transfer: types.find((t) => t.key === "transfer")!,
    ret: types.find((t) => t.key === "ret")!,
  };
  return found;
}

/**
 * What a person may do in the screens, from what the server says they may do. Only what the server can carry out is
 * listed, so nothing is offered that would be refused for want of a feature. The server checks every request again.
 */
const SCREEN_PERMISSIONS: [Permission, string[]][] = [
  ["stock.use", ["INVENTORY_RECORD_USE"]],
  ["stock.receive", ["INVENTORY_RECORD_RECEIPT"]],
  ["stock.transfer", ["INVENTORY_RECORD_TRANSFER"]],
  ["stock.return", ["INVENTORY_RECORD_RETURN"]],
  ["count.submit", ["INVENTORY_COUNT_SUBMIT"]],
  ["checklist.view", ["STOCKLY_CHECKLIST_VIEW"]],
  ["checklist.submit", ["STOCKLY_CHECKLIST_SUBMIT"]],
  ["space.manage", ["STOCKLY_SPACE_MANAGE"]],
  ["room.supply", ["STOCKLY_ROOM_SUPPLY"]],
  ["issue.report", ["STOCKLY_ISSUE_REPORT"]],
  ["issue.manage", ["STOCKLY_ISSUE_MANAGE"]],
  ["asset.manage", ["STOCKLY_EQUIPMENT_MANAGE"]],
  ["reusable.move", ["STOCKLY_LINEN_MOVE"]],
  ["reusable.receive", ["STOCKLY_LINEN_RECEIVE"]],
  ["asset.manage", ["STOCKLY_EQUIPMENT_MANAGE"]],
  ["reusable.move", ["STOCKLY_LINEN_MOVE"]],
  ["reusable.receive", ["STOCKLY_LINEN_RECEIVE"]],
  ["stock.all_depts", ["HR_DEPARTMENT_ACCESS_ALL"]],
  ["approval.decide", ["APPROVAL_REQUEST_DECIDE"]],
  ["catalogue.manage", ["INVENTORY_ITEM_WRITE", "INVENTORY_ITEM_UPDATE"]],
  // On the server, this is managing the workspace's staff.
  ["settings.manage", ["AUTH_USER_WRITE", "HR_EMPLOYMENT_WRITE", "INVENTORY_LOCATION_ADMIN"]],
];

export interface ServerState {
  state: WorkspaceState;
  /** Smallest units per displayed unit, by item. */
  factors: Record<string, number>;
  /** Department ids by name: the screens know departments by name. */
  departmentIds: Record<string, string>;
  /** How much of the history came with it, against how much there is: a screen says so when it shows part. */
  history: { movements: number; movementsTotal: number; audit: number; auditTotal: number };
  /** Every workspace the person belongs to, the open one marked. */
  workspaces: WorkspaceChoice[];
  /** The person's account: who they are and what they hold, for deciding which apps of the suite they may open. */
  account: { id: string; roles: string[]; permissions: string[]; modules?: string[] | null };
}

/** Whether this person is the one to set the workspace up: nobody has yet, and they may do each part of it. */
export const needsSetUp = (data: ServerWorkspace): boolean =>
  !data.settings.template && ["HR_DEPARTMENT_WRITE", "INVENTORY_LOCATION_WRITE", "AUTH_ROLE_WRITE"].every((p) => data.me.permissions.includes(p));

export function serverState(data: ServerWorkspace): ServerState {
  const { me, settings, organisation } = data;
  // Wording, movement types and role names come from the template the organisation chose.
  const template_ = TEMPLATES.find((t) => t.key === settings.template) ?? TEMPLATES[0];
  const name = settings.name || organisation;
  const short = settings.short || name.slice(0, 2).toUpperCase();
  const base = buildWorkspace({ id: "server", name, short, template: template_.key });
  const types = serverTypes(base.cfg.moveTypes);

  const roleName = me.roles.find((r) => r.startsWith("STOCKLY_"));
  const template = base.cfg.roles.find((r) => "STOCKLY_" + r.key.toUpperCase() === roleName);
  const role: Role = {
    key: template?.key ?? "server",
    label: template?.label ?? (me.roles.includes("ADMIN") ? "Administrator" : "Staff"),
    lead: template?.lead,
    perms: SCREEN_PERMISSIONS.filter(([, held]) => held.every((p) => me.permissions.includes(p))).map(([screen]) => screen),
  };

  const factors: Record<string, number> = {};
  const items: Item[] = data.items.map((i) => {
    factors[i.id] = i.metadata.factor || 1;
    return {
      id: i.id,
      sku: i.sku,
      name: i.name,
      dept: i.department ?? "",
      unit: i.metadata.unit ?? "pcs",
      reorder: i.metadata.reorder ?? 0,
      exp: false,
      home: i.metadata.home ?? data.locations[0]?.id ?? "",
      cost: i.metadata.cost ?? 0,
      track: !!i.metadata.track,
      size: i.metadata.size ?? "",
    };
  });
  const amount = (itemId: string, quantity: number) => Math.round((quantity / (factors[itemId] || 1)) * 1000) / 1000;
  const known = new Set(items.map((i) => i.id));

  const people = new Map<string, string>([[me.userId, me.name]]);
  const move = (id: string, fields: Partial<Move> & Pick<Move, "ts" | "item" | "type" | "qty" | "actor">): Move => ({
    id,
    no: 0,
    from: "",
    to: "",
    batch: "",
    expiry: "",
    ref: "",
    reason: "",
    status: "posted",
    approver: "",
    ...fields,
  });

  // A tracked item's movements carry the linen event they came from (or, for a receipt, share its id): that is the state change.
  const stateOf = new Map<string, string>();
  for (const e of data.linen?.events ?? []) stateOf.set(e.id, e.from ? `${e.from} → ${e.to}` : `→ ${e.to}`);

  // A transfer, and its reversal, are two halves on the server and one line here.
  const lines = new Map<string, Move>();
  for (const m of data.movements) {
    if (!known.has(m.itemId)) continue;
    const out = m.type === "OUTBOUND";
    const recorded = m.reason ?? "";
    const side = out ? { from: m.locationId } : { to: m.locationId };
    let type = (out ? types.use : types.receive).key;
    let reason = recorded;
    let reverses: string | undefined;
    let pair = "";
    let ref = "";
    let space: string | undefined;
    const made = MADE.find(([mark]) => recorded.startsWith(mark));
    if (recorded.startsWith(ROOM_SUPPLY) && m.referenceId) {
      [reason, space] = [recorded.slice(ROOM_SUPPLY.length), m.referenceId];
    } else if (made) {
      const [first, ...rest] = recorded.slice(made[0].length).split(" · ");
      [type, ref, reason] = [made[1], first, rest.join(" · ")];
    } else if (recorded.startsWith(REVERSAL) && m.referenceId) {
      [type, reason, reverses, pair] = [REVERSAL_TYPE.key, unmarked(recorded, REVERSAL), m.referenceId, "reversal " + m.referenceId];
    } else if (recorded.startsWith(TRANSFER) && m.referenceId) {
      [type, reason, pair] = [types.transfer.key, unmarked(recorded, TRANSFER), "transfer " + m.referenceId];
    } else if (recorded.startsWith(WRITE_OFF)) [type, reason] = [types.writeOff.key, unmarked(recorded, WRITE_OFF)];
    else if (recorded.startsWith(RETURN) && out) [type, reason] = [types.ret.key, unmarked(recorded, RETURN)];
    else if (recorded.startsWith(COUNT)) {
      type = "adjust";
      [, ref = "", reason = ""] = unmarked(recorded, COUNT).match(/^(SC-\d+)?\s*(.*)$/) ?? [];
    }
    if (m.actorId) people.set(m.actorId, m.actorName ?? "Unknown");

    const other = pair ? lines.get(pair) : undefined;
    if (other) {
      Object.assign(other, side);
      // The removal's id is the one the server knows a transfer by.
      if (out) other.id = m.id;
      continue;
    }
    lines.set(
      pair || m.id,
      move(m.id, {
        ts: Date.parse(m.at),
        item: m.itemId,
        type,
        qty: amount(m.itemId, m.quantity),
        actor: m.actorId ?? "system",
        reason,
        ref,
        reverses,
        space,
        state: stateOf.get(m.referenceId ?? "") ?? stateOf.get(m.id),
        ...side,
      }),
    );
  }
  const moves = [...lines.values()];

  // The server sends only recent history. Whatever came before is one opening line, so balances match the server's.
  const earliest = moves.reduce((min, m) => Math.min(min, m.ts), Date.now());
  for (const stock of data.stocks.filter((s) => known.has(s.itemId))) {
    const listed = moves
      .filter((m) => m.item === stock.itemId)
      .reduce((sum, m) => sum + (m.to === stock.locationId ? m.qty : 0) - (m.from === stock.locationId ? m.qty : 0), 0);
    const before = Math.round((amount(stock.itemId, stock.onHand) - listed) * 1000) / 1000;
    if (before)
      moves.push(
        move("opening-" + stock.itemId + stock.locationId, {
          ts: earliest - 1,
          item: stock.itemId,
          type: types.receive.key,
          qty: Math.abs(before),
          actor: "system",
          reason: "Opening balance",
          ...(before > 0 ? { to: stock.locationId } : { from: stock.locationId }),
        }),
      );
  }

  const asked = (w: WriteOff, status: Move["status"]): Move => {
    const actor = w.mine ? me.userId : "asked-" + w.requestedBy;
    if (!w.mine) people.set(actor, w.requestedBy);
    const why = w.reverses ? unmarked(w.reason, REVERSAL) : w.reference ? unmarked(w.reason, COUNT).replace(/^SC-\d+\s*/, "") : w.reason;
    return move(w.id, {
      ts: Date.parse(w.requestedAt),
      item: w.itemId,
      type: w.reverses
        ? REVERSAL_TYPE.key
        : w.reference
          ? "adjust"
          : w.kind === "TRANSFER"
            ? types.transfer.key
            : w.kind === "RECEIVE"
              ? types.receive.key
              : w.kind === "USE"
                ? types.use.key
                : w.kind === "RETURN"
                  ? types.ret.key
                  : types.writeOff.key,
      ref: w.reference ?? "",
      qty: amount(w.itemId, w.quantity),
      from: w.locationId ?? "",
      to: w.toLocationId ?? "",
      reverses: w.reverses ?? undefined,
      actor,
      reason: w.decisionNote ? `${why} — reply: ${w.decisionNote}` : why,
      status,
    });
  };
  const waiting = new Map<string, Move>();
  for (const w of [...data.waiting, ...data.mine]) if (w.status === "PENDING" && known.has(w.itemId)) waiting.set(w.id, asked(w, "pending"));
  const rejected = data.mine.filter((w) => w.status === "REJECTED" && known.has(w.itemId)).map((w) => asked(w, "rejected"));

  const counts: Count[] = (data.counts ?? []).map((c) => {
    if (c.createdByName) people.set(c.createdBy, c.createdByName);
    return {
      id: c.id,
      no: c.status === "DRAFT" ? "Draft" : c.number,
      ts: Date.parse(c.savedAt),
      actor: c.createdBy,
      kind: "stock",
      loc: c.locationId,
      blind: c.blind,
      partial: c.partial,
      status: c.status === "DRAFT" ? "Draft" : "Submitted",
      lines: c.lines
        .filter((l) => known.has(l.itemId))
        .map((l) => ({
          item: l.itemId,
          batch: "",
          exp: amount(l.itemId, l.expected),
          // A line not yet counted in a draft is "not a number", as in the demo.
          cnt: l.counted === null ? NaN : amount(l.itemId, l.counted),
        })),
    };
  });

  const rooms = data.rooms ?? { spaces: [], inspections: [], issues: [], managers: [] };
  const named = (id: string | null, name: string | null) => {
    if (id && !people.has(id)) people.set(id, name ?? "Unknown");
    return id ?? "system";
  };
  const insp: Inspection[] = rooms.inspections.map((i) => ({
    id: i.id,
    no: i.number,
    space: i.spaceId,
    ts: Date.parse(i.createdAt),
    type: i.type,
    actor: named(i.createdBy, i.createdByName),
    lines: i.lines.map((l) => ({
      n: l.name,
      e: l.expected,
      f: l.found,
      w: l.working,
      i: l.installed,
      intact: l.intact ?? undefined,
      note: l.note ?? "",
    })),
  }));
  const inc: Issue[] = rooms.issues.map((i) => ({
    id: i.id,
    no: Number(i.number.replace(/\D/g, "").slice(-6)) || 0,
    ts: Date.parse(i.createdAt),
    area: i.area,
    item: i.item,
    kind: i.kind,
    qty: i.quantity,
    detail: i.detail ?? "—",
    by: named(i.createdBy, i.createdByName),
    src: i.source === "Check" ? base.cfg.labels.checklist : i.source,
    status: i.status,
    assignee: i.assigneeId ? named(i.assigneeId, i.assigneeName) : undefined,
    hist: i.history.map((h) => ({ ts: Date.parse(h.at), by: named(h.by, h.byName), note: h.note ?? "" })),
  }));
  const handlers = new Set(rooms.managers.map((m) => named(m.id, m.name)));

  const equipment = data.equipment ?? { assets: [], counts: [] };
  const assets: Asset[] = equipment.assets.map((a) => ({
    id: a.id,
    code: a.code,
    name: a.name,
    where: a.place,
    serial: a.serial,
    cond: a.condition,
    inst: a.installed,
    category: a.category,
    cost: a.cost ?? undefined,
    model: a.model || undefined,
    purchased: a.purchased || undefined,
    retired: a.retired ? { ts: a.retired.at ? Date.parse(a.retired.at) : 0, by: named(a.retired.by, null), reason: a.retired.reason } : undefined,
    // A request waiting for a second person; its id is the approval's, so deciding it goes through the same endpoint.
    retirements: a.retirement
      ? [
          {
            id: a.retirement.id,
            ts: Date.parse(a.retirement.at),
            actor: named(a.retirement.by, a.retirement.byName),
            reason: a.retirement.reason,
            status: "pending",
            approver: "",
          },
        ]
      : [],
    hist: a.history.map((h) => ({ ts: Date.parse(h.at), by: named(h.by, h.byName), note: h.note ?? "" })),
  }));
  const codeOf = new Map(equipment.assets.map((a) => [a.id, a.code]));
  const assetCounts: Count[] = equipment.counts.map((c) => ({
    id: c.id,
    no: "EC-" + String(c.number).padStart(4, "0"),
    ts: Date.parse(c.createdAt),
    actor: named(c.createdBy, c.createdByName),
    kind: "asset",
    loc: c.place,
    status: "Submitted",
    lines: c.lines.map((l) => ({
      item: codeOf.get(l.assetId) ?? l.assetId,
      batch: "",
      exp: 1,
      cnt: l.found ? 1 : 0,
      found: l.found,
      cond: l.condition ?? undefined,
      note: l.note ?? undefined,
    })),
  }));

  const linen = data.linen ?? { states: [], types: [], items: [], events: [] };
  // A linen type that was entered the old way and has since been replaced by tracked stock items is renamed "… (old)" and kept
  // only as a record: it is left off these screens, so its pieces aren't counted a second time.
  const retired = new Set(linen.types.filter((t) => /\s\(old\)$/i.test(t.name) && !linen.items.some((i) => i.typeId === t.id && i.tracked)).map((t) => t.id));
  const shownItems = new Set(linen.items.filter((i) => !retired.has(i.typeId)).map((i) => i.id));
  const typeName = new Map(linen.types.map((t) => [t.id, t.name]));
  const ritems = linen.items.filter((i) => shownItems.has(i.id)).map((i) => ({ id: i.id, type: i.typeId, name: typeName.get(i.typeId) ?? "", size: i.size, tracked: i.tracked || undefined }));
  const revents: REvent[] = linen.events
    .filter((e) => shownItems.has(e.itemId))
    .map((e) => ({
      // A write-off waiting is decided through its approval, so that is the id the screens hold.
      id: e.approvalId ?? e.id,
      no: e.number,
      ts: Date.parse(e.createdAt),
      actor: named(e.createdBy, e.createdByName),
      item: e.itemId,
      qty: e.quantity,
      from: e.from ?? NEW_STOCK,
      to: e.to,
      ref: e.reference ?? "",
      reason: e.reason ?? "",
      status: e.status,
      approver: e.approverName ? named(e.approverName, e.approverName) : "",
      note: e.decisionNote ?? undefined,
    }))
    .sort((a, b) => a.ts - b.ts);
  const palette = new Map(base.cfg.reusableStates.map((x) => [x.key, x.color]));
  const states = linen.states.map((x) => ({
    key: x.key,
    color: palette.get(x.key) ?? "#98A2B3",
    home: x.home || undefined,
    writeOff: x.writeOff || undefined,
    store: x.locationId ?? undefined,
  }));

  const linenCounts: Count[] = (linen.counts ?? []).map((c) => ({
    id: c.id,
    no: c.status === "DRAFT" ? "Draft" : "LC-" + String(c.number).padStart(4, "0"),
    ts: Date.parse(c.savedAt),
    actor: named(c.createdBy, c.createdByName),
    kind: "reusable",
    loc: c.state,
    blind: c.blind,
    status: c.status === "DRAFT" ? "Draft" : "Submitted",
    // A line not yet counted in a draft is "not a number", as in the demo.
    lines: c.lines.filter((l) => shownItems.has(l.itemId)).map((l) => ({ item: l.itemId, batch: "", exp: l.expected, cnt: l.counted === null ? NaN : l.counted })),
  }));

  const departmentName = (id: string | null) => data.departments.find((d) => d.id === id)?.name ?? "";
  const recipes: Recipe[] = (data.recipes ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    dept: departmentName(r.departmentId),
    output: r.outputItemId ?? undefined,
    lines: r.lines.filter((l) => known.has(l.itemId)).map((l) => ({ item: l.itemId, qty: amount(l.itemId, l.quantity) })),
    active: r.active,
    editedBy: r.editedBy ?? undefined,
    activatedBy: r.activatedBy ?? undefined,
    activatedAt: r.activatedAt ? Date.parse(r.activatedAt) : undefined,
  }));

  const audit = (data.audit ?? []).map((entry) => {
    const actor = entry.actorId ?? "system";
    // A name already known from the ledger is friendlier than the sign-in address the audit keeps.
    if (entry.actorId && !people.has(actor)) people.set(actor, entry.actorName ?? "Unknown");
    return { ts: Date.parse(entry.occurredAt), actor, action: entry.action, detail: entry.summary ?? "" };
  });

  const history = [...moves, ...waiting.values(), ...rejected].sort((a, b) => a.ts - b.ts);
  history.forEach((m, i) => (m.no = i + 1));

  const state: WorkspaceState = {
    ...base,
    seq: history.length,
    cur: me.userId,
    cfg: {
      ...base.cfg,
      currency: settings.currency ?? base.cfg.currency,
      timezone: settings.timezone ?? base.cfg.timezone,
      tagline: settings.tagline ?? base.cfg.tagline,
      locale: settings.locale ?? base.cfg.locale,
      labels: { ...base.cfg.labels, ...settings.labels },
      remote: true,
      units: settings.lists?.units ?? base.cfg.units,
      spaceKinds: settings.lists?.spaceKinds ?? base.cfg.spaceKinds,
      assetCategories: settings.lists?.assetCategories ?? base.cfg.assetCategories,
      assetPlaces: settings.lists?.assetPlaces ?? base.cfg.assetPlaces,
      issueAreas: settings.lists?.issueAreas ?? base.cfg.issueAreas,
      departments: data.departments.map((d) => d.name),
      locations: data.locations,
      roles: [role, { key: HANDLER, label: "Handles issues", perms: ["issue.manage"] }],
      modules: {
        reusables: settings.modules?.reusables ?? base.cfg.modules.reusables,
        checklists: settings.modules?.checklists ?? base.cfg.modules.checklists,
        assets: settings.modules?.assets ?? base.cfg.modules.assets,
        recipes: settings.modules?.recipes ?? base.cfg.modules.recipes,
      },
      reusableStates: states.length ? states : base.cfg.reusableStates,
      spaces: rooms.spaces,
      checklistTemplates: settings.checklistTemplates?.map((t) => ({ ...t, name: t.name ?? undefined })) ?? base.cfg.checklistTemplates,
      checklistTypes: settings.checklistTypes ?? base.cfg.checklistTypes,
      // What the person may do comes first, so the form opens on it. The server enforces each rule; a write-off
      // always waits for approval and needs its reason.
      moveTypes: (Object.entries(types) as [keyof typeof types, MoveType][])
        .map(([name, t]) => {
          if (isWriteOffType(t)) return t;
          const rule = name === "writeOff" ? undefined : settings.moveRules?.[name === "ret" ? "return" : name];
          return {
            ...t,
            label: rule?.label || t.label,
            reason: rule?.reason ?? t.reason,
            approval: rule?.approval ?? undefined,
          };
        })
        .sort((x, y) => Number(role.perms.includes(y.perm)) - Number(role.perms.includes(x.perm))),
    },
    users: [...people].map(([id, name]) => ({
      id,
      name,
      role: id === me.userId ? role.key : handlers.has(id) ? HANDLER : "other",
      dept: id === me.userId ? (me.departmentName ?? "All departments") : "",
    })),
    items,
    mv: history,
    rtypes: linen.types.filter((t) => !retired.has(t.id)).map((t) => ({ id: t.id, name: t.name })),
    ritems,
    assets,
    recipes,
    revents,
    insp,
    inc,
    counts: [...counts, ...assetCounts, ...linenCounts],
    audit,
  };
  const auditShown = (data.audit ?? []).length;
  return {
    state,
    factors,
    departmentIds: Object.fromEntries(data.departments.map((d) => [d.name, d.id])),
    workspaces: data.workspaces ?? [],
    account: { id: me.userId, roles: me.roles, permissions: me.permissions, modules: me.modules },
    history: {
      movements: data.movements.length,
      movementsTotal: Math.max(data.movementsTotal ?? 0, data.movements.length),
      audit: auditShown,
      auditTotal: Math.max(data.auditTotal ?? 0, auditShown),
    },
  };
}
