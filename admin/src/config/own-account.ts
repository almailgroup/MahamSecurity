import { canAccess, canRequestOwnDeletion, featureAccess, pageAccess, type Viewer } from "./access";

/*
 * Your own account (profile, photo, password, two-step sign-in, email and mobile, deletion request)
 * for every panel, as the backend's own-account routes allow it:
 * - Admin (1, 2): the Admin rules in access.ts (`admin_profile_view`, `admin_profile_update`,
 *   `admin_changes_password`); only a sub admin may ask for deletion.
 * - Company owner (3) and site management (6): everything.
 * - Company staff (4): GET /user/get-profile needs `company_profile_view`; PUT
 *   /user/update-personal-profile and the email/mobile codes also `company_profile_update`;
 *   POST /user/auth/change-password `company_changes_password`. Two-step setup and the deletion
 *   request check no key (POST /user/account-delete-request allows types 2, 3, 4, 5, 6 and 8).
 */

export type OwnAccountUse = "view" | "edit" | "password" | "delete";

export const COMPANY_STAFF_OWN_ACCOUNT: Record<Exclude<OwnAccountUse, "delete">, readonly string[]> = {
  view: ["company_profile_view"],
  edit: ["company_profile_view", "company_profile_update"],
  password: ["company_changes_password"],
};

export function canUseOwnAccount(viewer: Viewer, use: OwnAccountUse): boolean {
  switch (viewer.userType) {
    case 1:
    case 2:
      if (use === "delete") return canRequestOwnDeletion(viewer);
      if (use === "password") return canAccess(viewer, pageAccess.password);
      return canAccess(viewer, use === "view" ? featureAccess.profileView : featureAccess.profileEdit);
    case 3:
    case 6:
      return true;
    case 4:
      if (use === "delete") return true;
      return COMPANY_STAFF_OWN_ACCOUNT[use].every((key) => viewer.permissions.includes(key));
    default:
      return false;
  }
}

/** The permission keys a company staff member lacks for `use` (for the "no access" page). */
export function missingOwnAccountKeys(viewer: Viewer, use: Exclude<OwnAccountUse, "delete">): string[] {
  if (viewer.userType !== 4) return [];
  return COMPANY_STAFF_OWN_ACCOUNT[use].filter((key) => !viewer.permissions.includes(key));
}

/** Company owners, staff and site management confirm a deletion request by typing their name. */
export const confirmsDeletionWithName = (userType: number) => userType === 3 || userType === 4 || userType === 6;
