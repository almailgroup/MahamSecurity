import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { Document, UserDocumentType } from "../../models/documentModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType, NotificationType, SettingType, ChatStopReason } from "../../utils/enum";
import {
  handleGuardSiteChangeForChat,
  handleUserLifecycleStopForChat,
  handleUserReactivatedForChat,
} from "../../utils/helper/chatSiteChangeHelper";
import { io } from "../../server";
import { createAssignmentFromPolicy, hasPendingLeaves } from "../../services/guardLeavePolicyService";
import { assertGuardHasNoPendingRequests } from "../../services/guardDeleteValidationService";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import {
  getCompanyId,
  checkGuardActiveSchedules,
  checkPackageLimits,
  getCompanyAttendanceTimezone,
  getGuardScheduleEditMetadata,
  guardNumberExistsInCompany,
  checkGuardPendingRequests,
} from "../../utils/helper/userHelper";
import { generateUniqueNumber } from "../../utils/helper/commonHelper";
import {
  normalizeJoinDateToStoredInstant,
  companyLocalDateKey,
} from "../../utils/helper/attendanceDateHelper";
import mongoose, { Types } from "mongoose";
import moment from "moment-timezone";
import { deleteGuardPayload } from "../../utils/interface/guard";
import {
  createDailyAttendanceRecord,
  updateDailyAttendanceForGuardStatus,
} from "../../utils/helper/dailyAttendanceHelper";
import uploadHelper from "../../utils/helper/uploadHelper";
import { cancelAndDeactivateTasksForUser } from "../../utils/helper/taskHelper";
import { softDeleteGraceConfigsForOwner } from "../../services/graceConfigService";
import { Scheduling } from "../../models/schedulingModel";
import { GuardType } from "../../models/guardTypeModel";
import { UserPayload } from "../../utils/interface/user";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import countriesController from "../common/countriesController";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import { sendEmailAndPwdUser } from "../../email";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { Company } from "../../models/companyModel";
import { CompnaySetting } from "../../models/SettingModel";
import { normalizeWeekOffDays, areWeekOffDaysEqual } from "../../utils/helper/weekOffDaysHelper";
import faceRecognitionService from "../../services/faceRecognitionService";
import { acquireLock, releaseLock } from "../../utils/redisLock";
import { Mongoose } from "mongoose";
import { requiresCivilIdExpiryDate } from "../../utils/validations/common/commonValidator";
import AppStatic from "../../utils/common/AppStatic";
import { sendNotification } from "../notification/notificationController";
import { syncFuturePendingSkippedFlagsForGuard } from "../../utils/helper/taskSkipReasonHelper";

const CLEARED_SITE_FILTER_VALUES = new Set(["", "all", "null", "undefined", "none"]);

// Create gaurd
async function createGuard(req: Request, res: Response) {
  const { _id: addedByUserId } = req.user as UserPayload;
  const companyIdFromUser = await getCompanyId(req);
  const emailForLock = String(req.body?.email ?? "").trim().toLowerCase();
  const mobileForLock = String(req.body?.mobile ?? "").trim();
  const guardNumberForLock = String(req.body?.guardNumber ?? "").trim().toLowerCase();

  const emailLockKey = `lock:createGuard:${emailForLock}`;
  const mobileLockKey = `lock:createGuard:mobile:${mobileForLock}`;
  const guardNumberLockKey = `lock:createGuard:guardNumber:${companyIdFromUser}:${guardNumberForLock}`;

  const emailLock = await acquireLock(emailLockKey);
  if (!emailLock) {
    return await prepareErrorResponse(
      req,
      res,
      "error.request_in_progress",
      StatusCodes.CONFLICT
    );
  }

  const mobileLock = await acquireLock(mobileLockKey);
  if (!mobileLock) {
    await releaseLock(emailLock);
    return await prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  const guardNumberLock = guardNumberForLock ? await acquireLock(guardNumberLockKey) : null;
  if (guardNumberForLock && !guardNumberLock) {
    await releaseLock(emailLock);
    await releaseLock(mobileLock);
    return await prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {

    console.log("req.body :", req.body);
    const {
      name,
      email,
      mobile,
      password,
      guardNumber: guardNumberInput,
      // language,
      address,
      city,
      state,
      country,
      // street,
      // zipcode,
      countryId,
      stateId,
      cityId,
      // coordinates,
      gender,
      dateOfBirth,
      height,
      weight,
      guardType,
      joinDate,
      guardDocument,
      notes,
      profileImage,
      // New fields
      nationality,
      civilId,
      civilIdExpiryDate,
      passportNumber,
      passportExpiryDate,
      drivingLicence,
      drivingLicenceExpiryDate,
      qualification,
      experience,
      siteManagementId,
      leavePolicyId,
      weekOffDays,
      assetReturnEnabled,
      // Present address location IDs
      presentAddressCountryId,
      presentAddressStateId,
      presentAddressCityId,
      isPresentSameAsPermanent,
    } = req.body;

    const trimmedGuardNumber =
      guardNumberInput !== undefined && guardNumberInput !== null
        ? String(guardNumberInput).trim()
        : "";
    let guardNumber: string;
    if (!trimmedGuardNumber) {
      guardNumber = await generateUniqueNumber(companyIdFromUser as Types.ObjectId);
    } else {
      if (await guardNumberExistsInCompany(companyIdFromUser as any, trimmedGuardNumber)) {
        if (session.inTransaction()) await session.abortTransaction();
        return await prepareErrorResponse(
          req,
          res,
          "guard.Guard_number_already_exists",
          StatusCodes.BAD_REQUEST
        );
      }
      guardNumber = trimmedGuardNumber;
    }

    if (requiresCivilIdExpiryDate(civilId, civilIdExpiryDate)) {
      if (session.inTransaction()) await session.abortTransaction();
      return await prepareErrorResponse(
        req,
        res,
        "validation.civil_id_expiry_required",
        StatusCodes.BAD_REQUEST
      );
    }


    if (profileImage) {
      await faceRecognitionService.validateReferenceFaceImage(profileImage);
    }
    const hashedPassword = bcryptPassword(password);
    const trimmedName = name?.trim();
    const trimmedNote = notes?.trim();

    if (countryId) await countriesController.getCountryById(countryId);
    if (stateId) await countriesController.getStateById(countryId, stateId);
    if (cityId) await countriesController.getCityById(countryId, stateId, cityId);
    if (nationality) await countriesController.getCountryById(nationality);

    if (presentAddressCountryId) {
      await countriesController.getCountryById(presentAddressCountryId);
    }
    if (presentAddressStateId) {
      await countriesController.getStateById(
        presentAddressCountryId,
        presentAddressStateId
      );
    }
    if (presentAddressCityId) {
      await countriesController.getCityById(
        presentAddressCountryId,
        presentAddressStateId,
        presentAddressCityId
      );
    }

    // User creation payload
    const userPayload = {
      name: trimmedName,
      email,
      mobile,
      profileImage: profileImage || null,
      userType: UserType.GUARD,
      password: hashedPassword,
      companyId: companyIdFromUser,
      countryId,
      stateId: stateId || null,
      cityId: cityId || null,
      // location: { coordinates },
      address: {
        fullAddress: address,
        city,
        state,
        country,
        // street,
        // zipCode: zipcode,
      },
    };

    // Create user
    const [user] = await User.create([userPayload], { session });

    // Create documents if guardDocument array exists
    const documentIds =
      guardDocument?.length > 0
        ? await uploadHelper.createDocumentsWithSession(guardDocument, user._id, UserDocumentType.ADD_GURD, session)
        : [];

    const resolvedPresentAddress = resolvePresentAddress(req.body);

    let resolvedAssetReturnEnabled = false;
    const needsCompanyDefaults =
      assetReturnEnabled === undefined ||
      assetReturnEnabled === null ||
      assetReturnEnabled === "";

    const companySetting = needsCompanyDefaults
      ? await CompnaySetting.findOne({
          companyId: companyIdFromUser,
          type: SettingType.ADTTENDANCEDAY,
          isDeleted: 0,
        })
          .select("guardAssetReturnEnabled")
          .lean()
      : null;

    if (assetReturnEnabled !== undefined && assetReturnEnabled !== null && assetReturnEnabled !== "") {
      resolvedAssetReturnEnabled = Boolean(
        assetReturnEnabled === true ||
          assetReturnEnabled === "true" ||
          assetReturnEnabled === 1 ||
          assetReturnEnabled === "1"
      );
    } else {
      resolvedAssetReturnEnabled = Boolean(companySetting?.guardAssetReturnEnabled);
    }

    // Guard creation payload
    const guardPayload = {
      user: user._id,
      addedBy: addedByUserId,
      companyId: companyIdFromUser,
      gender,
      dateOfBirth,
      height,
      weight,
      // language,
      guardType,
      joinDate,
      notes: trimmedNote,
      guardNumber,
      // New fields
      nationality,
      civilId: civilId || undefined,
      civilIdExpiryDate: civilIdExpiryDate || undefined,
      passportNumber: passportNumber || undefined,
      passportExpiryDate: passportExpiryDate || undefined,
      drivingLicence: drivingLicence?.trim() || undefined,
      drivingLicenceExpiryDate: drivingLicenceExpiryDate || undefined,
      presentAddress: resolvedPresentAddress ?? undefined,
      presentAddressCountryId: presentAddressCountryId || null,
      presentAddressStateId: presentAddressStateId || null,
      presentAddressCityId: presentAddressCityId || null,
      isPresentSameAsPermanent: Boolean(isPresentSameAsPermanent),
      qualification: qualification?.trim() || undefined,
      experience: experience !== undefined && experience !== null && experience !== "" ? Number(experience) : undefined,
      siteManagementId: siteManagementId || null,
      leavePolicyId: leavePolicyId || null,
      weekOffDays: normalizeWeekOffDays(weekOffDays),
      assetReturnEnabled: resolvedAssetReturnEnabled,
    };

    const attendanceTz = await getCompanyAttendanceTimezone(companyIdFromUser.toString());
    const normalizedJoinDate = normalizeJoinDateToStoredInstant(joinDate, attendanceTz);
    await Guard.create([{ ...guardPayload, joinDate: normalizedJoinDate }], { session });

    if (leavePolicyId) {
      await createAssignmentFromPolicy(
        user._id.toString(),
        companyIdFromUser.toString(),
        String(leavePolicyId),
        session
      );
    }

    const payrollDefaults = {
      assigneeId: user._id,
      company: companyIdFromUser,
      basicWage: 0,
      grossWage: 0,
      netWage: 0,
      pfContribution: 0,
      pfContributionType: 2, // 1=percentage, 2=fixed
      bankDetails: {
        accountNumber: "",
        accountHolderName: "",
        bankName: "",
        swiftCode: "",
      },
    };

    await PayrollSetting.create([payrollDefaults], { session });

    const joinDayYmd =
      typeof joinDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(joinDate.trim())
        ? joinDate.trim()
        : companyLocalDateKey(normalizedJoinDate, attendanceTz);
    const todayCompanyYmd = companyLocalDateKey(new Date(), attendanceTz);
    if (joinDayYmd >= todayCompanyYmd) {
      const joinDayReferenceInstant = moment
        .tz(`${joinDayYmd} 12:00:00`, "YYYY-MM-DD HH:mm:ss", attendanceTz)
        .toDate();
      await createDailyAttendanceRecord(
        user._id.toString(),
        companyIdFromUser.toString(),
        joinDayReferenceInstant,
        session
      );
    }

    await session.commitTransaction();
    const findCmp: any = await Company.findOne({
      company: companyIdFromUser,
      isDeleted: 0,
    }).populate({ path: "company", select: "email" });
    await sendEmailAndPwdUser(
      email,
      password,
      name,
      findCmp?.companyName,
      findCmp?.company?.email,
      UserType.GUARD
    );
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_created");
  } catch (error: any) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    session.endSession();
    if (emailLock) await releaseLock(emailLock);
    if (mobileLock) await releaseLock(mobileLock);
    if (guardNumberLock) await releaseLock(guardNumberLock);
  }
}

// Company wise Get all guard
async function getAllGuards(req: Request, res: Response) {
  try {
    const { _id: userId, userType } = req.user as UserPayload;
    const companyqueryId = (req.query.companyId as string)?.trim();
    let companyId = await getCompanyId(req);
    if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
      companyId = new mongoose.Types.ObjectId(companyqueryId);
    }
    const today = moment().format("YYYY-MM-DD");

    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const isActive = req.query.isActive as string;
    const guardTypeIdParam = (req.query.guardTypeId as string)?.trim();
    const isExpire = req.query.isExpire == "1";
    let guardTypeFilter: Types.ObjectId | null = null;
    if (guardTypeIdParam && Types.ObjectId.isValid(guardTypeIdParam)) {
      const gt = await GuardType.findOne({
        _id: new Types.ObjectId(guardTypeIdParam),
        company: companyId,
        isDeleted: 0,
      })
        .select("_id")
        .lean();
      if (gt) {
        guardTypeFilter = new Types.ObjectId(guardTypeIdParam);
      }
    }

    const siteIdParam = (req.query.siteId as string)?.trim();
    const normalizedSiteIdParam = siteIdParam?.toLowerCase() ?? "";
    let siteFilterObjectId: Types.ObjectId | null = null;
    if (
      siteIdParam &&
      !CLEARED_SITE_FILTER_VALUES.has(normalizedSiteIdParam) &&
      Types.ObjectId.isValid(siteIdParam) &&
      userType !== UserType.SITE_MANAGEMENT &&
      userType !== UserType.SITE_SUPERVISOR
    ) {
      const siteUser = await User.findOne({
        _id: new Types.ObjectId(siteIdParam),
        userType: UserType.SITE_MANAGEMENT,
        companyId,
        isDeleted: 0,
      })
        .select("_id")
        .lean();
      if (siteUser) {
        siteFilterObjectId = new Types.ObjectId(siteIdParam);
      }
    }

    const matchStage: any = {
      userType: UserType.GUARD,
      companyId: companyId,
      isDeleted: 0,
    };

    if (isActive === "1" || isActive === "2") {
      matchStage.isActive = +isActive;
    }

    if (userType === UserType.SITE_MANAGEMENT || userType === UserType.SITE_SUPERVISOR) {
      let siteScopeIds: Types.ObjectId[] = [];
      if (userType === UserType.SITE_MANAGEMENT) {
        siteScopeIds = [new Types.ObjectId(String(userId))];
      } else {
        siteScopeIds = await getSiteSupervisorAssignedSiteIds(userId, companyId);
        if (
          siteIdParam &&
          Types.ObjectId.isValid(siteIdParam) &&
          siteScopeIds.some((id) => String(id) === siteIdParam)
        ) {
          siteScopeIds = [new Types.ObjectId(siteIdParam)];
        }
      }

      // Include primary site assignment AND employees scheduled to these sites
      // (scheduling only writes Guard.siteManagementId when the schedule starts "today").
      const [assignedGuards, siteSchedules] = siteScopeIds.length
        ? await Promise.all([
            Guard.find({ siteManagementId: { $in: siteScopeIds } }).select("user").lean(),
            Scheduling.find({
              siteManagementId: { $in: siteScopeIds },
              isDeleted: 0,
            })
              .select("assigneeId")
              .lean(),
          ])
        : [[], []];

      const guardUserIds = [
        ...new Set(
          [
            ...assignedGuards.map((guard) => guard.user).filter(Boolean),
            ...siteSchedules.map((schedule) => schedule.assigneeId).filter(Boolean),
          ].map((id) => String(id))
        ),
      ].map((id) => new mongoose.Types.ObjectId(id));

      matchStage._id = { $in: guardUserIds };
    } else if (siteFilterObjectId) {
      // Include primary site assignment AND employees scheduled to this site
      // (new employees may have Guard.siteManagementId before any schedule exists).
      const [assignedGuards, siteSchedules] = await Promise.all([
        Guard.find({ siteManagementId: siteFilterObjectId }).select("user").lean(),
        Scheduling.find({ siteManagementId: siteFilterObjectId }).select("assigneeId").lean(),
      ]);

      const guardIds = [
        ...new Set(
          [
            ...assignedGuards.map((guard) => guard.user).filter(Boolean),
            ...siteSchedules.map((schedule) => schedule.assigneeId).filter(Boolean),
          ].map((id) => String(id))
        ),
      ].map((id) => new mongoose.Types.ObjectId(id));

      matchStage._id = { $in: guardIds };
    }

    const regex = search ? { $regex: search, $options: "i" } : null;
    const pipeline: any = [
      { $match: matchStage },

      // Lookup from guards collection
      {
        $lookup: {
          from: "guards",
          localField: "_id",
          foreignField: "user",
          as: "guard",
        },
      },
      {
        $unwind: {
          path: "$guard",
          preserveNullAndEmptyArrays: true,
        },
      },
      ...(isExpire
        ? [
          {
            $match: {
              $or: [
                {
                  "guard.civilIdExpiryDate": {
                    $ne: null,
                    $lte: moment().endOf("day").toDate(),
                  },
                },
                {
                  "guard.passportExpiryDate": {
                    $ne: null,
                    $lte: moment().endOf("day").toDate(),
                  },
                },
                {
                  "guard.drivingLicenceExpiryDate": {
                    $ne: null,
                    $lte: moment().endOf("day").toDate(),
                  },
                },
              ],
            },
          },
        ]
        : []),
      // ...(siteFilterObjectId ? [{ $match: { "guard.siteManagementId": siteFilterObjectId } }] : []),
      ...(guardTypeFilter ? [{ $match: { "guard.guardType": guardTypeFilter } }] : []),
      // Lookup guard type (based on guard.guardType)
      {
        $lookup: {
          from: "guardtypes",
          localField: "guard.guardType",
          foreignField: "_id",
          as: "guardType",
        },
      },
      { $unwind: { path: "$guardType", preserveNullAndEmptyArrays: true } },
      {
        $lookup: {
          from: "users",
          localField: "guard.siteManagementId",
          foreignField: "_id",
          as: "assignedSite",
          pipeline: [{ $project: { _id: 1, name: 1 } }],
        },
      },
      { $unwind: { path: "$assignedSite", preserveNullAndEmptyArrays: true } },
      // Add search on guardType.title and assigned site name after lookup/unwind
      ...(search
        ? [
          {
            $match: {
              $or: [
                { name: regex },
                { email: regex },
                { mobile: regex },
                { "address.fullAddress": regex },
                { "address.city": regex },
                { "address.state": regex },
                { "address.country": regex },
                // { "address.street": regex },
                { "guardType.title": regex },
                { "guard.guardNumber": regex },
                { "assignedSite.name": regex },
              ],
            },
          },
        ]
        : []),

      // Lookup documents associated with the user
      // {
      //   $lookup: {
      //     from: "documents",
      //     localField: "_id",
      //     foreignField: "user",
      //     as: "guardDocuments",
      //     pipeline: [
      //       {
      //         $match: {
      //           type: UserDocumentType.ADD_GURD,
      //           isDeleted: 0,
      //         },
      //       },
      //     ],
      //   },
      // },
      // {
      //   $lookup: {
      //     from: "weekoffplans",
      //     localField: "guard._id",
      //     foreignField: "guard",
      //     as: "weekoffPlans",
      //   },
      // },

      // Pagination and formatting
      {
        $facet: {
          data: [
            { $sort: { createdAt: -1 } },
            ...(page && limit ? [{ $skip: skip }, { $limit: limit }] : []),
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                address: 1,
                countryId: 1,
                stateId: 1,
                cityId: 1,
                isActive: 1,
                createdAt: 1,
                // Guard-specific
                guard: {
                  gender: "$guard.gender",
                  dateOfBirth: "$guard.dateOfBirth",
                  height: "$guard.height",
                  weight: "$guard.weight",
                  joinDate: "$guard.joinDate",
                  notes: "$guard.notes",
                  addedBy: "$guard.addedBy",
                  guardNumber: "$guard.guardNumber",
                  siteManagementId: "$guard.siteManagementId",
                  weekOffDays: "$guard.weekOffDays",
                  presentAddress: "$guard.presentAddress",
                  presentAddressCountryId: "$guard.presentAddressCountryId",
                  presentAddressStateId: "$guard.presentAddressStateId",
                  presentAddressCityId: "$guard.presentAddressCityId",
                  passportExpiryDate: "$guard.passportExpiryDate",
                  drivingLicenceExpiryDate: "$guard.drivingLicenceExpiryDate",
                  civilIdExpiryDate: "$guard.civilIdExpiryDate",
                },
                // true if any document is expired (on or before end of today)
                isDocumentExpired: {
                  $cond: {
                    if: {
                      $or: [
                        { $and: [{ $gt: ["$guard.civilIdExpiryDate", null] }, { $lte: ["$guard.civilIdExpiryDate", moment().endOf("day").toDate()] }] },
                        { $and: [{ $gt: ["$guard.passportExpiryDate", null] }, { $lte: ["$guard.passportExpiryDate", moment().endOf("day").toDate()] }] },
                        { $and: [{ $gt: ["$guard.drivingLicenceExpiryDate", null] }, { $lte: ["$guard.drivingLicenceExpiryDate", moment().endOf("day").toDate()] }] },
                      ],
                    },
                    then: true,
                    else: false,
                  },
                },
                guardType: {
                  _id: "$guardType._id",
                  title: "$guardType.title",
                },
                siteDetails: {
                  _id: "$assignedSite._id",
                  name: "$assignedSite.name",
                },
                // guardDocuments: {
                //   $filter: {
                //     input: "$guardDocuments",
                //     as: "doc",
                //     cond: { $eq: ["$$doc.isDeleted", 0] },
                //   },
                // },
                // weekoffPlans: 1,
              },
            },
          ],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await User.aggregate(pipeline);
    const guards = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return await preparePaginationResponse(StatusCodes.OK, req, res, guards, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Get guard by ID
async function getGuardById(req: Request, res: Response) {
  try {
    const { userType } = req.user as UserPayload;
    const companyIdFromUser = await getCompanyId(req);
    const guardId = req.query.guardId as string;

    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
      return throwError("guard.Invalid_guard_id", StatusCodes.BAD_REQUEST);
    }

    const matchStage: any = {
      _id: new mongoose.Types.ObjectId(guardId),
      userType: UserType.GUARD,
      // isDeleted: 0,
    };

    if (
      [UserType.COMPANY, UserType.COMPANY_ROLE, UserType.SITE_MANAGEMENT, UserType.SITE_SUPERVISOR].includes(
        userType
      )
    ) {
      matchStage.companyId = companyIdFromUser;
    }

    const pipeline = [
      // Match the guard user
      {
        $match: matchStage,
      },

      // Lookup from guards collection
      {
        $lookup: {
          from: "guards",
          localField: "_id",
          foreignField: "user",
          as: "guard",
        },
      },
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },

      // Lookup guard type
      {
        $lookup: {
          from: "guardtypes",
          localField: "guard.guardType",
          foreignField: "_id",
          as: "guardType",
        },
      },
      { $unwind: { path: "$guardType", preserveNullAndEmptyArrays: true } },

      // Lookup documents
      {
        $lookup: {
          from: "documents",
          localField: "_id",
          foreignField: "user",
          as: "guardDocuments",
          pipeline: [
            {
              $match: {
                type: UserDocumentType.ADD_GURD,
                isDeleted: 0,
              },
            },
          ],
        },
      },

      // Lookup for country
      {
        $lookup: {
          from: "countries",
          localField: "countryId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                code: 1,
                phoneCode: 1,
              },
            },
          ],
          as: "country",
        },
      },
      { $unwind: { path: "$country", preserveNullAndEmptyArrays: true } },

      // Lookup for state
      {
        $lookup: {
          from: "states",
          localField: "stateId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                countryId: 1,
              },
            },
          ],
          as: "state",
        },
      },
      { $unwind: { path: "$state", preserveNullAndEmptyArrays: true } },

      // Lookup for city
      {
        $lookup: {
          from: "cities",
          localField: "cityId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                stateCode: 1,
                countryCode: 1,
                latitude: 1,
                longitude: 1,
              },
            },
          ],
          as: "city",
        },
      },
      { $unwind: { path: "$city", preserveNullAndEmptyArrays: true } },

      // Lookup present address country
      {
        $lookup: {
          from: "countries",
          localField: "guard.presentAddressCountryId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                code: 1,
                phoneCode: 1,
              },
            },
          ],
          as: "presentAddressCountry",
        },
      },
      { $unwind: { path: "$presentAddressCountry", preserveNullAndEmptyArrays: true } },

      // Lookup present address state
      {
        $lookup: {
          from: "states",
          localField: "guard.presentAddressStateId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                countryId: 1,
              },
            },
          ],
          as: "presentAddressState",
        },
      },
      { $unwind: { path: "$presentAddressState", preserveNullAndEmptyArrays: true } },

      // Lookup present address city
      {
        $lookup: {
          from: "cities",
          localField: "guard.presentAddressCityId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                stateCode: 1,
                countryCode: 1,
                latitude: 1,
                longitude: 1,
              },
            },
          ],
          as: "presentAddressCity",
        },
      },
      { $unwind: { path: "$presentAddressCity", preserveNullAndEmptyArrays: true } },

      // Lookup nationality country
      {
        $lookup: {
          from: "countries",
          localField: "guard.nationality",
          foreignField: "_id",
          as: "nationalityCountry",
        },
      },
      { $unwind: { path: "$nationalityCountry", preserveNullAndEmptyArrays: true } },

      // Lookup siteId details
      {
        $lookup: {
          from: "users",
          localField: "guard.siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
              },
            },
          ],
          as: "siteDetails",
        },
      },
      { $unwind: { path: "$siteDetails", preserveNullAndEmptyArrays: true } },

      {
        $lookup: {
          from: AppStatic.modelConstants.CompanyLeavePolicyModel,
          localField: "guard.leavePolicyId",
          foreignField: "_id",
          as: "leavePolicyDetails",
        },
      },
      { $unwind: { path: "$leavePolicyDetails", preserveNullAndEmptyArrays: true } },

      // Present address location IDs are stored directly on the guard document

      // Project final fields
      {
        $project: {
          _id: 1,
          name: 1,
          email: 1,
          mobile: 1,
          profileImage: 1,
          address: 1,
          isActive: 1,
          createdAt: 1,
          updatedAt: 1,
          countryId: 1,
          stateId: 1,
          cityId: 1,
          location: 1,
          country: 1,
          state: 1,
          city: 1,
          permanentAddressLocation: {
            country: "$country.name",
            state: "$state.name",
            city: "$city.name",
          },
          presentAddressCountry: 1,
          presentAddressState: 1,
          presentAddressCity: 1,
          presentAddressLocation: {
            country: "$presentAddressCountry.name",
            state: "$presentAddressState.name",
            city: "$presentAddressCity.name",
          },
          isDeleted: 1,
          deletedAt: 1,
          // Guard-specific fields
          nationality: "$guard.nationality",
          nationalityCountry: 1,
          nationalityDisplay: {
            $ifNull: ["$nationalityCountry.nationality", "$nationalityCountry.name"]
          },
          guard: {
            gender: "$guard.gender",
            dateOfBirth: "$guard.dateOfBirth",
            height: "$guard.height",
            weight: "$guard.weight",
            joinDate: "$guard.joinDate",
            notes: "$guard.notes",
            language: "$guard.language",
            addedBy: "$guard.addedBy",
            guardNumber: "$guard.guardNumber",
            nationality: "$guard.nationality",
            nationalityDisplay: {
              $ifNull: ["$nationalityCountry.nationality", "$nationalityCountry.name"]
            },
            civilId: "$guard.civilId",
            civilIdExpiryDate: "$guard.civilIdExpiryDate",
            passportNumber: "$guard.passportNumber",
            passportExpiryDate: "$guard.passportExpiryDate",
            drivingLicence: "$guard.drivingLicence",
            drivingLicenceExpiryDate: "$guard.drivingLicenceExpiryDate",
            presentAddress: "$guard.presentAddress",
            isPresentSameAsPermanent: "$guard.isPresentSameAsPermanent",
            qualification: "$guard.qualification",
            experience: "$guard.experience",
            siteManagementId: "$guard.siteManagementId",
            leavePolicyId: "$guard.leavePolicyId",
            weekOffDays: "$guard.weekOffDays",
            assetReturnEnabled: "$guard.assetReturnEnabled",
          },
          guardType: {
            _id: "$guardType._id",
            title: "$guardType.title",
          },
          guardDocuments: 1,
          siteDetails: 1,
          leavePolicyDetails: {
            _id: "$leavePolicyDetails._id",
            policyName: "$leavePolicyDetails.policyName",
          },
          // Present address location IDs stored on guard document
          presentAddressCountryId: "$guard.presentAddressCountryId",
          presentAddressStateId: "$guard.presentAddressStateId",
          presentAddressCityId: "$guard.presentAddressCityId",
        },
      },
    ];

    const [guard] = await User.aggregate(pipeline);

    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    const attendanceTz = await getCompanyAttendanceTimezone(companyIdFromUser.toString());
    const scheduleEditMetadata = await getGuardScheduleEditMetadata(guardId, attendanceTz);

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_fetched", {
      ...guard,
      ...scheduleEditMetadata,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// // Update Gaurd
async function updateGuard(req: Request, res: Response) {
  console.log("update.req.body :", req.body);
  const companyIdFromUser = await getCompanyId(req);
  const emailForLock = String(req.body?.email ?? "").trim().toLowerCase();
  const mobileForLock = String(req.body?.mobile ?? "").trim();
  const guardNumberForLock = String(req.body?.guardNumber ?? "").trim().toLowerCase();

  const emailLockKey = `lock:updateGuard:email:${emailForLock}`;
  const mobileLockKey = `lock:updateGuard:mobile:${mobileForLock}`;
  const guardNumberLockKey = `lock:updateGuard:guardNumber:${companyIdFromUser}:${guardNumberForLock}`;

  const emailLock = emailForLock ? await acquireLock(emailLockKey) : null;
  if (emailForLock && !emailLock) {
    return await prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  const mobileLock = mobileForLock ? await acquireLock(mobileLockKey) : null;
  if (mobileForLock && !mobileLock) {
    if (emailLock) await releaseLock(emailLock);
    return await prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  const guardNumberLock = guardNumberForLock ? await acquireLock(guardNumberLockKey) : null;
  if (guardNumberForLock && !guardNumberLock) {
    if (emailLock) await releaseLock(emailLock);
    if (mobileLock) await releaseLock(mobileLock);
    return await prepareErrorResponse(req, res, "error.request_in_progress", StatusCodes.CONFLICT);
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const {
      guardId,
      name,
      email,
      mobile,
      countryId,
      stateId,
      cityId,
      gender,
      dateOfBirth,
      height,
      weight,
      guardType,
      guardNumber,
      guardDocument,
      removeDocument,
      notes,
      profileImage,
      nationality,
      civilId,
      civilIdExpiryDate,
      passportNumber,
      passportExpiryDate,
      drivingLicence,
      drivingLicenceExpiryDate,
      qualification,
      experience,
      siteManagementId,
      leavePolicyId,
      weekOffDays,
      assetReturnEnabled,
      presentAddressCountryId,
      presentAddressStateId,
      presentAddressCityId,
      isPresentSameAsPermanent,
    } = req.body;

    if (requiresCivilIdExpiryDate(civilId, civilIdExpiryDate)) {
      if (session.inTransaction()) await session.abortTransaction(); // ← ADDED
      return await prepareErrorResponse(
        req,
        res,
        "validation.civil_id_expiry_required",
        StatusCodes.BAD_REQUEST
      );
    }

    const trimmedName = name?.trim();
    const trimmedNote = notes?.trim();

    const guard = await User.findOne({
      _id: guardId,
      companyId: companyIdFromUser,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      if (session.inTransaction()) await session.abortTransaction(); // ← ADDED
      return await prepareErrorResponse(req, res, "guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    if (profileImage && profileImage !== guard.profileImage) {
      await faceRecognitionService.validateReferenceFaceImage(profileImage);
    }

    const originalEmail = guard.email;
    const originalMobile = guard.mobile;

    const resolvedEmail =
      typeof email === "string" && email.trim() ? email.trim() : null;
    const resolvedMobile =
      typeof mobile === "string" && mobile.trim().replace(/^\+\d+\s*/, "").replace(/\D/g, "").length > 0
        ? mobile.trim()
        : null;

    const newDocs =
      guardDocument?.length > 0
        ? await uploadHelper.createDocumentsWithSession(guardDocument, guardId, UserDocumentType.ADD_GURD, session)
        : [];

    if (removeDocument && Array.isArray(removeDocument) && removeDocument.length > 0) {
      await uploadHelper.removeDocumentsWithSession(removeDocument, guardId, UserDocumentType.ADD_GURD, session);
    }

    const addressFields = extractAddressFields(req.body);
    const mergedAddress = Object.keys(addressFields).length
      ? { address: { ...(guard.address || {}), ...addressFields } }
      : {};

    if (countryId) await countriesController.getCountryById(countryId);
    if (stateId) await countriesController.getStateById(countryId || guard.countryId, stateId);
    if (cityId)
      await countriesController.getCityById(
        countryId || guard.countryId,
        stateId || guard.stateId,
        cityId
      );
    if (nationality) await countriesController.getCountryById(nationality);
    if (presentAddressCountryId) await countriesController.getCountryById(presentAddressCountryId);
    if (presentAddressStateId) await countriesController.getStateById(presentAddressCountryId, presentAddressStateId);
    if (presentAddressCityId) await countriesController.getCityById(presentAddressCountryId, presentAddressStateId, presentAddressCityId);

    const userUpdateData = Object.fromEntries(
      Object.entries({
        name: trimmedName,
        ...mergedAddress,
        countryId,
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    );
    userUpdateData.email = resolvedEmail;
    userUpdateData.mobile = resolvedMobile;
    userUpdateData.stateId = stateId || null;
    userUpdateData.cityId = cityId || null;

    if (profileImage === null || profileImage === "") {
      userUpdateData.profileImage = null;
    } else if (profileImage !== undefined) {
      userUpdateData.profileImage = profileImage;
    }

    const resolvedPresentAddress = resolvePresentAddress(req.body);

    const guardUpdateData = Object.fromEntries(
      Object.entries({
        gender,
        dateOfBirth,
        height,
        weight,
        guardType,
        notes: trimmedNote,
        nationality,
        qualification: qualification?.trim(),
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    ) as Record<string, unknown>;

    const resolveOptionalTrimmedString = (value: unknown): string | null => {
      if (typeof value !== "string") return null;
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    const resolveOptionalDate = (value: unknown): Date | null => {
      if (value === undefined || value === null || value === "") return null;
      const parsed = value instanceof Date ? value : new Date(String(value));
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    };

    if (civilId !== undefined) {
      guardUpdateData.civilId = resolveOptionalTrimmedString(civilId);
      guardUpdateData.civilIdExpiryDate = guardUpdateData.civilId
        ? resolveOptionalDate(civilIdExpiryDate)
        : null;
    }

    if (passportNumber !== undefined) {
      guardUpdateData.passportNumber = resolveOptionalTrimmedString(passportNumber);
      guardUpdateData.passportExpiryDate = guardUpdateData.passportNumber
        ? resolveOptionalDate(passportExpiryDate)
        : null;
    }

    if (drivingLicence !== undefined) {
      guardUpdateData.drivingLicence = resolveOptionalTrimmedString(drivingLicence);
      guardUpdateData.drivingLicenceExpiryDate = guardUpdateData.drivingLicence
        ? resolveOptionalDate(drivingLicenceExpiryDate)
        : null;
    }

    if (resolvedPresentAddress !== undefined) guardUpdateData.presentAddress = resolvedPresentAddress;
    if (presentAddressCountryId !== undefined) guardUpdateData.presentAddressCountryId = presentAddressCountryId || null;
    if (presentAddressStateId !== undefined) guardUpdateData.presentAddressStateId = presentAddressStateId || null;
    if (presentAddressCityId !== undefined) guardUpdateData.presentAddressCityId = presentAddressCityId || null;
    if (isPresentSameAsPermanent !== undefined) guardUpdateData.isPresentSameAsPermanent = Boolean(isPresentSameAsPermanent);
    if (experience !== undefined && experience !== null && experience !== "") guardUpdateData.experience = Number(experience);
    if (siteManagementId !== undefined) guardUpdateData.siteManagementId = siteManagementId || null;

    const existingGuardProfile = await Guard.findOne({ user: guardId }).session(session).lean();
    if (leavePolicyId !== undefined) {
      const currentPolicyId = existingGuardProfile?.leavePolicyId
        ? String(existingGuardProfile.leavePolicyId)
        : null;
      const nextPolicyId = leavePolicyId ? String(leavePolicyId) : null;

      if (nextPolicyId !== currentPolicyId) {
        if (currentPolicyId && nextPolicyId) {
          if (session.inTransaction()) await session.abortTransaction();
          return await prepareErrorResponse(
            req,
            res,
            "guard.leave_policy_use_confirm_endpoint",
            StatusCodes.CONFLICT
          );
        }

        if (!currentPolicyId && nextPolicyId) {
          if (await hasPendingLeaves(guardId)) {
            if (session.inTransaction()) await session.abortTransaction();
            return await prepareErrorResponse(
              req,
              res,
              "guard.leave_policy_change_blocked_pending",
              StatusCodes.CONFLICT
            );
          }
          await createAssignmentFromPolicy(
            guardId.toString(),
            companyIdFromUser.toString(),
            nextPolicyId,
            session
          );
        } else if (currentPolicyId && !nextPolicyId) {
          guardUpdateData.leavePolicyId = null;
          guardUpdateData.activeLeaveAssignmentId = null;
        }
      }
    }

    if (guardNumber !== undefined && guardNumber !== null && String(guardNumber).trim() !== "") {
      const trimmedGuardNumber = String(guardNumber).trim();
      if (await guardNumberExistsInCompany(companyIdFromUser as Types.ObjectId, trimmedGuardNumber, guardId)) {
        if (session.inTransaction()) await session.abortTransaction(); // ← ADDED
        return await prepareErrorResponse(req, res, "guard.Guard_number_already_exists", StatusCodes.BAD_REQUEST);
      }
      guardUpdateData.guardNumber = trimmedGuardNumber;
    }

    const attendanceTz = await getCompanyAttendanceTimezone(companyIdFromUser.toString());

    if (weekOffDays !== undefined) {
      const normalizedWeekOffDays = normalizeWeekOffDays(weekOffDays);
      const currentWeekOffDays = normalizeWeekOffDays(existingGuardProfile?.weekOffDays);

      if (!areWeekOffDaysEqual(normalizedWeekOffDays, currentWeekOffDays)) {
        if (await hasPendingLeaves(guardId)) {
          if (session.inTransaction()) await session.abortTransaction();
          return await prepareErrorResponse(
            req,
            res,
            "guard.weekoff_change_blocked_pending",
            StatusCodes.CONFLICT
          );
        }
      }

      guardUpdateData.weekOffDays = normalizedWeekOffDays;
    }

    if (assetReturnEnabled !== undefined && assetReturnEnabled !== null && assetReturnEnabled !== "") {
      guardUpdateData.assetReturnEnabled = Boolean(
        assetReturnEnabled === true ||
          assetReturnEnabled === "true" ||
          assetReturnEnabled === 1 ||
          assetReturnEnabled === "1"
      );
    }

    await User.findByIdAndUpdate(guardId, { $set: userUpdateData }, { session });
    await Guard.findOneAndUpdate({ user: guardId }, { $set: guardUpdateData }, { upsert: true, session });

    const weekOffChanged =
      weekOffDays !== undefined &&
      !areWeekOffDaysEqual(
        normalizeWeekOffDays(weekOffDays),
        normalizeWeekOffDays(existingGuardProfile?.weekOffDays)
      );

    const existingPayroll = await PayrollSetting.findOne({
      assigneeId: guardId,
      company: companyIdFromUser,
    }).session(session);

    if (!existingPayroll) {
      await PayrollSetting.create(
        [
          {
            assigneeId: guardId,
            company: companyIdFromUser,
            basicWage: 0,
            grossWage: 0,
            netWage: 0,
            pfContribution: 0,
            pfContributionType: 2,
            bankDetails: {
              accountNumber: "",
              accountHolderName: "",
              bankName: "",
              swiftCode: "",
            },
          },
        ],
        { session }
      );
    }

    await session.commitTransaction();

    if (weekOffChanged) {
      await syncFuturePendingSkippedFlagsForGuard({
        guardUserId: String(guardId),
        companyUserId: String(companyIdFromUser),
        timezone: attendanceTz,
      });
    }

    if (siteManagementId !== undefined) {
      const previousSiteId = existingGuardProfile?.siteManagementId
        ? String(existingGuardProfile.siteManagementId)
        : null;
      const newSiteId = siteManagementId ? String(siteManagementId) : null;
      if (previousSiteId !== newSiteId) {
        await handleGuardSiteChangeForChat({
          guardUserId: String(guardId),
          previousSiteId,
          newSiteId,
          io,
        });
      }
    }

    const mobileChanged = resolvedMobile !== (originalMobile || null);
    const emailChanged = resolvedEmail !== (originalEmail || null);

    if (mobileChanged || emailChanged) {
      await invalidateAllUserTokens(guardId);
      await emitForceLogout(guardId, "Your credentials were updated. Please log in again.");
    }
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_updated");
  } catch (error: any) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  } finally {
    session.endSession();
    if (emailLock) await releaseLock(emailLock);
    if (mobileLock) await releaseLock(mobileLock);
    if (guardNumberLock) await releaseLock(guardNumberLock);
  }
}

// Delete guard
async function deleteGuard(req: Request, res: Response) {
  try {
    const { guardId } = <deleteGuardPayload>req.query;
    const companyIdFromUser = await getCompanyId(req);

    // Validate ObjectId
    if (!mongoose.Types.ObjectId.isValid(guardId)) {
      return res.status(400).json({ message: req.t("guard.Invalid_guard_id") });
    }

    const guard = await User.findOne({
      _id: guardId,
      companyId: companyIdFromUser,
      userType: UserType.GUARD,
      // isActive: 1,
    });
    if (!guard) return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    if (guard.isDeleted === 1) {
      return throwError("guard.Guard_already_deleted", StatusCodes.BAD_REQUEST);
    }

    // Check if guard has active schedules
    const existingSchedule = await checkGuardActiveSchedules(guardId);
    if (existingSchedule) {
      return throwError("guard.Cannot_delete_guard_with_active_schedules", StatusCodes.BAD_REQUEST);
    }

    await assertGuardHasNoPendingRequests(guardId, companyIdFromUser);

    await softDeleteGraceConfigsForOwner({
      companyId: companyIdFromUser,
      guardId: guard._id,
      updatedBy: req.user?._id,
    });

    guard.isDeleted = 1;

    await handleUserLifecycleStopForChat({
      userId: String(guardId),
      stopReason: ChatStopReason.USER_DELETED,
      io,
    });
    // Invalidate tokens and emit logout
    await emitForceLogout(guardId, "Your account has been deactivated");
    await invalidateAllUserTokens(guardId);
    // Close pending support tickets and complaints for this guard
    await checkGuardPendingRequests(guardId);
    await guard.save();

    return prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_deleted");
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Active/Deactive guard
async function updateGaurdStatus(req: Request, res: Response) {
  try {
    const guardId = req.query.guardId as string;
    if (!guardId || !Types.ObjectId.isValid(guardId)) {
      return throwError("guard.GuardId_invalid", StatusCodes.BAD_REQUEST);
    }
    const companyIdFromUser = await getCompanyId(req);

    const guard = await User.findOne({
      _id: guardId,
      companyId: companyIdFromUser,
      userType: UserType.GUARD,
      isDeleted: 0,
    });
    if (!guard) return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);

    // Toggle active status
    const newStatus = guard.isActive === 1 ? 2 : 1;

    // If activating, check package limit
    if (newStatus === 1) await checkPackageLimits(companyIdFromUser.toString(), UserType.GUARD);

    // If deactivating, check for active schedules and pending requests
    if (newStatus === 2) {
      const existingSchedule = await checkGuardActiveSchedules(guardId);
      if (existingSchedule) {
        return throwError(
          "guard.Cannot_deactivate_guard_with_active_schedules",
          StatusCodes.BAD_REQUEST
        );
      }

      await assertGuardHasNoPendingRequests(guardId, companyIdFromUser, "deactivate");

      await handleUserLifecycleStopForChat({
        userId: String(guardId),
        stopReason: ChatStopReason.USER_DEACTIVATED,
        io,
      });
      // Invalidate tokens and emit logout
      await emitForceLogout(guardId, "Your account has been deactivated");
      await invalidateAllUserTokens(guardId);
      // Reject pending profile update requests
      await checkGuardPendingRequests(guardId);
    }

    // Update status
    guard.isActive = newStatus;
    await guard.save();

    if (newStatus === 1) {
      await handleUserReactivatedForChat({ userId: String(guardId), io });
    }

    // Update daily attendance records for the guard
    await updateDailyAttendanceForGuardStatus(
      guardId,
      newStatus === 1 // isActive = true if newStatus is 1
    );

    const message =
      newStatus === 1 ? "guard.Activated_successfully" : "guard.Deactivated_successfully";

    return await prepareSuccessResponse(StatusCodes.OK, req, res, message);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error.message || "error.internal_server_error",
      error.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

type GuardPresentAddressPayload = {
  fullAddress?: string;
  country?: string;
  state?: string;
  city?: string;
  // street?: string;
  // zipCode?: string;
};

function normalizePresentAddressFields(
  addr: Record<string, unknown>
): GuardPresentAddressPayload {
  const fields: GuardPresentAddressPayload = {};

  const assignString = (key: keyof GuardPresentAddressPayload, value: unknown) => {
    if (value === undefined || value === null) return;
    const trimmed = String(value).trim();
    if (trimmed) fields[key] = trimmed;
  };

  assignString("fullAddress", addr.fullAddress);
  assignString("country", addr.country);
  assignString("state", addr.state);
  assignString("city", addr.city);
  // assignString("street", addr.street);
  // assignString("zipCode", addr.zipCode ?? addr.zipcode);

  return fields;
}

export function resolvePresentAddress(
  body: Record<string, unknown>
): GuardPresentAddressPayload | null | undefined {

  if (body.presentAddress === undefined) return undefined;

  const nested = body.presentAddress;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const normalized = normalizePresentAddressFields(nested as Record<string, unknown>);
    return Object.keys(normalized).length > 0 ? normalized : null;
  }

  if (typeof nested === "string") {
    const trimmed = nested.trim();
    return trimmed ? { fullAddress: trimmed } : null;
  }

  // presentAddress was sent but as null/number/boolean/array — treat as a clear
  return null;
}

export function extractAddressFields(body: any) {
  const { address, city, state, country /* , street, zipcode */ } = body;

  const fields: any = {};
  if (address !== undefined) fields.fullAddress = address;
  if (city !== undefined) fields.city = city;
  if (state !== undefined) fields.state = state;
  if (country !== undefined) fields.country = country;
  // if (street !== undefined) fields.street = street;
  // if (zipcode !== undefined) fields.zipCode = zipcode;

  return fields;
}

async function sendManualNotification(req: Request, res: Response) {
  try {
    const { guardId } = req.body;
    if (!guardId) {
      return prepareErrorResponse(req, res, "guard_module.guard_id_required", StatusCodes.BAD_REQUEST);
    }

    const guard = await Guard.findOne({ user: guardId })
      .populate("user", "name companyId")
      .lean();

    if (!guard) {
      return prepareErrorResponse(req, res, "guard_module.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const guardUser = guard.user as any;
    if (!guardUser) {
      return prepareErrorResponse(req, res, "guard_module.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const companyId = guardUser.companyId;
    if (!companyId) {
      return prepareErrorResponse(req, res, "guard_module.company_id_required", StatusCodes.BAD_REQUEST);
    }

    const today = moment().startOf("day");
    const thirtyDaysFromToday = moment().startOf("day").add(30, "days");
    const expiredDocuments: string[] = [];
    const expiringSoonDocuments: string[] = [];

    const evaluateDoc = (expiryDate: Date | undefined | null, docType: string) => {
      if (!expiryDate) return;
      const expMoment = moment(expiryDate).startOf("day");
      const formattedDate = moment(expiryDate).format("DD/MM/YYYY");
      if (expMoment.isSameOrBefore(today)) {
        expiredDocuments.push(`${docType} (Expired: ${formattedDate})`);
      } else if (expMoment.isSameOrBefore(thirtyDaysFromToday)) {
        expiringSoonDocuments.push(`${docType} (Expiring: ${formattedDate})`);
      }
    };

    evaluateDoc(guard.civilIdExpiryDate, "Civil ID");
    evaluateDoc(guard.passportExpiryDate, "Passport");
    evaluateDoc(guard.drivingLicenceExpiryDate, "Driving Licence");

    if (expiredDocuments.length > 0) {
      const message = `${guardUser.name}'s documents have expired: ${expiredDocuments.join(", ")}. Please update them.`;
      await sendNotification({
        senderId: companyId.toString(),
        recipientId: guardUser._id.toString(),
        notificationType: NotificationType.DOCUMENT_EXPIRED_REMINDER,
        message,
        guardId: guardUser._id.toString(),
        documentName: expiredDocuments.join(", "),
      });
    }

    if (expiringSoonDocuments.length > 0) {
      const message = `${guardUser.name}'s documents are expiring soon: ${expiringSoonDocuments.join(", ")}. Please renew them.`;
      await sendNotification({
        senderId: companyId.toString(),
        recipientId: guardUser._id.toString(),
        notificationType: NotificationType.DOCUMENT_EXPIRY_REMINDER,
        message,
        guardId: guardUser._id.toString(),
        documentName: expiringSoonDocuments.join(", "),
      });
    }

    if (expiredDocuments.length === 0 && expiringSoonDocuments.length === 0) {
      // Default notification if no expired documents are found
      await sendNotification({
        senderId: companyId.toString(),
        recipientId: guardUser._id.toString(),
        notificationType: NotificationType.SEND_NOTIFICATION,
        message: `Manual notification for employee ${guardUser.name}. Please check your status.`,
        guardId: guardUser._id.toString(),
      });
    }

    return prepareSuccessResponse(StatusCodes.OK, req, res, "guard_module.manual_notification_sent", null);
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      "cms.something_went_wrong",
      StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
  createGuard,
  getAllGuards,
  getGuardById,
  updateGuard,
  deleteGuard,
  updateGaurdStatus,
  sendManualNotification,
};
