export {
  employees, findEmployee, findEmployeeByName,
  getManager, getAncestors, getDirectReports, getDepartmentMembers,
} from "./api";
export { usePeople } from "./hooks/usePeople";
export type { PeopleQuery } from "./hooks/usePeople";
export { useSetAvailability, useOnboardEmployee, useArchivePerson } from "./hooks/usePeopleMutations";
export type { OnboardEmployeeVars } from "./hooks/usePeopleMutations";
export { useDepartments } from "./hooks/useDepartments";
export { useManagers } from "./hooks/useManagers";
export { usePerson } from "./hooks/usePerson";
export { useUserDetail } from "./hooks/useUserDetail";
export { usePersonDetail } from "./hooks/usePersonDetail";
export { useMyProfile, useUpdateMyProfile } from "./hooks/useMyProfile";
export type { UpdateMyProfileVars } from "./hooks/useMyProfile";
export type { MyProfile } from "../../lib/api/people.functions";
export { AvailabilityPill } from "./components/AvailabilityPill";
export { PeopleTable } from "./components/PeopleTable";
export { ProfileHeader } from "./components/ProfileHeader";
export { ReportingLine } from "./components/ReportingLine";
export { DirectReportsGrid } from "./components/DirectReportsGrid";
export { RecentTicketsList } from "./components/RecentTicketsList";
export type { Employee } from "./types";
export type { Person, AvailabilityStatus } from "../../lib/api/people.functions";
