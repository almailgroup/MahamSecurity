/** GET and POST /admin-setting, like adminSettingController and adminSettingValidator. */
import { fail, UserType } from "../lib/helpers.mjs";

const fields = [
  ["supportTicketReminderInterval", 5, true],
  ["supportTicketEscalationInterval", 5, true],
  ["chatMessageEditWindowMinutes", 1, false],
];

const routes = [
  {
    method: "GET",
    path: "/admin-setting",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN],
    permissions: { [UserType.SUB_ADMIN]: ["common_setting_view"] },
    handler(ctx) {
      return { message: "setting.fetched_successfully", data: { ...ctx.db.adminSetting } };
    },
  },
  {
    method: "POST",
    path: "/admin-setting",
    auth: [UserType.ADMIN, UserType.SUB_ADMIN],
    permissions: { [UserType.SUB_ADMIN]: ["common_setting_view", "common_setting_update"] },
    handler(ctx) {
      const problems = {};
      const values = {};
      for (const [field, min, required] of fields) {
        const raw = ctx.body[field];
        if (raw === undefined || raw === null || raw === "") {
          if (required) problems[field] = ctx.t(`setting.${field}_required`);
          continue;
        }
        const value = Number(raw);
        if (!Number.isFinite(value) || value < min) problems[field] = ctx.t(`setting.${field}_min`);
        else if (value > 10080) problems[field] = ctx.t(`setting.${field}_max`);
        else values[field] = value;
      }
      if (
        !problems.supportTicketReminderInterval &&
        !problems.supportTicketEscalationInterval &&
        values.supportTicketReminderInterval >= values.supportTicketEscalationInterval
      ) {
        problems.supportTicketReminderInterval = ctx.t("setting.supportTicketReminderLessThanEscalation");
      }
      if (Object.keys(problems).length > 0) fail(422, problems);
      Object.assign(ctx.db.adminSetting, values);
      return { message: "setting.updated_successfully", data: { ...ctx.db.adminSetting } };
    },
  },
];

export default routes;
