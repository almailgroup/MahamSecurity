"use client";

import { Smile } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";

/** Common emoji, grouped loosely: faces, hands and signs, then work and safety. */
const EMOJI = [
  "😀", "😃", "😊", "🙂", "😉", "😍", "🤝", "😂", "😅", "🤔", "😐", "😕", "😢", "😡", "😴", "🙏",
  "👍", "👎", "👏", "👌", "✌️", "👋", "💪", "❤️", "💯", "✅", "❌", "⚠️", "❗", "❓", "⭐", "🎉",
  "🔥", "🚨", "🛡️", "👮", "🚓", "🚑", "📍", "🕒", "📅", "📞", "📷", "📄", "🔑", "💡", "☕", "🌙",
];

/**
 * An "Emoji" button that opens a small grid; a pick is inserted where the cursor is. Escape or a
 * click elsewhere closes it, and the focus goes back to the button.
 */
export function EmojiButton({ onPick }: { onPick: (emoji: string) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={wrapper} className="relative">
      <Button
        ref={button}
        variant="ghost"
        size="md"
        icon={Smile}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {t("comms.emoji.button")}
      </Button>
      {open ? (
        <div
          id={panelId}
          role="group"
          aria-label={t("comms.emoji.label")}
          className="absolute bottom-full start-0 z-30 mb-2 grid w-max max-w-[calc(100vw-2rem)] grid-cols-8 gap-1 rounded-card border border-outline bg-surface p-2 shadow-lg"
        >
          {EMOJI.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="flex size-11 items-center justify-center rounded-control text-[1.5rem] leading-none hover:bg-surface-muted focus-visible:outline-3"
              onClick={() => {
                onPick(emoji);
                setOpen(false);
              }}
            >
              <span aria-hidden="true">{emoji}</span>
              <span className="sr-only">{emoji}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Puts `insert` into a text field's value at the cursor and returns the new value and cursor. */
export function insertAtCursor(field: HTMLTextAreaElement | HTMLInputElement | null, value: string, insert: string) {
  const start = field?.selectionStart ?? value.length;
  const end = field?.selectionEnd ?? value.length;
  const next = value.slice(0, start) + insert + value.slice(end);
  return { value: next, cursor: start + insert.length };
}
