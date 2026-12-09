export type {
  Organization,
  OrgStatus,
  OrganizationsPage,
  OrganizationGroup,
  Member,
  MemberStatus,
  MemberKind,
  MembersPage,
} from "../../lib/api/clients.functions";

export function memberDisplayName(m: {
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  id: string;
}): string {
  const full = [m.firstName, m.lastName].filter(Boolean).join(" ").trim();
  return full || m.email || m.id;
}
