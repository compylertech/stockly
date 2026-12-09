import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { getMyProfile, updateMyProfile, type MyProfile } from "../../../lib/api/people.functions";

/** The signed-in user's full employee profile (identity + employment). */
export function useMyProfile(id: string) {
  return useQuery<MyProfile>({
    queryKey: ["my-profile", id],
    queryFn: () => getMyProfile({ data: { id } }),
    enabled: !!id,
    staleTime: 60_000,
  });
}

export interface UpdateMyProfileVars {
  userId: string;
  employmentProfileId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phoneNumber?: string;
  identificationNumber?: string;
  gender?: string;
  dateOfBirth?: string;
  jobTitle?: string;
  departmentId?: string;
  employmentType?: string;
  hireDate?: string;
  probationEndDate?: string;
  workLocation?: string;
  managerUserId?: string;
}

/** Persist edits to the signed-in user's profile, then refresh it. */
export function useUpdateMyProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: UpdateMyProfileVars) => updateMyProfile({ data: vars }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-profile"] }),
  });
}
