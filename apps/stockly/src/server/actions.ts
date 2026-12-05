// The same actions the screens already call, carried out by the server. Anything the server can't do yet says so.
import { type Actions, type MoveInput, type Result } from "../lib/actions";
import { isWriteOffType, itemById, moveType, type Item } from "../lib/domain";
import { ServerError, server, type ItemFields } from "./api";
import { type ServerState } from "./workspace";

const refuse = (msg: string): Result => ({ ok: false, msg });

interface Hooks {
  current(): ServerState;
  /** Read the server's records again. */
  refresh(): Promise<void>;
  ended(): void;
}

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
    };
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
      // The unit and its factor stay as they were: changing them would change what every past figure means.
      return send(`item-change ${id} ${JSON.stringify(patch)}`, async () => {
        await server.changeItem({ id, ...fields(item, factors[id] || 1) });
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
      const location = receiving ? input.to : input.from;
      const reason = [input.ref, input.reason]
        .map((x) => x.trim())
        .filter(Boolean)
        .join(" · ");
      if (writeOff && !reason) return refuse("Say what happened.");
      const line = { itemId: item.id, locationId: location, quantity: Math.round(quantity), reason };
      return send(`${input.type} ${JSON.stringify(line)}`, async (requestId) => {
        if (writeOff) {
          await server.askWriteOff({ ...line, requestId });
          return "Sent for approval. Stock changes only if someone else approves it.";
        }
        const result = await server.record({ ...line, requestId, kind: receiving ? "RECEIVE" : "USE" });
        return result.alreadyRecorded ? "Already recorded." : "Recorded on the server.";
      });
    },
    async decide(_kind: "m" | "r" | "a", id: string, approve: boolean, note = "") {
      if (!approve && !note.trim()) return refuse("Say why you're rejecting it.");
      return send(`decide ${id} ${approve}`, async () => {
        await server.decide(id, approve, note);
        return approve ? "Approved: written off." : "Rejected. Stock is unchanged.";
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
