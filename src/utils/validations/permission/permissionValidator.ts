import { z } from "zod";
import { Request } from "express";

export const adminPermissionValidator = (req: Request) =>
  z.object({
    permissionName: z
      .string({ required_error: req.t("permission.permissionName_required") })
      .min(1, req.t("permission.permissionName_required")),
    showName: z
      .string({ required_error: req.t("permission.showName_required") })
      .min(1, req.t("permission.showName_required")),
    moduleName: z
      .string({ required_error: req.t("permission.moduleName_required") })
      .min(1, req.t("permission.moduleName_required")),
  });

export default {
  adminPermissionValidator,
};
