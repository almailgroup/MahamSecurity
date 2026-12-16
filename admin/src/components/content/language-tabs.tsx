"use client";

import { CircleAlert, CircleCheck, Circle } from "lucide-react";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { CONTENT_LANGS, isRtlLang, type ContentLang } from "@/lib/content/languages";

export type LangState = { filled: boolean; problem: boolean };

/**
 * One tab per content language. Each tab says whether that language is required, shows a tick
 * when it is filled in and a warning when something in it needs a fix. Arrow keys move between
 * tabs (WAI-ARIA tabs pattern). Only the chosen language's fields are shown.
 */
export function LanguageTabs({
  active,
  onChange,
  states,
  required,
  note,
  children,
}: {
  active: ContentLang;
  onChange: (lang: ContentLang) => void;
  states: Record<ContentLang, LangState>;
  required: readonly ContentLang[];
  /** Which languages are needed, in words, above the tabs. */
  note?: ReactNode;
  children: (lang: ContentLang) => ReactNode;
}) {
  const { t } = useI18n();
  const base = useId();
  const tabs = useRef<Partial<Record<ContentLang, HTMLButtonElement | null>>>({});

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const rtl = document.documentElement.dir === "rtl";
    const step =
      event.key === "ArrowRight" ? (rtl ? -1 : 1) : event.key === "ArrowLeft" ? (rtl ? 1 : -1) : 0;
    let next = -1;
    if (step) next = (index + step + CONTENT_LANGS.length) % CONTENT_LANGS.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = CONTENT_LANGS.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const lang = CONTENT_LANGS[next];
    onChange(lang);
    tabs.current[lang]?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      {note ? <p className="text-caption text-fg-muted">{note}</p> : null}
      <div
        role="tablist"
        aria-label={t("content.tabs.label")}
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
      >
        {CONTENT_LANGS.map((lang, index) => {
          const state = states[lang];
          const selected = lang === active;
          const Icon = state.problem ? CircleAlert : state.filled ? CircleCheck : Circle;
          return (
            <button
              key={lang}
              ref={(element) => {
                tabs.current[lang] = element;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${lang}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${lang}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(lang)}
              onKeyDown={(event) => move(event, index)}
              className={cn(
                "flex min-h-control-md items-center gap-2 rounded-control border-2 px-3 py-1.5 text-start transition-colors sm:min-w-36",
                selected ? "border-brand bg-selected text-on-selected" : "border-outline-strong bg-surface text-fg hover:border-fg",
                state.problem && !selected && "border-danger-fg",
                "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-focus",
              )}
            >
              <Icon
                aria-hidden="true"
                className={cn(
                  "size-icon flex-none",
                  selected
                    ? "text-on-selected"
                    : state.problem
                      ? "text-danger-fg"
                      : state.filled
                        ? "text-success"
                        : "text-fg-muted",
                )}
                strokeWidth={2.25}
              />
              <span className="flex flex-col leading-tight">
                <span className="text-label font-semibold">{t(`content.langs.${lang}`)}</span>
                <span className={cn("text-caption", selected ? "text-on-selected" : "text-fg-muted")}>
                  {required.includes(lang) ? t("content.tabs.required") : t("content.tabs.optional")}
                </span>
              </span>
              <span className="sr-only">
                {", "}
                {state.problem ? t("content.tabs.problem") : state.filled ? t("content.tabs.filled") : t("content.tabs.empty")}
              </span>
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel-${active}`}
        aria-labelledby={`${base}-tab-${active}`}
        className="flex flex-col gap-6"
      >
        {children(active)}
      </div>
    </div>
  );
}

/** Fields typed in Arabic and Urdu run right to left. */
export function langDir(lang: ContentLang): "rtl" | "ltr" {
  return isRtlLang(lang) ? "rtl" : "ltr";
}
