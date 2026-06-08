import { Request, Response } from "express";
import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { UserDocumentType } from "../../models/documentModel";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { LeaveStatus, UserType } from "../../utils/enum";
import { bcryptPassword } from "../../utils/helper/passwordHelper";
import {
  getCompanyId,
  checkGuardActiveSchedules,
  checkPackageLimits,
  getCompanyAttendanceTimezone,
} from "../../utils/helper/userHelper";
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
import { generateUniqueNumber } from "../../utils/helper/commonHelper";
import { Scheduling } from "../../models/schedulingModel";
import { GuardType } from "../../models/guardTypeModel";
import { UserPayload } from "../../utils/interface/user";
import countriesController from "../common/countriesController";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import { sendEmailAndPwdUser } from "../../email";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { Leave } from "../../models/leaveModel";
import { Company } from "../../models/companyModel";
import { upsertYearWiseWeekoffPlans } from "../../utils/helper/weekoffPlanHelper";
import faceRecognitionService from "../../services/faceRecognitionService";
import { acquireLock, releaseLock } from "../../utils/redisLock";

// Create gaurd
async function createGuard(req: Request, res: Response) {
  const { _id: addedByUserId } = req.user as UserPayload;
  const companyIdFromUser = await getCompanyId(req);
  const lockKey = `lock:createGuard:${companyIdFromUser}`;
  const lock = await acquireLock(lockKey);
  if (!lock) {
    return await prepareErrorResponse(
      req,
      res,
      "error.request_in_progress",
      StatusCodes.CONFLICT
    );
  }
  try {
    // get gaurd number
    const guardNumber = await generateUniqueNumber();
    console.log("req.body :", req.body);
    const {
      name,
      email,
      mobile,
      password,
      // language,
      address,
      city,
      state,
      country,
      street,
      zipcode,
      countryId,
      stateId,
      cityId,
      coordinates,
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
      defaultSite,
      selfieReminderInterval,
    } = req.body;
    if (profileImage) {
      await faceRecognitionService.validateReferenceFaceImage(profileImage);
    }
    const hashedPassword = bcryptPassword(password);
    const trimmedName = name?.trim();
    const trimmedNote = notes?.trim();

    if (countryId) await countriesController.getCountryById(countryId);
    if (stateId) await countriesController.getStateById(countryId, stateId);
    if (cityId) await countriesController.getCityById(countryId, stateId, cityId);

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
      location: { coordinates },
      address: {
        fullAddress: address,
        city,
        state,
        country,
        street,
        zipCode: zipcode,
      },
    };

    // Create user
    const user = await User.create(userPayload);

    // Create documents if guardDocument array exists
    const documentIds =
      guardDocument?.length > 0
        ? await uploadHelper.createDocuments(guardDocument, user._id, UserDocumentType.ADD_GURD)
        : [];

    const resolvedPresentAddress = resolvePresentAddress(req.body);

    // Guard creation payload
    const guardPayload = {
      user: user._id,
      addedBy: addedByUserId,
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
      drivingLicence: drivingLicence || undefined,
      drivingLicenceExpiryDate: drivingLicenceExpiryDate || undefined,
      presentAddress: resolvedPresentAddress ?? undefined,
      qualification: qualification || undefined,
      experience: experience !== undefined && experience !== null && experience !== "" ? Number(experience) : undefined,
      defaultSite: defaultSite || null,
      selfieReminderInterval: selfieReminderInterval !== undefined && selfieReminderInterval !== null && selfieReminderInterval !== "" ? Number(selfieReminderInterval) : undefined,
    };

    const attendanceTz = await getCompanyAttendanceTimezone(companyIdFromUser.toString());
    const normalizedJoinDate = normalizeJoinDateToStoredInstant(joinDate, attendanceTz);
    const createdGuard = await Guard.create({ ...guardPayload, joinDate: normalizedJoinDate });
    await upsertYearWiseWeekoffPlans(createdGuard._id, req.body.weekoffDates, attendanceTz);

    const payrollDefaults = {
      guard: user._id,
      company: companyIdFromUser,
      basicWage: 0,
      grossWage: 0,
      netWage: 0,
      hourlyWage: 0,
      overTimeWage: 0,
      pfContribution: 0,
      pfContributionType: 2, // 1=percentage, 2=fixed
      bankDetails: {
        accountNumber: "",
        accountHolderName: "",
        bankName: "",
        swiftCode: "",
      },
    };

    await PayrollSetting.create(payrollDefaults);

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
        joinDayReferenceInstant
      );
    }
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
    await releaseLock(lock);
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_created");
  } catch (error: any) {
    await releaseLock(lock);
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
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

    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const search = (req.query.search as string)?.trim();
    const isActive = req.query.isActive as string;
    const guardTypeIdParam = (req.query.guardTypeId as string)?.trim();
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
    let siteFilterObjectId: Types.ObjectId | null = null;
    if (siteIdParam && Types.ObjectId.isValid(siteIdParam) && userType !== UserType.SITES) {
      const siteUser = await User.findOne({
        _id: new Types.ObjectId(siteIdParam),
        userType: UserType.SITES,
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
    const regex = search ? { $regex: search, $options: "i" } : null;
    if (userType === UserType.SITES) {
      const activeSchedules = await Scheduling.find({
        siteId: userId,
        isDeleted: 0,
        isCancel: 1,
      }).lean();
      const guardIds = [...new Set(activeSchedules.map((s) => s.guardId.toString()))].map(
        (idStr) => new mongoose.Types.ObjectId(idStr)
      );

      matchStage._id = { $in: guardIds };
    } else if (siteFilterObjectId) {
      const guardIdsOnSite = await Scheduling.distinct("guardId", {
        siteId: siteFilterObjectId,
        companyId,
        isDeleted: 0,
        isCancel: 1,
      });
      matchStage._id = { $in: guardIdsOnSite };
    }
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
      { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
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
      // Add search on guardType.title after lookup/unwind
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
                { "address.street": regex },
                { "guardType.title": regex },
                { "guard.guardNumber": regex },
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
                },
                guardType: {
                  _id: "$guardType._id",
                  title: "$guardType.title",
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

    if ([UserType.COMPANY, UserType.SUPERVISOR, UserType.SITES].includes(userType)) {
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

      // Lookup defaultSite details
      {
        $lookup: {
          from: "users",
          localField: "guard.defaultSite",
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
          as: "defaultSiteDetails",
        },
      },
      { $unwind: { path: "$defaultSiteDetails", preserveNullAndEmptyArrays: true } },

      {
        $lookup: {
          from: "weekoffplans",
          localField: "guard._id",
          foreignField: "guard",
          as: "weekoffPlansRaw",
        },
      },

      // Lookup present address country by name
      {
        $lookup: {
          from: "countries",
          let: { presentCountryName: "$guard.presentAddress.country" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$name", "$$presentCountryName"],
                },
              },
            },
            { $limit: 1 },
            { $project: { _id: 1 } },
          ],
          as: "presentAddressCountryMatch",
        },
      },

      // Lookup present address state by name (needs country context)
      {
        $lookup: {
          from: "states",
          let: { presentStateName: "$guard.presentAddress.state" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$name", "$$presentStateName"],
                },
              },
            },
            { $limit: 1 },
            { $project: { _id: 1 } },
          ],
          as: "presentAddressStateMatch",
        },
      },

      // Lookup present address city by name (needs state context)
      {
        $lookup: {
          from: "cities",
          let: { presentCityName: "$guard.presentAddress.city" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: ["$name", "$$presentCityName"],
                },
              },
            },
            { $limit: 1 },
            { $project: { _id: 1 } },
          ],
          as: "presentAddressCityMatch",
        },
      },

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
          isDeleted: 1,
          deletedAt: 1,
          // Guard-specific fields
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
            civilId: "$guard.civilId",
            civilIdExpiryDate: "$guard.civilIdExpiryDate",
            passportNumber: "$guard.passportNumber",
            passportExpiryDate: "$guard.passportExpiryDate",
            drivingLicence: "$guard.drivingLicence",
            drivingLicenceExpiryDate: "$guard.drivingLicenceExpiryDate",
            presentAddress: "$guard.presentAddress",
            qualification: "$guard.qualification",
            experience: "$guard.experience",
            defaultSite: "$guard.defaultSite",
            selfieReminderInterval: "$guard.selfieReminderInterval",
          },
          guardType: {
            _id: "$guardType._id",
            title: "$guardType.title",
          },
          guardDocuments: 1,
          defaultSiteDetails: 1,
          // Add present address location IDs
          presentAddressCountryId: {
            $arrayElemAt: ["$presentAddressCountryMatch._id", 0],
          },
          presentAddressStateId: {
            $arrayElemAt: ["$presentAddressStateMatch._id", 0],
          },
          presentAddressCityId: {
            $arrayElemAt: ["$presentAddressCityMatch._id", 0],
          },
          weekoffDates: {
            $map: {
              input: "$weekoffPlansRaw",
              as: "p",
              in: {
                year: "$$p.year",
                weekoffDates: {
                  $cond: {
                    if: { $isArray: "$$p.weekoffDates" },
                    then: "$$p.weekoffDates",
                    else: [] as unknown as Date[],
                  },
                },
              },
            },
          },
        },
      },
    ];

    const [guard] = await User.aggregate(pipeline);

    if (!guard) {
      return throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_fetched", guard);
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Update Gaurd
async function updateGuard(req: Request, res: Response) {
  console.log("update.req.body :", req.body);
  const companyIdFromUser = await getCompanyId(req);
  const guardId = req.body.guardId as string;
  const lockKey = `lock:updateGuard:${guardId}`;
  const lock = await acquireLock(lockKey);
  if (!lock) {
    return await prepareErrorResponse(
      req,
      res,
      "error.request_in_progress",
      StatusCodes.CONFLICT
    );
  }
  try {
    const {
      guardId,
      name,
      email,
      mobile,
      // language,
      countryId,
      stateId,
      cityId,
      coordinates,
      gender,
      dateOfBirth,
      height,
      weight,
      guardType,
      guardNumber,
      joinDate,
      guardDocument,
      removeDocument,
      notes,
      weekoffDates,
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
      defaultSite,
      selfieReminderInterval,
    } = req.body;

    const trimmedName = name?.trim();
    const trimmedNote = notes?.trim();

    const guard = await User.findOne({
      _id: guardId,
      companyId: companyIdFromUser,
      userType: UserType.GUARD,
      isDeleted: 0,
    });

    if (!guard) {
      throwError("guard.Guard_not_found", StatusCodes.NOT_FOUND);
    }

    if (profileImage && profileImage !== guard.profileImage) {
      await faceRecognitionService.validateReferenceFaceImage(profileImage);
    }

    // Store original email and mobile before update
    const originalEmail = guard.email;
    const originalMobile = guard.mobile;

    // Handle documents
    const newDocs =
      guardDocument?.length > 0
        ? await uploadHelper.createDocuments(guardDocument, guardId, UserDocumentType.ADD_GURD)
        : [];

    if (removeDocument && Array.isArray(removeDocument) && removeDocument.length > 0) {
      await uploadHelper.removeDocuments(removeDocument, guardId, UserDocumentType.ADD_GURD);
    }

    // Prepare address fields to update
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

    // Separate data for User model
    const userUpdateData = Object.fromEntries(
      Object.entries({
        name: trimmedName,
        email,
        mobile,
        ...mergedAddress,
        countryId,
        location: { coordinates },
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    );
    userUpdateData.stateId = stateId || null;
    userUpdateData.cityId = cityId || null;

    // Always handle profileImage - either set it, clear it, or preserve existing
    if (profileImage === null || profileImage === "") {
      userUpdateData.profileImage = null;
    } else if (profileImage !== undefined) {
      userUpdateData.profileImage = profileImage;
    }
    // If profileImage is undefined, it won't be updated, preserving the existing value

    const resolvedPresentAddress = resolvePresentAddress(req.body);

    // Separate data for Guard model
    const guardUpdateData = Object.fromEntries(
      Object.entries({
        gender,
        dateOfBirth,
        height,
        weight,
        // language,
        guardType,
        notes: trimmedNote,
        nationality,
        civilId,
        civilIdExpiryDate,
        passportNumber,
        passportExpiryDate,
        drivingLicence,
        drivingLicenceExpiryDate,
        qualification,
      }).filter(([_, value]) => value !== undefined && value !== null && value !== "")
    ) as Record<string, unknown>;

    if (resolvedPresentAddress !== undefined) {
      guardUpdateData.presentAddress = resolvedPresentAddress;
    }

    if (experience !== undefined && experience !== null && experience !== "") {
      guardUpdateData.experience = Number(experience);
    }

    if (selfieReminderInterval !== undefined) {
      guardUpdateData.selfieReminderInterval = selfieReminderInterval !== null && selfieReminderInterval !== "" ? Number(selfieReminderInterval) : null;
    }

    if (defaultSite !== undefined) {
      guardUpdateData.defaultSite = defaultSite || null;
    }

    if (
      guardNumber !== undefined &&
      guardNumber !== null &&
      String(guardNumber).trim() !== ""
    ) {
      guardUpdateData.guardNumber = String(guardNumber).trim();
    }

    const attendanceTz = await getCompanyAttendanceTimezone(companyIdFromUser.toString());
    if (joinDate !== undefined && joinDate !== null && joinDate !== "") {
      guardUpdateData.joinDate = normalizeJoinDateToStoredInstant(joinDate, attendanceTz);
    }

    // Update guard and user
    await Promise.all([
      User.findByIdAndUpdate(guardId, { $set: userUpdateData }),
      Guard.findOneAndUpdate({ user: guardId }, { $set: guardUpdateData }, { upsert: true }),
    ]);

    if (weekoffDates !== undefined) {
      const guardDoc = await Guard.findOne({ user: guardId }, { _id: 1 }).lean();
      if (guardDoc?._id) {
        await upsertYearWiseWeekoffPlans(guardDoc._id, weekoffDates, attendanceTz);
      }
    }

    // Check for logout condition
    const mobileChanged = mobile && mobile !== originalMobile;
    const emailChanged = email && email !== originalEmail;

    if (mobileChanged || emailChanged) {
      await invalidateAllUserTokens(guardId);
      await emitForceLogout(guardId, "Your credentials were updated. Please log in again.");
    }

    // Ensure payroll setting exists
    const existingPayroll = await PayrollSetting.findOne({
      guard: guardId,
      company: companyIdFromUser,
    });

    if (!existingPayroll) {
      const payrollDefaults = {
        guard: guardId,
        company: companyIdFromUser,
        basicWage: 0,
        grossWage: 0,
        netWage: 0,
        hourlyWage: 0,
        overTimeWage: 0,
        pfContribution: 0,
        pfContributionType: 2, // 1 = percentage, 2 = fixed
        bankDetails: {
          accountNumber: "",
          accountHolderName: "",
          bankName: "",
          swiftCode: "",
        },
      };

      await PayrollSetting.create(payrollDefaults);
    }

    await releaseLock(lock);
    return await prepareSuccessResponse(StatusCodes.OK, req, res, "guard.Guard_updated");
  } catch (error: any) {
    await releaseLock(lock);
    if (
      error?.code === 11000 &&
      (error?.keyPattern?.guardNumber !== undefined ||
        error?.keyValue?.guardNumber !== undefined)
    ) {
      return await prepareErrorResponse(
        req,
        res,
        "guard.Guard_number_already_exists",
        StatusCodes.BAD_REQUEST
      );
    }
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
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

    // Reject leaves
    await Leave.updateMany(
      {
        userId: guard._id,
        isDeleted: 0,
        status: LeaveStatus.PENDING,
      },
      {
        $set: {
          status: LeaveStatus.REJECTED,
          rejectionReason: "Guard deleted",
          approvedAt: new Date(),
          approvedBy: companyIdFromUser,
        },
      }
    );

    guard.isDeleted = 1;

    // Invalidate tokens and emit logout
    await emitForceLogout(guardId, "Your account has been deactivated");
    await invalidateAllUserTokens(guardId);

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

    // If deactivating, check for active schedules
    if (newStatus === 2) {
      const existingSchedule = await checkGuardActiveSchedules(guardId);
      if (existingSchedule) {
        return throwError(
          "guard.Cannot_deactivate_guard_with_active_schedules",
          StatusCodes.BAD_REQUEST
        );
      }

      // Invalidate tokens and emit logout
      await emitForceLogout(guardId, "Your account has been deactivated");
      await invalidateAllUserTokens(guardId);
    }

    // Update status
    guard.isActive = newStatus;
    await guard.save();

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
  street?: string;
  zipCode?: string;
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
  assignString("street", addr.street);
  assignString("zipCode", addr.zipCode ?? addr.zipcode);

  return fields;
}

function resolvePresentAddress(
  body: Record<string, unknown>
): GuardPresentAddressPayload | null | undefined {
  const hasPresentAddressFull = Object.prototype.hasOwnProperty.call(body, "presentAddressFull");
  const hasPresentAddress = Object.prototype.hasOwnProperty.call(body, "presentAddress");

  if (!hasPresentAddressFull && !hasPresentAddress) {
    return undefined;
  }

  const nested = body.presentAddress;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const normalized = normalizePresentAddressFields(nested as Record<string, unknown>);
    if (Object.keys(normalized).length > 0) {
      return normalized;
    }
    if (hasPresentAddress) {
      return null;
    }
  }

  if (typeof body.presentAddress === "string") {
    const trimmed = body.presentAddress.trim();
    return trimmed ? { fullAddress: trimmed } : null;
  }

  if (hasPresentAddressFull) {
    const trimmed = String(body.presentAddressFull ?? "").trim();
    return trimmed ? { fullAddress: trimmed } : null;
  }

  if (hasPresentAddress) {
    return null;
  }

  return undefined;
}

function extractAddressFields(body: any) {
  const { address, city, state, country, street, zipcode } = body;

  const fields: any = {};
  if (address !== undefined) fields.fullAddress = address;
  if (city !== undefined) fields.city = city;
  if (state !== undefined) fields.state = state;
  if (country !== undefined) fields.country = country;
  if (street !== undefined) fields.street = street;
  if (zipcode !== undefined) fields.zipCode = zipcode;

  return fields;
}

export default {
  createGuard,
  getAllGuards,
  getGuardById,
  updateGuard,
  deleteGuard,
  updateGaurdStatus,
};
