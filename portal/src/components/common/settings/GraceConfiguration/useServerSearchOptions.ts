"use client";

import { useEffect, useRef, useState } from "react";
import { getGuardList } from "@/actions/authAction";
import { getGuardGroups } from "@/actions/graceConfigAction";
import { sitesList } from "@/actions/siteAction";
import { siteSupervisorList } from "@/actions/siteSupervisorAction";

export type ServerSearchKind = "site" | "group" | "guard" | "siteSupervisor";

export type ServerSearchOption = {
  _id: string;
  name: string;
  email?: string;
};

const PAGE_SIZE = 20;

export function useServerSearchOptions(kind: ServerSearchKind | null) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [options, setOptions] = useState<ServerSearchOption[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setSearch("");
    setPage(1);
    setOptions([]);
    setHasMore(false);
  }, [kind]);

  const loadingRef = useRef(false);

  useEffect(() => {
    if (!kind) return;
    let cancelled = false;
    loadingRef.current = true;

    const load = async () => {
      setIsLoading(true);
      const params = { page, limit: PAGE_SIZE, search, isPermission: true };
      const response =
        kind === "site"
          ? await sitesList(params)
          : kind === "group"
            ? await getGuardGroups(params)
            : kind === "siteSupervisor"
              ? await siteSupervisorList({
                  page,
                  limit: PAGE_SIZE,
                  search,
                  isActive: "1",
                  isPermission: true,
                })
              : await getGuardList(params);

      if (cancelled) return;
      if (response?.status === 2) {
        loadingRef.current = false;
        setIsLoading(false);
        return;
      }

      const rows: ServerSearchOption[] = (response?.data || []).map((item: any) => ({
        _id: String(item._id),
        name:
          kind === "guard"
            ? `${item.name || ""}${item.guardNumber ? ` (#${item.guardNumber})` : ""}`
            : kind === "siteSupervisor"
              ? `${item.name || ""}${item.supervisorNumber ? ` (#${item.supervisorNumber})` : ""}`
              : String(item.name || ""),
        email: item.email,
      }));

      setOptions((current) => {
        if (page === 1) return rows;
        const seen = new Set(current.map((item) => item._id));
        return [...current, ...rows.filter((item) => !seen.has(item._id))];
      });
      const total = Number(response?.meta?.total || 0);
      setHasMore(page * PAGE_SIZE < total);
      loadingRef.current = false;
      setIsLoading(false);
    };

    load();
    return () => {
      cancelled = true;
      loadingRef.current = false;
    };
  }, [kind, page, search]);

  return {
    options,
    isLoading,
    onSearchChange: (value: string) => {
      setPage(1);
      setSearch(value);
    },
    onListEnd: () => {
      if (loadingRef.current || !hasMore) return;
      loadingRef.current = true;
      setPage((current) => current + 1);
    },
  };
}
