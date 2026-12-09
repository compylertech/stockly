import { useQuery } from "@tanstack/react-query";

import { getPersonDetail } from "../../../lib/api/people.functions";
import type { PersonDetailData } from "../../../lib/api/people.functions";

export function usePersonDetail(id: string) {
  return useQuery<PersonDetailData>({
    queryKey: ["person-detail", id],
    queryFn: () => getPersonDetail({ data: { id } }),
    retry: false,
    staleTime: 60_000,
  });
}
