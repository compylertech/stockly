import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Pending, useGuestDirectory } from "../data/frontdesk";
import { useNavigate } from "../compat/router";
import { Pagination } from "../proto/components/Pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../proto/components/ui/table";

const bar = "rounded-lg border border-line bg-white px-3 py-2 text-sm";

/** Everyone who has stayed or will stay: name, phone and email, to look up and, later, to pull guest data from. Nothing about their bookings here. */
export default function GuestDirectory() {
  const live = useGuestDirectory();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const people = live.data;
  const digits = (s: string) => s.replace(/\D/g, "");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const d = digits(q);
    return people.filter((p) => !q || `${p.name} ${p.email}`.toLowerCase().includes(q) || (d.length > 0 && digits(p.phone).includes(d)));
  }, [people, query]);
  const pages = Math.max(1, Math.ceil(shown.length / perPage));
  const current = Math.min(page, pages);
  const rows = shown.slice((current - 1) * perPage, current * perPage);

  return (
    <div className="flex h-full flex-col overflow-auto bg-surface-subtle">
      <div className="flex-1 space-y-6 overflow-auto p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input aria-label="Search guests" placeholder="Search name, phone or email..." value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} className={`${bar} w-72 pl-9`} />
          </div>
          <p className="text-sm text-ink-muted">{shown.length} {shown.length === 1 ? "guest" : "guests"}</p>
        </div>

        <Pending live={live} what="the guests">
          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Guest Name", "Phone Number", "Email Address"].map((h, i) => (
                      <TableHead key={h} className={`text-ink-muted ${i === 0 ? "pl-6" : ""}`}>{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((p) => (
                    <TableRow key={p.id} className="h-[58px] cursor-pointer hover:bg-gray-50" onClick={() => navigate(`/guest/${p.id}`)}>
                      <TableCell className="pl-6 text-sm text-ink">{p.name}</TableCell>
                      <TableCell className="text-sm text-ink">{p.phone || "-"}</TableCell>
                      <TableCell className="text-sm text-ink">{p.email || "-"}</TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && <TableRow><TableCell colSpan={3} className="py-8 text-center text-gray-500">No guests match.</TableCell></TableRow>}
                </TableBody>
              </Table>
            </div>
          </div>
          <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} itemsPerPage={perPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} />
        </Pending>
      </div>
    </div>
  );
}
