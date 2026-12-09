import { Link, useNavigate } from "../../../compat/router";
import { MoreVertical, Mail, Eye, UserCog, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";
import { avatarColor, initials } from "../../../lib/avatar-color";
import { AvailabilityPill } from "./AvailabilityPill";
import type { Person, AvailabilityStatus } from "../../../lib/api/people.functions";

export function PersonRow({
  person, onSetAvailability, onRemove,
}: {
  person: Person;
  onSetAvailability: (userId: string, status: AvailabilityStatus) => void;
  onRemove: (userId: string) => void;
}) {
  const navigate = useNavigate();
  const fullName = [person.firstName, person.lastName].filter(Boolean).join(" ") || person.email || "Unknown";
  const c = avatarColor(person.userId + fullName);
  const isAvailable = person.availabilityStatus === "AVAILABLE";

  return (
    <tr
      onClick={() => navigate({ to: "/app/people/$id", params: { id: person.userId } })}
      className="group cursor-pointer transition-colors hover:bg-[#F9FAFB]"
    >
      <td className="px-4 py-4">
        <div className="flex items-center gap-3">
          {person.photoUrl ? (
            <img src={person.photoUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold" style={{ backgroundColor: c.bg, color: c.fg }}>
              {initials(fullName)}
            </div>
          )}
          <div>
            <div className="font-medium text-foreground group-hover:text-primary">{fullName}</div>
            <div className="font-mono text-[11px] text-muted-foreground">{person.userNumber ?? "—"}</div>
          </div>
        </div>
      </td>
      <td className="px-4 py-4 text-muted-foreground">{person.email ?? "—"}</td>
      <td className="px-4 py-4 font-mono text-xs text-muted-foreground">{person.phoneNumber ?? "—"}</td>
      <td className="px-4 py-4"><AvailabilityPill status={person.availabilityStatus} /></td>
      <td className="px-4 py-4 font-display text-lg leading-none text-foreground tabular-nums">{person.openTicketCount}</td>
      <td className="px-4 py-4 pr-4 text-right" onClick={(ev) => ev.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="rounded-md p-1 text-muted-foreground hover:text-foreground" aria-label="Actions">
              <MoreVertical className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem asChild>
              <Link to="/app/people/$id" params={{ id: person.userId }}>
                <Eye className="mr-2 h-4 w-4" /> View profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onSetAvailability(person.userId, isAvailable ? "OFF_DUTY" : "AVAILABLE")}>
              <UserCog className="mr-2 h-4 w-4" /> Mark {isAvailable ? "off duty" : "available"}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => { if (person.email) { navigator.clipboard?.writeText(person.email); toast.success("Email copied"); } }}>
              <Mail className="mr-2 h-4 w-4" /> Copy email
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onRemove(person.userId)} className="text-destructive focus:text-destructive">
              <Trash2 className="mr-2 h-4 w-4" /> Remove
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  );
}
