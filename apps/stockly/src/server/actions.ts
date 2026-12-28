// The same actions the screens already call, carried out by the server. Anything the server can't do yet says so.
import { type Actions, type CountOptions, type ListKey, type MoveInput, type Result } from "../lib/actions";
import {
  isWriteOffType,
  itemById,
  moveType,
  type CountKind,
  type CountLine,
  type Item,
  type Recipe,
  type InspectionLine,
  type MoveType,
  type Space,
  type TemplateLine,
  type Asset,
} from "../lib/domain";
import { ServerError, server, type ItemFields } from "./api";
import { type ServerState } from "./workspace";

const refuse = (msg: string): Result => ({ ok: false, msg });

interface Hooks {
  current(): ServerState;
  /** Read the server's records again. */
  refresh(): Promise<void>;
  ended(): void;
}

const pick = (c: { name: string; short: string; tagline: string; currency: string; timezone: string; locale: string }) => ({
  name: c.name,
  short: c.short,
  tagline: c.tagline,
  currency: c.currency,
  timezone: c.timezone,
  locale: c.locale,
});

export function serverActions(hooks: Hooks): Actions {
  // One request id per distinct submission, kept until it succeeds: pressing the button again after a lost reply
  // cannot record it twice.
  const ids = new Map<string, string>();

  async function send(key: string, run: (requestId: string) => Promise<string>): Promise<Result> {
    const requestId = ids.get(key) ?? crypto.randomUUID();
    ids.set(key, requestId);
    try {
      const msg = await run(requestId);
      ids.delete(key);
      await hooks.refresh().catch(() => {});
      return { ok: true, msg };
    } catch (error) {
      const failure = error as ServerError;
      if (failure.code === "SIGNED_OUT") {
        hooks.ended();
        return refuse("Your sign-in ended. Sign in again.");
      }
      if (failure.code === "SERVER_UNAVAILABLE")
        return refuse("No reply from the server, so it may or may not have gone through. Try again: it won't be counted twice.");
      ids.delete(key);
      await hooks.refresh().catch(() => {});
      // The server counts in small units, so its own figures would mislead.
      return refuse(failure.code === "INSUFFICIENT_STOCK" ? "Not enough stock there. The figures have been refreshed." : failure.message);
    }
  }

  /** Units that are measured in fractions are held on the server in their small unit. */
  const factorFor = (unit: string) => (unit === "kg" || unit === "L" ? 1000 : 1);

  function fields(item: Omit<Item, "id">, factor: number): ItemFields {
    const { departmentIds } = hooks.current();
    return {
      name: item.name.trim(),
      departmentId: departmentIds[item.dept] ?? null,
      unit: item.unit,
      factor,
      reorder: item.reorder,
      cost: item.cost ?? 0,
      home: item.home,
      track: !!item.track,
      size: item.size ?? "",
    };
  }

  function sendCount(loc: string, lines: CountLine[], options: CountOptions, submit: boolean): Promise<Result> | Result {
    const { factors } = hooks.current();
    if (!lines.length) return refuse("There is nothing on this sheet.");
    if (lines.some((l) => l.cnt < 0)) return refuse("Counted quantities can't be negative.");
    const small = (item: string, quantity: number) => Math.round(quantity * (factors[item] || 1));
    const sheet = {
      draftId: options.draftId ?? null,
      locationId: loc,
      blind: !!options.blind,
      partial: !!options.partial,
      submit,
      lines: lines.map((l) => ({ itemId: l.item, expected: small(l.item, l.exp), counted: Number.isFinite(l.cnt) ? small(l.item, l.cnt) : null })),
    };
    return send(`count ${JSON.stringify(sheet)}`, async (requestId) => {
      await server.count({ ...sheet, requestId });
      if (!submit) return "Draft saved. Pick it up from Drafts to finish the count.";
      const differences = sheet.lines.filter((l) => l.counted !== l.expected).length;
      return differences
        ? `Count saved. ${differences} difference${differences > 1 ? "s" : ""} sent for review; balances unchanged until approved.`
        : "Count saved. Everything matches.";
    });
  }

  /** A change to rooms or issues. Those that create something carry a request id, so a retry does nothing twice. */
  /** The five pick-lists as they stand now, with one of them replaced. */
  function withList(list: ListKey, entries: string[]) {
    const { cfg } = hooks.current().state;
    return {
      units: cfg.units,
      spaceKinds: cfg.spaceKinds,
      assetCategories: cfg.assetCategories,
      assetPlaces: cfg.assetPlaces,
      issueAreas: cfg.issueAreas,
      [list]: entries,
    };
  }

  function saveList(list: ListKey, entries: string[], done: string) {
    const { cfg } = hooks.current().state;
    const lists = {
      units: cfg.units,
      spaceKinds: cfg.spaceKinds,
      assetCategories: cfg.assetCategories,
      assetPlaces: cfg.assetPlaces,
      issueAreas: cfg.issueAreas,
      [list]: entries,
    };
    return send(`lists ${JSON.stringify(lists)}`, async () => (await server.settings("lists", { lists }), done));
  }

  function room(action: string, change: object, done: string) {
    return send(`${action} ${JSON.stringify(change)}`, async (requestId) => {
      await server.room(action, ["check", "issue", "supply"].includes(action) ? { ...change, requestId } : change);
      return done;
    });
  }

  /** Counting one linen state: a shortage becomes a write-off waiting for approval, an extra becomes found stock. */
  function sendLinenCount(state: string, lines: CountLine[], options: CountOptions, submit: boolean) {
    if (lines.some((l) => Number.isFinite(l.cnt) && (l.cnt < 0 || l.cnt % 1))) return refuse("Count whole pieces, zero or more.");
    const sheet = {
      draftId: options.draftId ?? null,
      state,
      blind: !!options.blind,
      submit,
      lines: lines.map((l) => ({ itemId: l.item, expected: l.exp, counted: Number.isFinite(l.cnt) ? l.cnt : null })),
    };
    return send(`linen-count ${JSON.stringify(sheet)}`, async (requestId) => {
      await server.linen("count", { ...sheet, requestId });
      if (!submit) return "Draft saved. Pick it up from Drafts to finish the count.";
      const differences = sheet.lines.filter((l) => l.counted !== l.expected).length;
      return differences
        ? `Count saved. ${differences} difference${differences > 1 ? "s" : ""} sent for review: shortages as write-offs, extras as found stock.`
        : "Count saved. Everything matches.";
    });
  }

  const assetId = (code: string) => hooks.current().state.assets.find((a) => a.code === code)?.id;
  const optional = (text?: string) => (text && text.trim() ? text.trim() : "");
  function equipment(action: string, change: object, done: string) {
    return send(`${action} ${JSON.stringify(change)}`, async (requestId) => {
      await server.equipment(action, ["retire", "count"].includes(action) ? { ...change, requestId } : change);
      return done;
    });
  }
  function linen(action: string, change: object, done: string) {
    return send(`${action} ${JSON.stringify(change)}`, async (requestId) => {
      await server.linen(action, ["receive", "move"].includes(action) ? { ...change, requestId } : change);
      return done;
    });
  }

  const supported: Partial<Record<keyof Actions, unknown>> = {
    async addItem(item: Omit<Item, "id">) {
      const sku = item.sku.trim().toUpperCase();
      if (!item.name.trim() || !sku) return refuse("Name and SKU are required.");
      if (hooks.current().state.items.some((i) => i.sku === sku)) return refuse("That SKU already exists.");
      return send(`item ${sku}`, async () => {
        await server.addItem({ sku, ...fields(item, factorFor(item.unit)) });
        return `${item.name.trim()} added to the catalogue.`;
      });
    },
    async updateItem(id: string, patch: Partial<Omit<Item, "id">>) {
      const { state, factors } = hooks.current();
      const item = { ...itemById(state, id)!, ...patch };
      if (!item.name.trim()) return refuse("Name can't be empty.");
      // The server holds quantities in the smallest unit (grams, millilitres). Another unit counted the same way, such as bottle to
      // crate, only changes the word. Moving between a measured unit (kg, L) and a counted one would change what every figure
      // means, so it is allowed only while nothing has been stocked or used in a recipe.
      const before = factors[id] || 1;
      const factor = patch.unit === undefined ? before : factorFor(item.unit);
      if (factor !== before && (state.mv.some((m) => m.item === id) || state.recipes.some((r) => r.lines.some((l) => l.item === id))))
        return refuse(`${item.name} already has stock history or is in a recipe, so it can only change to a unit counted the same way. Pick another ${before > 1 ? "measured" : "counted"} unit, or add a new item.`);
      return send(`item-change ${id} ${JSON.stringify(patch)}`, async () => {
        await server.changeItem({ id, ...fields(item, factor) });
        return "Item updated.";
      });
    },
    async postMove(input: MoveInput) {
      const { state, factors } = hooks.current();
      const item = itemById(state, input.item);
      if (!item) return refuse("Choose an item.");
      const quantity = input.qty * (factors[item.id] || 1);
      if (!(input.qty > 0) || Math.abs(quantity - Math.round(quantity)) > 1e-6)
        return refuse((factors[item.id] || 1) > 1 ? `The smallest amount is 0.001 ${item.unit}.` : `Enter a whole number of ${item.unit}.`);
      const type = moveType(state, input.type);
      const writeOff = isWriteOffType(type);
      const receiving = !!type.to && !type.from;
      const transfer = !!type.to && !!type.from;
      const location = receiving ? input.to : input.from;
      if (transfer && input.to === input.from) return refuse("Choose a different place to move it to.");
      const reason = [input.ref, input.reason]
        .map((x) => x.trim())
        .filter(Boolean)
        .join(" · ");
      if (writeOff && !reason) return refuse("Say what happened.");
      const line = { itemId: item.id, locationId: location, quantity: Math.round(quantity), reason, ...(transfer && { toLocationId: input.to }) };
      return send(`${input.type} ${JSON.stringify(line)}`, async (requestId) => {
        if (writeOff) {
          await server.askWriteOff({ ...line, requestId });
          return "Sent for approval. Stock changes only if someone else approves it.";
        }
        const result = await server.record({ ...line, requestId, kind: receiving ? "RECEIVE" : transfer ? "TRANSFER" : type.key === "ret" ? "RETURN" : "USE" });
        if (result.waiting) return "Sent for approval. Stock changes only if someone else approves it.";
        return result.alreadyRecorded ? "Already recorded." : "Recorded on the server.";
      });
    },
    async saveSpace(input: Pick<Space, "name" | "kind" | "template"> & { id?: string }) {
      const space = { id: input.id ?? null, name: input.name.trim(), kind: input.kind, template: input.template };
      if (!space.name) return refuse("Give the room a name.");
      return room("space", space, input.id ? `${space.name} updated.` : `${space.name} added.`);
    },
    async setSpaceArchived(id: string, archived: boolean) {
      return room("archive", { id, archived }, archived ? "Archived. Its history is kept." : "Restored.");
    },
    async saveTemplate(input: { key?: string; name: string; lines: TemplateLine[] }) {
      const { cfg } = hooks.current().state;
      const name = input.name.trim();
      const lines = input.lines.map((l) => ({ n: l.n.trim(), e: Math.max(0, Math.round(l.e)) })).filter((l) => l.n);
      if (!name) return refuse("Give the template a name.");
      if (!lines.length) return refuse("Add at least one item to check.");
      if (new Set(lines.map((l) => l.n.toLowerCase())).size !== lines.length) return refuse("Each item can appear only once.");
      if (lines.some((l) => l.e < 1)) return refuse("Expected quantity must be at least 1.");
      const slug =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "")
          .slice(0, 60) || "checklist";
      const key = input.key ?? (cfg.checklistTemplates.some((t) => t.key === slug) ? `${slug}-${Date.now().toString(36)}` : slug);
      const others = cfg.checklistTemplates.filter((t) => t.key !== key);
      const change = { checklistTemplates: [...others, { key, name, lines }], checklistTypes: cfg.checklistTypes };
      return { ...(await room("checklists", change, `Template “${name}” saved.`)), key };
    },
    async updateProfile(patch: Record<string, any>) {
      if (patch.name !== undefined && !String(patch.name).trim()) return refuse("The organisation needs a name.");
      const { cfg } = hooks.current().state;
      const next = { ...pick(cfg), ...patch, labels: { ...cfg.labels, ...patch.labels }, modules: { ...cfg.modules, ...patch.modules } };
      const change = { ...next, name: String(next.name).trim(), short: String(next.short).trim().toUpperCase() };
      return send(`profile ${JSON.stringify(change)}`, async () => {
        await server.settings("profile", change);
        return "Settings saved.";
      });
    },
    async updateMoveType(key: string, patch: { label?: string; reason?: boolean; approval?: MoveType["approval"] | null }) {
      const { cfg } = hooks.current().state;
      const kindOf = (t: MoveType) => (t.to && !t.from ? "receive" : t.from && t.to ? "transfer" : t.key === "ret" ? "return" : "use");
      const target = cfg.moveTypes.find((t) => t.key === key);
      if (!target || isWriteOffType(target)) return refuse("That rule can't be changed.");
      if (patch.approval && patch.approval !== "always" && !(patch.approval.above >= 1)) return refuse("The approval limit must be at least 1.");
      if (patch.label !== undefined && !patch.label.trim()) return refuse("Give the movement a name.");
      const rules: Record<string, unknown> = {};
      for (const t of cfg.moveTypes.filter((t) => !isWriteOffType(t))) {
        const own = t.key === key;
        rules[kindOf(t)] = {
          label: own ? (patch.label?.trim() ?? t.label) : t.label,
          reason: own ? (patch.reason ?? !!t.reason) : !!t.reason,
          approval: own ? (patch.approval === undefined ? (t.approval ?? null) : patch.approval) : (t.approval ?? null),
        };
      }
      return send(`rules ${JSON.stringify(rules)}`, async () => (await server.settings("rules", { rules }), "Rule saved."));
    },
    async listAdd(list: ListKey, value: string) {
      const next = value.trim();
      if (!next) return refuse("Enter a name.");
      const { cfg } = hooks.current().state;
      if (cfg[list].some((x) => x.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      if (list === "departments") return send(`department ${next}`, async () => (await server.settings("department", { name: next }), `“${next}” added.`));
      return saveList(list, [...cfg[list], next], `“${next}” added.`);
    },
    async listRemove(list: ListKey, value: string) {
      const { cfg } = hooks.current().state;
      if (list === "departments") {
        const id = hooks.current().departmentIds[value];
        if (!id) return refuse("That department no longer exists.");
        return send(`department-remove ${id}`, async () => (await server.settings("department-remove", { id }), `“${value}” removed.`));
      }
      const lists = withList(
        list,
        cfg[list].filter((x) => x !== value),
      );
      return send(
        `list-remove ${JSON.stringify([list, value])}`,
        async () => (await server.settings("list-remove", { list, value, lists }), `“${value}” removed.`),
      );
    },
    async listRename(list: ListKey, from: string, to: string) {
      const next = to.trim();
      const { cfg } = hooks.current().state;
      if (!next) return refuse("Enter a name.");
      if (next === from) return refuse("That is already its name.");
      if (cfg[list].some((x) => x !== from && x.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      if (list === "departments") {
        const id = hooks.current().departmentIds[from];
        if (!id) return refuse("That department no longer exists.");
        return send(`department-rename ${id} ${next}`, async () => (await server.settings("department-rename", { id, name: next }), `Renamed “${next}”.`));
      }
      const lists = withList(
        list,
        cfg[list].map((x) => (x === from ? next : x)),
      );
      return send(
        `list-rename ${JSON.stringify([list, from, next])}`,
        async () => (await server.settings("list-rename", { list, from, to: next, lists }), `Renamed “${next}”. Records that used it follow.`),
      );
    },
    async addLocation(name: string) {
      const next = name.trim();
      if (!next) return refuse("Enter a name.");
      if (hooks.current().state.cfg.locations.some((l) => l.name.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      return send(`store ${next}`, async () => (await server.settings("store", { name: next }), `“${next}” added.`));
    },
    async renameLocation(id: string, name: string) {
      const next = name.trim();
      const { cfg } = hooks.current().state;
      if (!next) return refuse("Enter a name.");
      if (cfg.locations.some((l) => l.id !== id && l.name.toLowerCase() === next.toLowerCase())) return refuse(`“${next}” already exists.`);
      if (cfg.locations.find((l) => l.id === id)?.name === next) return refuse("That is already its name.");
      return send(`store-rename ${id} ${next}`, async () => (await server.settings("store-rename", { id, name: next }), `Renamed “${next}”.`));
    },
    async removeLocation(id: string) {
      const name = hooks.current().state.cfg.locations.find((l) => l.id === id)?.name ?? "The store";
      return send(`store-remove ${id}`, async () => (await server.settings("store-remove", { id }), `“${name}” removed.`));
    },
    async submitChecklist(spaceId: string, type: string, lines: InspectionLine[]) {
      const sent = lines.map((l) => ({ name: l.n, expected: l.e, found: l.f, working: l.w, installed: l.i, intact: l.intact !== false, note: l.note }));
      return room("check", { spaceId, type, lines: sent }, "Saved. Anything missing or wrong is now an issue.");
    },
    async reportIssue(area: string, item: string, kind: string, detail: string) {
      if (!item.trim()) return refuse("Name the item.");
      return room("issue", { area, item: item.trim(), kind, detail: detail.trim() }, "Issue raised. The team and management can see it now.");
    },
    async updateIssue(id: string, status: string, note: string) {
      if (status === "Resolved" && !note.trim()) return refuse("Add a note saying how it was resolved.");
      return room("issue-progress", { id, status, note: note.trim() }, status === "Resolved" ? "Issue resolved." : "Marked as in repair.");
    },
    async assignIssue(id: string, userId: string) {
      return room("issue-assign", { id, userId: userId || null }, userId ? "Assigned." : "Assignment removed.");
    },
    async supplyRoom(spaceId: string, lines: { item: string; qty: number }[], note: string) {
      const { factors, state } = hooks.current();
      const wanted = lines.filter((l) => l.item).map((l) => ({ itemId: l.item, quantity: Math.round(l.qty * (factors[l.item] || 1)) }));
      if (!wanted.length || wanted.some((l) => !(l.quantity > 0))) return refuse("Add at least one item with a quantity above zero.");
      if (new Set(wanted.map((l) => l.itemId)).size !== wanted.length) return refuse("Each item once, please. Combine the quantities.");
      const name = state.cfg.spaces.find((x) => x.id === spaceId)?.name ?? "Room";
      return room("supply", { spaceId, lines: wanted, note: note.trim() }, `${name} supplied.`);
    },
    async registerAsset(asset: Omit<Asset, "hist" | "retired">) {
      const code = asset.code.trim().toUpperCase();
      if (!code || !asset.name.trim()) return refuse("Asset code and name are required.");
      const sent = {
        code,
        name: asset.name.trim(),
        place: asset.where,
        serial: optional(asset.serial),
        condition: asset.cond,
        installed: asset.inst,
        category: asset.category,
        cost: asset.cost ?? null,
        model: optional(asset.model),
        purchased: optional(asset.purchased),
      };
      return equipment("register", sent, `${code} registered.`);
    },
    async updateAsset(code: string, patch: Pick<Asset, "cond" | "inst" | "where">, note: string) {
      const id = assetId(code);
      if (!id) return refuse("That equipment is no longer on the register.");
      return equipment("status", { id, condition: patch.cond, installed: patch.inst, place: patch.where, note: note.trim() }, "Equipment updated.");
    },
    async editAssetDetails(code: string, patch: Partial<Omit<Asset, "code" | "hist" | "retired">>) {
      const asset = hooks.current().state.assets.find((a) => a.code === code);
      if (!asset?.id) return refuse("That equipment is no longer on the register.");
      const merged = { ...asset, ...patch };
      const details = {
        id: asset.id,
        name: merged.name.trim(),
        serial: optional(merged.serial),
        category: merged.category,
        cost: merged.cost ?? null,
        model: optional(merged.model),
        purchased: optional(merged.purchased),
      };
      return equipment("details", details, "Details saved.");
    },
    async retireAsset(code: string, reason: string) {
      const id = assetId(code);
      if (!id) return refuse("That equipment is no longer on the register.");
      if (!reason.trim()) return refuse("Say why it's being retired (disposed, sold, stolen, beyond repair).");
      return equipment("retire", { id, reason: reason.trim() }, `${code} sent for approval. It stays in service until someone else approves.`);
    },
    async submitAssetCount(place: string, lines: CountLine[]) {
      if (lines.some((l) => l.found === undefined)) return refuse("Mark every asset as found or not found.");
      const sent = lines.map((l) => ({ assetId: assetId(l.item), found: !!l.found, condition: l.cond ?? null, note: l.note ?? "" }));
      if (sent.some((l) => !l.assetId)) return refuse("One of those is no longer on the register.");
      return equipment("count", { place, lines: sent }, "Verification saved. Anything not found is now an issue.");
    },
    async moveReusable(itemId: string, from: string, to: string, qty: number, ref: string, reason: string) {
      if (!(qty > 0) || qty % 1) return refuse("Enter a whole number of pieces.");
      return linen("move", { itemId, from, to, quantity: qty, reference: ref.trim(), reason: reason.trim() }, "Moved.");
    },
    async receiveReusable(itemId: string, qty: number) {
      if (!(qty > 0) || qty % 1) return refuse("Enter how many pieces were received.");
      return linen("receive", { itemId, quantity: qty }, `${qty} added. Ownership increased.`);
    },
    async addReusableType(name: string, sizes: { size: string; opening: number }[]) {
      if (!name.trim()) return refuse("Enter a name.");
      if (!sizes.length) return refuse("Add at least one size.");
      const rows = sizes.map((x) => ({ size: x.size.trim() || "Standard", opening: x.opening || 0 }));
      if (rows.some((x) => x.opening < 0 || x.opening % 1)) return refuse("Opening counts must be whole numbers.");
      return linen("type", { name: name.trim(), sizes: rows }, `${name.trim()} added.`);
    },
    async addVariant(typeId: string, size: string, opening: number) {
      if (!size.trim()) return refuse("Enter the size or variant.");
      if (opening < 0 || opening % 1) return refuse("Opening count must be a whole number.");
      return linen("size", { typeId, size: size.trim(), opening }, "Size added.");
    },
    async linkReusableStates(links: { key: string; store: string }[]) {
      return linen("states", { states: links.map((l) => ({ key: l.key, locationId: l.store || null })) }, "Saved. Each state now has a place in the stock records.");
    },
    async renameReusableType(typeId: string, name: string) {
      if (!name.trim()) return refuse("Enter a name.");
      return linen("rename", { typeId, name: name.trim() }, "Renamed.");
    },
    async saveRecipe(input: Pick<Recipe, "name" | "kind" | "dept" | "output" | "lines"> & { id?: string }) {
      const { factors, departmentIds } = hooks.current();
      const name = input.name.trim();
      const lines = input.lines.filter((l) => l.item);
      if (!name) return refuse("Give it a name.");
      if (!lines.length) return refuse("Add at least one component.");
      if (input.kind === "kit" && !input.output) return refuse("Choose the catalogue item this kit produces.");
      const small = lines.map((l) => ({ itemId: l.item, quantity: Math.round(l.qty * (factors[l.item] || 1)) }));
      if (small.some((l) => !(l.quantity > 0))) return refuse("Each component needs a quantity above zero.");
      const recipe = {
        id: input.id ?? null,
        name,
        kind: input.kind,
        departmentId: departmentIds[input.dept] ?? null,
        outputItemId: input.kind === "kit" ? input.output! : null,
        lines: small,
      };
      return send(`recipe ${JSON.stringify(recipe)}`, async () => {
        await server.saveRecipe(recipe);
        return `${name} saved. A reviewer activates it once it's been tested.`;
      });
    },
    async setRecipeActive(id: string, active: boolean) {
      return send(`activate ${id} ${active}`, async () => {
        await server.activateRecipe(id, active);
        return active ? "Live. Sales through it now deduct stock." : "Paused. It no longer deducts stock.";
      });
    },
    async recordRecipe(id: string, count: number, from: string, ref: string, to?: string) {
      const recipe = hooks.current().state.recipes.find((r) => r.id === id);
      if (!recipe) return refuse("That recipe no longer exists.");
      if (!(count > 0) || count % 1) return refuse("Enter a whole number.");
      if (recipe.kind === "menu" && !ref.trim()) return refuse("Enter the sale reference so it can't be deducted twice.");
      const use = { id, count, fromLocationId: from === "*" ? null : from, toLocationId: to ?? null, reference: ref.trim() };
      return send(`use ${JSON.stringify(use)}`, async (requestId) => {
        await server.useRecipe({ ...use, requestId });
        return recipe.kind === "menu" ? `${count} × ${recipe.name} recorded.` : `${count} × ${recipe.name} assembled.`;
      });
    },
    async saveCountDraft(kind: CountKind, loc: string, lines: CountLine[], blind: boolean, draftId?: string) {
      if (kind === "reusable") return sendLinenCount(loc, lines, { blind, draftId }, false);
      if (kind !== "stock") return refuse("Drafts of this kind aren't kept yet. Submit the count when it's complete.");
      return sendCount(loc, lines, { blind, draftId }, false);
    },
    async submitCount(loc: string, lines: CountLine[], options: CountOptions = {}) {
      return sendCount(loc, lines, options, true);
    },
    async submitReusableCount(state: string, lines: CountLine[], options: CountOptions = {}) {
      return sendLinenCount(state, lines, options, true);
    },
    async discardDraft(draftId: string) {
      const kind = hooks.current().state.counts.find((c) => c.id === draftId)?.kind;
      return send(`discard ${draftId}`, async () => {
        if (kind === "reusable") await server.linen("count-discard", { id: draftId });
        else await server.discardCount(draftId);
        return "Draft discarded.";
      });
    },
    async reverseMove(moveId: string, reason: string) {
      if (!reason.trim()) return refuse("Say what was wrong with the entry.");
      return send(`reverse ${moveId} ${reason}`, async (requestId) => {
        await server.reverse(requestId, moveId, reason.trim());
        return "Reversal sent for approval. Stock stays unchanged until someone else approves.";
      });
    },
    async decide(_kind: "m" | "r" | "a", id: string, approve: boolean, note = "") {
      if (!approve && !note.trim()) return refuse("Say why you're rejecting it.");
      return send(`decide ${id} ${approve}`, async () => {
        await server.decide(id, approve, note);
        return approve ? "Approved and posted." : "Rejected. Stock is unchanged.";
      });
    },
    signIn() {},
    signOut() {
      void server.signOut().catch(() => {});
      hooks.ended();
    },
  };

  return new Proxy(supported, {
    get: (target, name: string) => target[name as keyof Actions] ?? (() => refuse("Not available on the server yet.")),
  }) as unknown as Actions;
}
