import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { listPeople } from "../../../lib/api/people.functions";

export interface PeopleQuery {
  search: string;
  /** Active tab => true, Archived tab => false. */
  isActive: boolean;
  /** 0-based page index (backend paging). */
  page: number;
  size: number;
  enabled?: boolean;
}

/** Paged People Directory query. Keeps previous data so search/paging don't flash. */
export function usePeople(params: PeopleQuery) {
  return useQuery({
    queryKey: ["people", params],
    queryFn: () =>
      listPeople({
        data: {
          search: params.search || undefined,
          isActive: params.isActive,
          page: params.page,
          size: params.size,
        },
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    enabled: params.enabled ?? true,
  });
}
