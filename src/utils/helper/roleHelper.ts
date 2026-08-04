import mongoose, { Types } from "mongoose";
import { Permission } from "../../models/permissionModel";
import { Role } from "../../models/roleModel";
import { User } from "../../models/userModel";
import { RolePermissionType, UserType } from "../enum";
import { throwError } from "../handler/errorHandler";
import { StatusCodes } from "http-status-codes";

import { RoleTemplate } from "../../models/roleTemplateModel";

export const DEFAULT_ROLE_TEMPLATES = [
  { roleCode: "CEO", defaultName: "CEO", status: 1 },
  { roleCode: "HR", defaultName: "HR", status: 1 },
  { roleCode: "FINANCE", defaultName: "Finance", status: 1 },
  { roleCode: "OPERATIONS_MANAGER", defaultName: "Operations Manager", status: 1 },
  { roleCode: "GENERAL_MANAGER", defaultName: "General Manager", status: 1 },
  { roleCode: "SUPERVISOR", defaultName: "Supervisor", status: 1 },
  { roleCode: "TECHNICAL_TEAM", defaultName: "Technical Team"  , status: 1},
  { roleCode: "ENGINEERING_TEAM", defaultName: "Engineering Team" , status: 1},
  { roleCode: "OTHERS", defaultName: "Others" , status: 1},
] as const;

async function getCompanyDashboardPermissionId() {
  const dashboardPermission = await Permission.findOne({
    permissionName: "company_dashboard",
    type: RolePermissionType.COMPANY,
    isDeleted: 0,
    status: 1,
  });

  if (!dashboardPermission) {
    throwError("permission.Permission_not_found", StatusCodes.BAD_REQUEST);
  }

  return dashboardPermission._id;
}

export async function createDefaultCompanyRoles(companyId: Types.ObjectId | string) {
  const permissionIds = [await getCompanyDashboardPermissionId()];
  const userId = new mongoose.Types.ObjectId(companyId);

  let templates = await RoleTemplate.find({ isDeleted: 0, status: 1 }).lean();
  if (templates.length === 0) {
    templates = DEFAULT_ROLE_TEMPLATES as any;
  }

  await Role.insertMany(
    templates.map((tmpl) => ({
      userId,
      roleName: tmpl.defaultName || tmpl.roleCode,
      roleCode: tmpl.roleCode,
      permissionIds,
      status: 1,
    }))
  );
}

/**
 * When a new RoleTemplate is created, add the matching Role for every existing company
 * that does not already have that roleCode.
 */
export async function propagateRoleTemplateToAllCompanies(template: {
  roleCode: string;
  defaultName: string;
}) {
  const roleCode = String(template.roleCode || "").trim().toUpperCase();
  const roleName = String(template.defaultName || roleCode).trim();
  if (!roleCode) return { created: 0 };

  const permissionIds = [await getCompanyDashboardPermissionId()];

  const companies = await User.find({
    userType: UserType.COMPANY,
    isDeleted: 0,
  })
    .select("_id")
    .lean();

  if (!companies.length) return { created: 0 };

  const companyIds = companies.map((company) => company._id);

  const existingRoles = await Role.find({
    userId: { $in: companyIds },
    roleCode,
    isDeleted: 0,
  })
    .select("userId")
    .lean();

  const companiesWithRole = new Set(
    existingRoles.map((role) => role.userId.toString())
  );

  const rolesToCreate = companyIds
    .filter((companyId) => !companiesWithRole.has(companyId.toString()))
    .map((userId) => ({
      userId,
      roleName,
      roleCode,
      permissionIds,
      status: 1,
      isDeleted: 0,
    }));

  if (rolesToCreate.length) {
    await Role.insertMany(rolesToCreate);
  }

  return { created: rolesToCreate.length };
}
