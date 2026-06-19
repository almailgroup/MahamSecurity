import mongoose, { Types } from "mongoose";
import { Permission } from "../../models/permissionModel";
import { Role } from "../../models/roleModel";
import { RolePermissionType } from "../enum";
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

export async function createDefaultCompanyRoles(companyId: Types.ObjectId | string) {
  const dashboardPermission = await Permission.findOne({
    permissionName: "company_dashboard",
    type: RolePermissionType.COMPANY,
    isDeleted: 0,
    status: 1,
  });

  if (!dashboardPermission) {
    throwError("permission.Permission_not_found", StatusCodes.BAD_REQUEST);
  }

  const permissionIds = [dashboardPermission._id];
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
