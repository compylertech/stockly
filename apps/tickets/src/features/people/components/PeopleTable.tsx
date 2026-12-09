import { Pagination } from "../../../components/shared/Pagination";
import { PersonRow } from "./PersonRow";
import type { Person, AvailabilityStatus } from "../../../lib/api/people.functions";

export function PeopleTable({
  people, page, totalPages, total, pageSize, loading, onPageChange, onSetAvailability, onRemove,
}: {
  people: Person[];
  page: number; // 1-based
  totalPages: number;
  total: number;
  pageSize: number;
  loading?: boolean;
  onPageChange: (n: number) => void;
  onSetAvailability: (userId: string, status: AvailabilityStatus) => void;
  onRemove: (userId: string) => void;
}) {
  return (
    <>
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border bg-[#FAFBFC] text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                {["Engineer", "Email", "Phone", "Availability", "Tickets", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {people.map((p) => (
                <PersonRow key={p.userId} person={p} onSetAvailability={onSetAvailability} onRemove={onRemove} />
              ))}
              {people.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    {loading ? "Loading people…" : "No people match your search."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Pagination page={page} totalPages={Math.max(1, totalPages)} total={total} pageSize={pageSize} onChange={onPageChange} />
    </>
  );
}
