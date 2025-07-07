import { Request } from "express";
import { User } from "../models/userModel";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../utils/handler/errorHandler";
import { UserType } from "../utils/enum";
import redisClient from "../utils/helper/redisHelper";
import moment from "moment";

// Array of user types that need package check
export const PACKAGE_CHECK_USER_TYPES = [
  UserType.COMPANY,
  UserType.SUPERVISOR,
  UserType.GUARD,
  UserType.PATROLLING,
  UserType.MAINTENANCE,
  UserType.SITES,
];

// package check
const validateCompanyPackage = async (user: any, auth: boolean = false) => {
  const companyId =
    user?.userType === UserType.COMPANY ? user._id : user?.companyId;

  if (!companyId)
    throw throwError("company.Company_not_found", StatusCodes.FORBIDDEN);

  const company = await User.findOne({
    _id: companyId,
    userType: UserType.COMPANY,
    isDeleted: 0
  });

  if (company?.isActive !== 1) {
    throw throwError("user.inactive_account", StatusCodes.UNAUTHORIZED);
  }

  // if (!company.packageId)
  //   throw throwError("package.Package_not_found", StatusCodes.FORBIDDEN);

  const today = moment().endOf("day").toDate();
  const companyExpiryDate = moment(company?.expiryDate).endOf("day").toDate();

  if (company?.expiryDate && today > companyExpiryDate) {
    const errorKey = [UserType.COMPANY, UserType.SUPERVISOR].includes(
      user.userType
    )
      ? "error.expiry_date_in_past"
      : "error.Contact_company_expire_package";

    await redisClient.del(String(user._id));
    throw throwError(errorKey, !auth ? StatusCodes.FORBIDDEN : StatusCodes.UNAUTHORIZED);
  }
};

// Authenticated version
export const checkCompanyPackage = async (requestUser: any) => {
  if (!PACKAGE_CHECK_USER_TYPES.includes(requestUser.userType)) return;

  const user = await User.findOne({
    _id: requestUser._id,
    isActive: 1,
    isDeleted: 0,
  });

  if (!user) throw throwError("user.user_not_found", StatusCodes.FORBIDDEN);

  await validateCompanyPackage(user, true);
};

// Unauthenticated version
export const checkCompanyPackageWithoutAuth = async (user: any) => {
  if (!PACKAGE_CHECK_USER_TYPES.includes(user.userType)) return;
  await validateCompanyPackage(user, false);
};
