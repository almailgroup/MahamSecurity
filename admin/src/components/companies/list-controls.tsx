"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from "react";

import { SearchField, Select } from "@/components/ui/fields";
import { useI18n } from "@/i18n/client";
import { cleanSearch, listHref, PAGE_SIZES, SEARCH_MAX } from "@/lib/companies/list";

export type ListValues = Record<string, string | number | boolean | null | undefined>;

/**
 * Changes a list's address (search, filters, page size). Any change except the page itself starts
 * again at page 1. `replace` keeps Back useful while the person types.
 */
export function useListUrl<V extends ListValues>(current: V) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  // What the controls show: the new choice straight away, while the list loads.
  const [shown, showChange] = useOptimistic(current, (state: V, changes: Partial<V>) => ({
    ...state,
    page: 1,
    ...changes,
  }));
  const latest = useRef<ListValues>(current);
  useEffect(() => {
    latest.current = current;
  });

  const go = useCallback(
    (changes: Partial<V>) => {
      const next = { ...latest.current, page: 1, ...changes };
      startTransition(() => {
        showChange(changes);
        router.replace(listHref(pathname, next), { scroll: false });
      });
    },
    [pathname, router, showChange],
  );
  const hrefForPage = useCallback((page: number) => listHref(pathname, { ...latest.current, page }), [pathname]);
  return { go, hrefForPage, pending, shown };
}

const DEBOUNCE_MS = 400;

/** The search box: the list changes 400 ms after the person stops typing, trimmed. */
export function DebouncedSearch({
  value,
  onSearch,
  label,
  help,
}: {
  /** The search in the address now. */
  value: string;
  onSearch: (value: string) => void;
  label: string;
  help?: string;
}) {
  const [text, setText] = useState(value);
  const [shown, setShown] = useState(value);
  const timer = useRef<number | undefined>(undefined);

  // The address changed from outside (Clear filters, Back): show what it says.
  if (value !== shown) {
    setShown(value);
    if (cleanSearch(text) !== value) setText(value);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const change = (next: string) => {
    setText(next);
    window.clearTimeout(timer.current);
    const cleaned = cleanSearch(next);
    if (cleaned === value) return;
    timer.current = window.setTimeout(() => onSearch(cleaned), next === "" ? 0 : DEBOUNCE_MS);
  };

  return (
    <SearchField
      label={label}
      help={help}
      value={text}
      maxLength={SEARCH_MAX}
      onValueChange={change}
      autoComplete="off"
    />
  );
}

/** Rows per page: 10, 25 or 50. */
export function PageSizeSelect({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
}) {
  const { formatNumber } = useI18n();
  return (
    <Select
      label={label}
      value={String(value)}
      onChange={(event) => onChange(Number(event.target.value))}
      options={PAGE_SIZES.map((size) => ({ value: String(size), label: formatNumber(size) }))}
    />
  );
}
