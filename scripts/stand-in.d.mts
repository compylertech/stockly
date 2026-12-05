import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export interface StandIn {
  sales: Map<string, { id: string; receiptNo: string; soldAt: number; receivedAt: number; item: string; qty: number }>;
  dropNextReply: boolean;
  handle(req: IncomingMessage, res: ServerResponse): boolean;
}
export function createStandIn(): StandIn;
export function standInPlugin(): Plugin;
