import { beforeEach, describe, expect, it } from "vitest";
import { createActions, type Actions, type MoveInput } from "../src/lib/actions";
import { balanceAt, balances, fefo, onHand, pageAccess, pendingCount, reusablePositions, type Page, type WorkspaceState } from "../src/lib/domain";
import { newWorkspace, resetToSample } from "../src/lib/workspace";
import { DEMO_WORKSPACES, buildWorkspace } from "../src/templates";

const [ELYSIUM, VOLTA] = DEMO_WORKSPACES;

let state: WorkspaceState;
let a: Actions;
const as = (userId: string) => {
  state.cur = userId;
};
const move = (input: Partial<MoveInput> & Pick<MoveInput, "type" | "item" | "qty">) =>
  a.postMove({ from: "", to: "", batch: "", expiry: "", ref: "", reason: "", ...input });

beforeEach(() => {
  state = buildWorkspace(ELYSIUM);
  a = createActions(
    () => state,
    (next) => {
      state = next;
    },
  );
});

describe("sample data", () => {
  it.each([ELYSIUM, VOLTA])("$name never holds a negative balance", (ref) => {
    for (const [, qty] of balances(buildWorkspace(ref))) expect(qty).toBeGreaterThanOrEqual(0);
  });

  it.each([ELYSIUM, VOLTA])("$name: every generated batch nets to zero", (ref) => {
    const generated = [...balances(buildWorkspace(ref))].filter(([key]) => key.split("|")[2].startsWith("H-"));
    expect(generated.length).toBeGreaterThan(0);
    for (const [, qty] of generated) expect(qty).toBe(0);
  });

  it.each([ELYSIUM, VOLTA])("$name: reusable states add up to what is owned", (ref) => {
    for (const row of Object.values(reusablePositions(buildWorkspace(ref)))) {
      const { own, ...states } = row;
      expect(Object.values(states).reduce((x, y) => x + y, 0)).toBe(own);
      for (const qty of Object.values(states)) expect(qty).toBeGreaterThanOrEqual(0);
    }
  });

  it("matches the PRD's headline counts", () => {
    expect(state.users).toHaveLength(13);
    expect(state.items).toHaveLength(13);
    expect(state.cfg.spaces).toHaveLength(5);
    expect(pendingCount(state)).toBe(3);
    expect(buildWorkspace(VOLTA).users).toHaveLength(10);
  });
});

describe("page access (PRD section 8)", () => {
  const COLUMNS: Page[] = ["dashboard", "stock", "recipes", "reusables", "checklists", "assets", "counts", "approvals", "reports", "settings"];
  it.each([
    ["Ama Mensah", "1111111111"],
    ["Efua Sarpong", "1111111111"],
    ["Kofi Asante", "1111001010"],
    ["Esi Owusu", "1110001000"],
    ["Akua Darko", "1101001000"],
    ["Abena Ofori", "1001100000"],
    ["Kwame Adjei", "1100101000"],
    ["Kojo Nkrumah", "1000111000"],
    ["Dela Kumah", "1111111011"],
  ])("%s", (name, expected) => {
    const access = pageAccess(state, state.users.find((u) => u.name === name)!);
    expect(COLUMNS.map((p) => (access[p] ? "1" : "0")).join("")).toBe(expected);
  });

  it("hides a module that is turned off", () => {
    state.cfg.modules.assets = false;
    expect(pageAccess(state, state.users[0]).assets).toBe(false);
  });
});

describe("ledger rules", () => {
  it("refuses stock going negative and names what is available", () => {
    as("u4");
    const have = balanceAt(state, "i1", "l2");
    const result = move({ type: "issue", item: "i1", qty: have + 1, from: "l2" });
    expect(result.ok).toBe(false);
    expect(result.msg).toContain(`Only ${have} kg available`);
  });

  it("posts a movement, changes the balance and writes one audit entry", () => {
    as("u4");
    const before = balanceAt(state, "i1", "l2");
    const entries = state.audit.length;
    expect(move({ type: "issue", item: "i1", qty: 1.5, from: "l2" }).ok).toBe(true);
    expect(balanceAt(state, "i1", "l2")).toBe(before - 1.5);
    expect(state.audit).toHaveLength(entries + 1);
  });

  it("limits staff without all-departments to their own items", () => {
    as("u4");
    expect(move({ type: "issue", item: "i6", qty: 1, from: "l4" }).msg).toBe("Your role can't record this movement for this item.");
  });

  it("refuses a reused reference within the sales family", () => {
    as("u5");
    const sale = { type: "sale", item: "i4", qty: 1, from: "l3", batch: "B-1002", ref: "POS-NEW" };
    expect(move(sale).ok).toBe(true);
    expect(move({ ...sale, qty: 2, ref: "pos-new" }).msg).toContain("already recorded");
  });

  it("warns about a likely repeat and allows it when forced", () => {
    as("u4");
    const input = { type: "issue", item: "i1", qty: 1, from: "l2" };
    expect(move(input).ok).toBe(true);
    expect(move(input).duplicateOf).toBeDefined();
    expect(move({ ...input, force: true }).ok).toBe(true);
  });

  it("holds waste as pending until someone else approves it", () => {
    as("u4");
    const before = onHand(state, "i1");
    expect(move({ type: "waste", item: "i1", qty: 1, from: "l2" }).msg).toContain("Give a reason");
    expect(move({ type: "waste", item: "i1", qty: 1, from: "l2", reason: "Spilled" }).ok).toBe(true);
    const request = state.mv.at(-1)!;
    expect(request.status).toBe("pending");
    expect(onHand(state, "i1")).toBe(before);

    expect(a.decide("m", request.id, true).msg).toBe("Your role can't approve.");
    as("u2");
    expect(a.decide("m", request.id, true).ok).toBe(true);
    expect(onHand(state, "i1")).toBe(before - 1);
    expect(state.mv.at(-1)).toMatchObject({ status: "posted", approver: "u2" });
  });

  it("refuses self-approval", () => {
    as("u2");
    move({ type: "waste", item: "i1", qty: 1, from: "l2", reason: "Spilled" });
    expect(a.decide("m", state.mv.at(-1)!.id, true).msg).toBe("You raised this one. Someone else must decide.");
  });

  it("applies an above-a-quantity approval limit", () => {
    state = buildWorkspace(VOLTA);
    as("v4");
    move({ type: "dispatch", item: "i3", qty: 5, from: "w3", batch: "B-WAT-2" });
    expect(state.mv.at(-1)!.status).toBe("posted");
    state.cfg.moveTypes.find((t) => t.key === "dispatch")!.approval = { above: 3 };
    move({ type: "dispatch", item: "i3", qty: 4, from: "w3", batch: "B-WAT-2" });
    expect(state.mv.at(-1)!.status).toBe("pending");
  });

  it("issues first expiry first", () => {
    // B-1002 expires in days, B-1001 months later.
    const first = fefo(state, "i4", 1, "l3")!;
    expect(first[0].batch).toBe("B-1002");
    expect(fefo(state, "i4", 10_000, "*")).toBeNull();
  });

  it("posts count variances as adjustments that need approval", () => {
    as("u4");
    const expected = balanceAt(state, "i1", "l2");
    expect(a.submitCount("l2", [{ item: "i1", batch: "", exp: expected, cnt: expected - 2 }]).ok).toBe(true);
    expect(state.mv.at(-1)).toMatchObject({ type: "adjust", qty: 2, from: "l2", status: "pending" });
    expect(balanceAt(state, "i1", "l2")).toBe(expected);
  });

  it("only lets someone other than the editor activate a recipe", () => {
    as("u2");
    const recipe = { name: "Waakye", kind: "menu" as const, dept: "Kitchen", lines: [{ item: "i1", qty: 0.2 }] };
    expect(a.saveRecipe(recipe).ok).toBe(true);
    const id = state.recipes.at(-1)!.id;
    expect(a.setRecipeActive(id, true).ok).toBe(false);
    as("u1");
    expect(a.setRecipeActive(id, true).ok).toBe(true);
  });
});

describe("workspaces and settings", () => {
  const input = {
    name: "Coastal Lodge Takoradi",
    short: "",
    template: "hospitality" as const,
    currency: "USD",
    timezone: "UTC",
    modules: { reusables: true, checklists: true, assets: true, recipes: true },
    adminName: "Ama Owusu",
    adminEmail: "",
  };

  it("creates an empty workspace with only its administrator", () => {
    const { ref, state: created } = newWorkspace({ ...input, start: "empty" });
    expect(ref.short).toBe("CL");
    expect(created.users).toHaveLength(1);
    expect(created.cur).toBe("u-owner");
    expect([created.items, created.mv, created.cfg.spaces]).toEqual([[], [], []]);
    expect(pageAccess(created, created.users[0]).settings).toBe(true);
  });

  it("creates a sample workspace with stock and history", () => {
    const { state: created } = newWorkspace({ ...input, start: "sample" });
    expect(created.mv.length).toBeGreaterThan(300);
    expect(created.users[0].name).toBe("Ama Owusu");
  });

  it("resets to sample data keeping identity and the signed-in user", () => {
    state.cfg.name = "Renamed";
    state.items = [];
    state.cur = "u10";
    const next = resetToSample(state, ELYSIUM);
    expect([next.cfg.name, next.cur, next.items.length]).toEqual(["Renamed", "u10", 13]);
  });

  it("only lets an administrator change settings", () => {
    as("u1");
    expect(a.listAdd("units", "tray").ok).toBe(false);
    as("u10");
    expect(a.listAdd("units", "tray").ok).toBe(true);
    expect(a.listRemove("units", "kg").msg).toContain("still in use");
    expect(a.removeLocation("l2").msg).toContain("still holds stock");
    expect(a.togglePerm("admin", "settings.manage").ok).toBe(false);
    expect(a.setUserActive("u10", false).ok).toBe(false);
  });

  it("carries a department rename through to its records", () => {
    as("u10");
    expect(a.listRename("departments", "Kitchen", "Main kitchen").ok).toBe(true);
    expect(state.items.some((i) => i.dept === "Kitchen")).toBe(false);
    expect(pageAccess(state, state.users.find((u) => u.id === "u4")!).recipes).toBe(true);
  });
});
