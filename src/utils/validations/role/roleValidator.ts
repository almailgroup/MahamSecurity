import { date, z } from "zod";
import mongoose from "mongoose";
import { Request } from "express";
import { Role } from "../../../models/roleModel";
import { RoleTemplate } from "../../../models/roleTemplateModel";
import { User } from "../../../models/userModel";
import { objectIdValidator, PERSON_NAME_PATTERN } from "../common/commonValidator";
import { getUserId } from "../../../controllers/role/roleController";
import { UserPayload } from "../../interface/user";
import { UserType } from "../../enum";
import { getCompanyId, getSuperAdminId } from "../../helper/userHelper";

// 🔹 Base Schema
const baseRoleSchema = (req: Request) =>
  z.object({
    roleName: z
      .string({ required_error: req.t("role.roleName_required") })
      .trim()
      .min(1, req.t("role.roleName_required"))
      .regex(/^[\p{L}\p{M}0-9\s]+$/u, req.t("role.no_special_characters")),
    permissionIds: z
      .array(z.string())
      .min(1, req.t("role.permissionIds_required"))
      .refine(
        (ids) => ids.every(id => mongoose.Types.ObjectId.isValid(id)),
        req.t("role.permissionIds_invalid")
      )
      .optional()
      .default([])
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
          userId: userId,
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

const roleTemplateCodeValidator = (req: Request) =>
  z
    .string({ required_error: req.t("role.roleCode_required") })
    .trim()
    .min(1, req.t("role.roleCode_required"))
    .max(50, req.t("role.roleCode_max"))
    .transform((value) => value.toUpperCase())
    .refine((value) => /^[A-Z][A-Z0-9_]*$/.test(value), {
      message: req.t("role.roleCode_invalid"),
    });

const roleTemplateNameValidator = (req: Request) =>
  z
    .string({ required_error: req.t("role.defaultName_required") })
    .trim()
    .min(1, req.t("role.defaultName_required"))
    .max(100, req.t("role.defaultName_max"))
    .regex(/^[\p{L}\p{M}0-9\s\-]+$/u, req.t("role.no_special_characters"));

const createRoleTemplateValidator = (req: Request) =>
  z
    .object({
      roleCode: roleTemplateCodeValidator(req),
      defaultName: roleTemplateNameValidator(req),
    })
    .superRefine(async (data, ctx) => {
      const exists = await RoleTemplate.findOne({
        roleCode: data.roleCode,
        isDeleted: 0,
      });
      if (exists) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("role.roleCode_already_exists"),
          path: ["roleCode"],
        });
      }
    });

const updateRoleTemplateValidator = (req: Request) =>
  z
    .object({
      id: objectIdValidator(req, "id"),
      roleCode: roleTemplateCodeValidator(req).optional(),
      defaultName: roleTemplateNameValidator(req).optional(),
    })
    .superRefine(async (data, ctx) => {
      const template = await RoleTemplate.findOne({
        _id: data.id,
        isDeleted: 0,
      });
      if (!template) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: req.t("role.role_template_not_found"),
          path: ["id"],
        });
        return;
      }

      if (data.roleCode) {
        const exists = await RoleTemplate.findOne({
          roleCode: data.roleCode,
          _id: { $ne: data.id },
          isDeleted: 0,
        });
        if (exists) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: req.t("role.roleCode_already_exists"),
            path: ["roleCode"],
          });
        }
      }
    });

export const subAdminRoleValidator = (req: Request) =>
  z.object({
    roleId: z
      .string({
        required_error: req.t("role.roleId_required"),
        invalid_type_error: req.t("role.roleId_invalid"),
      }),
    email: z
      .string({ required_error: req.t("role.email_required") })
      .trim()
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
      .max(20, req.t("role.mobile_max"))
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
    // password: z
    //   .string()
    //   .min(8, req.t("role.password_min"))
    //   .max(128, req.t("role.password_max"))
    //   .optional()
    //   .superRefine((password, ctx) => {
    //     if (!req.body.id && !password) {
    //       ctx.addIssue({
    //         code: z.ZodIssueCode.custom,
    //         message: req.t("role.password_required"),
    //       });
    //     }
    //   }),

    password: z
      .string({
        required_error: req.t("validation.password_required"),
        invalid_type_error: req.t("validation.password_string"),
      })
      .min(8, req.t("validation.password_min"))
      .max(20, req.t("validation.password_max"))
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,20}$/,
        req.t("validation.password_complexity")
      ).optional(),

    name: z
      .string({ required_error: req.t("role.name_required") })
      .trim()
      .min(2, req.t("role.name_min"))
      .max(50, req.t("role.name_max"))
      .refine((val) => PERSON_NAME_PATTERN.test(val), {
        message: req.t("role.name_only_letters"),
      })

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
    email: z
      .string({ required_error: req.t("role.email_required") })
      .trim()
      .email(req.t("role.email_invalid")),
    mobile: z
      .string({ required_error: req.t("role.mobile_required") })
      .min(8, req.t("role.mobile_min"))
      .max(20, req.t("role.mobile_max")),
    name: z
      .string({ required_error: req.t("role.name_required") })
      .trim()
      .min(2, req.t("role.name_min"))
      .max(50, req.t("role.name_max"))
      .refine((val) => PERSON_NAME_PATTERN.test(val), {
        message: req.t("role.name_only_letters"),
      }),
  }).superRefine(async (data, ctx) => {
    const id = req.body.id;
    const { userType, _id: currentUserId } = req.user as UserPayload;
    let userId: string;
    let type: number
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      userId = (await getSuperAdminId(req)).toString();
      type = UserType.SUB_ADMIN;
    } else if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(userType)) {
      userId = (await getCompanyId(req)).toString();
      type = UserType.COMPANY_ROLE;
    }
    if (data.id && data.email) {
      const query: any = {
        email: { $regex: new RegExp(`^${data.email}$`, "i") },
        isDeleted: 0,
        _id: { $ne: data.id }
      };
      const exists = await User.findOne(query);
      if (exists) {
        ctx.addIssue({
          path: ["email"],
          code: z.ZodIssueCode.custom,
          message: req.t("role.email_already_exists"),
        });
      }
    }
    if (data.id && data.mobile) {
      const escapedMobile = data.mobile.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const query: any = {
        mobile: { $regex: new RegExp(`^${escapedMobile}$`, "i") },
        isDeleted: 0,
        _id: { $ne: data.id }
      };
      const exists = await User.findOne(query);
      if (exists) {
        ctx.addIssue({
          path: ["mobile"],
          code: z.ZodIssueCode.custom,
          message: req.t("role.mobile_already_exists"),
        });
      }
    }
  });

export default {
  createRoleValidator,
  updateRoleValidator,
  createRoleTemplateValidator,
  updateRoleTemplateValidator,
  subAdminRoleValidator,
  updatedsubAdminRoleValidator
};
