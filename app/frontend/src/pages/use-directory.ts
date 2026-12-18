import { useInfiniteQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { api } from "../api";

type Page<T> = {
  items: T[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
};
type Filter = { q?: string; cursor?: string };

export function useDirectory<T extends { id: string }>(
  key: string[],
  load: (query: Filter) => Promise<Page<T>>,
  enabled = true,
) {
  const [q, search] = useState("");
  const result = useInfiniteQuery({
    queryKey: [...key, q],
    queryFn: ({ pageParam }) => load({ q: q || undefined, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled,
    retry: false,
  });
  const pages = result.data?.pages;
  const data = useMemo(
    () =>
      Array.from(
        new Map(
          pages?.flatMap((p) =>
            p.items.map((item) => [item.id, item] as const),
          ),
        ).values(),
      ),
    [pages],
  );
  const total = pages?.at(-1)?.total ?? 0;
  const more = result.hasNextPage;
  return {
    data,
    available: !result.isPending && (!result.error || data.length > 0),
    searchable: total > 500 || !!q,
    complete: !q && !more && total === data.length && !result.error,
    isPending: result.isPending,
    error: result.error,
    controls: {
      q,
      total,
      shown: data.length,
      more,
      search,
      fetching: result.isFetching,
      error: result.error,
      retry: () =>
        result.isFetchNextPageError
          ? void result.fetchNextPage()
          : void result.refetch(),
      next: async () => (await result.fetchNextPage()).hasNextPage,
      refresh: () => void result.refetch(),
    },
  };
}
export function useAccounts({ enabled = true }: { enabled?: boolean }) {
  return useDirectory(
    ["users", "page", "directory"],
    (query) => api("usersPage", {}, query),
    enabled,
  );
}
export function useMemberships(projectId: string) {
  return useDirectory(["members", projectId, "page"], (query) =>
    api("membersPage", { projectId }, query),
  );
}
export type DirectoryState = ReturnType<typeof useAccounts>["controls"];

// Solo para confirmar la pérdida de administración propia con una lista parcial.
export async function otherAdministrator(projectId: string, userId: string) {
  const seen = new Set<string>();
  let cursor: string | undefined;
  let total: number;
  let found = false;
  do {
    const page = await api("membersPage", { projectId }, { cursor });
    total = page.total;
    for (const member of page.items) {
      seen.add(member.id);
      if (member.userId !== userId && member.active && member.role === "ADMIN")
        found = true;
    }
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  if (seen.size !== total)
    throw new Error("La lista cambió. Vuelve a comprobar el acceso.");
  return found;
}
