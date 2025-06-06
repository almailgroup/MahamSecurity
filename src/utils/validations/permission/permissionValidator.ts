import { z } from "zod";
import { Request } from "express";
import { Permission } from "../../../models/permissionModel";
import { RolePermissionType } from "../../enum";

export const addPermissionValidator = (req: Request) =>
  z.object({
    permissionName: z
      .string({ required_error: req.t("permission.permissionName_required") })
      .min(1, req.t("permission.permissionName_required")),
    showName: z
      .string({ required_error: req.t("permission.showName_required") })
      .min(1, req.t("permission.showName_required")),
    type: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("permission.Type_required"),
        invalid_type_error: req.t("permission.Type_invalid")
      })
        .int(req.t("permission.Type_invalid"))
        .positive(req.t("permission.Type_positive"))
        .refine((val) => Object.values(RolePermissionType).includes(val), {
          message: req.t("permission.Type_invalid")
        })
    ),
    moduleName: z
      .string({ required_error: req.t("permission.moduleName_required") })
      .min(1, req.t("permission.moduleName_required")),
  }).superRefine(async (data, ctx: any) => {
    if (data.type && data.permissionName) {
      const exists = await Permission.findOne({
        permissionName: { $regex: `^${data.permissionName}$`, $options: "i" },
        type: data.type,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["permissionName"],
          message: req.t("permission.Permission_name_already_exists"),
        });
      }
    }
    if (data.type && data.showName) {
      const exists = await Permission.findOne({
        showName: { $regex: `^${data.showName}$`, $options: "i" },
        type: data.type,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName"],
          message: req.t("permission.Permission_name_already_exists"),
        });
      }
    }
  });


export const updatePermissionValidator = (req: Request) =>
  z.object({
    id: z
      .string({
        required_error: req.t("permission.Id_required"),
        invalid_type_error: req.t("permission.Id_invalid_type"),
      })
      .min(24, req.t("permission.Id_invalid"))
      .max(24, req.t("permission.Id_invalid")),
    permissionName: z
      .string({ required_error: req.t("permission.permissionName_required") })
      .min(1, req.t("permission.permissionName_required")),
    showName: z
      .string({ required_error: req.t("permission.showName_required") })
      .min(1, req.t("permission.showName_required")),
    moduleName: z
      .string({ required_error: req.t("permission.moduleName_required") })
      .min(1, req.t("permission.moduleName_required")),
  }).superRefine(async (data, ctx: any) => {
    const permission = await Permission.findOne({
      _id: data?.id,
    });
    
    if (data.id && data.permissionName) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission.type,
        permissionName: { $regex: `^${data.permissionName}$`, $options: "i" },
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["permissionName"],
          message: req.t("permission.Permission_name_already_exists"),
        });
      }
    }
    if (data.id && data.showName) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission.type,
        showName: { $regex: `^${data.showName}$`, $options: "i" },
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName"],
          message: req.t("permission.Permission_name_already_exists"),
        });
      }
    }
  });


export default {
  addPermissionValidator,
  updatePermissionValidator
};
