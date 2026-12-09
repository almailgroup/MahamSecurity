"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export type ButtonRowLayout = "row" | "stacked";

/**
 * True when every child, at its natural one-line width, fits side by side in the available width.
 * Pure so it can be tested without a browser.
 */
export function rowFits(childWidths: number[], gap: number, available: number): boolean {
  if (childWidths.length <= 1) return true;
  const total = childWidths.reduce((sum, width) => sum + width, 0) + gap * (childWidths.length - 1);
  // Half a pixel of slack for sub-pixel rounding.
  return total <= available + 0.5;
}

function measure(element: HTMLElement): ButtonRowLayout {
  element.setAttribute("data-measuring", "");
  const style = getComputedStyle(element);
  const gap = Number.parseFloat(style.columnGap) || 0;
  const available =
    element.clientWidth -
    (Number.parseFloat(style.paddingInlineStart) || 0) -
    (Number.parseFloat(style.paddingInlineEnd) || 0);
  const widths = Array.from(element.children).map((child) => child.getBoundingClientRect().width);
  element.removeAttribute("data-measuring");
  return rowFits(widths, gap, available) ? "row" : "stacked";
}

/**
 * Buttons side by side while every label fits on one line at full size; as soon as one would
 * wrap, all of them stack, full width, 12px apart. `stack="always"` is for dialogs.
 * Before the script runs (or without it), buttons wrap onto the next line.
 */
export function ButtonRow({
  children,
  stack = "auto",
  align = "start",
  className,
}: {
  children: ReactNode;
  stack?: "auto" | "always";
  /** Where the buttons sit while side by side. */
  align?: "start" | "end";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || stack === "always") return;
    let frame = 0;
    const update = () => {
      const layout = measure(element);
      if (element.dataset.layout !== layout) element.dataset.layout = layout;
    };
    update();
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    const resizeObserver = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    resizeObserver?.observe(element);
    const mutationObserver = typeof MutationObserver === "undefined" ? null : new MutationObserver(schedule);
    mutationObserver?.observe(element, { childList: true, subtree: true, characterData: true });
    return () => {
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [stack]);

  return (
    <div
      ref={ref}
      className={cn("button-row", className)}
      data-align={align}
      data-layout={stack === "always" ? "stacked" : undefined}
    >
      {children}
    </div>
  );
}
