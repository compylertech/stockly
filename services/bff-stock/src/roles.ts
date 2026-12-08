// How a role is shown to people. The core API gives a role's code (STOCKLY_MGMT) and, when it has one, a description to show instead;
// a role without a description would otherwise be shown as its code.

/** The names of the roles the Stockly templates create, by the part of the code after STOCKLY_. */
const KNOWN: Record<string, string> = {
  ADMIN: "Administrator",
  MGMT: "General Manager",
  SUP: "Department Supervisor",
  STORE: "Stores / Receiving",
  STAFF: "Kitchen / Bar staff",
  LAUNDRY: "Laundry staff",
  HK: "Housekeeping",
  REC: "Reception",
  MAINT: "Maintenance",
  MGR: "Warehouse manager",
  SHIFT: "Shift supervisor",
  RECV: "Receiving clerk",
  PICK: "Picker / dispatcher",
};

const looksLikeCode = (text: string) => /^[A-Z][A-Z0-9_]*$/.test(text);

/** A role as people say it: its description when there is one, else the template's name for it, else its code made readable. */
export function roleTitle(code: string, label?: string | null): string {
  if (label && label !== code && !looksLikeCode(label)) return label;
  const short = code.replace(/^STOCKLY_/, "");
  return KNOWN[short] ?? short.split("_").filter(Boolean).map((word) => word[0] + word.slice(1).toLowerCase()).join(" ");
}

/** The signed-in person's role labels, one per role in the same order, with none left as a code. */
export function roleLabelsOf(roles: string[] | undefined, labels: string[] | undefined): string[] {
  return (roles ?? []).map((code, at) => roleTitle(code, labels?.[at]));
}
