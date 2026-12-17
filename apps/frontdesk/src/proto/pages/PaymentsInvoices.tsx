// @ts-nocheck
import { useState } from "react";
import { useNavigate } from "../../compat/router";
import { Search } from "lucide-react";
import { Input } from "../components/ui/input";
import { Pagination } from "../components/Pagination";
import { toneClass } from "../lib/status-tone";
import { PILL } from "@stockly/ui";
import { Pending, usePayments } from "../../data/frontdesk";

const TONE = { Received: "success", "Not paid yet": "warning", "Awaiting confirmation": "warning", Failed: "danger" };
const SELECT = "h-9 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900";
const HEAD = "px-4 py-3 text-left text-sm text-gray-600";
const CELL = "px-4 py-3 text-sm text-gray-900";

export default function PaymentsInvoices() {
  const live = usePayments();
  return (
    <Pending live={live} what="payments">
      <PaymentsView payments={live.data} />
    </Pending>
  );
}

function PaymentsView({ payments }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [method, setMethod] = useState("all");
  const [page, setPage] = useState(1);
  const wanted = search.trim().toLowerCase();
  const found = payments.filter((p) => (status === "all" || p.status === status) && (method === "all" || p.method === method) && (!wanted || [p.guest, p.number, p.bookingNumber].some((v) => v.toLowerCase().includes(wanted))));
  const pages = Math.max(1, Math.ceil(found.length / 10));
  const current = Math.min(page, pages);
  const choices = (field) => [...new Set(payments.map((p) => p[field]))].sort();
  const count = (state) => payments.filter((p) => p.status === state).length;
  const tiles = [["Received", count("Received")], ["Awaiting confirmation", count("Awaiting confirmation")], ["Open payment links", count("Not paid yet")]];
  const filter = (set) => (e) => (set(e.target.value), setPage(1));

  return (
    <div className="bg-surface-subtle min-h-full p-8">
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-line bg-white p-4">
            <p className="text-sm text-gray-600">{label}</p>
            <p className="text-2xl text-gray-900">{value}</p>
          </div>
        ))}
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input aria-label="Search payments" placeholder="Search guest or number..." value={search} onChange={filter(setSearch)} className="bg-white pl-9" />
        </div>
        <select aria-label="Status" value={status} onChange={filter(setStatus)} className={SELECT}>
          <option value="all">All statuses</option>
          {choices("status").map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
        <select aria-label="Method" value={method} onChange={filter(setMethod)} className={SELECT}>
          <option value="all">All methods</option>
          {choices("method").map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full">
          <thead>
            <tr className="border-b">
              {["Payment", "Booking", "Guest", "Date", "Amount", "Method", "Status"].map((h) => <th key={h} className={HEAD}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {found.slice((current - 1) * 10, current * 10).map((p) => (
              <tr key={p.id} className="border-b">
                <td className={CELL}>{p.number}</td>
                <td className={CELL}><button onClick={() => navigate("/booking/" + p.bookingId)} className="cursor-pointer text-brand underline">{p.bookingNumber}</button></td>
                <td className={CELL}>{p.guest}</td>
                <td className={CELL}>{p.date}</td>
                <td className={CELL}>{p.amount}</td>
                <td className={CELL}>{p.method}</td>
                <td className={CELL}><span className={PILL + " " + toneClass(TONE[p.status] || "neutral")}>{p.status}</span></td>
              </tr>
            ))}
            {found.length === 0 && <tr><td colSpan={7} className="py-8 text-center text-sm text-gray-500">{payments.length ? "No payment matches." : "No payment has been taken yet."}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-4"><Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={10} /></div>
    </div>
  );
}
