import { CalendarClock, CalendarRange, Camera, ClipboardCheck, ClipboardList, Clock, FilePenLine, ScrollText, UsersRound } from "lucide-react";

import type { TimeIcon } from "@/config/company-time";

/** Menu icons of the time pages, drawn by the panel menu. */
export const timeIcons = {
  shifts: Clock,
  instructions: ScrollText,
  scheduling: CalendarRange,
  availability: CalendarClock,
  attendance: ClipboardList,
  approvals: ClipboardCheck,
  manualEntries: FilePenLine,
  selfies: Camera,
  peerChecks: UsersRound,
} as const satisfies Record<TimeIcon, unknown>;
