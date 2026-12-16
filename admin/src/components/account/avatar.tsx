"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join("");
}

/**
 * The person's photo: the small thumbnail first, the original if there is no thumbnail, and their
 * initials when there is no photo at all. Decorative: the name is always written next to it.
 */
export function Avatar({
  name,
  photo,
  thumb,
  size = "sm",
  className,
}: {
  name: string;
  photo: string | null;
  thumb?: string | null;
  size?: "sm" | "lg";
  className?: string;
}) {
  const sources = [thumb, photo].filter((value): value is string => Boolean(value));
  const [failed, setFailed] = useState(0);
  const source = sources[failed];
  const box = size === "lg" ? "size-24 text-heading" : "size-9 text-caption";
  if (source) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- images live on the backend's storage
      <img
        src={source}
        alt=""
        aria-hidden="true"
        onError={() => setFailed((value) => value + 1)}
        className={cn("flex-none rounded-pill object-cover", box, className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex flex-none items-center justify-center rounded-pill bg-brand font-bold text-on-brand",
        box,
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
