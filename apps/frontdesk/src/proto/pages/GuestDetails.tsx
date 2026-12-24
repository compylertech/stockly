// @ts-nocheck
import { Pending, actionsFor, doBooking, useGuestDetail } from "../../data/frontdesk";
import { useState } from "react";
import { ChevronLeft } from "lucide-react";
import { useNavigate, useParams } from "../../compat/router";
import { Button } from "../components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { bookingTone, pillClass } from "../lib/status-tone";

function Field({ label, children }) {
  return (
    <div>
      <p className="text-sm text-gray-500 mb-1">{label}</p>
      <p className="text-gray-900 break-words">{children || "-"}</p>
    </div>
  );
}

export default function GuestDetails() {
  const { guestId } = useParams();
  const live = useGuestDetail(guestId);
  return (
    <Pending live={live} what="guest">
      <GuestView guest={live.data[0]} reload={live.reload} />
    </Pending>
  );
}

function GuestView({ guest, reload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!guest) return null;
  const { stay, payment } = guest;
  const actions = actionsFor(stay.status);
  const act = async (action) => {
    setBusy(true);
    setProblem("");
    try {
      await doBooking(stay.bookingId, action);
      reload();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="bg-surface-subtle min-h-full">
      <div className="bg-white border-b border-line px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/guests"))} aria-label="Back to guests" className="p-2.5 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer">
            <ChevronLeft className="w-5 h-5 text-gray-700" />
          </button>
          <h1 className="text-gray-900">{guest.name}</h1>
        </div>
        <div className="flex items-center gap-3">
          {actions.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger disabled={busy} className="inline-flex h-9 items-center rounded-md border border-teal-700 bg-white px-4 text-sm text-teal-700 hover:bg-teal-50 cursor-pointer disabled:opacity-50">Change status</DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                {actions.map(({ action, label }) => (
                  <DropdownMenuItem key={action} className="cursor-pointer" onClick={() => act(action)}>{label}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <Button onClick={() => navigate("/booking/" + stay.bookingId)} className="bg-teal-700 hover:bg-teal-800 text-white cursor-pointer">Open booking</Button>
        </div>
      </div>
      <div className="p-6">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
        <div className="mb-6">
          <section aria-label="Guest details" className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Guest Details</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Field label="First Name">{guest.firstName}</Field>
              <Field label="Last Name">{guest.lastName}</Field>
              <Field label="Email Address">{guest.email}</Field>
              <Field label="Phone Number">{guest.phone}</Field>
              <Field label="Address">{guest.address}</Field>
              <Field label="City">{guest.city}</Field>
              <Field label="Region or state">{guest.region}</Field>
              <Field label="Postal code">{guest.postalCode}</Field>
              <Field label="Country">{guest.country}</Field>
              <Field label="Comment">{guest.comment}</Field>
            </div>
          </section>
        </div>
        <h2 className="mb-3 text-gray-900">Bookings <span className="text-sm text-gray-500">({guest.bookings.length})</span></h2>
        <section aria-label="Bookings" className="bg-white rounded-lg border border-line overflow-x-auto mb-6">
          <Table>
            <TableHeader>
              <TableRow>
                {["Booking", "Booked on", "Room", "Check in", "Check out", "Guests", "Amount", "Status"].map((h) => <TableHead key={h}>{h}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {guest.bookings.map((b) => (
                <TableRow key={b.bookingId} onClick={() => navigate("/booking/" + b.bookingId)} className="cursor-pointer">
                  <TableCell>{b.id}</TableCell>
                  <TableCell>{b.bookedOn}</TableCell>
                  <TableCell>{b.room}</TableCell>
                  <TableCell>{b.checkIn}</TableCell>
                  <TableCell>{b.checkOut}</TableCell>
                  <TableCell>{b.guests || "-"}</TableCell>
                  <TableCell>{b.amount}</TableCell>
                  <TableCell><span className={pillClass(bookingTone(b.status))}>{b.status}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section aria-label="Recent stay" className="bg-white rounded-lg p-6 border border-line">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-gray-900">{stay.status === "Checked out" || stay.status === "Cancelled" ? "Recent stay" : "Current or next stay"}</h2>
              <span className={pillClass(bookingTone(stay.status))}>{stay.status}</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Check in">{stay.checkIn}</Field>
              <Field label="Check out">{stay.checkOut}</Field>
              <Field label="Nights">{stay.nights}</Field>
              <Field label="Booking source">{stay.source}</Field>
              <Field label="Room type">{stay.roomType}</Field>
              <Field label="Room">{stay.room}</Field>
              <Field label="Checked in at">{stay.arrived || "-"}</Field>
              <Field label="Checked out at">{stay.left || "-"}</Field>
            </div>
          </section>
          <section aria-label="Payment summary" className="bg-white rounded-lg p-6 border border-line">
            <h2 className="text-gray-900 mb-4">Payment summary</h2>
            <dl className="space-y-2 text-sm">
              {payment.lines.map((line) => (
                <div key={line.label} className="flex justify-between gap-4"><dt className="text-gray-500">{line.label}</dt><dd className="text-gray-900">{line.amount}</dd></div>
              ))}
              <div className="flex justify-between gap-4 border-t border-line pt-2"><dt className="text-gray-900">Total</dt><dd className="text-gray-900">{payment.total}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-gray-500">Paid</dt><dd className="text-gray-900">{payment.paid}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-gray-500">Balance</dt><dd className="text-gray-900">{payment.balance}</dd></div>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
