import mongoose, { Types, ObjectId } from "mongoose";
import { UserActivities } from "../../models/userActivitiesModel";
import { User } from "../../models/userModel";
import { Company } from "../../models/companyModel";
import { Guard } from "../../models/guardModel";
import { UserType, ProfileUpdateStatus } from "../enum";
import { throwError } from "../handler/errorHandler";
import { StatusCodes } from "http-status-codes";
import { Request } from "express";
import { GuardType } from "../../models/guardTypeModel";
import { Shifting } from "../../models/shiftingModel";
import { Scheduling } from "../../models/schedulingModel";
import { CompnaySetting } from "../../models/SettingModel";
import { HolidaySetting } from "../../models/holidaySettingModel";
import { Instruction } from "../../models/instructionModel";
import { ProfileUpdateRequest } from "../../models/profileUpdateRequestModel";
import { cancelAndDeactivateTasksForUser } from "../../utils/helper/taskHelper";
import { SupportTicket } from "../../models/supportTicketModel";
import { complain } from "../../models/complainModel";
import {
  ComplainStatus,
  ComplainHistoryAction,
  SupportTicketStatus,
  SupportTicketHistoryAction,
} from "../enum";
import { addComplainAuditLog } from "./complainHistoryHelper";
import { addSupportTicketHistoryLog } from "./supportTicketHelper";
import moment from "moment-timezone";
import { canonicalizeTimezone } from "./timezoneCanonicalHelper";

export async function findUser(_id: string | Types.ObjectId) {
  const user = await User.findOne({
    _id: new Types.ObjectId(_id),
    isActive: 1,
    isDeleted: 0,
  })
    .select("_id mobile email name")
    .lean();
  return user;
}

export async function findUserByType(_id: string | Types.ObjectId, type: UserType) {
  const user = await User.findOne({
    _id: new Types.ObjectId(_id),
    userType: type,
    isActive: 1,
    isDeleted: 0,
  })
    .select("_id mobile email name userType")
    .lean();
  return user;
}

export async function findActiveUserByCompany(
  _id: string | Types.ObjectId,
  companyId: string | Types.ObjectId,
  type: UserType
) {
  const user = await User.findOne({
    _id: new Types.ObjectId(_id),
    userType: type,
    companyId,
    isActive: 1,
    isDeleted: 0,
  })
    .select("_id mobile email name userType countryId")
    .lean();
  return user;
}

export async function findUserByCompany(
  _id: string | Types.ObjectId,
  companyId: string | Types.ObjectId,
  type: UserType
) {
  const user = await User.findOne({
    _id: new Types.ObjectId(_id),
    userType: type,
    companyId,
    // isActive: 1,
    // isDeleted: 0,
  })
    .select("_id mobile email name userType countryId isDeleted deletedAt")
    .lean();
  return user;
}

export const findShiftByCompany = async (shiftId: string, companyId: string | Types.ObjectId) => {
  return await Shifting.findOne({
    _id: shiftId,
    companyId,
    isActive: 1,
    isDeleted: 0,
  });
};

export async function findCompanyGuardById(guardId: string | Types.ObjectId, companyId: string | Types.ObjectId) {
  if (!Types.ObjectId.isValid(guardId)) return null;
  const guard = await Guard.findOne({
    user: guardId,
  }).populate({
    path: "user",
    match: {
      companyId: new Types.ObjectId(companyId),
      // isDeleted: 0,
    },
    select: "_id name isDeleted deletedAt",
  });

  return guard && guard.user ? guard : null;
}

export async function findSupervisorsByCompany(companyId: string | Types.ObjectId) {
  const users = await User.find({
    userType: UserType.COMPANY_ROLE,
    companyId: new mongoose.Types.ObjectId(companyId),
    isActive: 1,
    isDeleted: 0,
  }).lean();
  return users;
}

export async function getCompanyIdFromUserType(req: Request) {
  const { _id: userId } = req.user;

  const user = await User.findById(userId);
  if (!user || !user.companyId) {
    throwError("company.Company_not_found", StatusCodes.UNPROCESSABLE_ENTITY);
  }
  return user.companyId || null;
}

/**
 * IANA timezone from Company profile (`Company.company` = company user id).
 * Invalid or missing values fall back to UTC.
 */
/**
 * The company an account works for, for the sign-in reply: the company owner's user id and the
 * company's name. Company owners (their own id), company staff, site management and site
 * supervisors (their companyId); undefined for other accounts or when it can't be found.
 */
export async function getAccountCompany(user: {
  _id: unknown;
  userType: number;
  companyId?: unknown;
}): Promise<{ companyId: string; companyName: string } | undefined> {
  const types: number[] = [
    UserType.COMPANY,
    UserType.COMPANY_ROLE,
    UserType.SITE_MANAGEMENT,
    UserType.SITE_SUPERVISOR,
  ];
  if (!types.includes(user.userType)) return undefined;
  const companyUserId = String(user.userType === UserType.COMPANY ? user._id : user.companyId ?? "");
  if (!Types.ObjectId.isValid(companyUserId)) return undefined;
  const companyDoc = await Company.findOne({ company: new Types.ObjectId(companyUserId), isDeleted: 0 })
    .select("companyName")
    .lean();
  return { companyId: companyUserId, companyName: String(companyDoc?.companyName ?? "") };
}

export async function getCompanyAttendanceTimezone(
  companyUserId: string | Types.ObjectId | mongoose.Schema.Types.ObjectId
): Promise<string> {
  const companyDoc = await Company.findOne({
    company: new Types.ObjectId(String(companyUserId)),
    isDeleted: 0,
  })
    .select("attendanceTimezone")
    .lean();

  const raw = companyDoc?.attendanceTimezone;
  const tz = canonicalizeTimezone(raw && String(raw).trim() ? String(raw).trim() : "UTC");
  return moment.tz.zone(tz) ? tz : "UTC";
}

export async function getCompanyId(req: Request) {
  const { _id: companyId, userType } = req.user;

  if (
    [UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR, UserType.GUARD].includes(
      userType
    )
  ) {
    const companyIdFromUser = await getCompanyIdFromUserType(req);
    if (!companyIdFromUser) {
      throwError("company.Company_not_found", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    return companyIdFromUser;
  }

  // If the user is not a SUPERVISOR, return the companyId from the req.user
  if (!companyId) {
    throwError("company.Company_not_found", StatusCodes.UNPROCESSABLE_ENTITY);
  }

  return companyId;
}

export async function getCompanyIdFromUser(req: Request) {
  const { _id: userId, userType } = req.user;

  if (userType === UserType.SUB_ADMIN) {
    const user = await User.findById(userId);
    if (!user || !user.companyId) {
      throwError("company.Company_not_found", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    return user.companyId;
  }

  return userId;
}

export async function getCompany(req: Request) {
  const { _id: companyId, userType } = req.user;

  if (userType === UserType.SUB_ADMIN) {
    const companyIdFromUser = await getCompanyIdFromUser(req);
    if (!companyIdFromUser) {
      throwError("company.Company_not_found", StatusCodes.UNPROCESSABLE_ENTITY);
    }
    return companyIdFromUser;
  }

  // If the user is not a SUB_ADMIN, use the ID from req.user
  if (!companyId) {
    throwError("company.Company_not_found", StatusCodes.UNPROCESSABLE_ENTITY);
  }

  return companyId;
}

export async function getUserContactInfo(userId?: string) {
  if (!userId || !Types.ObjectId.isValid(userId)) return null;
  return User.findById(userId).select("email mobile").lean();
}

export async function emailExistsForOtherUser(email?: string, userId?: string) {
  if (!email?.trim()) return false;

  const filter: Record<string, unknown> = {
    email: email.trim(),
    isDeleted: 0,
  };

  if (userId && Types.ObjectId.isValid(userId)) {
    filter._id = { $ne: new Types.ObjectId(userId) };
  }

  const existingUser = await User.findOne(filter).select("_id").lean();
  return !!existingUser;
}

export async function mobileExistsForOtherUser(mobile?: string, userId?: string) {
  if (!mobile?.trim()) return false;

  const filter: Record<string, unknown> = {
    mobile: mobile.trim(),
    isDeleted: 0,
  };

  if (userId && Types.ObjectId.isValid(userId)) {
    filter._id = { $ne: new Types.ObjectId(userId) };
  }

  const existingUser = await User.findOne(filter).select("_id").lean();
  return !!existingUser;
}

/** True if another guard in the same company already uses this guardNumber (resolved via User.companyId). */
export async function guardNumberExistsInCompany(
  companyId: string | Types.ObjectId,
  guardNumber: string | undefined,
  excludeGuardUserId?: string
): Promise<boolean> {
  if (!guardNumber?.trim() || !companyId) return false;
  const normalized = guardNumber.trim();
  const companyObjectId = new Types.ObjectId(String(companyId));

  const guardUserIds = await Guard.distinct("user", { guardNumber: normalized });
  if (guardUserIds.length === 0) return false;

  const userFilter: Record<string, unknown> = {
    _id: { $in: guardUserIds },
    companyId: companyObjectId,
    userType: UserType.GUARD,
    isDeleted: 0,
  };
  if (excludeGuardUserId && Types.ObjectId.isValid(excludeGuardUserId)) {
    userFilter._id = {
      $in: guardUserIds,
      $ne: new Types.ObjectId(excludeGuardUserId),
    };
  }

  const existingUser = await User.findOne(userFilter).select("_id").lean();
  return !!existingUser;
}

export async function checkAvailable(data: string, type: number): Promise<{ status: boolean }> {
  // type: 1 = mobile, 2 = email
  try {
    const filter = type === 1 ? { mobile: data, isDeleted: 0 } : { email: data, isDeleted: 0 };

    const user = await User.findOne(filter);

    if (user) return { status: true };
    return { status: false };
  } catch (error) {
    return { status: false };
  }
}

export async function createUserActivity(userId: any, title: string, description: string) {
  try {
    await UserActivities.create({
      userId,
      title,
      description,
    });
    return true;
  } catch (error) {
    return false;
  }
}

export async function checkValidGuardType(guardTypeId: string, companyId: any): Promise<boolean> {
  try {
    const isValid = await GuardType.exists({
      _id: guardTypeId,
      company: companyId,
      isActive: 1,
      isDeleted: 0,
    });
    return !!isValid;
  } catch (error) {
    return false;
  }
}

export const findSchedulingById = async (schedulingId: any, companyId: any) => {
  try {
    return await Scheduling.findOne({
      _id: new Types.ObjectId(schedulingId),
      companyId: new Types.ObjectId(companyId),
    });
  } catch (error) {
    return null;
  }
};

export const findShiftByName = async (
  siteManagementId: string | mongoose.ObjectId,
  shiftName: string,
  excludeShiftId?: string | mongoose.ObjectId
) => {
  const query: any = {
    siteManagementId,
    shiftName: shiftName.trim(),
    isDeleted: 0,
  };

  if (excludeShiftId) {
    query._id = { $ne: excludeShiftId };
  }

  return await Shifting.findOne(query);
};

export const findShiftById = async (shiftingId: string | Types.ObjectId) => {
  return await Shifting.findOne({
    _id: shiftingId,
    isDeleted: 0,
  });
};

export async function checkPackageLimits(companyId: string, type: UserType): Promise<boolean> {
  try {
    // Get company details with package info
    const company = await User.findOne({
      _id: companyId,
      userType: UserType.COMPANY,
      isDeleted: 0,
    }).populate({ path: "packageId", select: "guardLimit siteLimit" });

    if (!company || !company.packageId) throwError("package.Package_not_found", StatusCodes.NOT_FOUND);

    if (company?.isActive !== 1) throw throwError("user.inactive_account", StatusCodes.UNAUTHORIZED);

    const today = moment().endOf("day").toDate();
    const companyExpiryDate = moment(company?.expiryDate).endOf("day").toDate();

    // Check if package is expired
    if (company?.expiryDate && today > companyExpiryDate)
      throwError("error.expiry_date_in_past", StatusCodes.BAD_REQUEST);

    const isGuard = type === UserType.GUARD;
    const packageDoc = company.packageId as { guardLimit?: number; siteLimit?: number };
    const packageLimit = isGuard ? packageDoc?.guardLimit : packageDoc?.siteLimit;
    const companyLimit = isGuard ? company.guardLimit : company.siteLimit;
    const limit = typeof packageLimit === "number" ? packageLimit : companyLimit;

    // Active sites are SITE_MANAGEMENT users; employees are GUARD users
    const count = await User.countDocuments({
      companyId: new Types.ObjectId(companyId),
      userType: isGuard ? UserType.GUARD : UserType.SITE_MANAGEMENT,
      isActive: 1,
      isDeleted: 0,
    });

    if (typeof limit === "number" && count >= limit) {
      throwError(
        isGuard ? "package.Guard_limit_exceeded" : "package.Site_limit_exceeded",
        StatusCodes.BAD_REQUEST
      );
    }

    return true;
  } catch (error: any) {
    throw error;
  }
}

export async function someCheckTitleExists(
  title: string,
  company: any,
  typeId?: string,
  caseInsensitive: boolean = true
): Promise<boolean> {
  const titleRegex: any = { $regex: `^${title}$` };
  if (caseInsensitive) {
    titleRegex.$options = "i";
  }
  if (typeId) {
    const existing = await GuardType.findOne({
      _id: { $ne: typeId },
      title: titleRegex,
      company,
      isDeleted: 0,
    });
    return !!existing;
  } else {
    const existing = await GuardType.findOne({
      title: titleRegex,
      company,
      isDeleted: 0,
    });
    return !!existing;
  }
}

export async function someCheckHolidayTitleExists(title: string, user: any, date: Date, id?: string): Promise<boolean> {
  const query: any = { title, user, date };
  if (id) {
    query._id = { $ne: id }; // Exclude the current one for update case
  }

  const existing = await HolidaySetting.findOne(query);
  return !!existing;
}

export async function validateUniqueTitle({
  title,
  site,
  userId,
  _id,
}: {
  title: string;
  site: string;
  userId: string | ObjectId;
  _id?: string;
}) {
  const titleRegex = { $regex: `^${title.trim()}$`, $options: "i" };
  const query: any = {
    _id: { $ne: new mongoose.Types.ObjectId(_id) },
    title: titleRegex,
    site,
    company: typeof userId === "string" ? userId : userId.toString(),
    isDeleted: 0,
  };
  if (_id) {
    query._id = { $ne: new mongoose.Types.ObjectId(_id) };
  }
  const existing = await Instruction.findOne(query);
  return existing;
}

export async function validateUniqueDescription({
  description,
  userId,
  _id,
}: {
  description: string;
  site: string;
  userId: string | ObjectId;
  _id?: string;
}) {
  const descriptionRegex = { $regex: `^${description.trim()}$`, $options: "i" };
  const query: any = {
    _id: { $ne: new mongoose.Types.ObjectId(_id) },
    description: descriptionRegex,
    company: typeof userId === "string" ? userId : userId.toString(),
    isDeleted: 0,
  };
  if (_id) {
    query._id = { $ne: new mongoose.Types.ObjectId(_id) };
  }
  const existing = await Instruction.findOne(query);
  return existing;
}

export async function getSuperAdminId(req: Request) {
  const { _id, userType } = req.user;
  if (userType === UserType.SUB_ADMIN) {
    const findAdmin = await User.findOne({
      userType: UserType.ADMIN,
      isDeleted: 0,
    });
    return findAdmin?._id;
  }
  return _id;
}

// Check for active schedules for a site
export const checkSiteActiveSchedules = async (siteId: string) => {
  const today = moment().startOf("day").utc().toDate();
  const existingSchedule = await Scheduling.findOne({
    siteManagementId: siteId,
    isDeleted: 0,
    isCancel: 1,
    toDate: { $gte: today }, // Check for future schedules
  });
  return existingSchedule;
};

// Check for active schedules for a shift
export const checkShiftActiveSchedules = async (shiftId: string) => {
  const today = moment().startOf("day").utc().toDate();

  const existingSchedule = await Scheduling.findOne({
    shiftId: shiftId,
    isDeleted: 0,
    isCancel: 1,
    toDate: { $gte: today }, // Check for future schedules
  });

  return existingSchedule;
};

// Check for active schedules for a guard
export const checkGuardActiveSchedules = async (guardId: string) => {
  const today = moment().startOf("day").utc().toDate();

  const existingSchedule = await Scheduling.findOne({
    assigneeId: guardId,
    isDeleted: 0,
    isCancel: 1,
    toDate: { $gte: today }, // Check for future schedules
  });

  return existingSchedule;
};

export const getCompanySettingsCombo = async (
  companyId: string | Types.ObjectId
): Promise<{
  attendanceTimezone: string;
}> => {
  const companyDoc = await Company.findOne({
    company: new Types.ObjectId(String(companyId)),
    isDeleted: 0,
  })
    .select("attendanceTimezone")
    .lean();

  // Process attendance timezone (canonicalize aliases e.g. Asia/Calcutta → Asia/Kolkata)
  const rawTz = companyDoc?.attendanceTimezone;
  const attendanceTimezone = canonicalizeTimezone(
    rawTz && String(rawTz).trim() ? String(rawTz).trim() : "UTC"
  );
  const validTimezone = moment.tz.zone(attendanceTimezone) ? attendanceTimezone : "UTC";

  return {
    attendanceTimezone: validTimezone,
  };
};

/** Schedule flags for the guard edit page; details stay editable even when a schedule has started. */
export const getGuardScheduleEditMetadata = async (guardId: string, timezone: string) => {
  const today = moment.tz(timezone).startOf("day");
  const todayUtc = today.utc().toDate();

  const activeSchedules = await Scheduling.find({
    assigneeId: guardId,
    isDeleted: 0,
    isCancel: 1,
    toDate: { $gte: todayUtc },
  })
    .select("fromDate toDate")
    .lean();

  const isScheduleStarted = activeSchedules.some((schedule) => {
    const from = moment.utc(schedule.fromDate).tz(timezone).startOf("day");
    const to = moment.utc(schedule.toDate).tz(timezone).startOf("day");
    return from.isSameOrBefore(today, "day") && to.isSameOrAfter(today, "day");
  });

  return {
    hasActiveSchedule: activeSchedules.length > 0,
    isScheduleStarted,
    canEditGuardDetails: true,
  };
};

// Inactive shifting while deleting site
export const inactiveShifting = async (siteId: string) => {
  await Shifting.updateMany(
    { siteManagementId: new mongoose.Types.ObjectId(siteId) },
    { $set: { isActive: 2 } }
  );
};

/**
 * Get user type information for password reset operations
 * Returns labels, activity labels, success keys, and name keys for different user types
 */
export function getUserTypeInfo(userType: UserType): {
  label: string;
  activityLabel: string;
  successKey: string;
  nameKey: string;
} {
  const userTypeMap: Record<
    number,
    { label: string; activityLabel: string; successKey: string; nameKey: string }
  > = {
    [UserType.GUARD]: {
      label: "Guard",
      activityLabel: "Guard",
      successKey: "auth.guard_password_reset_success",
      nameKey: "guardName",
    },
    [UserType.SITE_MANAGEMENT]: {
      label: "Site",
      activityLabel: "Site",
      successKey: "auth.site_password_reset_success",
      nameKey: "siteName",
    },
    [UserType.SITE_SUPERVISOR]: {
      label: "Site Supervisor",
      activityLabel: "Site Supervisor",
      successKey: "auth.site_supervisor_password_reset_success",
      nameKey: "siteSupervisorName",
    },
    [UserType.COMPANY_ROLE]: {
      label: "Supervisor",
      activityLabel: "Supervisor",
      successKey: "auth.supervisor_password_reset_success",
      nameKey: "supervisorName",
    },
    [UserType.SUB_ADMIN]: {
      label: "Sub-Admin",
      activityLabel: "Sub-Admin",
      successKey: "auth.guard_password_reset_success",
      nameKey: "guardName",
    },
  };

  return (
    userTypeMap[userType] || {
      label: "user",
      activityLabel: "User",
      successKey: "auth.guard_password_reset_success",
      nameKey: "guardName",
    }
  );
}

/**
 * Validate password reset authorization using positive inclusion logic
 * Checks if the logged-in user has permission to reset the target user's password
 * 
 * Authorization rules:
 * - ADMIN can reset: all user roles
 * - SUB_ADMIN can reset: all user roles within its company scope
 * - COMPANY can reset: GUARD, SITES, SUPERVISOR (same company)
 * - SUPERVISOR can reset: GUARD, SITES, SUPERVISOR (same company)
 * - SITES can reset: GUARD (only guards assigned to their site)
 *
 * Note: For SITES resetting GUARD passwords, additional validation is required
 * to check if the guard is actually assigned to that site via Scheduling.
 */
export function validatePasswordResetAuthorization(
  loggedInUserType: UserType,
  loggedInUserId: string | Types.ObjectId | ObjectId,
  loggedInCompanyId: string | Types.ObjectId | ObjectId | undefined,
  targetCompanyId: string | Types.ObjectId | ObjectId | undefined
): void {
  // For COMPANY, SUPERVISOR, and SITES, verify they're in the same company
  if ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(loggedInUserType)) {
    const loggedInCompanyIdStr = loggedInUserType === UserType.COMPANY 
      ? String(loggedInUserId) 
      : String(loggedInCompanyId);
    const targetCompanyIdStr = String(targetCompanyId);

    if (loggedInCompanyIdStr !== targetCompanyIdStr) {
      throwError("auth.user_not_in_company", StatusCodes.FORBIDDEN);
    }
  }
}

/**
 * Returns a mapping of target user types to required permission strings.
 * Only allowed target types are listed — any missing key returns undefined,
 * which the caller treats as "explicitly forbidden".
 */
export function getPasswordResetPermissionMap(loggedInUserType: UserType): Partial<Record<UserType, string>> {
  const subAdminPermissionMap: Partial<Record<UserType, string>> = {
    [UserType.COMPANY]: "company_changes_password",
    [UserType.SUB_ADMIN]: "subadmin_changes_password",
  };

  const supervisorPermissionMap: Partial<Record<UserType, string>> = {
    [UserType.GUARD]: "supervisor_employee_changes_password",
    [UserType.SITE_MANAGEMENT]: "supervisor_site_changes_password",
    [UserType.SITE_SUPERVISOR]: "site_supervisor_changes_password",
    [UserType.COMPANY_ROLE]: "supervisor_supervisor_changes_password",
  };

  if (loggedInUserType === UserType.SUB_ADMIN) {
    return subAdminPermissionMap;
  } else if (loggedInUserType === UserType.COMPANY_ROLE) {
    return supervisorPermissionMap;
  }

  // Return empty map for other user types — all keys missing = all forbidden
  return {};
}

/**
 * Check if a user is attempting to change their own password
 * Used to prevent SUB_ADMIN and SUPERVISOR from changing their own passwords via reset endpoint
 */
export function isChangingOwnPassword(
  loggedInUserId: string | Types.ObjectId | ObjectId,
  targetUserId: string | Types.ObjectId | ObjectId,
  loggedInUserType: UserType,
  targetUserType: UserType
): boolean {
  return (
    loggedInUserType === targetUserType &&
    String(loggedInUserId) === String(targetUserId)
  );
}

/**
 * Construct and return the shift start time as a moment object for a specific day in the company's timezone.
 * Returns null if startTime is missing or invalid.
 */
export function getShiftStartTimeForDay(
  startTime: string,
  dayDate: Date | moment.Moment,
  timezone: string
): moment.Moment | null {
  if (!startTime || !startTime.includes(":")) return null;
  
  const dayStart = moment.tz(dayDate, timezone).startOf("day");
  const [hours, minutes] = startTime.split(":").map(Number);
  
  return dayStart.clone().set({
    hour: hours,
    minute: minutes,
    second: 0,
    millisecond: 0,
  });
}

/**
 * Construct and return the shift end time as a moment object for a specific day in the company's timezone.
 * Handles shifts that cross midnight by adding 1 day to the end time.
 */
export function getShiftEndTimeForDay(
  startTime: string,
  endTime: string,
  dayDate: Date | moment.Moment,
  timezone: string
): moment.Moment | null {
  if (!startTime || !startTime.includes(":") || !endTime || !endTime.includes(":")) return null;
  
  const dayStart = moment.tz(dayDate, timezone).startOf("day");
  const [startHours, startMinutes] = startTime.split(":").map(Number);
  const [endHours, endMinutes] = endTime.split(":").map(Number);
  
  const startMoment = dayStart.clone().set({ hour: startHours, minute: startMinutes, second: 0, millisecond: 0 });
  const endMoment = dayStart.clone().set({ hour: endHours, minute: endMinutes, second: 0, millisecond: 0 });

  if (endMoment.isBefore(startMoment) || endMoment.isSame(startMoment)) {
    endMoment.add(1, 'day');
  }

  return endMoment;
}
export async function checkGuardPendingRequests(guardId: string | mongoose.Types.ObjectId) {
  await cancelAndDeactivateTasksForUser(guardId, UserType.GUARD);

  // Reject pending profile update requests
  await ProfileUpdateRequest.updateMany(
    {
      guardId: guardId,
      status: ProfileUpdateStatus.PENDING,
    },
    {
      $set: {
        status: ProfileUpdateStatus.REJECTED,
        companyStatus: ProfileUpdateStatus.REJECTED,
        rejectionReason: "Guard deactivated"
      },
    }
  );

  // Close all open/pending support tickets belonging to this guard
  const openTickets = await SupportTicket.find({
    userId: new mongoose.Types.ObjectId(String(guardId)),
    status: { $ne: SupportTicketStatus.CLOSE },
    isDeleted: 0,
  }).select("_id status").lean();

  if (openTickets.length > 0) {
    await SupportTicket.updateMany(
      {
        userId: new mongoose.Types.ObjectId(String(guardId)),
        status: { $ne: SupportTicketStatus.CLOSE },
        isDeleted: 0,
      },
      { $set: { status: SupportTicketStatus.CLOSE } }
    );

    for (const ticket of openTickets) {
      await addSupportTicketHistoryLog({
        ticketId: ticket._id,
        actionBy: null,
        fromStatus: ticket.status ?? SupportTicketStatus.OPEN,
        toStatus: SupportTicketStatus.CLOSE,
        action: SupportTicketHistoryAction.CLOSED,
        notes: "Guard account deactivated or deleted",
      });
    }
  }

  // Close all open/pending complaints belonging to this guard
  const openComplaints = await complain.find({
    userId: new mongoose.Types.ObjectId(String(guardId)),
    status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
    isDeleted: 0,
  }).select("_id status reviewStatus assignToRoleId assignToSiteManagementId assignToSiteSupervisorId assignToUserIds").lean();

  if (openComplaints.length > 0) {
    await complain.updateMany(
      {
        userId: new mongoose.Types.ObjectId(String(guardId)),
        status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
        isDeleted: 0,
      },
      { $set: { status: ComplainStatus.CLOSED } }
    );

    for (const complainDoc of openComplaints) {
      await addComplainAuditLog({
        complainId: complainDoc._id,
        actionBy: { user: null, userType: null },
        assignToRoleId: (complainDoc as any).assignToRoleId ?? null,
        assignToSiteManagementId: (complainDoc as any).assignToSiteManagementId ?? null,
        assignToSiteSupervisorId: (complainDoc as any).assignToSiteSupervisorId ?? null,
        assignToUserIds: (complainDoc as any).assignToUserIds ?? [],
        fromStatus: complainDoc.status ?? ComplainStatus.PENDING,
        toStatus: ComplainStatus.CLOSED,
        action: ComplainHistoryAction.GUARD_DEACTIVATED,
        assignmentNotes: "Guard account deactivated or deleted",
      });
    }
  }
}

export async function checkSitePendingRequests(siteId: string | mongoose.Types.ObjectId) {
  // Close all open/pending support tickets belonging to this site
  const openTickets = await SupportTicket.find({
    userId: new mongoose.Types.ObjectId(String(siteId)),
    status: { $ne: SupportTicketStatus.CLOSE },
    isDeleted: 0,
  }).select("_id status").lean();

  if (openTickets.length > 0) {
    await SupportTicket.updateMany(
      {
        userId: new mongoose.Types.ObjectId(String(siteId)),
        status: { $ne: SupportTicketStatus.CLOSE },
        isDeleted: 0,
      },
      { $set: { status: SupportTicketStatus.CLOSE } }
    );

    for (const ticket of openTickets) {
      await addSupportTicketHistoryLog({
        ticketId: ticket._id,
        actionBy: null,
        fromStatus: ticket.status ?? SupportTicketStatus.OPEN,
        toStatus: SupportTicketStatus.CLOSE,
        action: SupportTicketHistoryAction.CLOSED,
        notes: "Site account deactivated or deleted",
      });
    }
  }

  // Close all open/pending complaints belonging to this site (as creator)
  const openComplaints = await complain.find({
    userId: new mongoose.Types.ObjectId(String(siteId)),
    status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
    isDeleted: 0,
  }).select("_id status reviewStatus assignToRoleId assignToSiteManagementId assignToSiteSupervisorId assignToUserIds").lean();

  if (openComplaints.length > 0) {
    await complain.updateMany(
      {
        userId: new mongoose.Types.ObjectId(String(siteId)),
        status: { $nin: [ComplainStatus.RESOLVED, ComplainStatus.CLOSED] },
        isDeleted: 0,
      },
      { $set: { status: ComplainStatus.CLOSED } }
    );

    for (const complainDoc of openComplaints) {
      await addComplainAuditLog({
        complainId: complainDoc._id,
        actionBy: { user: null, userType: null },
        assignToRoleId: (complainDoc as any).assignToRoleId ?? null,
        assignToSiteManagementId: (complainDoc as any).assignToSiteManagementId ?? null,
        assignToSiteSupervisorId: (complainDoc as any).assignToSiteSupervisorId ?? null,
        assignToUserIds: (complainDoc as any).assignToUserIds ?? [],
        fromStatus: complainDoc.status ?? ComplainStatus.PENDING,
        toStatus: ComplainStatus.CLOSED,
        action: ComplainHistoryAction.GUARD_DEACTIVATED,
        assignmentNotes: "Site account deactivated or deleted",
      });
    }
  }
}
