import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { balances, itemById, onHand, type WorkspaceState } from "../src/lib/domain";
import {
  approvalRecords,
  approvalStats,
  attention,
  buckets,
  change,
  checkStats,
  countStats,
  departmentStats,
  moveCost,
  observations,
  peopleStats,
  teamLossAverage,
  periodRange,
  postedMoves,
  previous,
  startOfDay,
  stockSummary,
  totals,
} from "../src/lib/metrics";
import { toCsv } from "../src/pages/reports/csv";
import { DEMO_WORKSPACES, buildWorkspace } from "../src/templates";

const NOW = Date.parse("2026-12-05T05:00:00Z");
const TZ = "Africa/Accra";
let state: WorkspaceState;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  state = buildWorkspace(DEMO_WORKSPACES[0]);
});
afterEach(() => vi.useRealTimers());

const range = (choice: "7" | "30" | "90" | "month") => periodRange(choice, "", "", NOW, TZ)!;
const day = (iso: string) => Date.parse(iso + "T00:00:00Z");

describe("periods", () => {
  it("covers complete days ending yesterday", () => {
    expect(range("7")).toEqual({ t0: day("2026-11-28"), t1: day("2026-12-05") });
    expect(previous(range("7"))).toEqual({ t0: day("2026-11-21"), t1: day("2026-11-28") });
    expect(range("month")).toEqual({ t0: day("2026-12-01"), t1: day("2026-12-06") });
  });

  it("includes both ends of a custom range and refuses a reversed one", () => {
    expect(periodRange("custom", "2026-11-01", "2026-11-03", NOW, TZ)).toEqual({ t0: day("2026-11-01"), t1: day("2026-11-04") });
    expect(periodRange("custom", "2026-11-03", "2026-11-01", NOW, TZ)).toBeNull();
  });

  it("starts days at local midnight, across a clock change too", () => {
    expect(startOfDay("2026-12-05", "Africa/Lagos")).toBe(Date.parse("2026-12-04T23:00:00Z"));
    expect(startOfDay("2026-03-29", "Europe/London")).toBe(Date.parse("2026-03-29T00:00:00Z"));
    expect(startOfDay("2026-03-30", "Europe/London")).toBe(Date.parse("2026-03-29T23:00:00Z"));
  });

  it.each([
    ["30", "day", 30],
    ["90", "week", 14],
  ] as const)("buckets %s days by %s without gaps", (choice, unit, count) => {
    const list = buckets(range(choice), TZ);
    expect(list).toHaveLength(count);
    expect(list.every((b) => b.unit === unit)).toBe(true);
    expect(list[0].t0).toBe(range(choice).t0);
    expect(list.at(-1)!.t1).toBe(range(choice).t1);
    for (let i = 1; i < list.length; i++) expect(list[i].t0).toBe(list[i - 1].t1);
  });

  it("starts weeks on Monday and uses calendar months beyond 120 days", () => {
    expect(new Date(buckets(range("90"), TZ)[1].t0).getUTCDay()).toBe(1);
    const months = buckets(periodRange("custom", "2026-01-15", "2026-06-10", NOW, TZ)!, TZ);
    expect(months.map((b) => b.label)).toEqual(["Jan", "Feb", "Mar", "Apr", "May", "Jun"]);
    expect(months[1]).toMatchObject({ unit: "month", t0: day("2026-02-01"), t1: day("2026-03-01") });
  });
});

describe("figures reconcile with the ledger", () => {
  it("matches an independent sum of posted movements", () => {
    const r = range("30");
    const inRange = state.mv.filter((m) => m.status === "posted" && m.ts >= r.t0 && m.ts < r.t1);
    // The amenity kit has no cost of its own: 2 soap at 3, 2 shampoo at 4 and 1 dental kit at 5.
    const cost = (id: string) => (id === "i13" ? 19 : itemById(state, id)!.cost);
    const sum = (types: string[]) => inRange.filter((m) => types.includes(m.type)).reduce((n, m) => n + m.qty * cost(m.item), 0);
    const t = totals(state, postedMoves(state, r));
    expect(t.used).toBeCloseTo(sum(["issue", "sale", "recipe"]), 6);
    expect(t.writeOffs).toBeCloseTo(sum(["waste"]), 6);
    expect(t.received).toBeCloseTo(sum(["receive"]), 6);
    expect(t.lossRate).toBeCloseTo(t.losses / (t.used + t.losses), 9);
    expect(t.used).toBeGreaterThan(0);
  });

  it("adds up across departments and buckets", () => {
    const r = range("90");
    const whole = totals(state, postedMoves(state, r));
    expect(departmentStats(state, r).reduce((n, d) => n + d.now.used, 0)).toBeCloseTo(whole.used, 6);
    const perBucket = buckets(r, TZ).reduce((n, b) => n + totals(state, postedMoves(state, b)).losses, 0);
    expect(perBucket).toBeCloseTo(whole.losses, 6);
  });

  it("explains each balance from the summary columns", () => {
    // Over all time, in − out + adjustments must equal what is on hand.
    const { types, rows } = stockSummary(state, { t0: 0, t1: NOW + 864e5 });
    const map = balances(state);
    for (const row of rows) {
      const flow = types.reduce((n, t, i) => n + (t.to ? row.byType[i] : -row.byType[i]), 0) + row.adjusted;
      expect(flow).toBeCloseTo(onHand(state, row.item.id, map), 3);
      expect(row.balance).toBeCloseTo(flow, 3);
    }
  });

  it("values count shortfall from adjustments", () => {
    const r = range("90");
    const expected = state.mv
      .filter((m) => m.type === "adjust" && m.from && m.status === "posted" && m.ts >= r.t0 && m.ts < r.t1)
      .reduce((n, m) => n + moveCost(state, m), 0);
    expect(totals(state, postedMoves(state, r)).shortfall).toBeCloseTo(expected, 6);
  });
});

describe("controls", () => {
  it("reports change only when there was something before", () => {
    expect(change(150, 100)).toBe(0.5);
    expect(change(0, 0)).toBe(0);
    expect(change(5, 0)).toBeNull();
  });

  it("measures approval turnaround and what is still pending", () => {
    const stats = approvalStats(approvalRecords(state), range("90"), NOW);
    expect(stats.decided).toBeGreaterThan(0);
    expect(stats.pending).toBe(3);
    expect(stats.avgHours).toBeGreaterThan(0);
    expect(stats.within24).toBeLessThanOrEqual(1);
  });

  it("counts accuracy by line and findings by checklist gap", () => {
    const counts = countStats(state, range("90"));
    expect(counts.accuracy).toBeCloseTo((counts.lines - counts.off) / counts.lines, 9);
    // A finding with a note must still count against a clean inspection.
    const checks = checkStats(state, range("month"));
    expect(checks.findings).toBeGreaterThan(0);
    expect(checks.clean).toBeLessThan(1);
  });

  it.each(DEMO_WORKSPACES)("$name sample history holds nothing dated in the future", (ref) => {
    const s = buildWorkspace(ref);
    const stamps = [...s.mv, ...s.revents].flatMap((r) => [r.ts, r.decidedAt ?? 0]);
    stamps.push(...s.audit.map((a) => a.ts), ...s.insp.map((i) => i.ts), ...s.inc.flatMap((i) => i.hist.map((h) => h.ts)));
    expect(Math.max(...stamps)).toBeLessThanOrEqual(NOW);
  });
});

describe("outliers", () => {
  it("compares a person with others, the same way in both places", () => {
    const r = range("30");
    const people = peopleStats(state, r);
    const flagged = attention(state, r, "", people, String, NOW).filter((x) => x.open.kind === "person");
    expect(flagged.length).toBeGreaterThan(0);
    for (const item of flagged) {
      const mine = people.find((p) => p.user.name === item.subject)!;
      const ratio = Math.round((mine.lossValue / teamLossAverage(people, mine.user)) * 10) / 10;
      expect(item.text).toContain(`${ratio}×`);
      expect(observations(mine, people, String, NOW)[0].text).toContain(`${ratio}×`);
    }
  });
});

describe("CSV", () => {
  it("quotes cells and defuses spreadsheet formulas", () => {
    expect(toCsv([['He said "no"', "=1+1", -4]])).toBe(`"He said ""no""","'=1+1","-4"`);
  });
});
