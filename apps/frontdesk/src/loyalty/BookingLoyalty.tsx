import { useState } from "react";
import { redeemReward, useBookingLoyalty } from "../data/frontdesk";
import { Button } from "../proto/components/ui/button";

/** A booking's guest in the loyalty programme: their points and tier, what the stay will earn, and the rewards they can spend now. */
export default function BookingLoyalty({ bookingId, cancelled, onChange }: { bookingId: string; cancelled: boolean; onChange: () => void }) {
  const live = useBookingLoyalty(bookingId);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const view = live.data[0];
  // Nothing to show until the hotel has a programme switched on, or while the guest has no points and the stay will not earn any.
  if (!view || !view.programOn) return null;

  const spend = async (reward: { id: string; name: string }) => {
    setBusy(reward.id);
    setProblem("");
    setNotice("");
    try {
      await redeemReward(bookingId, reward.id);
      setNotice(`${reward.name} is taken off this booking.`);
      live.reload();
      onChange();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="mb-6 rounded-lg border border-line bg-white p-6" aria-label="Loyalty">
      <h2 className="mb-4 text-gray-900">Loyalty</h2>
      {notice && <p role="status" className="mb-3 text-sm text-brand">{notice}</p>}
      {(problem || live.error) && <p role="alert" className="mb-3 text-sm text-pill-danger-fg">{problem || live.error}</p>}
      <p className="text-sm text-gray-900">
        {view.member
          ? `${view.guest} has ${view.points.toLocaleString("en-US")} points${view.tier ? ` and is ${view.tier}` : ""}${view.nextTier && view.toNextTier != null ? `; ${view.toNextTier.toLocaleString("en-US")} more points reach ${view.nextTier}` : ""}.`
          : `${view.guest} hasn't earned any points yet.`}
      </p>
      <p className="mt-1 text-sm text-gray-600">
        {view.earned ? "Points for this stay have been given." : view.willEarn > 0 ? `This stay earns ${view.willEarn.toLocaleString("en-US")} points when the guest checks out.` : "This stay earns no points."}
      </p>
      {view.member && view.rewards.length > 0 && !cancelled && (
        <ul className="mt-4 divide-y">
          {view.rewards.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span className="text-gray-900">{r.name + " · " + r.cost.toLocaleString("en-US") + " points · " + r.worthText}</span>
              <span className="flex items-center gap-3">
                {!r.canUse && <span className="text-gray-500">{r.why}</span>}
                <Button variant="outline" className="cursor-pointer" disabled={!r.canUse || busy !== ""} onClick={() => spend(r)} aria-label={`Use ${r.name}`}>Use reward</Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
