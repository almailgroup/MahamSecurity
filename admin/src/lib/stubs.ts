import type { MenuCounts } from "@/config/menu";

/*
 * Placeholder data until the server-side API client exists (next batch).
 * Nothing here comes from the backend.
 */

export const stubUser = {
  name: "Maham Admin",
  email: "admin@example.com",
} as const;

export function getStubMenuCounts(): MenuCounts {
  return {
    activationRequests: 4,
    deleteRequests: 2,
    chat: 5,
    support: 3,
    sos: 1,
    notifications: 7,
  };
}
