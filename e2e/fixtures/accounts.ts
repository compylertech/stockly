// Accounts for trying the real sign-in. They are the ones the test server's seed creates (blueprint/test-server/seed.py), with the
// password it gives them all, and they are what the entry-flow tests stand in for. Never use this password anywhere real.
export const SEED_PASSWORD = "Scratch-Pass-123";

export const ACCOUNTS = {
  /** Belongs to one workspace: signing in goes straight to its Overview. */
  single: {
    email: "kofi.asante@elysium.example",
    password: SEED_PASSWORD,
    workspaces: [{ code: "elysium", name: "Elysium Suites & Apartments", template: "hospitality", role: "Department Supervisor" }],
  },
  /** Belongs to both: after signing in, chooses which, with their role on each card. */
  both: {
    email: "ama.mensah@elysium.example",
    password: SEED_PASSWORD,
    workspaces: [
      { code: "elysium", name: "Elysium Suites & Apartments", template: "hospitality", role: "General Manager" },
      { code: "gryd", name: "Gryd Distribution", template: "warehouse", role: "Receiving clerk" },
    ],
  },
  /** Can sign in, but has not been added to a workspace. */
  nowhere: { email: "plain@elysium.example", password: SEED_PASSWORD, workspaces: [] },
} as const;
