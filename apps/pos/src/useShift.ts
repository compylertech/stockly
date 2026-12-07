import { useCallback, useEffect, useState } from "react";
import { PosError, pos, type Shift } from "./api";
import { forget, recall, remember } from "./lib/queue";

/**
 * The shift this person has open. When the server can't be reached, it is the one remembered from the last time it
 * answered, so a till keeps selling through a break in the connection; the server checks every sale against its shifts.
 */
export function useShift() {
  const [shift, setShift] = useState<Shift | null | undefined>(undefined);
  const [remembered, setRemembered] = useState(false);

  const load = useCallback(async () => {
    try {
      const { shift: current } = await pos.shift();
      setShift(current);
      setRemembered(false);
      if (current) await remember("shift", current);
      else await forget("shift");
    } catch (e) {
      const known = (e as PosError).code === "SERVER_UNAVAILABLE" ? await recall<Shift>("shift") : undefined;
      setShift(known?.value ?? null);
      setRemembered(!!known);
    }
  }, []);
  useEffect(() => void load(), [load]);

  return {
    shift,
    remembered,
    reload: load,
    async open(tillId: string, openingFloat: number, counts?: Record<string, number>, note?: string) {
      const { shift: opened } = await pos.openShift(tillId, openingFloat, counts, note);
      setShift(opened);
      setRemembered(false);
      await remember("shift", opened);
    },
    async close(id: string, countedCash: number, note: string | null, counts?: Record<string, number>, leaveFloat = true, handTo?: string | null) {
      const { shift: closed } = await pos.closeShift(id, countedCash, note, counts, leaveFloat, handTo);
      // The screen keeps showing it, as a summary, until the cashier is done; `reload` then finds no shift open.
      await forget("shift");
      return closed;
    },
  };
}
