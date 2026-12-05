import { createContext, useContext } from "react";
import type { Suite } from "@stockly/contracts";

export const SuiteContext = createContext<Suite | undefined>(undefined);
export const useSuite = (): Suite | undefined => useContext(SuiteContext);
