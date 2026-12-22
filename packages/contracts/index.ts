// What the shell and the apps agree on. Types only, so apps never import each other.

export type SuiteAppId = "stockly" | "pos" | "tickets" | "frontdesk" | "shoply";

export interface SuiteApp {
  id: SuiteAppId;
  name: string;
  description: string;
  /** Where the switcher sends people. The shell picks the app from this hash. */
  href: string;
}

export interface Suite {
  apps: SuiteApp[];
  current: SuiteAppId;
}

/** Props of every app's exposed root component. Without `suite` the app is running on its own. */
export interface RemoteProps {
  suite?: Suite;
}
