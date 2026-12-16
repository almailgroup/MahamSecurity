import type { MenuCounts } from "@/config/menu";

/** The admin part of GET /dashboard/today-attendance-summary (docs: inventory §2 badges). */
export type AttendanceSummary = {
  pendingAdminSupportTickets?: unknown;
  pendingAccountDeleteRequests?: unknown;
  pendingAccountDeleteRequestsCompany?: unknown;
  pendingAccountDeleteRequestsSubAdmin?: unknown;
};

const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0);

/** Menu badges. `pendingAccountDeleteRequests` is company + sub admin for the owner, company only for a sub admin. */
export function toMenuCounts(summary: AttendanceSummary | null | undefined): MenuCounts {
  return {
    deleteRequests: count(summary?.pendingAccountDeleteRequests),
    support: count(summary?.pendingAdminSupportTickets),
  };
}

/** A count from the server, or 0 when it is missing or not a positive number. */
export const positiveCount = count;
