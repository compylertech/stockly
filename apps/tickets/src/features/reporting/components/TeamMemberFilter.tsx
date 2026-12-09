import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import type { Person } from "../../people";

const ALL = "__all__";

function personName(p: Person): string {
  return [p.firstName, p.lastName].filter(Boolean).join(" ") || p.email || p.userId;
}

export function TeamMemberFilter({
  people,
  value,
  onChange,
}: {
  people: Person[];
  value?: string;
  onChange: (assigneeId?: string) => void;
}) {
  return (
    <Select value={value ?? ALL} onValueChange={(v) => onChange(v === ALL ? undefined : v)}>
      <SelectTrigger className="h-10 w-full rounded-full border-border bg-card text-sm sm:w-50">
        <SelectValue placeholder="All team members" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>All team members</SelectItem>
        {people.map((p) => (
          <SelectItem key={p.userId} value={p.userId}>
            {personName(p)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
