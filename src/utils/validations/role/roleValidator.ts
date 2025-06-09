import { z } from "zod";
import mongoose from "mongoose";
import { Request } from "express";
import { Role } from "../../../models/roleModel";
import { User } from "../../../models/userModel";
import { objectIdValidator } from "../common/commonValidator";
import { getUserId } from "../../../controllers/role/roleController";

// 🔹 Base Schema
const baseRoleSchema = (req: Request) =>
  z.object({
    roleName: z
      .string({ required_error: req.t("role.roleName_required") })
      .min(1, req.t("role.roleName_required")),
    permissionIds: z
      .array(
        z
          .string()
          .refine((id) => mongoose.Types.ObjectId.isValid(id), {
            message: req.t("role.permissionIds_invalid"),
          })
      )
      .min(1, req.t("role.permissionIds_required")) // required & must have at least 1
      .optional()
  });

// 🔹 Create Role Validator
const createRoleValidator = (req: Request) =>
  baseRoleSchema(req).superRefine(async (data, ctx) => {
    const { userId } = await getUserId(req);
    const exists = await Role.findOne({
      roleName: data.roleName.trim(),
      userId: userId,
      isDeleted: 0,
    });
    if (exists) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: req.t("role.role_name_already_exists"),
        path: ["roleName"],
      });
    }
  });

// 🔹 Update Role Validator
const updateRoleValidator = (req: Request) =>
  baseRoleSchema(req)
    .partial() // Make all fields optional for update
    .extend({
      roleId: objectIdValidator(req, "roleId"),
    })
    .superRefine(async (data, ctx) => {
      const { userId } = await getUserId(req);

      const isAvailable = await Role.findOne({
        _id: data.roleId,
        userId,
        isDeleted: 0,
        status: 1,
      });
      if (!isAvailable) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("role.role_not_found"),
          path: ["roleId"],
        });
        return;
      }
      // If roleName is being updated, check for duplicates
      if (data.roleName) {
        const exists = await Role.findOne({
          roleName: data.roleName.trim(),
          _id: { $ne: data.roleId }, // Exclude current role
          isDeleted: 0,
        });
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.role_name_already_exists"),
            path: ["roleName"],
          });
        }
      }
    });

export const subAdminRoleValidator = (req: Request) =>
  z.object({
    roleName: z
      .string({ required_error: req.t("role.roleName_required") })
      .min(1, req.t("role.roleName_required"))
      .superRefine(async (roleName, ctx) => {
        const userId = req.user?._id;
        const id = req.body.id;
        
        const query: any = {
          roleName: { $regex: new RegExp(`^${roleName}$`, "i") },
          userId: userId,
          isDeleted: 0,
        };

        if (id) {
          query._id = { $ne: id };
        }

        const exists = await Role.findOne(query);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.role_name_already_exists"),
          });
        }
      }),
    email: z
      .string({ required_error: req.t("role.email_required") })
      .email(req.t("role.email_invalid"))
      .superRefine(async (email, ctx) => {
        const id = req.body.id;
        
        const query: any = {
          email: { $regex: new RegExp(`^${email}$`, "i") },
          isDeleted: 0,
        };

        if (id) {
          const user = await User.findOne({ roleId: id, isDeleted: 0 });
          if (user) {
            query._id = { $ne: user._id };
          }
        }

        const exists = await User.findOne(query);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.email_already_exists"),
          });
        }
      }),
    mobile: z
      .string({ required_error: req.t("role.mobile_required") })
      .min(8, req.t("role.mobile_min"))
      .max(14, req.t("role.mobile_max"))
      .superRefine(async (mobile, ctx) => {
        const id = req.body.id;
        const escapedMobile = mobile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        
        const query: any = {
          mobile: { $regex: new RegExp(`^${escapedMobile}$`, "i") },
          isDeleted: 0,
        };

        if (id) {
          const user = await User.findOne({ roleId: id, isDeleted: 0 });
          if (user) {
            query._id = { $ne: user._id };
          }
        }

        const exists = await User.findOne(query);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.mobile_already_exists"),
          });
        }
      }),
    password: z
      .string()
      .min(8, req.t("role.password_min"))
      .max(128, req.t("role.password_max"))
      .optional()
      .superRefine((password, ctx) => {
        if (!req.body.id && !password) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.password_required"),
          });
        }
      }),
    name: z
      .string({ required_error: req.t("role.name_required") })
      .min(2, req.t("role.name_min"))
      .max(50, req.t("role.name_max")),
  });  

  export const updatedsubAdminRoleValidator = (req: Request) =>
  z.object({
    id: z
      .string({
        required_error: req.t("role.id_required"),
        invalid_type_error: req.t("role.id_invalid"),
      })
      .refine((id) => mongoose.Types.ObjectId.isValid(id), {
        message: req.t("role.id_invalid"),
      }),
    roleName: z
      .string({ required_error: req.t("role.roleName_required") })
      .min(1, req.t("role.roleName_required"))
      .superRefine(async (roleName, ctx) => {
        const userId = req.user?._id;
        const id = req.body.id;
        
        const query: any = {
          roleName: { $regex: new RegExp(`^${roleName}$`, "i") },
          userId: userId,
          isDeleted: 0,
        };

        if (id) {
          query._id = { $ne: id };
        }

        const exists = await Role.findOne(query);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.role_name_already_exists"),
          });
        }
      }),
    email: z
      .string({ required_error: req.t("role.email_required") })
      .email(req.t("role.email_invalid"))
      .superRefine(async (email, ctx) => {
        const id = req.body.id;
        
        const query: any = {
          email: { $regex: new RegExp(`^${email}$`, "i") },
          isDeleted: 0,
        };

        if (id) {
          const user = await User.findOne({ roleId: id, isDeleted: 0 });
          if (user) {
            query._id = { $ne: user._id };
          }
        }

        const exists = await User.findOne(query);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.email_already_exists"),
          });
        }
      }),
    mobile: z
      .string({ required_error: req.t("role.mobile_required") })
      .min(8, req.t("role.mobile_min"))
      .max(14, req.t("role.mobile_max"))
      .superRefine(async (mobile, ctx) => {
        const id = req.body.id;
        const escapedMobile = mobile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        
        const query: any = {
          mobile: { $regex: new RegExp(`^${escapedMobile}$`, "i") },
          isDeleted: 0,
        };

        if (id) {
          const user = await User.findOne({ roleId: id, isDeleted: 0 });
          if (user) {
            query._id = { $ne: user._id };
          }
        }

        const exists = await User.findOne(query);
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.mobile_already_exists"),
          });
        }
      }),
    password: z
      .string()
      .min(8, req.t("role.password_min"))
      .max(128, req.t("role.password_max"))
      .optional()
      .superRefine((password, ctx) => {
        if (!req.body.id && !password) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.password_required"),
          });
        }
      }),
    name: z
      .string({ required_error: req.t("role.name_required") })
      .min(2, req.t("role.name_min"))
      .max(50, req.t("role.name_max")),
  });

export default {
  createRoleValidator,
  updateRoleValidator,
  subAdminRoleValidator,
  updatedsubAdminRoleValidator
};
