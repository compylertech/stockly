// @ts-nocheck
import { Pending, actionsFor, doBooking, useBookingDetail } from "../../data/frontdesk";
import { bookingTone } from "../lib/status-tone";
import { Button } from "../components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../components/ui/dropdown-menu";
import { ChevronLeft } from "lucide-react";
import { pillClass } from "../lib/status-tone";
import { useState, useRef, useEffect } from 'react';
import { useNavigate, useParams } from '../../compat/router';
import { ChevronRight } from 'lucide-react';
import svgPaths from '../imports/svg-tk193mt2xq';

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

function BookingDetailsView({ booking, reload }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  if (!booking) return null;
  const actions = actionsFor(booking.status);
  const act = async (action) => {
    setBusy(true);
    setProblem("");
    try {
      await doBooking(booking.id, action);
      reload();
    } catch (e) {
      setProblem(e.message);
    } finally {
      setBusy(false);
    }
  };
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
          {actions.length > 0 && (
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
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      <div className="p-6">
        {problem && <p role="alert" className="mb-4 rounded-lg border border-pill-danger-line bg-pill-danger-bg px-4 py-3 text-sm text-pill-danger-fg">{problem}</p>}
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
                  </tr>
                ))}
                {booking.stays.length === 0 && (
                  <tr><td colSpan={7} className="py-6 text-center text-sm text-gray-500">No room has been added to this booking.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
