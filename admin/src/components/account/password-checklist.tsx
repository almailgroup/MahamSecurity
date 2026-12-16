"use client";

import { Check, Circle } from "lucide-react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { passwordRules } from "@/lib/password-rules";

/** The password rules as a live list: a tick and "Done" for each rule the password meets. */
export function PasswordChecklist({ value, id }: { value: string; id?: string }) {
  const { t } = useI18n();
  return (
    <div id={id} className="flex flex-col gap-2 rounded-control bg-surface-muted px-4 py-3">
      <p className="text-label font-semibold text-fg">{t("password.rulesTitle")}</p>
      <ul className="flex flex-col gap-1.5">
        {passwordRules.map((rule) => {
          const met = rule.test(value);
          const Icon = met ? Check : Circle;
          return (
            <li key={rule.id} className={cn("flex items-start gap-3 text-label", met ? "text-fg" : "text-fg-muted")}>
              <span className="flex min-h-[1.4em] flex-none items-center">
                <Icon
                  aria-hidden="true"
                  className={cn("size-icon", met ? "text-fg" : "text-fg-muted")}
                  strokeWidth={met ? 3 : 2}
                />
              </span>
              <span className={cn(met && "font-semibold")}>
                {t(rule.labelKey)}
                <span className="sr-only">: {met ? t("password.ruleMet") : t("password.ruleNotMet")}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
