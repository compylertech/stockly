// Small pieces the screens share: a booking's and a room's pills, a notice that says what an action did.
import { useState, type ReactNode } from "react";
import { Notice, Pill } from "../ui";
import { ROOM_LABEL, ROOM_TONE, STATUS_LABEL, STATUS_TONE } from "./domain";
import type { BookingStatus, Result, RoomStatus } from "./types";

export const BookingPill = ({ status }: { status: BookingStatus }) => <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>;
export const RoomPill = ({ status }: { status: RoomStatus }) => <Pill tone={ROOM_TONE[status]}>{ROOM_LABEL[status]}</Pill>;

/** What the last action said: done, or why not. Shown where the person is looking, and read out. */
export function useOutcome() {
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null);
  const run = <T,>(result: Result<T>, done: string): Result<T> => {
    setOutcome(result.ok ? { ok: true, text: done } : { ok: false, text: result.message });
    return result;
  };
  const node: ReactNode = outcome && (
    <div role={outcome.ok ? "status" : "alert"} className="mb-4">
      <Notice tone={outcome.ok ? "info" : "warning"}>{outcome.text}</Notice>
    </div>
  );
  return { run, node, clear: () => setOutcome(null) };
}
