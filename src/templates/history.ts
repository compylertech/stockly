// Seeded sample history: the same workspace id gives the same data on every
// machine. Weekly receipts are sized to what is consumed, so today's balances
// equal the hand-written seed. The order of random draws is significant.
import { DAY, NEW_STOCK, fq, itemById, moveType, round3, type Move, type WorkspaceState } from "../lib/domain";

export interface HistorySpec {
  fromDay: number;
  toDay: number;
  receiver: string;
  flows: {
    item: string;
    loc: string;
    type: string;
    min: number;
    max: number;
    step?: number;
    prob?: number;
    actors: string[];
    reason?: string;
    ref?: string;
    spaces?: string[];
  }[];
  waste?: { item: string; loc: string; type: string; actors: string[]; approvers: string[]; every: number; min: number; max: number; reasons: string[] }[];
  counts?: { loc: string; items: string[]; actor: string; approver: string; every: number }[];
  checks?: { spaces: string[]; actors: string[]; prob: number; findingEvery: number; fixer: string; types: string[] };
  cycle?: { items: string[]; states: string[]; actors: string[]; min: number; max: number };
  losses?: { items: string[]; every: number; min: number; max: number; actors: string[]; approvers: string[]; reasons: string[] };
}

function seededRandom(seedText: string): () => number {
  let seed = [...seedText].reduce((acc, c) => (acc * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => {
    seed |= 0;
    seed = (seed + 1831565813) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateHistory(s: WorkspaceState, spec: HistorySpec): void {
  const random = seededRandom(s.cfg.id);
  const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
  const between = (min: number, max: number, step = 1) => Math.round((min + random() * (max - min)) / step) * step;

  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  /** Timestamp at `hour` on the day `daysAgo` days back. */
  const at = (daysAgo: number, hour: number) => midnight.getTime() - daysAgo * DAY + hour * 36e5;

  const item = (id: string) => itemById(s, id)!;
  /** Decisions and repairs drawn for the last few days must not land in the future. */
  const now = Date.now();
  const later = (ts: number, hours: number) => Math.min(ts + hours * 36e5, now);
  const addMove = (move: Omit<Move, "id" | "no">): number => {
    const no = ++s.seq;
    s.mv.push({ id: "m" + no, no, ...move });
    return no;
  };
  const audit = (ts: number, actor: string, action: string, detail: string) => s.audit.push({ ts, actor, action, detail });
  const writtenOff = new Map<string, number>();

  for (let week = spec.fromDay; week > spec.toDay; week -= 7) {
    const days = Array.from({ length: 7 }, (_, i) => week - i).filter((day) => day > spec.toDay);
    const consumed = new Map<string, number>();
    // H-batches are consumed in the same week they are received.
    const batchOf = (itemId: string) => (item(itemId).exp ? `H-${itemId}-${week}` : "");
    const consume = (itemId: string, loc: string, qty: number) => {
      const key = `${itemId}|${loc}`;
      consumed.set(key, round3((consumed.get(key) || 0) + qty));
    };
    // Outgoing records are written after the week's receipts so numbers read in order.
    const deferred: (() => void)[] = [];

    for (const day of days) {
      for (const flow of spec.flows) {
        if (random() > (flow.prob ?? 1)) continue;
        const qty = between(flow.min, flow.max, flow.step ?? 1);
        if (qty <= 0) continue;
        consume(flow.item, flow.loc, qty);
        const ts = at(day, between(8, 21));
        const actor = pick(flow.actors);
        const target = item(flow.item);
        const ref = flow.ref ? `${flow.ref}-${new Date(ts).toISOString().slice(0, 10).replace(/-/g, "")}-${flow.item}` : "";
        // Room top-ups are tagged with a room.
        const space = flow.spaces ? pick(flow.spaces) : undefined;
        deferred.push(() => {
          const no = addMove({
            ts,
            actor,
            type: flow.type,
            item: flow.item,
            qty,
            from: flow.loc,
            to: "",
            batch: batchOf(flow.item),
            expiry: "",
            ref,
            reason: flow.reason ?? "",
            status: "posted",
            approver: "",
            ...(space && { space }),
          });
          audit(ts, actor, `Posted ${moveType(s, flow.type).label.toLowerCase()}`, `#${no} ${target.name} ${fq(qty)} ${target.unit}`);
        });
      }

      for (const waste of spec.waste ?? []) {
        if ((spec.fromDay - day) % waste.every !== 0) continue;
        const qty = between(waste.min, waste.max);
        const ts = at(day, between(9, 19));
        const actor = pick(waste.actors);
        const approver = pick(waste.approvers.filter((a) => a !== actor));
        const rejected = random() < 0.2;
        const target = item(waste.item);
        const decidedAt = later(ts, between(1, 20));
        if (!rejected) consume(waste.item, waste.loc, qty);
        deferred.push(() => {
          const label = moveType(s, waste.type).label.toLowerCase();
          const no = addMove({
            ts,
            actor,
            type: waste.type,
            item: waste.item,
            qty,
            from: waste.loc,
            to: "",
            batch: batchOf(waste.item),
            expiry: "",
            ref: "",
            reason: pick(waste.reasons),
            status: rejected ? "rejected" : "posted",
            approver,
            decidedAt,
          });
          audit(ts, actor, `Requested ${label}`, `#${no} ${target.name} ${fq(qty)} ${target.unit}`);
          audit(decidedAt, approver, rejected ? "Rejected" : "Approved", `${label} #${no} ${target.name} ${fq(qty)}`);
        });
      }

      for (const count of spec.counts ?? []) {
        if ((spec.fromDay - day) % count.every !== 0) continue;
        const ts = at(day, 17);
        const no = `C-H${s.seq + 1}`;
        const short = pick(count.items);
        const decidedAt = later(ts, between(2, 30));
        const lines = count.items.map((itemId) => {
          const expected = between(12, 60);
          return {
            item: itemId,
            batch: batchOf(itemId),
            exp: expected,
            cnt: itemId === short && random() < 0.4 ? expected - between(1, 3) : expected,
          };
        });
        s.counts.push({ id: "c" + ++s.seq, no, ts, actor: count.actor, kind: "stock", loc: count.loc, status: "Submitted", lines });
        audit(ts, count.actor, "Stock count submitted", `${no} · ${lines.length} lines`);
        for (const l of lines) {
          if (l.cnt === l.exp) continue;
          consume(l.item, count.loc, l.exp - l.cnt);
          deferred.push(() => {
            addMove({
              ts,
              actor: count.actor,
              type: "adjust",
              item: l.item,
              qty: l.exp - l.cnt,
              from: count.loc,
              to: "",
              batch: l.batch,
              expiry: "",
              ref: no,
              reason: `Count #${no} variance (counted ${l.cnt}, expected ${l.exp})`,
              status: "posted",
              approver: count.approver,
              decidedAt,
            });
            audit(decidedAt, count.approver, "Approved", `count adjustment ${no} ${item(l.item).name}`);
          });
        }
      }

      const checks = spec.checks;
      if (checks)
        for (const spaceId of checks.spaces) {
          if (random() > checks.prob) continue;
          const space = s.cfg.spaces.find((x) => x.id === spaceId)!;
          const template = s.cfg.checklistTemplates.find((t) => t.key === space.template)!;
          const ts = at(day, between(8, 15));
          const actor = pick(checks.actors);
          const missing = random() < 1 / checks.findingEvery ? pick(template.lines).n : "";
          const inspection = {
            id: "p" + ++s.seq,
            no: s.seq,
            space: spaceId,
            ts,
            type: pick(checks.types),
            actor,
            lines: template.lines.map((l) => ({ n: l.n, e: l.e, f: l.n === missing ? l.e - 1 : l.e, w: true, i: true, note: "" })),
          };
          s.insp.push(inspection);
          audit(ts, actor, `${s.cfg.labels.checklist} submitted`, `${space.name} · ${inspection.type} · ${missing ? 1 : 0} finding${missing ? "" : "s"}`);
          if (!missing) continue;
          const fixedAt = later(ts, between(4, 40));
          s.inc.push({
            id: "x" + ++s.seq,
            no: s.seq,
            ts,
            area: space.name,
            item: missing,
            kind: "Missing / not observed",
            qty: 1,
            detail: `${inspection.type} #${inspection.no}`,
            by: actor,
            src: s.cfg.labels.checklist,
            status: "Resolved",
            hist: [{ ts: fixedAt, by: checks.fixer, note: random() < 0.5 ? "Found and returned" : "Replaced from store" }],
          });
          audit(fixedAt, checks.fixer, "Issue resolved", `${space.name} · ${missing}`);
        }

      const cycle = spec.cycle;
      if (cycle)
        for (const itemId of cycle.items) {
          const qty = between(cycle.min, cycle.max);
          // A full loop through the states nets to zero.
          cycle.states.forEach((from, step) => {
            const ts = at(day, 7 + step * 3);
            const actor = pick(cycle.actors);
            s.revents.push({
              id: "e" + ++s.seq,
              no: s.seq,
              ts,
              actor,
              item: itemId,
              qty,
              from,
              to: cycle.states[(step + 1) % cycle.states.length],
              ref: "",
              reason: "",
              status: "posted",
              approver: "",
            });
          });
        }
    }

    const losses = spec.losses;
    if (losses)
      for (const day of days) {
        if ((spec.fromDay - day) % losses.every !== 0) continue;
        const home = s.cfg.reusableStates.find((x) => x.home)!.key;
        const lost = s.cfg.reusableStates.find((x) => x.writeOff)!.key;
        const itemId = pick(losses.items);
        const qty = between(losses.min, losses.max);
        const ts = at(day, between(9, 18));
        const actor = pick(losses.actors);
        const approver = pick(losses.approvers);
        const decidedAt = later(ts, between(2, 30));
        writtenOff.set(itemId, (writtenOff.get(itemId) || 0) + qty);
        s.revents.push({
          id: "e" + ++s.seq,
          no: s.seq,
          ts,
          actor,
          item: itemId,
          qty,
          from: home,
          to: lost,
          ref: "",
          reason: pick(losses.reasons),
          status: "posted",
          approver,
          decidedAt,
        });
        audit(decidedAt, approver, "Approved", `write-off ${qty} × ${itemId}`);
      }

    const firstDay = days[0];
    for (const [key, qty] of consumed) {
      const [itemId, loc] = key.split("|");
      const target = item(itemId);
      const ts = at(firstDay, 7);
      const no = addMove({
        ts,
        actor: spec.receiver,
        type: "receive",
        item: itemId,
        qty,
        from: "",
        to: loc,
        batch: batchOf(itemId),
        expiry: target.exp ? "2027-12-31" : "",
        ref: `GRN-H${s.seq + 1}`,
        reason: "",
        status: "posted",
        approver: "",
      });
      audit(ts, spec.receiver, "Posted receive", `#${no} ${target.name} ${fq(qty)} ${target.unit}`);
    }
    deferred.forEach((run) => run());
  }

  // Top up opening reusable stock by whatever history writes off.
  const home = s.cfg.reusableStates.find((x) => x.home)?.key;
  for (const [itemId, qty] of writtenOff) {
    const opening = s.revents.find((e) => e.item === itemId && e.from === NEW_STOCK);
    if (opening) opening.qty += qty;
    else if (home)
      s.revents.push({
        id: "e" + ++s.seq,
        no: s.seq,
        ts: at(spec.fromDay + 2, 8),
        actor: spec.receiver,
        item: itemId,
        qty,
        from: NEW_STOCK,
        to: home,
        ref: "",
        reason: "Verified opening count",
        status: "posted",
        approver: "",
      });
  }
}
