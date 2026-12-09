import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  archivePerson,
  onboardEmployee,
  setAvailability,
  type AvailabilityStatus,
} from "../../../lib/api/people.functions";

export interface OnboardEmployeeVars {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string;
  identificationNumber?: string;
  gender?: string;
  dateOfBirth?: string;
  roleIds?: string[];
  departmentId?: string;
  managerUserId?: string;
  jobTitle?: string;
  hireDate?: string;
  probationEndDate?: string;
  workLocation?: string;
}

/** Invalidate every People Directory page after a mutation. */
function useInvalidatePeople() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["people"] });
}

export function useSetAvailability() {
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: (vars: { userId: string; availabilityStatus: AvailabilityStatus }) =>
      setAvailability({ data: vars }),
    onSuccess: invalidate,
  });
}

export function useOnboardEmployee() {
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: (vars: OnboardEmployeeVars) => onboardEmployee({ data: vars }),
    onSuccess: invalidate,
  });
}

export function useArchivePerson() {
  const invalidate = useInvalidatePeople();
  return useMutation({
    mutationFn: (vars: { userId: string }) => archivePerson({ data: vars }),
    onSuccess: invalidate,
  });
}
