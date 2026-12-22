// global imports
import { create } from "zustand";

// local imports
import type { PaystackSettings } from "./types";

/**
 * Whether the shop's own Paystack TEST keys are the ones taking payments. While they are, nobody can
 * really pay, so every admin page says so. Not persisted: it is read from the server on every visit.
 */
export const usePaymentMode = create<{ testMode: boolean; update: (settings: PaystackSettings | null) => void }>()((set) => ({
    testMode: false,
    update: (settings) => set({ testMode: settings?.keysInUse === "TENANT" && settings.activeMode === "TEST" }),
}));
