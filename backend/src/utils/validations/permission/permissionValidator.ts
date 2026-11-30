import { z } from "zod";
import { Request } from "express";
import { Permission } from "../../../models/permissionModel";
import { RolePermissionType } from "../../enum";

export const addPermissionValidator = (req: Request) =>
  z.object({
    permissionName: z
      .string({ required_error: req.t("permission.permissionName_required") })
      .min(1, req.t("permission.permissionName_required")),

    showName_en: z
      .string({ required_error: req.t("permission.showName_en_required") })
      .min(1, req.t("permission.showName_en_required")),

    showName_ar: z
      .string({ required_error: req.t("permission.showName_ar_required") })
      .min(1, req.t("permission.showName_ar_required")),
    showName_hi: z
      .string({ required_error: req.t("permission.showName_hi_required") })
      .min(1, req.t("permission.showName_hi_required")),
    showName_ur: z
      .string({ required_error: req.t("permission.showName_ur_required") })
      .min(1, req.t("permission.showName_ur_required")),

    moduleName_en: z
      .string({ required_error: req.t("permission.moduleName_en_required") })
      .min(1, req.t("permission.moduleName_en_required")),
    moduleName_ar: z
      .string({ required_error: req.t("permission.moduleName_ar_required") })
      .min(1, req.t("permission.moduleName_ar_required")),
    moduleName_hi: z
      .string({ required_error: req.t("permission.moduleName_hi_required") })
      .min(1, req.t("permission.moduleName_hi_required")),
    moduleName_ur: z
      .string({ required_error: req.t("permission.moduleName_ur_required") })
      .min(1, req.t("permission.moduleName_ur_required")),

    type: z.preprocess(
      val => val === "" ? undefined : Number(val),
      z.number({
        required_error: req.t("permission.Type_required"),
        invalid_type_error: req.t("permission.Type_invalid"),
      })
        .int(req.t("permission.Type_invalid"))
        .positive(req.t("permission.Type_positive"))
        .refine((val) => Object.values(RolePermissionType).includes(val), {
          message: req.t("permission.Type_invalid"),
        })
    ),
  }).superRefine(async (data, ctx: any) => {
    // check duplicate by permissionName + type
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

    // check duplicate showName_en + type
    if (data.type && data.showName_en) {
      const exists = await Permission.findOne({
        "en.showName": { $regex: `^${data.showName_en}$`, $options: "i" },
        type: data.type,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_en"],
          message: req.t("permission.Permission_showName_en_already_exists"),
        });
      }
    }

    // check duplicate showName_ar + type
    if (data.type && data.showName_ar) {
      const exists = await Permission.findOne({
        "ar.showName": { $regex: `^${data.showName_ar}$`, $options: "i" },
        type: data.type,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_ar"],
          message: req.t("permission.Permission_showName_ar_already_exists"),
        });
      }
    }

    // check duplicate showName_hi + type
    if (data.type && data.showName_hi) {
      const exists = await Permission.findOne({
        "hi.showName": { $regex: `^${data.showName_hi}$`, $options: "i" },
        type: data.type,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_hi"],
          message: req.t("permission.Permission_showName_hi_already_exists"),
        });
      }
    }

    // check duplicate showName_ur + type
    if (data.type && data.showName_ur) {
      const exists = await Permission.findOne({
        "ur.showName": { $regex: `^${data.showName_ur}$`, $options: "i" },
        type: data.type,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_ur"],
          message: req.t("permission.Permission_showName_ur_already_exists"),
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
    showName_en: z
      .string({ required_error: req.t("permission.showName_en_required") })
      .min(1, req.t("permission.showName_en_required")),
    showName_ar: z
      .string({ required_error: req.t("permission.showName_ar_required") })
      .min(1, req.t("permission.showName_ar_required")),
    showName_hi: z
      .string({ required_error: req.t("permission.showName_hi_required") })
      .min(1, req.t("permission.showName_hi_required")),
    showName_ur: z
      .string({ required_error: req.t("permission.showName_ur_required") })
      .min(1, req.t("permission.showName_ur_required")),
    moduleName_en: z
      .string({ required_error: req.t("permission.moduleName_en_required") })
      .min(1, req.t("permission.moduleName_en_required")),
    moduleName_ar: z
      .string({ required_error: req.t("permission.moduleName_ar_required") })
      .min(1, req.t("permission.moduleName_ar_required")),
    moduleName_hi: z
      .string({ required_error: req.t("permission.moduleName_hi_required") })
      .min(1, req.t("permission.moduleName_hi_required")),
    moduleName_ur: z
      .string({ required_error: req.t("permission.moduleName_ur_required") })
      .min(1, req.t("permission.moduleName_ur_required")),
  }).superRefine(async (data, ctx: any) => {
    const permission = await Permission.findOne({ _id: data?.id });

    if (data.id && data.permissionName) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission?.type,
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

    // showName_en
    if (data.id && data.showName_en) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission?.type,
        "en.showName": { $regex: `^${data.showName_en}$`, $options: "i" },
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_en"],
          message: req.t("permission.Permission_showName_en_already_exists"),
        });
      }
    }

    // showName_ar
    if (data.id && data.showName_ar) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission?.type,
        "ar.showName": { $regex: `^${data.showName_ar}$`, $options: "i" },
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_ar"],
          message: req.t("permission.Permission_showName_ar_already_exists"),
        });
      }
    }

    // showName_hi
    if (data.id && data.showName_hi) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission?.type,
        "hi.showName": { $regex: `^${data.showName_hi}$`, $options: "i" },
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_hi"],
          message: req.t("permission.Permission_showName_hi_already_exists"),
        });
      }
    }

    // showName_ur
    if (data.id && data.showName_ur) {
      const exists = await Permission.findOne({
        _id: { $ne: data.id },
        type: permission?.type,
        "ur.showName": { $regex: `^${data.showName_ur}$`, $options: "i" },
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          path: ["showName_ur"],
          message: req.t("permission.Permission_showName_ur_already_exists"),
        });
      }
    }
  });


export default {
  addPermissionValidator,
  updatePermissionValidator,
};
