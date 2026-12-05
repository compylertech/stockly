// What the server holds, shaped as a Stockly workspace so the ordinary screens can show it.
import { TEMPLATES, buildWorkspace } from "../templates";
import { isWriteOffType, type Item, type Move, type MoveType, type Permission, type Role, type WorkspaceState } from "../lib/domain";
import { type ServerWorkspace, type WriteOff } from "./api";

const WRITE_OFF = "Write-off: ";

/** The one type of each kind the server can carry out: delivery in, use, and write-off. */
function serverTypes(types: MoveType[]): { receive: MoveType; use: MoveType; writeOff: MoveType } {
  return {
    receive: types.find((t) => t.to && !t.from)!,
    use: types.find((t) => t.key === "issue" || t.key === "use")!,
    writeOff: types.find(isWriteOffType)!,
  };
}

/**
 * What a person may do in the screens, from what the server says they may do. Only what the server can carry out is
 * listed, so nothing is offered that would be refused for want of a feature. The server checks every request again.
 */
const SCREEN_PERMISSIONS: [Permission, string[]][] = [
  ["stock.use", ["INVENTORY_RECORD_USE"]],
  ["stock.receive", ["INVENTORY_RECORD_RECEIPT"]],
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

  const moves: Move[] = data.movements
    .filter((m) => known.has(m.itemId))
    .map((m) => {
      const out = m.type === "OUTBOUND";
      let reason = m.reason ?? "";
      let type = (out ? types.use : types.receive).key;
      if (reason.startsWith(WRITE_OFF)) [type, reason] = [types.writeOff.key, reason.slice(WRITE_OFF.length)];
      else if (reason.startsWith("Count adjustment")) type = "adjust";
      if (m.actorId) people.set(m.actorId, m.actorName ?? "Unknown");
      return move(m.id, {
        ts: Date.parse(m.at),
        item: m.itemId,
        type,
        qty: amount(m.itemId, m.quantity),
        actor: m.actorId ?? "system",
        reason,
        ...(out ? { from: m.locationId } : { to: m.locationId }),
      });
    });

  // The server sends only recent history. Whatever came before is one opening line, so balances match the server's.
  const earliest = moves.reduce((min, m) => Math.min(min, m.ts), Date.now());
  for (const stock of data.stocks.filter((s) => known.has(s.itemId))) {
    const listed = moves.filter((m) => m.item === stock.itemId && (m.from || m.to) === stock.locationId).reduce((sum, m) => sum + (m.to ? m.qty : -m.qty), 0);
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
    return move(w.id, {
      ts: Date.parse(w.requestedAt),
      item: w.itemId,
      type: types.writeOff.key,
      qty: amount(w.itemId, w.quantity),
      from: w.locationId,
      actor,
      reason: w.decisionNote ? `${w.reason} — reply: ${w.decisionNote}` : w.reason,
      status,
    });
  };
  const waiting = new Map<string, Move>();
  for (const w of [...data.waiting, ...data.mine]) if (w.status === "PENDING" && known.has(w.itemId)) waiting.set(w.id, asked(w, "pending"));
  const rejected = data.mine.filter((w) => w.status === "REJECTED" && known.has(w.itemId)).map((w) => asked(w, "rejected"));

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
      remote: true,
      departments: data.departments.map((d) => d.name),
      locations: data.locations,
      roles: [role],
      modules: { reusables: false, checklists: false, assets: false, recipes: false },
      spaces: [],
      // The server records receipts, use and write-offs. What the person may do comes first, so the form opens on it.
      moveTypes: Object.values(types).sort((x, y) => Number(role.perms.includes(y.perm)) - Number(role.perms.includes(x.perm))),
    },
    users: [...people].map(([id, name]) => ({
      id,
      name,
      role: id === me.userId ? role.key : "other",
      dept: id === me.userId ? (me.departmentName ?? "All departments") : "",
    })),
    items,
    mv: history,
    rtypes: [],
    ritems: [],
    assets: [],
    recipes: [],
    revents: [],
    insp: [],
    inc: [],
    counts: [],
    audit: [],
  };
  return { state, factors, departmentIds: Object.fromEntries(data.departments.map((d) => [d.name, d.id])) };
}
