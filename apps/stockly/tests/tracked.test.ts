// Stock items whose state is followed: where they may be recorded, counted and labelled.
import { beforeEach, describe, expect, it } from "vitest";
import { canMoveItem, itemLabel, mayCountItem, reusableName, stateNote, statesLinked, type WorkspaceState } from "@/lib/domain";
import { DEMO_WORKSPACES, buildWorkspace } from "@/templates";

let state: WorkspaceState;
beforeEach(() => {
  state = buildWorkspace(DEMO_WORKSPACES[0]);
  state.cur = state.users.find((u) => u.name === "Kofi Asante")!.id;
});
const admin = () => state.users.find((u) => u.id === state.cur)!;

describe("tracked items", () => {
  it("can be received, issued, transferred, written off or returned in Stock records, and say what state that makes", () => {
    const plain = state.items[0];
    const kinds = (item: typeof plain) => state.cfg.moveTypes.filter((t) => canMoveItem(state, admin(), item, t)).map((t) => t.key);
    // Tracking takes no kind of movement away from the person recording it.
    expect(kinds({ ...plain, track: true })).toEqual(kinds(plain));
    expect(stateNote(state, "receive")).toContain("Clean store");
    expect(stateNote(state, "issue")).toContain("In rooms");
    expect(stateNote(state, "waste")).toContain("Lost (written off)");
    expect(stateNote(state, "ret")).toContain("returned to the supplier");
  });

  it("are left off stock count sheets", () => {
    const item = state.items[0];
    expect(mayCountItem(state, admin(), { ...item, track: true })).toBe(false);
  });

  it("show their size beside the name", () => {
    expect(itemLabel({ name: "Bath towel", size: "Large" })).toBe("Bath towel · Large");
    expect(itemLabel({ name: "Bath towel" })).toBe("Bath towel");
  });
});

describe("states tied to stores", () => {
  it("are linked only when every state but a write-off has a store", () => {
    expect(statesLinked(state)).toBe(false);
    const linked = state.cfg.reusableStates.map((x) => (x.writeOff ? x : { ...x, store: "l1" }));
    expect(statesLinked({ ...state, cfg: { ...state.cfg, reusableStates: linked } })).toBe(true);
    linked[0] = { ...linked[0], store: undefined };
    expect(statesLinked({ ...state, cfg: { ...state.cfg, reusableStates: linked } })).toBe(false);
  });

  it("name a piece without a size by its name alone", () => {
    state.ritems.push({ id: "x", type: "t", name: "Duvet", size: "", tracked: true });
    expect(reusableName(state, "x")).toBe("Duvet");
  });
});
