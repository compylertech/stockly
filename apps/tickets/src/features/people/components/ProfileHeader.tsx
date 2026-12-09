import { Building2 } from "lucide-react";
import { avatarColor, initials } from "../../../lib/avatar-color";
import { AvailabilityPill } from "./AvailabilityPill";
import type { Employee } from "../types";
import type { AvailabilityStatus } from "../../../lib/api/people.functions";

export function ProfileHeader({
  person, availabilityStatus,
}: { person: Employee; availabilityStatus?: AvailabilityStatus }) {
  const c = avatarColor(person.id + person.fullName);
  const status: AvailabilityStatus = availabilityStatus ?? (person.available ? "AVAILABLE" : "OFF_DUTY");
  return (
    <section className="card-elevated p-6">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-5">
          <div
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-2xl font-semibold"
            style={{ backgroundColor: c.bg, color: c.fg }}
          >
            {initials(person.fullName)}
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-3xl leading-tight text-foreground">{person.fullName}</h1>
            <div className="mt-1.5 text-sm text-muted-foreground">{person.role ?? "—"}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F4F7] px-2.5 py-0.5 text-[11px] font-semibold text-[#475467]">
                <Building2 className="h-3 w-3" /> {person.department ?? "—"}
              </span>
              <AvailabilityPill status={status} />
            </div>
          </div>
        </div>
        {/* TODO: LATER */}
        {/* <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => toast(`Messaging ${person.fullName.split(" ")[0]}`)}>
            <MessageSquare className="h-3.5 w-3.5" /> Message
          </Button>
          <Button size="sm" className="gap-1.5" onClick={() => toast("Open ticket form")}>
            <UserCog className="h-3.5 w-3.5" /> Assign ticket
          </Button>
        </div> */}
      </div>
    </section>
  );
}
