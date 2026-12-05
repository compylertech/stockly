import { type Move, type WorkspaceState } from "../../lib/domain";
import { classify, isShortfall, moveCost, type ApprovalRecord } from "../../lib/metrics";
import { type Filters } from "./shared";

/** Per-bucket values behind the time charts. */
export function bucketSeries(s: WorkspaceState, moves: Move[], records: ApprovalRecord[], f: Filters) {
  const per = (keep: (m: Move) => boolean) =>
    f.buckets.map((b) => moves.filter((m) => m.ts >= b.t0 && m.ts < b.t1 && keep(m)).reduce((n, m) => n + moveCost(s, m), 0));
  return {
    used: per((m) => classify(s, m.type) === "used"),
    writeOffs: per((m) => classify(s, m.type) === "writeOff"),
    shortfall: per(isShortfall),
    approvalHours: f.buckets.map((b) => {
      const decided = records.filter((r) => (!f.dept || r.dept === f.dept) && r.decidedAt && r.decidedAt >= b.t0 && r.decidedAt < b.t1);
      return decided.length ? decided.reduce((n, r) => n + (r.decidedAt! - r.ts) / 36e5, 0) / decided.length : 0;
    }),
  };
}
