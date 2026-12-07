import { RotateCw } from "lucide-react";
import type { useTillQueue } from "./useTillQueue";

type Queue = ReturnType<typeof useTillQueue>;
const sales = (n: number) => `${n} sale${n === 1 ? "" : "s"}`;

/** Whether the till's sales are getting through, in the top bar: one small pill, always the same place. */
export function ConnectionPill({ queue }: { queue: Queue }) {
  const failed = queue.held + (queue.link === "signed-out" ? queue.waiting : 0);
  const base = "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-medium";
  if (failed > 0)
    return (
      <button
        type="button"
        aria-live="polite"
        onClick={() => void queue.syncNow()}
        className={`${base} bg-[#FEF3F2] text-[#B42318] hover:bg-[#FEE4E2]`}
        title={queue.link === "signed-out" ? "Sign in again to send them" : "Held for review"}
      >
        <RotateCw className="h-3 w-3" aria-hidden /> {sales(failed)} not sent · Retry
      </button>
    );
  if (!queue.online)
    return (
      <p role="status" className={`${base} bg-[#FFFAEB] text-[#93370D]`}>
        <Dot color="#F79009" /> Offline · {sales(queue.waiting)} to send
      </p>
    );
  if (queue.sending && queue.waiting > 0)
    return (
      <p role="status" className={`${base} bg-[#EFF8FF] text-[#175CD3]`}>
        <Dot color="#2E90FA" /> Sending {sales(queue.waiting)}…
      </p>
    );
  if (queue.waiting > 0)
    return (
      <p role="status" className={`${base} bg-[#EFF8FF] text-[#175CD3]`}>
        <Dot color="#2E90FA" /> Online · {sales(queue.waiting)} to send
      </p>
    );
  return (
    <p role="status" className={`${base} bg-[#ECFDF3] text-[#067647]`}>
      <Dot color="#12B76A" /> Online · all sales sent
    </p>
  );
}

const Dot = ({ color }: { color: string }) => <span aria-hidden className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />;
