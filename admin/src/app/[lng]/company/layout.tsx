import type { ReactNode } from "react";

import { PanelLayout } from "@/components/panel/panel-layout";

/** Every page of the Company panel (`/[lng]/company/...`). */
export default function CompanyLayout({ children }: { children: ReactNode }) {
  return <PanelLayout panel="company">{children}</PanelLayout>;
}
