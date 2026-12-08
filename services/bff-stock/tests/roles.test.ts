import { describe, expect, it } from "vitest";
import { roleLabelsOf, roleTitle } from "../src/roles.ts";

describe("how a role is shown", () => {
  it("uses the description when the role has one", () => {
    expect(roleTitle("STOCKLY_MGMT", "General Manager")).toBe("General Manager");
    expect(roleTitle("STOCKLY_CUSTOM", "Night auditor")).toBe("Night auditor");
  });

  it("never shows a code: the template's name for it, or the code made readable", () => {
    expect(roleTitle("STOCKLY_MGMT", "STOCKLY_MGMT")).toBe("General Manager");
    expect(roleTitle("STOCKLY_RECV")).toBe("Receiving clerk");
    expect(roleTitle("STOCKLY_HK", undefined)).toBe("Housekeeping");
    expect(roleTitle("ADMIN")).toBe("Administrator");
    expect(roleTitle("STOCKLY_NIGHT_AUDIT")).toBe("Night Audit");
  });

  it("gives a label for each role, in order", () => {
    expect(roleLabelsOf(["ADMIN", "STOCKLY_MGMT"], ["ADMIN", "General Manager"])).toEqual(["Administrator", "General Manager"]);
    expect(roleLabelsOf(["STOCKLY_REC"], undefined)).toEqual(["Reception"]);
    expect(roleLabelsOf(undefined, undefined)).toEqual([]);
  });
});
