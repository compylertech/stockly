// Report figures. Everything here is derived from posted records, so reports
// always agree with the ledger. `t0` is inclusive and `t1` exclusive.
import {
  DAY,
  balances,
  isWriteOffType,
  itemById,
  lineGaps,
  moveType,
  onHand,
  roleOf,
  round3,
  standingMoves,
  type Move,
  type REvent,
  type Retirement,
  type User,
  type WorkspaceState,
  unitCost,
} from "./domain";

export interface Range {
  t0: number;
  t1: number;
}

export type PeriodChoice = "7" | "30" | "90" | "month" | "custom";

// ---------------------------------------------------------------------------
// Calendar days in the workspace time zone
// ---------------------------------------------------------------------------

const formatters = new Map<string, Intl.DateTimeFormat>();

function zoneParts(ts: number, tz: string): Record<string, number> {
  let format = formatters.get(tz);
  if (!format) {
    format = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(tz, format);
  }
  return Object.fromEntries(format.formatToParts(ts).map((p) => [p.type, Number(p.value)]));
}

/** `yyyy-mm-dd` of the day `ts` falls on. */
export function dayKey(ts: number, tz: string): string {
  const p = zoneParts(ts, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** Midnight at the start of the given day. */
export function startOfDay(key: string, tz: string): number {
  const utc = Date.parse(key);
  const offset = (ts: number) => {
    const p = zoneParts(ts, tz);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ts;
  };
  const guess = utc - offset(utc);
  return utc - offset(guess);
}

const shiftKey = (key: string, days: number) => new Date(Date.parse(key) + days * DAY).toISOString().slice(0, 10);

export const daysIn = (range: Range): number => Math.round((range.t1 - range.t0) / DAY);

/** The same number of days immediately before. */
export const previous = (range: Range): Range => ({ t0: range.t0 - (range.t1 - range.t0), t1: range.t0 });

const within = (ts: number, range: Range) => ts >= range.t0 && ts < range.t1;

/**
 * "Last n days" covers complete days only, ending yesterday. "This month" and
 * custom dates include their last day. Returns null for an unusable custom range.
 */
export function periodRange(choice: PeriodChoice, from: string, to: string, now: number, tz: string): Range | null {
  const today = dayKey(now, tz);
  const tomorrow = startOfDay(shiftKey(today, 1), tz);
  if (choice === "month") return { t0: startOfDay(today.slice(0, 8) + "01", tz), t1: tomorrow };
  if (choice === "custom") {
    // Half-typed years arrive as valid dates; keep to a range that can be drawn.
    if (!from || !to || from > to || from < "2000-01-01" || Date.parse(to) - Date.parse(from) > 5 * 366 * DAY) return null;
    return { t0: startOfDay(from, tz), t1: startOfDay(shiftKey(to, 1), tz) };
  }
  return { t0: startOfDay(shiftKey(today, -Number(choice)), tz), t1: startOfDay(today, tz) };
}

export interface Bucket extends Range {
  unit: "day" | "week" | "month";
  label: string;
  full: string;
}

/** Daily up to 31 days, weekly (Monday start) up to 120, calendar months beyond. */
export function buckets(range: Range, tz: string): Bucket[] {
  const days = daysIn(range);
  const unit = days <= 31 ? "day" : days <= 120 ? "week" : "month";
  const format = (ts: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...options }).format(ts);
  const short = (ts: number) => format(ts, { day: "2-digit", month: "short" });

  let key = dayKey(range.t0, tz);
  if (unit === "week") key = shiftKey(key, -((new Date(key).getUTCDay() + 6) % 7));
  if (unit === "month") key = key.slice(0, 8) + "01";

  const out: Bucket[] = [];
  for (let start = startOfDay(key, tz); start < range.t1; start = startOfDay(key, tz)) {
    const nextKey = unit === "day" ? shiftKey(key, 1) : unit === "week" ? shiftKey(key, 7) : shiftKey(key, 32).slice(0, 8) + "01";
    const t0 = Math.max(start, range.t0);
    const t1 = Math.min(startOfDay(nextKey, tz), range.t1);
    out.push({
      t0,
      t1,
      unit,
      label: unit === "month" ? format(start, { month: "short" }) : short(unit === "day" ? t0 : start),
      full: unit === "day" ? format(t0, { weekday: "short", day: "2-digit", month: "short" }) : `${short(t0)} – ${short(t1 - 1)}`,
    });
    key = nextKey;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Stock movements
// ---------------------------------------------------------------------------

export type MoveClass = "received" | "used" | "writeOff" | "returned" | "count" | "convert" | "transfer";

export function classify(s: WorkspaceState, move: Pick<Move, "type" | "writeOff">): MoveClass {
  const { type } = move;
  if (type === "adjust") return "count";
  if (type === "kit-use" || type === "kit-make") return "convert";
  if (type === "recipe") return "used";
  const t = moveType(s, type);
  if (t.from && t.to) return "transfer";
  if (t.to) return "received";
  if (type === "ret") return "returned";
  return (move.writeOff ?? isWriteOffType(t)) ? "writeOff" : "used";
}

export const moveCost = (s: WorkspaceState, m: Move): number => m.qty * unitCost(s, m.item);

export const moveDept = (s: WorkspaceState, m: Move): string => itemById(s, m.item)?.dept ?? "";

export const isShortfall = (m: Move) => m.type === "adjust" && !!m.from;

/** Posted movements in the period for one department ("" for all). */
export const postedMoves = (s: WorkspaceState, range: Range, dept = ""): Move[] =>
  standingMoves(s).filter((m) => m.status === "posted" && within(m.ts, range) && (!dept || moveDept(s, m) === dept));

export interface Totals {
  received: number;
  used: number;
  writeOffs: number;
  shortfall: number;
  surplus: number;
  returned: number;
  losses: number;
  lossRate: number;
}

export function totals(s: WorkspaceState, moves: Move[]): Totals {
  const t = { received: 0, used: 0, writeOffs: 0, shortfall: 0, surplus: 0, returned: 0 };
  for (const m of moves) {
    const cost = moveCost(s, m);
    const kind = classify(s, m);
    if (kind === "received") t.received += cost;
    else if (kind === "used") t.used += cost;
    else if (kind === "writeOff") t.writeOffs += cost;
    else if (kind === "returned") t.returned += cost;
    else if (kind === "count") {
      if (m.from) t.shortfall += cost;
      else t.surplus += cost;
    }
  }
  const losses = t.writeOffs + t.shortfall;
  return { ...t, losses, lossRate: t.used + losses ? losses / (t.used + losses) : 0 };
}

/** Change against the previous period; null when there is nothing to compare with. */
export function change(current: number, before: number): number | null {
  if (before) return (current - before) / before;
  return current ? null : 0;
}

// ---------------------------------------------------------------------------
// Controls: approvals, counts, inspections
// ---------------------------------------------------------------------------

export interface ApprovalRecord {
  ts: number;
  decidedAt?: number;
  actor: string;
  approver: string;
  rejected: boolean;
  /** Empty for reusable write-offs, which belong to no department. */
  dept: string;
}

export function approvalRecords(s: WorkspaceState): ApprovalRecord[] {
  const record = (r: Move | REvent | Retirement, dept: string): ApprovalRecord => ({
    ts: r.ts,
    decidedAt: r.status === "pending" ? undefined : r.decidedAt,
    actor: r.actor,
    approver: r.approver,
    rejected: r.status === "rejected",
    dept,
  });
  const needed = (r: Move | REvent | Retirement) => r.status === "pending" || !!(r.approver && r.decidedAt);
  return [
    ...s.mv.filter(needed).map((m) => record(m, moveDept(s, m))),
    ...s.revents.filter(needed).map((e) => record(e, "")),
    ...s.assets
      .flatMap((a) => a.retirements ?? [])
      .filter(needed)
      .map((t) => record(t, "")),
  ];
}

export function approvalStats(records: ApprovalRecord[], range: Range, now = Date.now()) {
  const decided = records.filter((r) => r.decidedAt && within(r.decidedAt, range));
  const hours = decided.map((r) => (r.decidedAt! - r.ts) / 36e5);
  const pending = records.filter((r) => !r.decidedAt);
  return {
    decided: decided.length,
    rejected: decided.filter((r) => r.rejected).length,
    avgHours: hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : 0,
    within24: hours.length ? hours.filter((h) => h <= 24).length / hours.length : 0,
    pending: pending.length,
    oldestPendingHours: pending.length ? (now - Math.min(...pending.map((r) => r.ts))) / 36e5 : 0,
  };
}

/** Stock-count accuracy: lines that matched ÷ lines counted. */
export function countStats(s: WorkspaceState, range: Range, filter: { dept?: string; actor?: string } = {}) {
  let counts = 0;
  let lines = 0;
  let matched = 0;
  for (const count of s.counts) {
    if (count.status === "Draft" || (count.kind ?? "stock") !== "stock" || !within(count.ts, range)) continue;
    if (filter.actor && count.actor !== filter.actor) continue;
    const mine = filter.dept ? count.lines.filter((l) => itemById(s, l.item)?.dept === filter.dept) : count.lines;
    if (!mine.length) continue;
    counts++;
    lines += mine.length;
    matched += mine.filter((l) => round3(l.cnt - l.exp) === 0).length;
  }
  return { counts, lines, off: lines - matched, accuracy: lines ? matched / lines : 1 };
}

const findingCount = (lines: Parameters<typeof lineGaps>[0][]) => lines.reduce((n, l) => n + lineGaps(l).length, 0);

export function checkStats(s: WorkspaceState, range: Range) {
  const checks = s.insp.filter((i) => within(i.ts, range));
  const fixHours = s.inc
    .filter((i) => i.status === "Resolved" && i.hist.length && within(i.hist[i.hist.length - 1].ts, range))
    .map((i) => (i.hist[i.hist.length - 1].ts - i.ts) / 36e5);
  return {
    checks: checks.length,
    findings: checks.reduce((n, c) => n + findingCount(c.lines), 0),
    clean: checks.length ? checks.filter((c) => !findingCount(c.lines)).length / checks.length : 1,
    avgFixHours: fixHours.length ? fixHours.reduce((a, b) => a + b, 0) / fixHours.length : 0,
    open: s.inc.filter((i) => i.status !== "Resolved").length,
  };
}

export function checksPerBucket(s: WorkspaceState, list: Bucket[]) {
  const per = list.map((b) => s.insp.filter((i) => within(i.ts, b)));
  return { checks: per.map((c) => c.length), findings: per.map((c) => c.reduce((n, i) => n + findingCount(i.lines), 0)) };
}

/** Reusable pieces written off in the period, by size, largest first. */
export function reusableLosses(s: WorkspaceState, range: Range) {
  const writeOff = new Set(s.cfg.reusableStates.filter((x) => x.writeOff).map((x) => x.key));
  const qty = new Map<string, number>();
  for (const e of s.revents) if (e.status === "posted" && writeOff.has(e.to) && within(e.ts, range)) qty.set(e.item, (qty.get(e.item) || 0) + e.qty);
  return {
    total: [...qty.values()].reduce((a, b) => a + b, 0),
    bySize: [...qty]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([id, n]) => {
        const item = s.ritems.find((r) => r.id === id);
        return item ? [{ item, qty: n }] : [];
      }),
  };
}

// ---------------------------------------------------------------------------
// Losses
// ---------------------------------------------------------------------------

const lossReason = (m: Move) => (m.type === "adjust" ? "Count shortfall" : m.reason || "No reason");

const isLoss = (s: WorkspaceState, m: Move) => classify(s, m) === "writeOff" || isShortfall(m);

/** Loss value by reason, largest first. */
export function lossReasons(s: WorkspaceState, moves: Move[]): { reason: string; value: number }[] {
  const out = new Map<string, number>();
  for (const m of moves) if (isLoss(s, m)) out.set(lossReason(m), (out.get(lossReason(m)) || 0) + moveCost(s, m));
  return [...out].map(([reason, value]) => ({ reason, value })).sort((a, b) => b.value - a.value);
}

export function lossItems(s: WorkspaceState, moves: Move[], limit = 6) {
  const byItem = new Map<string, Move[]>();
  for (const m of moves) if (isLoss(s, m)) byItem.set(m.item, [...(byItem.get(m.item) ?? []), m]);
  return [...byItem]
    .map(([id, list]) => ({
      item: itemById(s, id)!,
      qty: round3(list.reduce((n, m) => n + m.qty, 0)),
      value: list.reduce((n, m) => n + moveCost(s, m), 0),
      mainReason: lossReasons(s, list)[0].reason,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

/** Names kept for the first `keep` parts; the rest fold into "Other". */
export function foldOther(parts: { name: string; value: number }[], keep = 3) {
  const sorted = [...parts].sort((a, b) => b.value - a.value);
  if (sorted.length <= keep + 1) return sorted;
  return [...sorted.slice(0, keep), { name: "Other", value: sorted.slice(keep).reduce((n, p) => n + p.value, 0) }];
}

// ---------------------------------------------------------------------------
// Departments and people
// ---------------------------------------------------------------------------

export const lowStockCount = (s: WorkspaceState, dept = ""): number => {
  const map = balances(s);
  return s.items.filter((i) => (!dept || i.dept === dept) && onHand(s, i.id, map) <= i.reorder).length;
};

export function departmentStats(s: WorkspaceState, range: Range) {
  const records = approvalRecords(s);
  return s.cfg.departments.map((dept) => ({
    dept,
    now: totals(s, postedMoves(s, range, dept)),
    before: totals(s, postedMoves(s, previous(range), dept)),
    counts: countStats(s, range, { dept }),
    low: lowStockCount(s, dept),
    pending: records.filter((r) => r.dept === dept && !r.decidedAt).length,
    contributors: [...new Set(s.mv.filter((m) => within(m.ts, range) && moveDept(s, m) === dept).map((m) => m.actor))],
  }));
}

export function personStats(s: WorkspaceState, user: User, range: Range, records = approvalRecords(s)) {
  const entries = s.audit.filter((a) => a.actor === user.id && within(a.ts, range));
  const moves = standingMoves(s).filter((m) => m.actor === user.id && within(m.ts, range));
  const posted = moves.filter((m) => m.status === "posted");
  const requests = moves.filter((m) => classify(s, m) === "writeOff");
  const decided = records.filter((r) => r.approver === user.id && r.decidedAt && within(r.decidedAt, range));
  const checks = s.insp.filter((i) => i.actor === user.id && within(i.ts, range));
  return {
    user,
    role: roleOf(s, user.role).label,
    actions: entries.length,
    activeDays: new Set(entries.map((a) => dayKey(a.ts, s.cfg.timezone))).size,
    lastActive: s.audit.reduce((latest, a) => (a.actor === user.id && a.ts > latest ? a.ts : latest), 0),
    moves: posted.length,
    usedValue: posted.filter((m) => classify(s, m) === "used").reduce((n, m) => n + moveCost(s, m), 0),
    lossRequests: requests.length,
    lossValue: requests.filter((m) => m.status !== "rejected").reduce((n, m) => n + moveCost(s, m), 0),
    decided: decided.length,
    avgDecisionHours: decided.length ? decided.reduce((n, r) => n + (r.decidedAt! - r.ts) / 36e5, 0) / decided.length : 0,
    counts: countStats(s, range, { actor: user.id }),
    checks: checks.length,
    findings: checks.reduce((n, c) => n + findingCount(c.lines), 0),
    issuesFixed: s.inc.filter((i) => i.status === "Resolved" && i.hist.at(-1)?.by === user.id && within(i.hist.at(-1)!.ts, range)).length,
  };
}

export type PersonStats = ReturnType<typeof personStats>;

/** Active people, busiest first. */
export function peopleStats(s: WorkspaceState, range: Range): PersonStats[] {
  const records = approvalRecords(s);
  return s.users
    .filter((u) => u.active !== false)
    .map((u) => personStats(s, u, range, records))
    .sort((a, b) => b.actions - a.actions);
}

/**
 * What this person is compared with: the average write-off value of the *other*
 * people in their department who raised any. Zero when there is nobody to compare.
 */
export function teamLossAverage(people: PersonStats[], person: User): number {
  const others = people.filter((p) => p.user.dept === person.dept && p.user.id !== person.id && p.lossValue > 0);
  return others.length ? others.reduce((n, p) => n + p.lossValue, 0) / others.length : 0;
}

export const percent = (ratio: number): string => `${Math.round(ratio * 1000) / 10}%`;

export const duration = (hours: number): string =>
  hours < 1 ? `${Math.round(hours * 60)} min` : hours < 48 ? `${Math.round(hours * 10) / 10} h` : `${Math.round(hours / 24)} d`;

export const LOSS_RATE_WARN = 0.06;
export const LOSS_RATE_DANGER = 0.1;
export const ACCURACY_TARGET = 0.9;
export const OUTLIER_FACTOR = 1.5;

export interface Attention {
  tone: "warning" | "danger";
  subject: string;
  text: string;
  open: { kind: "dept"; dept: string } | { kind: "person"; id: string } | { kind: "page"; path: string };
}

/** What a manager should act on, raised from the period's figures. */
export function attention(s: WorkspaceState, range: Range, dept: string, people: PersonStats[], money: (n: number) => string, now = Date.now()): Attention[] {
  const out: Attention[] = [];
  const approvals = approvalStats(
    approvalRecords(s).filter((r) => !dept || r.dept === dept),
    range,
    now,
  );
  if (approvals.pending)
    out.push({
      tone: approvals.oldestPendingHours > 24 ? "danger" : "warning",
      subject: `${approvals.pending} approval${approvals.pending === 1 ? "" : "s"} waiting`,
      text: `, oldest ${duration(approvals.oldestPendingHours)}. Nothing is posted until someone decides.`,
      open: { kind: "page", path: "/app/approvals" },
    });

  for (const d of departmentStats(s, range).filter((x) => !dept || x.dept === dept)) {
    const open = { kind: "dept", dept: d.dept } as const;
    if (d.now.lossRate > LOSS_RATE_WARN)
      out.push({
        tone: d.now.lossRate > LOSS_RATE_DANGER ? "danger" : "warning",
        subject: d.dept,
        text: ` lost ${percent(d.now.lossRate)} of what it used (${money(d.now.losses)})${d.before.lossRate ? `, was ${percent(d.before.lossRate)}` : ""}.`,
        open,
      });
    if (d.counts.lines && d.counts.accuracy < ACCURACY_TARGET)
      out.push({ tone: "warning", subject: d.dept, text: ` counts matched the system on only ${percent(d.counts.accuracy)} of lines.`, open });
  }

  for (const p of people.filter((x) => !dept || x.user.dept === dept)) {
    const average = teamLossAverage(people, p.user);
    if (average && p.lossValue > average * OUTLIER_FACTOR)
      out.push({
        tone: "warning",
        subject: p.user.name,
        text: ` raised ${money(p.lossValue)} in write-offs, ${Math.round((p.lossValue / average) * 10) / 10}× the ${p.user.dept} average.`,
        open: { kind: "person", id: p.user.id },
      });
  }

  const issues = s.inc.filter((i) => i.status !== "Resolved").length;
  if (issues)
    out.push({
      tone: "warning",
      subject: `${issues} issue${issues === 1 ? "" : "s"} still open`,
      text: " across rooms, equipment and stores.",
      open: { kind: "page", path: "/app/checklists" },
    });
  const low = lowStockCount(s, dept);
  if (low)
    out.push({
      tone: "warning",
      subject: `${low} item${low === 1 ? "" : "s"}`,
      text: " at or below reorder level.",
      open: { kind: "page", path: "/app/stock" },
    });

  return out.sort((a, b) => Number(b.tone === "danger") - Number(a.tone === "danger"));
}

export const ACTIVITY_KINDS = ["Stock movements", "Counts & checks", "Approvals", "Other"] as const;

export function activityKind(action: string): number {
  if (/^(Approved|Rejected)/.test(action)) return 2;
  if (/equipment/i.test(action)) return 3;
  if (/^(Posted|Requested)|movement|Recipe sale|Kits assembled|Supplied|received/i.test(action)) return 0;
  if (/count|submitted|issue/i.test(action)) return 1;
  return 3;
}

export function observations(mine: PersonStats, people: PersonStats[], money: (n: number) => string, now = Date.now()) {
  const out: { good: boolean; text: string }[] = [];
  const team = people.filter((p) => p.user.dept === mine.user.dept && p.user.id !== mine.user.id);
  const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0);

  const lossAverage = teamLossAverage(people, mine.user);
  if (mine.lossValue && lossAverage)
    out.push(
      mine.lossValue > lossAverage * OUTLIER_FACTOR
        ? {
            good: false,
            text: `Write-offs raised are ${Math.round((mine.lossValue / lossAverage) * 10) / 10}× the ${mine.user.dept} average (${money(lossAverage)}).`,
          }
        : { good: true, text: `Write-offs raised are in line with the ${mine.user.dept} average.` },
    );
  if (mine.counts.lines) {
    const teamAccuracy = mean(team.filter((p) => p.counts.lines).map((p) => p.counts.accuracy));
    out.push(
      mine.counts.accuracy < ACCURACY_TARGET
        ? { good: false, text: `Counts matched on ${percent(mine.counts.accuracy)} of lines${teamAccuracy ? ` (team ${percent(teamAccuracy)})` : ""}.` }
        : { good: true, text: `Counts matched on ${percent(mine.counts.accuracy)} of lines.` },
    );
  }
  if (mine.decided)
    out.push(
      mine.avgDecisionHours > 24
        ? { good: false, text: `Approvals took ${duration(mine.avgDecisionHours)} on average; requests wait longer than a day.` }
        : { good: true, text: `Decided ${mine.decided} requests in ${duration(mine.avgDecisionHours)} on average.` },
    );
  const idle = Math.floor((now - mine.lastActive) / DAY);
  if (mine.lastActive && idle > 7) out.push({ good: false, text: `No activity for ${idle} days.` });
  if (!mine.actions) out.push({ good: false, text: "No recorded activity in this period." });
  return out;
}

// ---------------------------------------------------------------------------
// Stock summary
// ---------------------------------------------------------------------------

/**
 * One row per item: quantity moved by each type, net count adjustment and the
 * balance now. Transfers are left out: they do not change what is owned.
 */
export function stockSummary(s: WorkspaceState, range: Range, dept = "") {
  const types = [
    ...s.cfg.moveTypes.filter((t) => !(t.from && t.to)),
    ...["recipe", "kit-use", "kit-make"].filter((key) => s.mv.some((m) => m.type === key)).map((key) => moveType(s, key)),
  ];
  const map = balances(s);
  const moves = postedMoves(s, range, dept);
  const rows = s.items
    .filter((i) => !dept || i.dept === dept)
    .map((item) => {
      const mine = moves.filter((m) => m.item === item.id);
      const balance = onHand(s, item.id, map);
      return {
        item,
        byType: types.map((t) => round3(mine.filter((m) => m.type === t.key).reduce((n, m) => n + m.qty, 0))),
        adjusted: round3(mine.filter((m) => m.type === "adjust").reduce((n, m) => n + (m.to ? m.qty : -m.qty), 0)),
        balance,
        value: balance * unitCost(s, item.id),
      };
    });
  return { types, rows };
}
