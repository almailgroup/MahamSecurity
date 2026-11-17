import { UserType } from "../enum";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../handler/errorHandler";

export function checkLoginUserType(user: { userType: number }, loginUserType?: number) {
  if (loginUserType && typeof loginUserType === "number") {
    let allowedTypes: number[] = [];
    if (loginUserType === UserType.ADMIN) {
      allowedTypes = [UserType.ADMIN, UserType.SUB_ADMIN];
    } else if (loginUserType === UserType.COMPANY || loginUserType === UserType.COMPANY_ROLE) {
      allowedTypes = [UserType.COMPANY, UserType.COMPANY_ROLE];
    } else if (loginUserType === UserType.SITE_MANAGEMENT) {
      allowedTypes = [UserType.SITE_MANAGEMENT];
    } else if (loginUserType === UserType.SITE_SUPERVISOR) {
      allowedTypes = [UserType.SITE_SUPERVISOR];
    } else {
      // If an unsupported loginUserType is passed, block the action
      throw throwError("user.user_not_found", StatusCodes.NOT_FOUND);
    }
    if (!allowedTypes.includes(user.userType)) {
      throw throwError("user.user_not_found", StatusCodes.NOT_FOUND);
    }
  }
}
