// Shared scaffolding the sample templates use to write their records.
import {
  DAY,
  NEW_STOCK,
  findingsFrom,
  fq,
  moveType,
  type Asset,
  type Item,
  type Move,
  type OrgConfig,
  type Recipe,
  type REvent,
  type RItem,
  type User,
  type WorkspaceState,
  type InspectionLine,
  STATE_VERSION,
} from "../lib/domain";
import { migrate } from "../lib/migrate";

export const line = ([n, e]: (string | number)[]) => ({ n: n as string, e: e as number });

export const user = ([id, name, role, dept]: [string, string, string, string]): User => ({ id, name, role, dept });

export type ItemRow = [string, string, string, string, string, number, number, string, number];

export const item = ([id, sku, name, dept, unit, reorder, exp, home, cost]: ItemRow): Item => ({
  id,
  sku,
  name,
  dept,
  unit,
  reorder,
  exp: !!exp,
  home,
  cost,
});

export const reusableItem = ([id, name, size]: [string, string, string]) => ({ id, name, size });

export function startTemplate(cfg: OrgConfig, users: User[], items: Item[], ritems: Omit<RItem, "type">[], assets: Asset[], recipes: Recipe[] = []) {
  const now = Date.now();
  /** Timestamp `days` days and `hours` hours before now. */
  const ago = (days: number, hours = 0) => now - days * DAY - hours * 36e5;

  const s: WorkspaceState = migrate({
    v: STATE_VERSION,
    seq: 1000,
    cur: null,
    cfg,
    users,
    items,
    ritems: ritems.map((r) => ({ ...r, type: "" })),
    rtypes: undefined as unknown as WorkspaceState["rtypes"],
    assets,
    recipes,
    mv: [],
    revents: [],
    insp: [],
    inc: [],
    counts: [],
    audit: [],
  });

  const move = (type: string, itemId: string, qty: number, extra: Partial<Move>) => {
    s.seq += 1;
    const record: Move = {
      id: "m" + s.seq,
      no: s.seq,
      ts: now,
      actor: users[2].id,
      type,
      item: itemId,
      qty,
      from: "",
      to: "",
      batch: "",
      expiry: "",
      ref: "",
      reason: "",
      status: "posted",
      approver: "",
      ...extra,
    };
    s.mv.push(record);
    const target = items.find((i) => i.id === itemId)!;
    s.audit.push({
      ts: record.ts,
      actor: record.actor,
      action: (record.status === "pending" ? "Requested " : "Posted ") + moveType(s, type).label.toLowerCase(),
      detail: `#${record.no} ${target.name} ${fq(qty)} ${target.unit}`,
    });
    return record;
  };

  const reusable = (itemId: string, qty: number, from: string, to: string, extra: Partial<REvent>) => {
    s.seq += 1;
    s.revents.push({
      id: "e" + s.seq,
      no: s.seq,
      ts: now,
      actor: users[2].id,
      item: itemId,
      qty,
      from,
      to,
      ref: "",
      reason: "",
      status: "posted",
      approver: "",
      ...extra,
    });
  };

  const opening = (itemId: string, qty: number, to: string, ts: number) => reusable(itemId, qty, NEW_STOCK, to, { ts, reason: "Verified opening count" });

  const check = (spaceId: string, hoursAgo: number, type: string, actor: string, gaps: Record<string, Partial<InspectionLine>>) => {
    const space = cfg.spaces.find((x) => x.id === spaceId)!;
    const template = cfg.checklistTemplates.find((t) => t.key === space.template)!;
    s.seq += 1;
    const inspection = {
      id: "p" + s.seq,
      no: s.seq,
      space: spaceId,
      ts: now - hoursAgo * 36e5,
      type,
      actor,
      lines: template.lines.map((l) => ({ n: l.n, e: l.e, f: l.e, w: true, i: true, note: "", ...(gaps[l.n] || {}) })),
    };
    s.insp.push(inspection);
    s.inc.push(...findingsFrom(s, inspection));
  };

  const finish = () => {
    s.audit.sort((a, b) => a.ts - b.ts);
    return s;
  };

  return { s, ago, move, reusable, opening, check, now, finish };
}
