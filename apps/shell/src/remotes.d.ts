declare module "stockly/App" {
  const App: import("react").ComponentType<import("@stockly/contracts").RemoteProps>;
  export default App;
}
declare module "pos/App" {
  const App: import("react").ComponentType<import("@stockly/contracts").RemoteProps>;
  export default App;
}

declare module "tickets/App" {
  import type { ComponentType } from "react";
  import type { RemoteProps } from "@stockly/contracts";
  const App: ComponentType<RemoteProps>;
  export default App;
}

declare module "frontdesk/App" {
  import type { ComponentType } from "react";
  import type { RemoteProps } from "@stockly/contracts";
  const App: ComponentType<RemoteProps>;
  export default App;
}

declare module "shoply/App" {
  import type { ComponentType } from "react";
  import type { RemoteProps } from "@stockly/contracts";
  const App: ComponentType<RemoteProps>;
  export default App;
}
