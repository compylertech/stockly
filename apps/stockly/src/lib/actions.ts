// Every change to a workspace goes through here: it checks the rules, applies the
// change to a copy of the state and writes one plain-words audit entry. A backend
// replaces this file and the store without touching pages.
import {
  KIT_MAKE_TYPE,
  KIT_USE_TYPE,
  NEW_STOCK,
  PERMISSIONS,
  RECIPE_TYPE,
  REVERSAL_TYPE,
  balanceAt,
  balances,
  canMoveItem,
  fefo,
  findingsFrom,
  fq,
  hasOpenAssetIssue,
  hasPerm,
  isWriteOffType,
  homeState,
  issueAssignees,
  itemById,
  locationName,
  mayCountItem,
  moveType,
  needsApproval,
  onHand,
  pendingRetirement,
  refFamily,
  reusableName,
  reusablePositions,
  roleOf,
  round3,
  setFormat,
  slug,
  spaceName,
  userName,
  writeOffState,
  type Asset,
  type CountKind,
  type CountLine,
  type InspectionLine,
  type IssueStatus,
  type Item,
  type Modules,
  type MoveType,
  type OrgConfig,
  type Permission,
  type Recipe,
  type Space,
  type TemplateLine,
  type WorkspaceState,
  batchExpiry,
  isKit,
  isoDay,
  leavesStore,
  maySupply,
  supplyItems,
  supplyType,
  mayReverse,
  reversalOf,
  standingMoves,
} from "./domain";
import { isDemoWorkspace } from "../templates";

export interface Result {
  ok: boolean;
  msg: string;
}

const done = (msg: string): Result => ({ ok: true, msg });
const refuse = (msg: string): Result => ({ ok: false, msg });

export interface MoveInput {
  type: string;
  item: string;
  qty: number;
  from: string;
  to: string;
  batch: string;
  expiry: string;
  ref: string;
  reason: string;
  /** Post even though it looks like a repeat of a recent movement. */
  force?: boolean;
  /** Space the stock is going into. */
  space?: string;
}

export type ListKey = "departments" | "units" | "issueAreas" | "assetPlaces" | "spaceKinds" | "assetCategories";

const LIST_NAMES: Record<ListKey, string> = {
  departments: "departments",
  units: "units",
  issueAreas: "issue areas",
  assetPlaces: "equipment places",
  spaceKinds: "space types",
  assetCategories: "equipment categories",
};

export interface CountOptions {
  blind?: boolean;
  draftId?: string;
  partial?: boolean;
}

const nextCountNo = (s: WorkspaceState) => "C-" + (s.counts.filter((c) => c.status !== "Draft").length + 1);

/** Equipment that stops working needs someone to repair it. */
function raiseRepair(draft: WorkspaceState, asset: Asset) {
  if (asset.cond === "Working" || hasOpenAssetIssue(draft, asset.code)) return;
  draft.inc.push({
    id: "x" + ++draft.seq,
    no: draft.seq,
    ts: Date.now(),
    area: asset.where,
    item: `${asset.name} (${asset.code})`,
    kind: asset.cond,
    qty: 1,
    detail: "Equipment condition changed",
    by: draft.cur!,
    src: "Equipment",
    status: "Open",
    hist: [],
  });
}

/**
 * Places are referred to by name, so a rename follows into the records. Another
 * place may share the old name (a store and a room can); records stay on it.
 */
function renamePlace(draft: WorkspaceState, from: string, to: string) {
  const room = draft.cfg.spaces.some((x) => x.name === from);
  // Equipment lives in spaces, stock locations or other equipment places.
  if (!room && !draft.cfg.locations.some((l) => l.name === from) && !draft.cfg.assetPlaces.includes(from)) {
    for (const asset of draft.assets) if (asset.where === from) asset.where = to;
    for (const count of draft.counts) if (count.kind === "asset" && count.loc === from) count.loc = to;
  }
  // Issues are raised against spaces or other issue areas.
  if (!room && !draft.cfg.issueAreas.includes(from)) for (const issue of draft.inc) if (issue.area === from) issue.area = to;
}

const EMAIL = /^\S+@\S+\.\S+$/;

export function createActions(get: () => WorkspaceState, commit: (next: WorkspaceState) => void) {
  const mutate = (change: (draft: WorkspaceState) => void) => {
    const draft = structuredClone(get());
    change(draft);
    commit(draft);
  };
  const me = () => {
    const s = get();
    return s.users.find((u) => u.id === s.cur)!;
  };
  const can = (perm: Permission) => hasPerm(get(), me(), perm);
  const audit = (draft: WorkspaceState, action: string, detail: string) => draft.audit.push({ ts: Date.now(), actor: draft.cur!, action, detail });

  const decideRetirement = (id: string, approve: boolean, note: string): Result => {
    const s = get();
    const asset = s.assets.find((a) => a.retirements?.some((r) => r.id === id));
    const request = asset?.retirements!.find((r) => r.id === id);
    if (!asset || !request || request.status !== "pending") return refuse("Already decided.");
    if (!can("approval.decide")) return refuse("Your role can't approve.");
    if (request.actor === me().id) return refuse("You raised this one. Someone else must decide.");
    if (!approve && !note.trim()) return refuse("Say why you're rejecting it.");
    if (approve && hasOpenAssetIssue(s, asset.code)) return refuse("Close its open issues first.");
    mutate((d) => {
      const target = d.assets.find((a) => a.code === asset.code)!;
      const decided = target.retirements!.find((r) => r.id === id)!;
      Object.assign(decided, { status: approve ? "posted" : "rejected", approver: d.cur!, decidedAt: Date.now(), note: approve ? undefined : note.trim() });
      if (approve) target.retired = { ts: Date.now(), by: decided.actor, reason: decided.reason };
      target.hist.push({ ts: Date.now(), by: d.cur!, note: approve ? `Retired — ${decided.reason}` : `Retirement rejected — ${note.trim()}` });
      audit(
        d,
        approve ? "Approved" : "Rejected",
        `equipment retirement ${target.code} ${target.name} — raised by ${userName(d, decided.actor)}${decided.note ? ` — ${decided.note}` : ""}`,
      );
    });
    return done(approve ? `${asset.code} retired. It stays in the register's history.` : "Rejected. It stays in service.");
  };

  const actions = {
    // -- Session ------------------------------------------------------------
    signIn(userId: string): void {
      mutate((d) => {
        d.cur = userId;
        audit(d, "Signed in", d.users.find((u) => u.id === userId)!.name);
      });
    },
    /** Act as someone else without signing in as them. Only the demo workspaces allow it. */
    switchUser(userId: string): Result {
      const s = get();
      if (!isDemoWorkspace(s.cfg.id)) return refuse("Switching user is only available in the demo workspaces. Sign out instead.");
      if (!can("settings.manage")) return refuse("Only an administrator can switch user.");
      const user = s.users.find((u) => u.id === userId && u.active !== false);
      if (!user) return refuse("That person has no access.");
      mutate((d) => {
        audit(d, "Switched user", `to ${user.name}`);
        d.cur = user.id;
      });
      return done(`You're now acting as ${user.name}.`);
    },
    signOut(): void {
      mutate((d) => {
        d.cur = null;
      });
    },

    // -- Ledger -------------------------------------------------------------
    postMove(input: MoveInput): Result & { duplicateOf?: number } {
      const s = get();
      const type = moveType(s, input.type);
      const item = itemById(s, input.item);
      if (!item || !canMoveItem(s, me(), item, type)) return refuse("Your role can't record this movement for this item.");
      const qty = round3(input.qty);
      if (!(qty > 0)) return refuse("Enter the actual measured quantity (more than zero).");
      if (type.from && !input.from) return refuse("There's no stock of this item to take from.");
      if (type.to && !input.to) return refuse(`Choose the ${s.cfg.labels.location.toLowerCase()} the stock is going to.`);
      if (type.from && type.to && input.from === input.to) return refuse(`A transfer needs two different ${s.cfg.labels.locations.toLowerCase()}.`);
      const batch = type.from && item.exp ? input.batch : "";
      if (type.from && balanceAt(s, item.id, input.from, batch) < qty)
        return refuse(`Only ${fq(balanceAt(s, item.id, input.from, batch))} ${item.unit} available here. Stock can't go negative.`);
      if (input.type === "receive" && item.exp && !input.expiry) return refuse("Enter the expiry date so this delivery is tracked as its own batch.");
      if (type.reason && !input.reason.trim()) return refuse(`Give a reason for “${type.label.toLowerCase()}”.`);

      const space = input.space ? s.cfg.spaces.find((x) => x.id === input.space && !x.archived) : undefined;
      const noun = s.cfg.labels.space.toLowerCase();
      if (input.space && !space) return refuse(`That ${noun} doesn't exist or is archived.`);
      if (space && !leavesStore(type)) return refuse(`Only stock going out of a ${s.cfg.labels.location.toLowerCase()} can be put into a ${noun}.`);

      const ref = input.ref.trim();
      if (ref) {
        // A reversed entry gives up its reference, so the correct one can be recorded.
        const used = standingMoves(s).find(
          (m) => m.ref.toLowerCase() === ref.toLowerCase() && refFamily(m.type) === refFamily(input.type) && m.status !== "rejected",
        );
        if (used) return refuse(`Reference ${ref} was already recorded as #${used.no}. Not posted again.`);
      }
      const repeat = standingMoves(s).find(
        (m) =>
          m.type === input.type &&
          m.item === item.id &&
          m.qty === qty &&
          m.from === (type.from ? input.from : "") &&
          m.to === (type.to ? input.to : "") &&
          m.actor === s.cur &&
          Date.now() - m.ts < 10 * 60000,
      );
      if (repeat && !input.force)
        return {
          ...refuse(`This looks like #${repeat.no}, which you posted a few minutes ago. Post again only if it's a separate event.`),
          duplicateOf: repeat.no,
        };

      const pending = needsApproval(type, qty);
      let no = 0;
      mutate((d) => {
        no = ++d.seq;
        const reason = input.reason.trim();
        d.mv.push({
          id: "m" + no,
          no,
          ts: Date.now(),
          actor: d.cur!,
          type: input.type,
          item: item.id,
          qty,
          from: type.from ? input.from : "",
          to: type.to ? input.to : "",
          batch: input.type === "receive" && item.exp ? "B-" + no : batch,
          expiry: input.type === "receive" && item.exp ? input.expiry : "",
          ref,
          reason,
          status: pending ? "pending" : "posted",
          approver: "",
          ...(space && { space: space.id }),
        });
        audit(
          d,
          (pending ? "Requested " : "Posted ") + type.label.toLowerCase(),
          `#${no} ${item.name} ${fq(qty)} ${item.unit}${space ? " → " + space.name : ""}${reason ? " — " + reason : ""}`,
        );
      });
      return done(
        pending
          ? `#${no} sent for approval. Stock stays unchanged until an independent reviewer approves.`
          : `Posted #${no}: ${type.label.toLowerCase()} ${fq(qty)} ${item.unit} ${item.name}.`,
      );
    },

    /** Cancel a wrong entry with an opposite one, once another person approves. The original stays. */
    reverseMove(moveId: string, reason: string): Result {
      const s = get();
      const move = s.mv.find((m) => m.id === moveId);
      if (!move) return refuse("Unknown movement.");
      const waiting = reversalOf(s, move.id);
      if (waiting) return refuse(waiting.status === "pending" ? "A reversal is already waiting for approval." : "That movement is already reversed.");
      if (!mayReverse(s, me(), move)) return refuse("You can't reverse this movement.");
      const why = reason.trim();
      if (!why) return refuse("Say what was wrong with the entry.");
      const item = itemById(s, move.item)!;
      if (move.to && balanceAt(s, move.item, move.to, move.batch) < move.qty)
        return refuse(
          `Only ${fq(balanceAt(s, move.item, move.to, move.batch))} ${item.unit} is left at ${locationName(s, move.to)}, so this can't be reversed. Count the stock instead.`,
        );
      let no = 0;
      mutate((d) => {
        no = ++d.seq;
        d.mv.push({
          id: "m" + no,
          no,
          ts: Date.now(),
          actor: d.cur!,
          type: REVERSAL_TYPE.key,
          item: move.item,
          qty: move.qty,
          from: move.to,
          to: move.from,
          batch: move.batch,
          expiry: "",
          ref: `REV-${move.no}`,
          reason: why,
          status: "pending",
          approver: "",
          reverses: move.id,
        });
        audit(d, "Requested reversal", `#${no} of #${move.no} ${item.name} ${fq(move.qty)} ${item.unit} — ${why}`);
      });
      return done(`Reversal of #${move.no} sent for approval. Stock stays unchanged until someone else approves.`);
    },

    /** `kind` "m" is a stock movement, "r" a reusable event, "a" an equipment retirement. */
    decide(kind: "m" | "r" | "a", id: string, approve: boolean, note = ""): Result {
      const s = get();
      if (kind === "a") return decideRetirement(id, approve, note);
      const record = kind === "m" ? s.mv.find((m) => m.id === id) : s.revents.find((e) => e.id === id);
      if (!record || record.status !== "pending") return refuse("Already decided.");
      if (!can("approval.decide")) return refuse("Your role can't approve.");
      if (record.actor === me().id) return refuse("You raised this one. Someone else must decide.");
      if (!approve && !note.trim()) return refuse("Say why you're rejecting it.");
      if (approve && kind === "m") {
        const move = s.mv.find((m) => m.id === id)!;
        if (move.from && balanceAt(s, move.item, move.from, move.batch) < move.qty) return refuse("Not enough stock left to approve this. Recount first.");
      }
      if (approve && kind === "r" && record.from !== NEW_STOCK && reusablePositions(s)[record.item][record.from] < record.qty)
        return refuse("Those pieces are no longer there.");

      mutate((d) => {
        const target = kind === "m" ? d.mv.find((m) => m.id === id)! : d.revents.find((e) => e.id === id)!;
        target.status = approve ? "posted" : "rejected";
        target.approver = d.cur!;
        target.decidedAt = Date.now();
        if (!approve) target.note = note.trim();
        const subject =
          kind === "m"
            ? `${moveType(d, d.mv.find((m) => m.id === id)!.type).label.toLowerCase()} #${target.no} ${itemById(d, target.item)!.name}`
            : `${d.cfg.labels.reusable.toLowerCase()} ${(target as { from: string }).from === NEW_STOCK ? "found in count" : "write-off"} ${reusableName(d, target.item)}`;
        audit(
          d,
          approve ? "Approved" : "Rejected",
          `${subject} ${fq(target.qty)} — raised by ${d.users.find((u) => u.id === target.actor)?.name}${target.note ? ` — ${target.note}` : ""}`,
        );
      });
      return done(approve ? "Approved and posted." : "Rejected. Stock unchanged.");
    },

    /** Put several items into a space at once: every line passes or nothing posts. */
    supplyRoom(spaceId: string, lines: { item: string; qty: number }[], note: string): Result {
      const s = get();
      const labels = s.cfg.labels;
      const space = s.cfg.spaces.find((x) => x.id === spaceId && !x.archived);
      if (!space) return refuse(`That ${labels.space.toLowerCase()} doesn't exist or is archived.`);
      if (!maySupply(s, me())) return refuse(`Your role can't supply ${labels.spaces.toLowerCase()}.`);
      const type = supplyType(s);
      if (!type) return refuse("No movement type takes stock out of a store. Add one in Settings › Movement rules.");
      const wanted = lines.filter((l) => l.item).map((l) => ({ item: l.item, qty: round3(l.qty) }));
      if (!wanted.length || wanted.some((l) => !(l.qty > 0))) return refuse("Add at least one item with a quantity above zero.");
      if (new Set(wanted.map((l) => l.item)).size !== wanted.length) return refuse("Each item once, please. Combine the quantities.");

      const map = balances(s);
      const allowed = new Set(supplyItems(s, me()).map((i) => i.id));
      const plan: { item: Item; qty: number; takes: { loc: string; batch: string; qty: number }[] }[] = [];
      for (const { item: itemId, qty } of wanted) {
        const item = itemById(s, itemId);
        if (!item) return refuse("Unknown item.");
        if (!allowed.has(item.id) && !canMoveItem(s, me(), item, type)) return refuse(`${item.name} belongs to ${item.dept}. Ask that department to issue it.`);
        // The item's own store first, then the others; soonest expiry first within each.
        const lots = [...map]
          .filter(([key, q]) => q > 0 && key.startsWith(item.id + "|"))
          .map(([key, q]) => {
            const [, loc, batch] = key.split("|");
            return { loc, batch, qty: q, expiry: batch ? batchExpiry(s, batch) : "" };
          })
          .sort((x, y) => Number(y.loc === item.home) - Number(x.loc === item.home) || (x.expiry || "9").localeCompare(y.expiry || "9"));
        const inStock = round3(lots.reduce((sum, lot) => sum + lot.qty, 0));
        if (inStock < qty)
          return refuse(
            `Only ${fq(inStock)} ${item.unit} of ${item.name} in stock.${isKit(s, item.id) ? ` Assemble more in ${labels.recipesNav} first.` : ""}`,
          );
        let left = qty;
        const takes = [];
        for (const lot of lots) {
          if (left <= 0) break;
          const take = round3(Math.min(lot.qty, left));
          takes.push({ loc: lot.loc, batch: lot.batch, qty: take });
          left = round3(left - take);
        }
        plan.push({ item, qty, takes });
      }

      const stem = `RM-${space.name.replace(/[^a-z0-9]/gi, "").toUpperCase()}-${isoDay(Date.now()).replace(/-/g, "")}`;
      let n = 1;
      while (s.mv.some((m) => m.ref === `${stem}-${n}`)) n++;
      const ref = `${stem}-${n}`;
      const summary = plan.map((p) => `${p.item.name} ${fq(p.qty)} ${p.item.unit}`).join(", ");
      mutate((d) => {
        for (const { item, takes } of plan)
          for (const take of takes)
            d.mv.push({
              id: "m" + ++d.seq,
              no: d.seq,
              ts: Date.now(),
              actor: d.cur!,
              type: type.key,
              item: item.id,
              qty: take.qty,
              from: take.loc,
              to: "",
              batch: take.batch,
              expiry: "",
              ref,
              reason: note.trim() || `Placed in ${space.name}`,
              status: "posted",
              approver: "",
              space: space.id,
            });
        audit(d, `Supplied ${labels.space.toLowerCase()}`, `${space.name} · ${summary} · ${ref}`);
      });
      return done(`${space.name} supplied: ${summary}.`);
    },

    // -- Reusables ----------------------------------------------------------
    moveReusable(itemId: string, from: string, to: string, qty: number, ref: string, reason: string): Result {
      const s = get();
      const labels = s.cfg.labels;
      if (!can("reusable.move")) return refuse(`Your role can view ${labels.reusable.toLowerCase()} but not move it.`);
      if (!(qty > 0) || qty % 1) return refuse("Enter a whole number of pieces.");
      if (from === to) return refuse("Choose a different destination.");
      if (from === writeOffState(s)) return refuse("Written-off pieces can't be moved.");
      const position = reusablePositions(s)[itemId];
      if (position[from] < qty) return refuse(`Only ${position[from]} in “${from}”.`);
      const writeOff = to === writeOffState(s);
      if ((writeOff || /damag|repair/i.test(to)) && !reason.trim()) return refuse("Give a reason for damage, repair or loss.");
      mutate((d) => {
        d.revents.push({
          id: "e" + ++d.seq,
          no: d.seq,
          ts: Date.now(),
          actor: d.cur!,
          item: itemId,
          qty,
          from,
          to,
          ref,
          reason,
          status: writeOff ? "pending" : "posted",
          approver: "",
        });
        audit(
          d,
          writeOff ? `Requested ${labels.reusable.toLowerCase()} write-off` : `${labels.reusable} movement`,
          `${reusableName(d, itemId)} ×${qty}: ${from} → ${to}${reason ? " — " + reason : ""}`,
        );
      });
      return done(
        writeOff
          ? "Write-off sent for approval. Pieces stay where they are until it's approved."
          : `Moved ${qty} × ${reusableName(s, itemId)} to ${to.toLowerCase()}.`,
      );
    },

    receiveReusable(itemId: string, qty: number): Result {
      const s = get();
      if (!can("reusable.receive")) return refuse(`Your role can't add new ${s.cfg.labels.reusable.toLowerCase()}.`);
      if (!(qty > 0) || qty % 1) return refuse("Enter how many pieces were received.");
      const home = homeState(s);
      mutate((d) => {
        d.revents.push({
          id: "e" + ++d.seq,
          no: d.seq,
          ts: Date.now(),
          actor: d.cur!,
          item: itemId,
          qty,
          from: NEW_STOCK,
          to: home,
          ref: "",
          reason: "New purchase received",
          status: "posted",
          approver: "",
        });
        audit(d, `${d.cfg.labels.reusable} received`, `${reusableName(d, itemId)} ×${qty} added to ${home.toLowerCase()}`);
      });
      return done(`${qty} added to ${home.toLowerCase()}. Ownership increased.`);
    },

    addReusableType(name: string, sizes: { size: string; opening: number }[]): Result {
      const s = get();
      const labels = s.cfg.labels;
      if (!can("reusable.receive")) return refuse(`Your role can't add ${labels.reusable.toLowerCase()} types.`);
      const typeName = name.trim();
      if (!typeName) return refuse("Enter a name.");
      if (s.rtypes.some((t) => t.name.toLowerCase() === typeName.toLowerCase())) return refuse(`“${typeName}” already exists. Add a size to it instead.`);
      const rows = sizes.map((x) => ({ size: x.size.trim() || "Standard", opening: x.opening || 0 }));
      if (!rows.length) return refuse("Add at least one size.");
      if (new Set(rows.map((x) => x.size.toLowerCase())).size !== rows.length) return refuse("Each size can appear only once.");
      if (rows.some((x) => x.opening < 0 || x.opening % 1)) return refuse("Opening counts must be whole numbers.");
      const home = homeState(s);
      mutate((d) => {
        const typeId = "rt-" + ++d.seq;
        d.rtypes.push({ id: typeId, name: typeName });
        for (const row of rows) {
          const itemId = "r-" + ++d.seq;
          d.ritems.push({ id: itemId, type: typeId, name: typeName, size: row.size });
          if (row.opening > 0)
            d.revents.push({
              id: "e" + ++d.seq,
              no: d.seq,
              ts: Date.now(),
              actor: d.cur!,
              item: itemId,
              qty: row.opening,
              from: NEW_STOCK,
              to: home,
              ref: "",
              reason: "Verified opening count",
              status: "posted",
              approver: "",
            });
        }
        audit(d, `${labels.reusable} type added`, `${typeName}: ${rows.map((x) => `${x.size}${x.opening ? ` (${x.opening})` : ""}`).join(", ")}`);
      });
      return done(`${typeName} added with ${rows.length} size${rows.length > 1 ? "s" : ""}.`);
    },

    addVariant(typeId: string, size: string, opening: number): Result {
      const s = get();
      const labels = s.cfg.labels;
      if (!can("reusable.receive")) return refuse(`Your role can't add ${labels.reusable.toLowerCase()} sizes.`);
      const type = s.rtypes.find((t) => t.id === typeId)!;
      const sizeName = size.trim();
      if (!sizeName) return refuse("Enter the size or variant.");
      const existing = s.ritems.find((r) => r.type === typeId && r.size.toLowerCase() === sizeName.toLowerCase());
      if (existing) return refuse(`${type.name} already has a ${existing.size} size.`);
      if (opening < 0 || opening % 1) return refuse("Opening count must be a whole number.");
      const home = homeState(s);
      mutate((d) => {
        const itemId = "r-" + ++d.seq;
        d.ritems.push({ id: itemId, type: typeId, name: type.name, size: sizeName });
        if (opening > 0)
          d.revents.push({
            id: "e" + ++d.seq,
            no: d.seq,
            ts: Date.now(),
            actor: d.cur!,
            item: itemId,
            qty: opening,
            from: NEW_STOCK,
            to: home,
            ref: "",
            reason: "Verified opening count",
            status: "posted",
            approver: "",
          });
        audit(d, `${labels.reusable} size added`, `${type.name} · ${sizeName}${opening ? ` with ${opening}` : ""}`);
      });
      return done(`${type.name} · ${sizeName} added${opening ? ` with ${opening} pieces` : ""}.`);
    },

    /** Tying each state to a stock location is a server feature: the demo keeps its linen on its own screen. */
    linkReusableStates(links: { key: string; store: string }[]): Result {
      void links;
      return refuse("This is available in a connected workspace.");
    },

    renameReusableType(typeId: string, name: string): Result {
      if (!can("reusable.receive")) return refuse("Your role can't rename types.");
      const next = name.trim();
      if (!next) return refuse("Enter a name.");
      if (get().rtypes.some((t) => t.id !== typeId && t.name.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      mutate((d) => {
        const type = d.rtypes.find((t) => t.id === typeId)!;
        audit(d, "Type renamed", `${type.name} → ${next}`);
        type.name = next;
        for (const r of d.ritems) if (r.type === typeId) r.name = next;
      });
      return done("Renamed.");
    },

    // -- Checklists and issues ----------------------------------------------
    submitChecklist(spaceId: string, type: string, lines: InspectionLine[]): Result {
      const s = get();
      if (!can("checklist.submit")) return refuse(`Your role can't submit a ${s.cfg.labels.checklist.toLowerCase()}.`);
      let found = 0;
      mutate((d) => {
        const inspection = { id: "p" + ++d.seq, no: d.seq, space: spaceId, ts: Date.now(), type, actor: d.cur!, lines };
        d.insp.push(inspection);
        const findings = findingsFrom(d, inspection);
        found = findings.length;
        d.inc.push(...findings);
        audit(d, `${d.cfg.labels.checklist} submitted`, `${spaceName(d, spaceId)} · ${type} · ${found} finding${found === 1 ? "" : "s"}`);
      });
      return done(found ? `Saved. ${found} separate finding${found > 1 ? "s" : ""} raised.` : "Saved. Everything present and working.");
    },

    reportIssue(area: string, item: string, kind: string, detail: string): Result {
      if (!can("issue.report")) return refuse("Your role can't raise issues.");
      if (!item.trim()) return refuse("Name the item.");
      mutate((d) => {
        d.inc.push({
          id: "x" + ++d.seq,
          no: d.seq,
          ts: Date.now(),
          area,
          item: item.trim(),
          kind,
          qty: 1,
          detail: detail.trim() || "—",
          by: d.cur!,
          src: "Staff report",
          status: "Open",
          hist: [],
        });
        audit(d, "Issue reported", `${area} · ${item} · ${kind}`);
      });
      return done("Issue raised. The team and management can see it now.");
    },

    updateIssue(issueId: string, status: IssueStatus, note: string): Result {
      const issue = get().inc.find((i) => i.id === issueId)!;
      if (!can("issue.manage")) return refuse("Your role can't update issues.");
      if (status === "Resolved" && !note.trim()) return refuse("Add a note saying how it was resolved.");
      if (status === "Resolved" && issue.by === me().id) return refuse("Someone other than the reporter must resolve this.");
      mutate((d) => {
        const target = d.inc.find((i) => i.id === issueId)!;
        target.status = status;
        target.hist.push({ ts: Date.now(), by: d.cur!, note: note.trim() || status });
        audit(d, `Issue ${status.toLowerCase()}`, `${target.area} · ${target.item} · ${target.kind}${note ? " — " + note : ""}`);
      });
      return done(status === "Resolved" ? "Issue resolved." : "Marked as in repair.");
    },

    /** An empty `userId` clears the assignment. */
    assignIssue(issueId: string, userId: string): Result {
      const s = get();
      if (!can("issue.manage")) return refuse("Your role can't assign issues.");
      const issue = s.inc.find((i) => i.id === issueId)!;
      if (issue.status === "Resolved") return refuse("This issue is already resolved.");
      if (userId && !issueAssignees(s).some((u) => u.id === userId)) return refuse("Choose someone who can manage issues.");
      if ((issue.assignee ?? "") === userId) return done("No change.");
      const name = userId ? userName(s, userId) : "";
      mutate((d) => {
        const target = d.inc.find((i) => i.id === issueId)!;
        target.assignee = userId || undefined;
        target.hist.push({ ts: Date.now(), by: d.cur!, note: name ? `Assigned to ${name}` : "Unassigned" });
        audit(d, name ? "Issue assigned" : "Issue unassigned", `${target.area} · ${target.item} · ${target.kind}${name ? " — " + name : ""}`);
      });
      return done(name ? `Assigned to ${name}.` : "Assignment removed.");
    },

    // -- Counts -------------------------------------------------------------
    saveCountDraft(kind: CountKind, loc: string, lines: CountLine[], blind: boolean, draftId?: string): Result {
      if (!can("count.submit") && !(kind === "asset" && can("asset.manage"))) return refuse("Your role can't record counts.");
      if (kind === "stock" && lines.some((l) => !mayCountItem(get(), me(), itemById(get(), l.item)!))) return refuse(`You can only count ${me().dept} items.`);
      mutate((d) => {
        const draft = draftId ? d.counts.find((c) => c.id === draftId && c.status === "Draft") : undefined;
        if (draft) Object.assign(draft, { lines, blind, ts: Date.now() });
        else d.counts.push({ id: "c" + ++d.seq, no: "Draft", ts: Date.now(), actor: d.cur!, kind, loc, blind, status: "Draft", lines });
      });
      return done("Draft saved. Pick it up from Drafts to finish the count.");
    },

    discardDraft(draftId: string): Result {
      const draft = get().counts.find((c) => c.id === draftId);
      if (!draft || draft.status !== "Draft") return refuse("Draft not found.");
      if (draft.actor !== get().cur && !can("approval.decide")) return refuse("Only the person who started this draft or a supervisor can discard it.");
      mutate((d) => {
        d.counts = d.counts.filter((c) => c.id !== draftId);
      });
      return done("Draft discarded.");
    },

    submitCount(loc: string, lines: CountLine[], options: CountOptions = {}): Result {
      if (!can("count.submit")) return refuse("Your role reviews counts but doesn't submit them.");
      if (lines.some((l) => l.cnt < 0 || Number.isNaN(l.cnt))) return refuse("Counted quantities can't be negative.");
      const s = get();
      if (lines.some((l) => !mayCountItem(s, me(), itemById(s, l.item)!))) return refuse(`You can only count ${me().dept} items.`);
      // A store also holding other departments' stock has only been partly counted.
      const others = [...balances(s)].some(([key, qty]) => qty !== 0 && key.split("|")[1] === loc && !mayCountItem(s, me(), itemById(s, key.split("|")[0])!));
      // A second variance on top of a waiting one would be applied twice.
      for (const l of lines) {
        if (!round3(l.cnt - l.exp)) continue;
        const waiting = s.mv.find((m) => m.status === "pending" && m.type === "adjust" && m.item === l.item && m.batch === l.batch && (m.from || m.to) === loc);
        if (waiting)
          return refuse(
            `An adjustment for ${itemById(s, l.item)!.name} from count ${waiting.ref} is still waiting for approval. Decide it before counting a difference again.`,
          );
      }
      let variances = 0;
      let no = "";
      mutate((d) => {
        no = nextCountNo(d);
        d.counts = d.counts.filter((c) => c.id !== options.draftId);
        d.counts.push({
          id: "c" + ++d.seq,
          no,
          ts: Date.now(),
          actor: d.cur!,
          kind: "stock",
          loc,
          blind: options.blind,
          partial: options.partial || others,
          status: "Submitted",
          lines,
        });
        for (const l of lines) {
          const diff = round3(l.cnt - l.exp);
          if (!diff) continue;
          variances++;
          d.mv.push({
            id: "m" + ++d.seq,
            no: d.seq,
            ts: Date.now(),
            actor: d.cur!,
            type: "adjust",
            item: l.item,
            qty: Math.abs(diff),
            from: diff < 0 ? loc : "",
            to: diff > 0 ? loc : "",
            batch: l.batch,
            expiry: "",
            ref: no,
            reason: `Count #${no} variance (counted ${fq(l.cnt)}, expected ${fq(l.exp)})`,
            status: "pending",
            approver: "",
          });
        }
        audit(
          d,
          "Stock count submitted",
          `${no} at ${locationName(d, loc)} · ${lines.length} lines · ${variances} variance${variances === 1 ? "" : "s"}${options.blind ? " · blind" : ""}`,
        );
      });
      return done(
        variances
          ? `${no} saved. ${variances} variance${variances > 1 ? "s" : ""} sent for review; balances unchanged until approved.`
          : `${no} saved. Everything matches.`,
      );
    },

    submitReusableCount(state: string, lines: CountLine[], options: CountOptions = {}): Result {
      const s = get();
      if (!can("count.submit")) return refuse("Your role can't submit counts.");
      if (lines.some((l) => l.cnt < 0 || l.cnt % 1)) return refuse("Count whole pieces, zero or more.");
      for (const l of lines) {
        if (l.cnt === l.exp) continue;
        const waiting = s.revents.find((e) => e.status === "pending" && e.item === l.item && e.ref.startsWith("C-") && (e.from === state || e.to === state));
        if (waiting)
          return refuse(
            `A difference for ${reusableName(s, l.item)} from count ${waiting.ref} is still waiting for approval. Decide it before counting a difference again.`,
          );
      }
      const lost = writeOffState(s);
      let variances = 0;
      let no = "";
      mutate((d) => {
        no = nextCountNo(d);
        d.counts = d.counts.filter((c) => c.id !== options.draftId);
        d.counts.push({ id: "c" + ++d.seq, no, ts: Date.now(), actor: d.cur!, kind: "reusable", loc: state, blind: options.blind, status: "Submitted", lines });
        for (const l of lines) {
          const diff = l.cnt - l.exp;
          if (!diff) continue;
          variances++;
          const reason = `Count #${no}: counted ${l.cnt} in ${state.toLowerCase()}, expected ${l.exp}`;
          d.revents.push({
            id: "e" + ++d.seq,
            no: d.seq,
            ts: Date.now(),
            actor: d.cur!,
            item: l.item,
            qty: Math.abs(diff),
            from: diff < 0 ? state : NEW_STOCK,
            to: diff < 0 ? lost || state : state,
            ref: no,
            reason: `${reason} — ${diff < 0 ? "short" : "found extra"}`,
            status: "pending",
            approver: "",
          });
        }
        audit(
          d,
          `${s.cfg.labels.reusable} count submitted`,
          `${no} · ${state} · ${variances} variance${variances === 1 ? "" : "s"}${options.blind ? " · blind" : ""}`,
        );
      });
      return done(
        variances
          ? `${no} saved. ${variances} variance${variances > 1 ? "s" : ""} sent for review: shortages as write-offs, extras as found stock.`
          : `${no} saved. Everything matches.`,
      );
    },

    submitAssetCount(place: string, lines: CountLine[], options: CountOptions = {}): Result {
      if (!can("count.submit") && !can("asset.manage")) return refuse("Your role can't verify equipment.");
      if (lines.some((l) => l.found === undefined)) return refuse("Mark every asset as found or not found.");
      let missing = 0;
      let changed = 0;
      let no = "";
      mutate((d) => {
        no = nextCountNo(d);
        d.counts = d.counts.filter((c) => c.id !== options.draftId);
        d.counts.push({ id: "c" + ++d.seq, no, ts: Date.now(), actor: d.cur!, kind: "asset", loc: place, status: "Submitted", lines });
        for (const l of lines) {
          const asset = d.assets.find((a) => a.code === l.item);
          if (!asset) continue;
          if (!l.found) {
            missing++;
            d.inc.push({
              id: "x" + ++d.seq,
              no: d.seq,
              ts: Date.now(),
              area: place,
              item: `${asset.name} (${asset.code})`,
              kind: "Missing / not observed",
              qty: 1,
              detail: `Equipment count #${no}${l.note ? ` — ${l.note}` : ""}`,
              by: d.cur!,
              src: "Equipment count",
              status: "Open",
              hist: [],
            });
            asset.hist.push({ ts: Date.now(), by: d.cur!, note: `Not found in count #${no}` });
            continue;
          }
          const note = [l.cond && l.cond !== asset.cond ? `condition ${asset.cond} → ${l.cond}` : "", l.note ?? ""].filter(Boolean).join(" — ");
          if (l.cond && l.cond !== asset.cond) {
            changed++;
            asset.cond = l.cond;
            raiseRepair(d, asset);
          }
          asset.hist.push({ ts: Date.now(), by: d.cur!, note: `Verified in count #${no}${note ? ` (${note})` : ""}` });
        }
        audit(
          d,
          "Equipment count submitted",
          `${no} · ${place} · ${lines.length} assets · ${missing} missing · ${changed} condition change${changed === 1 ? "" : "s"}`,
        );
      });
      return done(
        missing
          ? `${no} saved. ${missing} missing asset${missing > 1 ? "s" : ""} raised as issue${missing > 1 ? "s" : ""}.`
          : `${no} saved. All ${lines.length} assets verified${changed ? `, ${changed} condition update${changed > 1 ? "s" : ""}` : ""}.`,
      );
    },

    // -- Catalogue and recipes ----------------------------------------------
    addItem(item: Omit<Item, "id">): Result {
      if (!can("catalogue.manage")) return refuse("Your role can't change the catalogue.");
      const sku = item.sku.trim().toUpperCase();
      if (!item.name.trim() || !sku) return refuse("Name and SKU are required.");
      if (get().items.some((i) => i.sku === sku)) return refuse("That SKU already exists.");
      mutate((d) => {
        d.items.push({ ...item, sku, name: item.name.trim(), id: "i" + ++d.seq });
        audit(d, "Item added", `${sku} ${item.name} (${item.unit}, ${item.dept})`);
      });
      return done(`${item.name} added to the catalogue.`);
    },

    updateItem(itemId: string, patch: Partial<Omit<Item, "id">>): Result {
      if (!can("catalogue.manage")) return refuse("Your role can't change the catalogue.");
      if (patch.name !== undefined && !patch.name.trim()) return refuse("Name can't be empty.");
      mutate((d) => {
        const item = itemById(d, itemId)!;
        Object.assign(item, patch);
        audit(d, "Item updated", `${item.sku} ${item.name}`);
      });
      return done("Item updated.");
    },

    saveRecipe(input: Pick<Recipe, "name" | "kind" | "dept" | "output" | "lines"> & { id?: string }): Result {
      const s = get();
      if (!can("catalogue.manage")) return refuse("Your role can't edit recipes.");
      const name = input.name.trim();
      const lines = input.lines.filter((l) => l.item).map((l) => ({ item: l.item, qty: round3(l.qty) }));
      if (!name) return refuse("Give it a name.");
      if (s.recipes.some((r) => r.id !== input.id && r.name.toLowerCase() === name.toLowerCase())) return refuse("A recipe with that name already exists.");
      if (!lines.length) return refuse("Add at least one component.");
      if (lines.some((l) => !(l.qty > 0))) return refuse("Each component needs a quantity above zero.");
      if (new Set(lines.map((l) => l.item)).size !== lines.length) return refuse("Each component can appear only once.");
      if (input.kind === "kit") {
        if (!input.output) return refuse("Choose the catalogue item this kit produces.");
        if (lines.some((l) => l.item === input.output)) return refuse("A kit can't contain itself.");
      }
      let wasActive = false;
      const fields = { name, kind: input.kind, dept: input.dept, output: input.kind === "kit" ? input.output : undefined, lines };
      mutate((d) => {
        if (input.id) {
          const recipe = d.recipes.find((r) => r.id === input.id)!;
          wasActive = recipe.active;
          // Any change sends it back for testing by someone else.
          Object.assign(recipe, fields, { active: false, activatedBy: undefined, activatedAt: undefined, editedBy: d.cur });
          audit(d, "Recipe changed", `${name}${wasActive ? " — deactivated until re-tested" : ""}`);
        } else {
          d.recipes.push({ id: "rc-" + ++d.seq, ...fields, active: false, editedBy: d.cur! });
          audit(d, "Recipe added", `${name} · ${lines.length} components`);
        }
      });
      return done(
        input.id
          ? `${name} saved${wasActive ? ". It's inactive again until a reviewer re-tests and activates it." : "."}`
          : `${name} saved as a draft. A reviewer activates it once it's been tested.`,
      );
    },

    setRecipeActive(recipeId: string, active: boolean): Result {
      const s = get();
      const recipe = s.recipes.find((r) => r.id === recipeId)!;
      if (!can("approval.decide")) return refuse("Only an approver can activate or pause recipes.");
      if (active && recipe.editedBy === s.cur) return refuse("You last edited this recipe. Someone else must test and activate it.");
      mutate((d) => {
        const target = d.recipes.find((r) => r.id === recipeId)!;
        target.active = active;
        if (active) {
          target.activatedBy = d.cur!;
          target.activatedAt = Date.now();
        }
        audit(d, active ? "Recipe activated" : "Recipe paused", target.name);
      });
      return done(active ? `${recipe.name} is live. Sales through it now deduct stock.` : `${recipe.name} paused. It no longer deducts stock.`);
    },

    /** Record a recipe sale or assemble kits, deducting ingredients first-expiry-first-out. */
    recordRecipe(recipeId: string, count: number, from: string, ref: string, to?: string): Result {
      const s = get();
      const recipe = s.recipes.find((r) => r.id === recipeId)!;
      if (!recipe.active) return refuse("This recipe isn't active yet. A reviewer must test and activate it first.");
      if (!can("stock.use") || (!can("stock.all_depts") && recipe.dept !== me().dept))
        return refuse(`Only ${recipe.dept} staff (or roles covering every department) can use this.`);
      if (!(count > 0) || count % 1) return refuse("Enter a whole number.");
      const given = ref.trim();
      if (recipe.kind === "menu" && !given) return refuse("Enter the sale reference (POS receipt or day batch) so it can't be deducted twice.");
      if (recipe.kind === "kit" && !to) return refuse("Choose where the finished kits go.");
      if (given) {
        const family = recipe.kind === "menu" ? "sales" : "kit-make";
        const used = s.mv.find((m) => m.ref.toLowerCase() === given.toLowerCase() && refFamily(m.type) === family && m.status !== "rejected");
        if (used) return refuse(`Reference ${given} was already recorded (#${used.no}). Not deducted again.`);
      }

      const map = balances(s);
      const anywhere = from === "*";
      const taken: { item: string; loc: string; batch: string; qty: number }[] = [];
      const short: string[] = [];
      for (const l of recipe.lines) {
        const item = itemById(s, l.item)!;
        const need = round3(l.qty * count);
        const plan = fefo(s, l.item, need, from, map);
        if (!plan) {
          const have = anywhere ? onHand(s, l.item, map) : [...map].filter(([key]) => key.startsWith(`${l.item}|${from}|`)).reduce((sum, [, q]) => sum + q, 0);
          short.push(`${item.name}: need ${fq(need)} ${item.unit}, have ${fq(have)}`);
          continue;
        }
        taken.push(...plan.map((p) => ({ item: l.item, ...p })));
      }
      if (short.length) return refuse(`Not enough ${anywhere ? "in stock" : `at ${locationName(s, from)}`}. ${short.join("; ")}.`);

      const reference = given || `KIT-${s.seq + 1}`;
      mutate((d) => {
        const line = (type: MoveType, item: string, qty: number, fromLoc: string, toLoc: string, batch: string, reason: string) =>
          d.mv.push({
            id: "m" + ++d.seq,
            no: d.seq,
            ts: Date.now(),
            actor: d.cur!,
            type: type.key,
            item,
            qty,
            from: fromLoc,
            to: toLoc,
            batch,
            expiry: "",
            ref: reference,
            reason,
            status: "posted",
            approver: "",
          });
        const type = recipe.kind === "menu" ? RECIPE_TYPE : KIT_USE_TYPE;
        for (const t of taken) line(type, t.item, t.qty, t.loc, "", t.batch, `${count} × ${recipe.name}`);
        if (recipe.kind === "kit") line(KIT_MAKE_TYPE, recipe.output!, count, "", to!, "", `Assembled from ${recipe.lines.length} components`);
        audit(
          d,
          recipe.kind === "menu" ? "Recipe sale recorded" : "Kits assembled",
          `${count} × ${recipe.name} · ${reference} · ${taken.length} component line${taken.length === 1 ? "" : "s"}`,
        );
      });
      return done(
        recipe.kind === "menu"
          ? `${count} × ${recipe.name} recorded. Ingredients deducted from ${anywhere ? "stock, soonest expiry first" : locationName(s, from)}.`
          : `${count} × ${recipe.name} assembled into ${locationName(s, to!)}.`,
      );
    },

    // -- Equipment ----------------------------------------------------------
    registerAsset(asset: Omit<Asset, "hist" | "retired">): Result {
      const s = get();
      if (!can("asset.manage")) return refuse("Your role can't register equipment.");
      const code = asset.code.trim().toUpperCase();
      const serial = asset.serial.trim();
      if (!code || !asset.name.trim()) return refuse("Asset code and name are required.");
      if (s.assets.some((a) => a.code === code)) return refuse(`Asset code ${code} is already used.`);
      if (serial && s.assets.some((a) => a.serial && a.serial.toLowerCase() === serial.toLowerCase())) return refuse(`Serial ${serial} is already registered.`);
      if (asset.cost !== undefined && asset.cost < 0) return refuse("Cost can't be negative.");
      mutate((d) => {
        d.assets.push({ ...asset, code, name: asset.name.trim(), serial, hist: [{ ts: Date.now(), by: d.cur!, note: `Registered at ${asset.where}` }] });
        raiseRepair(d, d.assets.at(-1)!);
        audit(d, "Equipment registered", `${code} ${asset.name} · ${asset.where}${serial ? ` · ${serial}` : ""}`);
      });
      return done(`${code} registered.`);
    },

    updateAsset(code: string, patch: Pick<Asset, "cond" | "inst" | "where">, note: string): Result {
      if (!can("asset.manage")) return refuse("Your role can't update equipment.");
      const asset = get().assets.find((a) => a.code === code)!;
      const changes: string[] = [];
      if (patch.cond !== asset.cond) changes.push(`condition ${asset.cond} → ${patch.cond}`);
      if (patch.inst !== asset.inst) changes.push(patch.inst ? "installed" : "uninstalled");
      if (patch.where !== asset.where) changes.push(`moved ${asset.where} → ${patch.where}`);
      if (!changes.length) return refuse("Nothing changed.");
      const summary = changes.join(", ") + (note.trim() ? ` — ${note.trim()}` : "");
      mutate((d) => {
        const target = d.assets.find((a) => a.code === code)!;
        const wasWorking = target.cond;
        Object.assign(target, patch);
        target.hist.push({ ts: Date.now(), by: d.cur!, note: summary });
        if (patch.cond !== wasWorking) raiseRepair(d, target);
        audit(d, "Equipment updated", `${code} ${target.name}: ${summary}`);
      });
      return done("Equipment updated. Purchase quantity unchanged.");
    },

    editAssetDetails(code: string, patch: Partial<Omit<Asset, "code" | "hist" | "retired">>): Result {
      const s = get();
      if (!can("asset.manage")) return refuse("Your role can't edit equipment.");
      if (patch.serial && s.assets.some((a) => a.code !== code && a.serial && a.serial.toLowerCase() === patch.serial!.toLowerCase()))
        return refuse("That serial is already registered.");
      mutate((d) => {
        const target = d.assets.find((a) => a.code === code)!;
        Object.assign(target, patch);
        target.hist.push({ ts: Date.now(), by: d.cur!, note: "Details edited" });
        audit(d, "Equipment details edited", code);
      });
      return done("Details saved.");
    },

    /** Asks for equipment to be retired. It stays in service until someone else approves. */
    retireAsset(code: string, reason: string): Result {
      if (!can("asset.manage")) return refuse("Your role can't retire equipment.");
      if (!reason.trim()) return refuse("Say why it's being retired (disposed, sold, stolen, beyond repair).");
      const asset = get().assets.find((a) => a.code === code)!;
      if (asset.retired) return refuse("This equipment is already retired.");
      if (pendingRetirement(asset)) return refuse("A retirement request for this is already waiting.");
      if (hasOpenAssetIssue(get(), code)) return refuse("Close its open issues first.");
      mutate((d) => {
        const target = d.assets.find((a) => a.code === code)!;
        (target.retirements ??= []).push({ id: "t" + ++d.seq, ts: Date.now(), actor: d.cur!, reason: reason.trim(), status: "pending", approver: "" });
        target.hist.push({ ts: Date.now(), by: d.cur!, note: `Retirement requested — ${reason.trim()}` });
        audit(d, "Requested equipment retirement", `${code} ${target.name} — ${reason.trim()}`);
      });
      return done(`${code} sent for approval. It stays in service until someone else approves.`);
    },

    // -- Workspace settings -------------------------------------------------
    updateProfile(
      patch: Partial<Pick<OrgConfig, "name" | "short" | "tagline" | "currency" | "timezone" | "locale" | "labels">> & { modules?: Modules },
    ): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can change workspace settings.");
      if (patch.name !== undefined && !patch.name.trim()) return refuse("The organisation needs a name.");
      mutate((d) => {
        const { labels, ...rest } = patch;
        Object.assign(d.cfg, rest);
        if (labels) d.cfg.labels = { ...d.cfg.labels, ...labels };
        audit(d, "Settings changed", Object.keys(patch).join(", "));
      });
      setFormat(get().cfg);
      return done("Settings saved.");
    },

    listAdd(list: ListKey, value: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can change this list.");
      const next = value.trim();
      if (!next) return refuse("Enter a name.");
      if (get().cfg[list].some((x) => x.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      mutate((d) => {
        d.cfg[list].push(next);
        audit(d, "Settings changed", `Added “${next}” to ${LIST_NAMES[list]}`);
      });
      return done(`“${next}” added.`);
    },

    listRename(list: ListKey, from: string, to: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can change this list.");
      const next = to.trim();
      if (!next) return refuse("Enter a name.");
      if (next === from) return done("No change.");
      if (get().cfg[list].includes(next)) return refuse(`“${next}” already exists.`);
      mutate((d) => {
        d.cfg[list] = d.cfg[list].map((x) => (x === from ? next : x));
        // Records refer to these by name, so carry the rename through.
        if (list === "departments") {
          for (const i of d.items) if (i.dept === from) i.dept = next;
          for (const u of d.users) if (u.dept === from) u.dept = next;
          for (const r of d.recipes) if (r.dept === from) r.dept = next;
        }
        if (list === "units") for (const i of d.items) if (i.unit === from) i.unit = next;
        if (list === "assetPlaces" || list === "issueAreas") renamePlace(d, from, next);
        if (list === "spaceKinds") for (const x of d.cfg.spaces) if (x.kind === from) x.kind = next;
        if (list === "assetCategories") for (const a of d.assets) if (a.category === from) a.category = next;
        audit(d, "Settings changed", `Renamed “${from}” to “${next}” in ${LIST_NAMES[list]}`);
      });
      return done("Renamed. Existing records were updated.");
    },

    listRemove(list: ListKey, value: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can change this list.");
      const s = get();
      const inUse = {
        departments: () => s.items.some((i) => i.dept === value),
        units: () => s.items.some((i) => i.unit === value),
        assetPlaces: () => s.assets.some((a) => a.where === value && !a.retired),
        spaceKinds: () => s.cfg.spaces.some((x) => x.kind === value),
        assetCategories: () => s.assets.some((a) => a.category === value && !a.retired),
        issueAreas: () => false,
      }[list]();
      if (inUse) return refuse(`“${value}” is still in use, so it can't be removed. Move or rename what uses it first.`);
      if (s.cfg[list].length <= 1 && list !== "issueAreas") return refuse("Keep at least one entry.");
      mutate((d) => {
        d.cfg[list] = d.cfg[list].filter((x) => x !== value);
        audit(d, "Settings changed", `Removed “${value}” from ${LIST_NAMES[list]}`);
      });
      return done(`“${value}” removed.`);
    },

    addLocation(name: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can add locations.");
      const next = name.trim();
      const s = get();
      if (!next) return refuse("Enter a name.");
      if (s.cfg.locations.some((l) => l.name.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      mutate((d) => {
        d.cfg.locations.push({ id: "loc-" + ++d.seq, name: next });
        audit(d, "Location added", next);
      });
      return done(`${s.cfg.labels.location} “${next}” added.`);
    },

    renameLocation(locationId: string, name: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can rename locations.");
      const next = name.trim();
      if (!next) return refuse("Enter a name.");
      if (get().cfg.locations.some((l) => l.id !== locationId && l.name.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      mutate((d) => {
        const location = d.cfg.locations.find((l) => l.id === locationId)!;
        const previous = location.name;
        audit(d, "Location renamed", `${previous} → ${next}`);
        location.name = next;
        renamePlace(d, previous, next);
      });
      return done("Renamed.");
    },

    removeLocation(locationId: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can remove locations.");
      const s = get();
      const label = s.cfg.labels.location.toLowerCase();
      if ([...balances(s)].some(([key, qty]) => key.split("|")[1] === locationId && qty !== 0))
        return refuse(`This ${label} still holds stock. Transfer it out first.`);
      if (s.mv.some((m) => m.status === "pending" && (m.from === locationId || m.to === locationId)))
        return refuse(`A movement waiting for approval uses this ${label}. Decide it first.`);
      if (s.items.some((i) => i.home === locationId)) return refuse(`Some items use this as their default ${label}. Change them in the catalogue first.`);
      if (s.cfg.locations.length <= 1) return refuse("Keep at least one location.");
      mutate((d) => {
        const location = d.cfg.locations.find((l) => l.id === locationId)!;
        d.cfg.locations = d.cfg.locations.filter((l) => l.id !== locationId);
        audit(d, "Location removed", location.name);
      });
      return done("Removed. Its history stays in the ledger.");
    },

    saveSpace(input: Pick<Space, "name" | "kind" | "template"> & { id?: string }): Result {
      const s = get();
      const labels = s.cfg.labels;
      if (!can("space.manage")) return refuse(`Your role can't set up ${labels.spaces.toLowerCase()}.`);
      const name = input.name.trim();
      if (!name) return refuse(`Give the ${labels.space.toLowerCase()} a name.`);
      if (s.cfg.spaces.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== input.id))
        return refuse(`A ${labels.space.toLowerCase()} called “${name}” already exists.`);
      if (!s.cfg.checklistTemplates.some((t) => t.key === input.template)) return refuse("Choose a checklist template.");
      mutate((d) => {
        if (input.id) {
          const space = d.cfg.spaces.find((x) => x.id === input.id)!;
          const previous = space.name;
          Object.assign(space, { name, kind: input.kind, template: input.template });
          if (previous !== name) renamePlace(d, previous, name);
          audit(d, `${labels.space} updated`, name);
        } else {
          d.cfg.spaces.push({ id: "sp-" + ++d.seq, name, kind: input.kind, template: input.template });
          audit(d, `${labels.space} added`, `${name} · ${input.kind}`);
        }
      });
      return done(input.id ? `${name} updated.` : `${name} added. It's due its first ${labels.checklist.toLowerCase()}.`);
    },

    setSpaceArchived(spaceId: string, archived: boolean): Result {
      const s = get();
      const labels = s.cfg.labels;
      if (!can("space.manage")) return refuse(`Your role can't set up ${labels.spaces.toLowerCase()}.`);
      const space = s.cfg.spaces.find((x) => x.id === spaceId)!;
      if (archived && s.inc.some((i) => i.area === space.name && i.status !== "Resolved"))
        return refuse(`${space.name} has open issues. Resolve them before archiving.`);
      if (archived && s.assets.some((a) => a.where === space.name && !a.retired))
        return refuse(`${space.name} still has registered equipment. Move or retire it first.`);
      mutate((d) => {
        d.cfg.spaces.find((x) => x.id === spaceId)!.archived = archived;
        audit(d, archived ? `${labels.space} archived` : `${labels.space} restored`, space.name);
      });
      return done(archived ? `${space.name} archived. Its history is kept.` : `${space.name} restored.`);
    },

    saveTemplate(input: { key?: string; name: string; lines: TemplateLine[] }): Result & { key?: string } {
      if (!can("space.manage")) return refuse("Your role can't edit checklist templates.");
      const name = input.name.trim();
      const lines = input.lines.map((l) => ({ n: l.n.trim(), e: Math.max(0, Math.round(l.e)) })).filter((l) => l.n);
      if (!name) return refuse("Give the template a name.");
      if (!lines.length) return refuse("Add at least one item to check.");
      if (new Set(lines.map((l) => l.n.toLowerCase())).size !== lines.length) return refuse("Each item can appear only once.");
      if (lines.some((l) => l.e < 1)) return refuse("Expected quantity must be at least 1.");
      let key = input.key ?? "";
      mutate((d) => {
        if (input.key) {
          Object.assign(d.cfg.checklistTemplates.find((t) => t.key === input.key)!, { name, lines });
          audit(d, "Checklist template updated", `${name} · ${lines.length} items`);
        } else {
          key = slug(name) + "-" + ++d.seq;
          d.cfg.checklistTemplates.push({ key, name, lines });
          audit(d, "Checklist template added", `${name} · ${lines.length} items`);
        }
      });
      return { ...done(`Template “${name}” saved. Future ${get().cfg.labels.checklists.toLowerCase()} use it; past ones are unchanged.`), key };
    },

    removeTemplate(key: string): Result {
      if (!can("space.manage")) return refuse("Your role can't edit checklist templates.");
      const s = get();
      if (s.cfg.spaces.some((x) => x.template === key)) return refuse(`Some ${s.cfg.labels.spaces.toLowerCase()} use this template. Switch them first.`);
      mutate((d) => {
        d.cfg.checklistTemplates = d.cfg.checklistTemplates.filter((t) => t.key !== key);
        audit(d, "Checklist template removed", key);
      });
      return done("Template removed.");
    },

    setChecklistTypes(types: string[]): Result {
      if (!can("space.manage")) return refuse("Your role can't edit checklist types.");
      const next = types.map((t) => t.trim()).filter(Boolean);
      if (!next.length) return refuse("Keep at least one type.");
      mutate((d) => {
        d.cfg.checklistTypes = [...new Set(next)];
        audit(d, "Settings changed", `Checklist types: ${next.join(", ")}`);
      });
      return done("Checklist types saved.");
    },

    saveUser(input: { id?: string; name: string; role: string; dept: string; email?: string }): Result {
      const s = get();
      if (!can("settings.manage")) return refuse("Only an administrator can manage staff.");
      const name = input.name.trim();
      const email = input.email?.trim();
      if (!name) return refuse("Enter the person's name.");
      if (!s.cfg.roles.some((r) => r.key === input.role)) return refuse("Choose a role.");
      if (email && !EMAIL.test(email)) return refuse("That email address doesn't look right.");
      if (input.id === s.cur && !roleOf(s, input.role).perms.includes("settings.manage")) return refuse("You can't remove your own administrator access.");
      const fields = { name, role: input.role, dept: input.dept.trim() || "—", email };
      mutate((d) => {
        if (input.id) {
          Object.assign(d.users.find((u) => u.id === input.id)!, fields);
          audit(d, "Staff updated", `${name} · ${roleOf(d, input.role).label}`);
        } else {
          d.users.push({ id: "u-" + ++d.seq, ...fields, active: true });
          audit(d, "Staff added", `${name} · ${roleOf(d, input.role).label}`);
        }
      });
      return done(input.id ? `${name} updated.` : `${name} added. They can now sign in.`);
    },

    setUserActive(userId: string, active: boolean): Result {
      const s = get();
      if (!can("settings.manage")) return refuse("Only an administrator can manage staff.");
      if (userId === s.cur) return refuse("You can't deactivate yourself.");
      mutate((d) => {
        const user = d.users.find((u) => u.id === userId)!;
        user.active = active;
        audit(d, active ? "Staff reactivated" : "Staff deactivated", user.name);
      });
      return done(active ? "Access restored." : "Access removed. Their past records stay in the audit trail.");
    },

    addRole(label: string, copyFrom?: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can add roles.");
      const next = label.trim();
      if (!next) return refuse("Enter a role name.");
      if (get().cfg.roles.some((r) => r.label.toLowerCase() === next.toLowerCase())) return refuse("That role already exists.");
      mutate((d) => {
        d.cfg.roles.push({ key: slug(next) + "-" + ++d.seq, label: next, perms: copyFrom ? [...roleOf(d, copyFrom).perms] : ["issue.report"] });
        audit(d, "Role added", next);
      });
      return done(`Role “${next}” added. Tick its permissions below.`);
    },

    togglePerm(roleKey: string, perm: Permission): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can change permissions.");
      const role = roleOf(get(), roleKey);
      const has = role.perms.includes(perm);
      if (has && perm === "settings.manage" && me().role === roleKey) return refuse("You can't remove administrator access from your own role.");
      mutate((d) => {
        const target = d.cfg.roles.find((r) => r.key === roleKey)!;
        target.perms = has ? target.perms.filter((p) => p !== perm) : [...target.perms, perm];
        audit(d, "Permission changed", `${target.label}: ${has ? "removed" : "granted"} ${PERMISSIONS[perm]}`);
      });
      return done(`${has ? "Removed" : "Granted"}: ${role.label}.`);
    },

    removeRole(roleKey: string): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can remove roles.");
      if (get().users.some((u) => u.role === roleKey)) return refuse("Staff still hold this role. Reassign them first.");
      mutate((d) => {
        const role = d.cfg.roles.find((r) => r.key === roleKey)!;
        d.cfg.roles = d.cfg.roles.filter((r) => r.key !== roleKey);
        audit(d, "Role removed", role.label);
      });
      return done("Role removed.");
    },

    updateMoveType(key: string, patch: { label?: string; reason?: boolean; approval?: MoveType["approval"] | null }): Result {
      if (!can("settings.manage")) return refuse("Only an administrator can change movement rules.");
      if (patch.approval && patch.approval !== "always" && !(patch.approval.above > 0)) return refuse("The approval limit must be more than zero.");
      mutate((d) => {
        const type = d.cfg.moveTypes.find((t) => t.key === key)!;
        // Fix how past movements are classed before the rule changes under them.
        for (const m of d.mv) if (m.type === key) m.writeOff ??= isWriteOffType(type);
        if (patch.label?.trim()) type.label = patch.label.trim();
        if (patch.reason !== undefined) type.reason = patch.reason;
        if (patch.approval === null) delete type.approval;
        else if (patch.approval !== undefined) type.approval = patch.approval;
        const approval = type.approval === "always" ? "always" : type.approval ? `above ${type.approval.above}` : "not needed";
        audit(d, "Movement rule changed", `${type.label}: approval ${approval}, reason ${type.reason ? "required" : "optional"}`);
      });
      return done("Rule saved.");
    },
  };
  return actions;
}

export type Actions = ReturnType<typeof createActions>;
