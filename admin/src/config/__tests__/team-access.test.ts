import { describe, expect, it } from "vitest";

import { canAccess, featureAccess, UserType, type AccessRule } from "../access";

/**
 * Sub admins, roles and settings: the server's route rules (backend routes/role/roleRoutes.ts,
 * routes/adminSetting/adminSettingRouter.ts), key for key. The platform owner passes all of them.
 */
const serverRules: Array<[name: string, rule: AccessRule, keys: string[]]> = [
  ["POST /role/add-sub-admin", featureAccess.subAdminAdd, ["sub_admin_list", "sub_admin_add"]],
  ["PUT /role/update-sub-admin and PATCH /role/update-sub-admin-status", featureAccess.subAdminEdit, ["sub_admin_list", "sub_admin_update"]],
  ["DELETE /role/delete-sub-admin", featureAccess.subAdminDelete, ["sub_admin_list", "sub_admin_delete"]],
  ["POST /role/add", featureAccess.roleAdd, ["admin_role_list", "admin_role_add"]],
  ["PUT /role/edit and PUT /role/update-status", featureAccess.roleEdit, ["admin_role_list", "admin_role_update"]],
  ["DELETE /role/delete", featureAccess.roleDelete, ["admin_role_list", "admin_role_delete"]],
  ["POST /admin-setting", featureAccess.settingsEdit, ["common_setting_view", "common_setting_update"]],
];

describe("sub admin, role and settings rules", () => {
  it.each(serverRules)("%s needs exactly its keys", (_name, rule, keys) => {
    const subAdmin = (permissions: string[]) => ({ userType: UserType.SUB_ADMIN, permissions });
    expect(canAccess({ userType: UserType.ADMIN, permissions: [] }, rule)).toBe(true);
    expect(canAccess(subAdmin(keys), rule)).toBe(true);
    for (const key of keys) {
      expect(canAccess(subAdmin(keys.filter((other) => other !== key)), rule)).toBe(false);
    }
  });
});
