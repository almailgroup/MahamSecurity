import { BellRing, FileText, LifeBuoy, Mail, Megaphone, MessagesSquare, Newspaper, Siren } from "lucide-react";

import type { CommsIcon } from "@/config/company-comms";

/** Menu icons of the Messages pages (C6). */
export const commsIcons = {
  chat: MessagesSquare,
  support: LifeBuoy,
  sos: Siren,
  news: Newspaper,
  announcements: Megaphone,
  sendNotification: BellRing,
  sendEmail: Mail,
  appPages: FileText,
} as const satisfies Record<CommsIcon, unknown>;
