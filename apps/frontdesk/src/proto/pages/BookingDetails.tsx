// @ts-nocheck
import { CANCEL_REASONS, Pending, actionsFor, cancelBooking, doBooking, emailBooking, moveStay, useAccess, useBookingDetail, checkPayment, createPaymentLink, recordPayment, useBookingPayments } from "../../data/frontdesk";
import { bookingTone } from "../lib/status-tone";
import BookingLoyalty from "../../loyalty/BookingLoyalty";
import { Button } from "../components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { ChevronLeft } from "lucide-react";
import { pillClass } from "../lib/status-tone";
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { ChevronRight } from 'lucide-react';
import svgPaths from '../imports/svg-tk193mt2xq';

const STATE_TONE = { Received: "success", "Not paid yet": "warning", "Awaiting confirmation": "warning", Failed: "danger" };
const INPUT = "h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";

// The booking's money: what has come in, recording more at the desk, and a Paystack checkout for the guest to pay.
function Payments({ bookingId, cancelled, onChange }) {
  const live = useBookingPayments(bookingId);
  const [open, setOpen] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [note, setNote] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [notice, setNotice] = useState("");
  const summary = live.data[0];
  const show = (panel) => {
    setOpen(panel);
    setAmount(summary.owed.toFixed(2));
    setMethod("CASH");
    setNote("");
    // One key to a form, so pressing Save twice records the money once.
    setKey(crypto.randomUUID());
    setProblem("");
    setNotice("");
  };
  const run = async (work, said) => {
    setBusy(true);
    setProblem("");
    setNotice("");
    try {
      const after = await work();
      setOpen("");
      setNotice(said(after));
      live.reload();
      onChange();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  const sum = Number(amount);
  const save = () =>
    open === "record"
      ? run(() => recordPayment({ id: bookingId, amount: sum, method, note, key }), () => "Payment recorded.")
      : run(() => createPaymentLink(bookingId, sum), () => "Payment link ready. Send it to the guest, then check the payment.");
  const check = (p) => run(() => checkPayment(bookingId, p.id), (after) => (after.payments.find((x) => x.id === p.id)?.status === "Received" ? "Payment received." : "Paystack hasn't received this payment yet."));
  const copy = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      setProblem("The link couldn't be copied. Open it and copy the address.");
    }
  };

  return (
    <div className="bg-white rounded-lg p-6 border border-line mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-gray-900">Payments</h2>
        {summary && !cancelled && summary.owed > 0 && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => show("record")} className="cursor-pointer">Record payment</Button>
            {summary.onlineEnabled && <Button variant="outline" onClick={() => show("link")} className="cursor-pointer">Paystack link</Button>}
          </div>
        )}
      </div>
      {notice && <p role="status" className="mb-3 text-sm text-brand">{notice}</p>}
      {(problem || live.error) && <p role="alert" className="mb-3 text-sm text-pill-danger-fg">{problem || live.error}</p>}
      {open && (
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-sm text-gray-900" htmlFor="pay-amount">{"Amount (" + summary.currency + ")"}</label>
            <input id="pay-amount" type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} className={INPUT} />
          </div>
          {open === "record" && (
            <>
              <div>
                <label className="mb-1 block text-sm text-gray-900" htmlFor="pay-method">Method</label>
                <select id="pay-method" value={method} onChange={(e) => setMethod(e.target.value)} className={INPUT}>
                  <option value="CASH">Cash</option>
                  <option value="MOBILE_MONEY">Mobile money</option>
                  <option value="BANK_TRANSFER">Bank transfer</option>
                  <option value="CREDIT_CARD">Card</option>
                  <option value="CHECK">Cheque</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-900" htmlFor="pay-note">Note</label>
                <input id="pay-note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
              </div>
            </>
          )}
          <Button disabled={busy || !(sum > 0)} onClick={save} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">{open === "record" ? "Save payment" : "Create link"}</Button>
          <Button variant="ghost" onClick={() => setOpen("")} className="cursor-pointer">Close</Button>
        </div>
      )}
      {summary && summary.payments.length === 0 && <p className="text-sm text-gray-500">No payment yet.</p>}
      {summary && summary.payments.length > 0 && (
        <ul className="divide-y">
          {summary.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <span className="text-gray-900">{p.amount + " · " + p.method + " · " + p.date + (p.note ? " · " + p.note : "")}</span>
              <span className="flex items-center gap-2">
                <span className={pillClass(STATE_TONE[p.status] || "neutral")}>{p.status}</span>
                {p.online && p.status === "Not paid yet" && (
                  <>
                    {p.checkoutUrl && <a href={p.checkoutUrl} target="_blank" rel="noopener noreferrer" className="text-brand underline">Open checkout</a>}
                    {p.checkoutUrl && <Button variant="ghost" onClick={() => copy(p.checkoutUrl)} className="cursor-pointer">Copy link</Button>}
                    <Button variant="outline" disabled={busy} onClick={() => check(p)} className="cursor-pointer">Check payment</Button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="text-xs text-gray-500 block mb-1">{label}</label>
      <p className="text-sm text-gray-900">{children || "-"}</p>
    </div>
  );
}

export default function BookingDetails() {
  const { bookingId } = useParams();
  const live = useBookingDetail(bookingId);
  return (
    <Pending live={live} what="the booking">
      <BookingDetailsView booking={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function BookingDetailsView({ booking: loaded, reload }) {
  // A room move just made, shown over what was loaded until the fresh booking arrives.
  const [moved, setMoved] = useState(null);
  const booking = moved && moved.from === loaded ? { ...loaded, stays: loaded.stays.map((st) => (st.id === moved.id ? { ...st, room: moved.room, roomType: moved.roomType, moveTo: [] } : st)) } : loaded;
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!booking) return null;
  const actions = actionsFor(booking.status);
  // Which panel is open ("cancel" or "move"), what the person has chosen in it, and what the last action said.
  const [panel, setPanel] = useState(null);
  const [reason, setReason] = useState("GUEST_REQUEST");
  const [details, setDetails] = useState("");
  const [notify, setNotify] = useState(booking.canEmail);
  const [moves, setMoves] = useState({});
  const [sureMove, setSureMove] = useState("");
  const access = useAccess();
  const [notice, setNotice] = useState("");
  const [warnings, setWarnings] = useState([]);
  const run = async (work) => {
    setBusy(true);
    setProblem("");
    setNotice("");
    setWarnings([]);
    try {
      await work();
      reload();
      return true;
    } catch (e) {
      setProblem(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const act = (action) => run(() => doBooking(booking.id, action));
  const sendEmail = (kind) => run(async () => setNotice((kind === "REMINDER" ? "Reminder" : "Receipt") + " sent to " + (await emailBooking(booking.id, kind)).to + "."));
  const moveRoom = (stay) =>
    run(async () => {
      await moveStay(stay.id, moves[stay.id]);
      // Show the new room now: reading the whole booking again takes a few seconds.
      const room = stay.moveTo.find((r) => r.id === moves[stay.id]);
      setMoved({ from: loaded, id: stay.id, room: room.name, roomType: room.roomType });
      setMoves({ ...moves, [stay.id]: "" });
      setNotice("Moved to the new room.");
      setPanel(null);
    });
  const doCancel = async () => {
    const result = await run(async () => {
      const done = await cancelBooking({ id: booking.id, reason, details, notify });
      setNotice(
        "Booking cancelled. " +
          (done.refundDue ? "A refund of " + done.refund + " is due to the guest" + (done.late ? " (" + done.kept + " is kept under the policy)" : "") + ". The refund is recorded here, not paid out." : "Nothing was paid, so nothing is refunded.") +
          (done.emailed ? " The guest has been emailed." : ""),
      );
      setWarnings(done.warnings);
    });
    if (result) setPanel(null);
  };
  const upcoming = ["Awaiting confirmation", "Confirmed", "Due in"].includes(booking.status);
  const movable = booking.stays.some((stay) => stay.moveTo.length > 0);
  const { payment } = booking;

  return (
    <div className="bg-surface-subtle min-h-full">
      <div className="bg-white border-b border-gray-200 px-8 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/bookings")} aria-label="Back to bookings" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-gray-900">{"Booking #" + booking.number}</h1>
                <span className={pillClass(bookingTone(booking.status))}>{"• " + booking.status}</span>
              </div>
              {booking.confirmationCode && <p className="text-sm text-gray-600">{"Confirmation code " + booking.confirmationCode}</p>}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {(actions.length > 0 || booking.cancellation) && (
              <DropdownMenu>
                <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-md border border-teal-700 bg-white px-4 text-sm text-teal-700 hover:bg-teal-50 cursor-pointer disabled:opacity-50">
                  Change Status
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 20 20">
                    <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52">
                  {actions.map(({ action, label }) => (
                    <DropdownMenuItem key={action} className="cursor-pointer" onClick={() => act(action)}>{label}</DropdownMenuItem>
                  ))}
                  {booking.cancellation && <DropdownMenuItem className="cursor-pointer text-red-600" onClick={() => { setPanel("cancel"); setNotify(booking.canEmail); }}>Cancel booking</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-md bg-teal-700 px-4 text-sm text-white hover:bg-teal-800 cursor-pointer disabled:opacity-50">
                More Actions
                <svg className="w-4 h-4" fill="none" viewBox="0 0 20 20">
                  <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                {access.moveRooms && <DropdownMenuItem disabled={!movable} className="cursor-pointer" onClick={() => setPanel("move")}>Re-assign room</DropdownMenuItem>}
                <DropdownMenuItem disabled={!upcoming || !booking.canEmail} className="cursor-pointer" onClick={() => sendEmail("REMINDER")}>Send booking reminder</DropdownMenuItem>
                <DropdownMenuItem disabled={!booking.canEmail} className="cursor-pointer" onClick={() => sendEmail("RECEIPT")}>Send receipt</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      <div className="p-6">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg border border-pill-success-line bg-pill-success-bg px-4 py-3 text-sm text-pill-success-fg">{notice}</p>}
        {warnings.map((w) => <p key={w} role="alert" className="mb-4 rounded-lg border border-pill-warning-line bg-pill-warning-bg px-4 py-3 text-sm text-pill-warning-fg">{w}</p>)}

        {panel === "cancel" && booking.cancellation && (
          <div className="mb-6 rounded-lg border border-red-200 bg-white p-6">
            <h2 className="text-gray-900 mb-1">{"Cancel booking #" + booking.number}</h2>
            <p className="text-sm text-gray-600 mb-4">
              {booking.cancellation.policy}
              {booking.cancellation.deadline ? ". The free cancellation period ends " + booking.cancellation.deadline + "." : "."}
            </p>
            <p className={"mb-4 rounded-lg px-4 py-3 text-sm " + (booking.cancellation.late ? "bg-amber-50 text-amber-900" : "bg-green-50 text-green-900")}>
              {!booking.cancellation.hasPaid
                ? "Nothing has been paid, so nothing is refunded."
                : booking.cancellation.late
                  ? "This is after the free cancellation period. Of " + booking.cancellation.paid + " paid, " + booking.cancellation.refund + " goes back to the guest and " + booking.cancellation.kept + " is kept."
                  : "This is within the free cancellation period: all of the " + booking.cancellation.paid + " paid goes back to the guest."}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl">
              <div>
                <label className="block text-sm text-gray-900 mb-1" htmlFor="cancel-reason">Reason</label>
                <select id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
                  {CANCEL_REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-900 mb-1" htmlFor="cancel-details">Notes (optional)</label>
                <input id="cancel-details" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900" />
              </div>
            </div>
            <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={notify && booking.canEmail} disabled={!booking.canEmail} onChange={(e) => setNotify(e.target.checked)} />
              {booking.canEmail ? "Email the guest to tell them" : "The guest has no email address to tell"}
            </label>
            <div className="mt-6 flex gap-3">
              <Button disabled={busy} onClick={doCancel} className="bg-red-600 hover:bg-red-700 text-white cursor-pointer">Cancel booking</Button>
              <Button disabled={busy} variant="outline" onClick={() => setPanel(null)} className="cursor-pointer">Keep booking</Button>
            </div>
          </div>
        )}

        {panel === "move" && (
          <div className="mb-6 rounded-lg border border-line bg-white p-6">
            <h2 className="text-gray-900 mb-1">Re-assign room</h2>
            <p className="text-sm text-gray-600 mb-4">Move a stay that has not started to a room that is free in its dates. The stay keeps its rate.</p>
            <div className="space-y-4">
              {booking.stays.filter((stay) => stay.moveTo.length > 0).map((stay) => (
                <div key={stay.id} className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] items-end gap-4 max-w-3xl">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">{stay.dates}</p>
                    <p className="text-sm text-gray-900">{stay.room + (stay.roomType ? " (" + stay.roomType + ")" : "")}</p>
                  </div>
                  <div>
                    <label className="block text-sm text-gray-900 mb-1" htmlFor={"move-" + stay.id}>Move to</label>
                    <select id={"move-" + stay.id} value={moves[stay.id] || ""} onChange={(e) => (setMoves({ ...moves, [stay.id]: e.target.value }), setSureMove(""))} className="h-9 w-full rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900">
                      <option value="">Choose a room</option>
                      {stay.moveTo.map((r) => <option key={r.id} value={r.id}>{r.roomType ? r.name + " (" + r.roomType + ")" : r.name}</option>)}
                    </select>
                  </div>
                  <Button disabled={busy || !moves[stay.id] || sureMove === stay.id} onClick={() => setSureMove(stay.id)} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Move</Button>
                  {sureMove === stay.id && moves[stay.id] && (
                    <div role="alertdialog" aria-label="Confirm the room change" className="md:col-span-3 rounded-md border border-amber-300 bg-amber-50 p-3">
                      <p className="text-sm text-gray-900">{"Move this stay from " + stay.room + " to " + (stay.moveTo.find((r) => r.id === moves[stay.id])?.name ?? "the new room") + " for " + stay.dates + "?"}</p>
                      <div className="mt-2 flex gap-2">
                        <Button disabled={busy} onClick={() => (setSureMove(""), moveRoom(stay))} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Yes, move</Button>
                        <Button variant="outline" disabled={busy} onClick={() => setSureMove("")} className="cursor-pointer">No, keep the room</Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-6">
              <Button variant="outline" onClick={() => setPanel(null)} className="cursor-pointer">Close</Button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Guest Details</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="First Name">{booking.guest.firstName}</Field>
                <Field label="Last Name">{booking.guest.lastName}</Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Email Address">{booking.guest.email}</Field>
                <Field label="Phone Number">{booking.guest.phone}</Field>
              </div>
              <Field label="Special requests">{booking.specialRequests}</Field>
              {booking.internalNotes && <Field label="Internal notes">{booking.internalNotes}</Field>}
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Dates of stay</h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Field label="Check In">{booking.checkIn}</Field>
                <Field label="Check out">{booking.checkOut}</Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Nights">{String(booking.nights)}</Field>
                <Field label="Guests">{booking.adults + (booking.adults === 1 ? " adult" : " adults") + (booking.children ? ", " + booking.children + (booking.children === 1 ? " child" : " children") : "")}</Field>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Booking source">{booking.source}</Field>
                <Field label="Cancellation policy">{booking.cancellationPolicy}</Field>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg p-6 border border-line">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-gray-900">Payment summary</h2>
              {payment.status && <span className={pillClass(payment.owing ? "warning" : "success")}>{payment.status}</span>}
            </div>
            <div className="space-y-3">
              {payment.lines.map((line) => (
                <div key={line.label} className="flex justify-between text-sm">
                  <span className="text-gray-600">{line.label}</span>
                  <span className="text-gray-900">{line.amount}</span>
                </div>
              ))}
              <div className="border-t pt-3 mt-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Total</span>
                  <span className="text-gray-900">{payment.total}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-green-50 rounded-lg p-3">
                  <p className="text-xs text-gray-600 mb-1">Paid</p>
                  <p className="text-green-700">{payment.paid}</p>
                </div>
                <div className={(payment.owing ? "bg-red-50" : "bg-gray-50") + " rounded-lg p-3"}>
                  <p className="text-xs text-gray-600 mb-1">Balance</p>
                  <p className={payment.owing ? "text-red-700" : "text-gray-700"}>{payment.balance}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Payments bookingId={booking.id} cancelled={booking.status === "Cancelled"} onChange={reload} />

        <BookingLoyalty bookingId={booking.id} cancelled={booking.status === "Cancelled"} onChange={reload} />

        <div className="bg-white rounded-lg p-6 border border-line">
          <h2 className="text-gray-900 mb-4">Accommodation details</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 pl-6 pr-4 text-sm text-gray-600">Dates</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Adults</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Children</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room type</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Room rate</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Status</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Checked in</th>
                  <th className="text-left py-3 px-4 text-sm text-gray-600">Checked out</th>
                </tr>
              </thead>
              <tbody>
                {booking.stays.map((stay, i) => (
                  <tr key={i} className="border-b">
                    <td className="py-3 pl-6 pr-4 text-sm text-gray-900">{stay.dates}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.adults}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.children}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.roomType || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.room}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.rate || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.status || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.arrived || "-"}</td>
                    <td className="py-3 px-4 text-sm text-gray-900">{stay.left || "-"}</td>
                  </tr>
                ))}
                {booking.stays.length === 0 && (
                  <tr><td colSpan={9} className="py-6 text-center text-sm text-gray-500">No room has been added to this booking.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
