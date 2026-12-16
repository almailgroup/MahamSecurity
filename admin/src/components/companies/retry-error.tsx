"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { ErrorState } from "@/components/ui/states";

/** "Could not be loaded" with Try again, which asks the server for the page again. */
export function RetryError({ children }: { children: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <ErrorState onRetry={() => startTransition(() => router.refresh())} retrying={pending}>
      {children}
    </ErrorState>
  );
}
