import { Types } from "mongoose";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { SiteSupervisor } from "../../models/siteSupervisorModel";
import { UserType } from "../enum";

/** User types that can be payroll/salary subjects (company-managed). */
export const PAYROLL_SUBJECT_USER_TYPES: UserType[] = [
  UserType.GUARD,
  UserType.SITE_SUPERVISOR,
];

/** Employee payroll when the caller does not choose a workforce. */
export function resolvePayrollSubjectUserTypes(value: unknown): UserType[] {
  const parsed = parseInt(String(value ?? ""), 10);
  if (parsed === UserType.SITE_SUPERVISOR) return [UserType.SITE_SUPERVISOR];
  if (parsed === UserType.GUARD) return [UserType.GUARD];
  return [UserType.GUARD];
}

export type PayrollSubjectProfile = {
  _id: Types.ObjectId;
  userType: UserType;
  joinDate?: Date | null;
  leavePolicyId?: Types.ObjectId | null;
  gender?: string;
  dateOfBirth?: Date;
  height?: string;
  weight?: string;
  /** Guard-only; null for Site Supervisor */
  language?: string | null;
  notes?: string | null;
  /**
   * Employee number for display/search/payslip.
   * Guard → guardNumber; Site Supervisor → supervisorNumber.
   */
  guardNumber?: string | null;
  /** Guard-only; null for Site Supervisor */
  guardType?: any;
  /** Guard-only */
  siteManagementId?: Types.ObjectId | null;
  /** Site Supervisor-only */
  siteManagementIds?: Types.ObjectId[];
};

function toObjectId(id: string | Types.ObjectId) {
  return id instanceof Types.ObjectId ? id : new Types.ObjectId(String(id));
}

/**
 * Find a company user who is a payroll subject (Guard or Site Supervisor).
 */
export async function findPayrollSubjectUser(
  userId: string | Types.ObjectId,
  companyId: string | Types.ObjectId,
  options?: { activeOnly?: boolean }
) {
  const query: Record<string, unknown> = {
    _id: toObjectId(userId),
    companyId,
    userType: { $in: PAYROLL_SUBJECT_USER_TYPES },
  };
  if (options?.activeOnly) {
    query.isActive = 1;
    query.isDeleted = 0;
  }
  return User.findOne(query)
    .select("_id mobile email name userType countryId isDeleted deletedAt profileImage")
    .lean();
}

function mapGuardProfile(g: any): PayrollSubjectProfile {
  return {
    _id: g._id,
    userType: UserType.GUARD,
    joinDate: g.joinDate ?? null,
    leavePolicyId: g.leavePolicyId ?? null,
    gender: g.gender,
    dateOfBirth: g.dateOfBirth,
    height: g.height,
    weight: g.weight,
    language: g.language ?? null,
    notes: g.notes ?? null,
    guardNumber: g.guardNumber ?? null,
    guardType: g.guardType ?? null,
    siteManagementId: g.siteManagementId ?? null,
  };
}

function mapSiteSupervisorProfile(ss: any): PayrollSubjectProfile {
  return {
    _id: ss._id,
    userType: UserType.SITE_SUPERVISOR,
    joinDate: ss.joinDate ?? null,
    leavePolicyId: ss.leavePolicyId ?? null,
    gender: ss.gender,
    dateOfBirth: ss.dateOfBirth,
    height: ss.height,
    weight: ss.weight,
    language: null,
    notes: ss.notes ?? null,
    guardNumber: ss.supervisorNumber ?? null,
    guardType: null,
    siteManagementIds: ss.siteManagementIds ?? [],
  };
}

/**
 * Resolve Guard or SiteSupervisor profile for payroll inputs.
 * Maps SS fields into the Guard-shaped shape used by payslips/lists where possible.
 */
export async function findPayrollSubjectProfile(
  userId: string | Types.ObjectId,
  userType?: number | null
): Promise<PayrollSubjectProfile | null> {
  const oid = toObjectId(userId);

  if (userType === UserType.SITE_SUPERVISOR) {
    const ss = await SiteSupervisor.findOne({ user: oid }).lean();
    return ss ? mapSiteSupervisorProfile(ss) : null;
  }

  if (userType === UserType.GUARD) {
    const g = await Guard.findOne({ user: oid }).populate("guardType", "title").lean();
    return g ? mapGuardProfile(g) : null;
  }

  const g = await Guard.findOne({ user: oid }).populate("guardType", "title").lean();
  if (g) return mapGuardProfile(g);

  const ss = await SiteSupervisor.findOne({ user: oid }).lean();
  return ss ? mapSiteSupervisorProfile(ss) : null;
}

/**
 * Aggregation stages that coalesce Guard + SiteSupervisor into `guardDetails`
 * (SS supervisorNumber → guardNumber; guardType/language null for SS).
 *
 * Expects the current document to have a user ObjectId at `userIdField`
 * (default `$_id`). Sets / overwrites `as` (default `guardDetails`).
 */
export function payrollProfileCoalesceStages(opts?: {
  userIdField?: string;
  as?: string;
}): any[] {
  const userIdField = opts?.userIdField ?? "$_id";
  const as = opts?.as ?? "guardDetails";
  const ssCollection = SiteSupervisor.collection.name;

  return [
    {
      $lookup: {
        from: "guards",
        let: { payrollUserId: userIdField },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$user", "$$payrollUserId"] },
            },
          },
          {
            $lookup: {
              from: "guardtypes",
              localField: "guardType",
              foreignField: "_id",
              pipeline: [{ $project: { _id: 1, title: 1 } }],
              as: "guardType",
            },
          },
          {
            $unwind: {
              path: "$guardType",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              _id: 1,
              gender: 1,
              dateOfBirth: 1,
              height: 1,
              weight: 1,
              language: 1,
              guardType: 1,
              joinDate: 1,
              notes: 1,
              guardNumber: 1,
              leavePolicyId: 1,
              siteManagementId: 1,
            },
          },
        ],
        as: "__payrollGuardProfile",
      },
    },
    {
      $lookup: {
        from: ssCollection,
        let: { payrollUserId: userIdField },
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$user", "$$payrollUserId"] },
            },
          },
          {
            $project: {
              _id: 1,
              gender: 1,
              dateOfBirth: 1,
              height: 1,
              weight: 1,
              joinDate: 1,
              notes: 1,
              supervisorNumber: 1,
              leavePolicyId: 1,
              siteManagementIds: 1,
            },
          },
        ],
        as: "__payrollSsProfile",
      },
    },
    {
      $addFields: {
        [as]: {
          $cond: [
            { $gt: [{ $size: "$__payrollGuardProfile" }, 0] },
            { $arrayElemAt: ["$__payrollGuardProfile", 0] },
            {
              $let: {
                vars: {
                  ss: { $arrayElemAt: ["$__payrollSsProfile", 0] },
                },
                in: {
                  $cond: [
                    { $eq: ["$$ss", null] },
                    null,
                    {
                      _id: "$$ss._id",
                      gender: "$$ss.gender",
                      dateOfBirth: "$$ss.dateOfBirth",
                      height: "$$ss.height",
                      weight: "$$ss.weight",
                      language: null,
                      guardType: null,
                      joinDate: "$$ss.joinDate",
                      notes: "$$ss.notes",
                      guardNumber: "$$ss.supervisorNumber",
                      leavePolicyId: "$$ss.leavePolicyId",
                      siteManagementIds: "$$ss.siteManagementIds",
                    },
                  ],
                },
              },
            },
          ],
        },
      },
    },
    {
      $project: {
        __payrollGuardProfile: 0,
        __payrollSsProfile: 0,
      },
    },
  ];
}

// Backfill for people created before payroll settings were saved on create.
// Employee and supervisor create already store this row, so this scan is unused.
// const emptyPayrollBankDetails = {
//   accountNumber: "",
//   accountHolderName: "",
//   bankName: "",
//   swiftCode: "",
// };
//
// export async function ensureDefaultPayrollSettings(
//   companyId: string | { toString(): string },
//   userTypes: UserType[]
// ) {
//   if (!userTypes.length) return;
//
//   const companyObjectId = toObjectId(String(companyId));
//   const people = await User.find({
//     companyId: companyObjectId,
//     userType: { $in: userTypes },
//     isDeleted: 0,
//   })
//     .select("_id")
//     .lean();
//
//   if (people.length === 0) return;
//
//   const personIds = people.map((person) => person._id);
//   const existing = await PayrollSetting.find({
//     company: companyObjectId,
//     assigneeId: { $in: personIds },
//   })
//     .select("assigneeId")
//     .lean();
//
//   const coveredIds = new Set(existing.map((row) => String(row.assigneeId)));
//   const missing = people.filter((person) => !coveredIds.has(person._id.toString()));
//   if (missing.length === 0) return;
//
//   try {
//     await PayrollSetting.insertMany(
//       missing.map((person) => ({
//         assigneeId: person._id,
//         company: companyObjectId,
//         basicWage: 0,
//         grossWage: 0,
//         netWage: 0,
//         pfContribution: 0,
//         pfContributionType: 2,
//         bankDetails: emptyPayrollBankDetails,
//       })),
//       { ordered: false }
//     );
//   } catch (error: any) {
//     const writeErrors = Array.isArray(error?.writeErrors) ? error.writeErrors : [];
//     const onlyDuplicates =
//       error?.code === 11000 ||
//       (writeErrors.length > 0 && writeErrors.every((item: { code?: number }) => item.code === 11000));
//     if (!onlyDuplicates) throw error;
//   }
// }
