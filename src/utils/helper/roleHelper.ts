import mongoose, { Types } from "mongoose";
import { Permission } from "../../models/permissionModel";
import { Role } from "../../models/roleModel";
import { RolePermissionType } from "../enum";
import { throwError } from "../handler/errorHandler";
import { StatusCodes } from "http-status-codes";

export const DEFAULT_COMPANY_ROLE_NAMES = [
  "CEO",
  "HR",
  "Finance",
  "Operations Manager",
  "General Manager",
  "Supervisor",
  "Technical Team",
  "Engineering Team",
  "Others",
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

  await Role.insertMany(
    DEFAULT_COMPANY_ROLE_NAMES.map((roleName) => ({
      userId,
      roleName,
      permissionIds,
      status: 1,
    }))
  );
}
