import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { I18nProvider } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

/** Renders inside the same providers as the app (language and toasts). */
export function renderWithProviders(
  ui: ReactElement,
  { locale = "en", ...options }: RenderOptions & { locale?: Locale } = {},
) {
  function Providers({ children }: { children: ReactNode }) {
    return (
      <I18nProvider locale={locale} messages={getDictionary(locale)}>
        <ToastProvider>{children}</ToastProvider>
      </I18nProvider>
    );
  }
  return render(ui, { wrapper: Providers, ...options });
}
