import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { sos } from "../../models/sosModel";
import { Notification } from "../../models/notificationModel";
import { prepareErrorResponse, preparePaginationResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { UserPayload } from "../../utils/interface/user";
import { UserType } from "../../utils/enum";
import { Types } from "mongoose";
import { getCompanyId } from "../../utils/helper/userHelper";
import { User } from "../../models/userModel";


export const createNotification = async (req: Request, res: Response) => {
  try {
    const senderId = (req.user as any)?._id

    // Find sender guard and their company ID
    const senderGuard = await User.findOne({
      _id: senderId,
      userType: UserType.GUARD,
      isDeleted: 0
    }).select('companyId')

    if (!senderGuard?.companyId) {
      return throwError("notification.Sender_guard_not_found", StatusCodes.NOT_FOUND)
    }

    // Get today's date range
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)

    // Find all recipients in parallel
    const [guards, sites, supervisors] = await Promise.all([
      // Find checked-in guards
      User.aggregate([
        {
          $match: {
            companyId: senderGuard.companyId,
            userType: UserType.GUARD,
            isDeleted: 0
          }
        },
        {
          $lookup: {
            from: "attendances",
            let: { guardId: "$_id" },
            pipeline: [{
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$userId", "$$guardId"] },
                    { $gte: ["$checkIn", today] },
                    { $lt: ["$checkIn", tomorrow] },
                    { $eq: ["$isDeleted", 0] }
                  ]
                }
              }
            }],
            as: "todayAttendance"
          }
        },
        {
          $match: { "todayAttendance.0": { $exists: true } }
        },
        {
          $project: {
            _id: 1,
            name: 1,
            email: 1,
            userType: 1,
            checkInTime: { $arrayElemAt: ["$todayAttendance.checkIn", 0] }
          }
        }
      ]),
      // Find sites
      User.find({
        companyId: senderGuard.companyId,
        userType: UserType.SITES,
        isDeleted: 0
      }).select('_id name email userType'),
      // Find supervisors
      User.find({
        companyId: senderGuard.companyId,
        userType: UserType.SUPERVISOR,
        isDeleted: 0
      }).select('_id name email userType')
    ]);

    const allRecipients = [...guards, ...sites, ...supervisors];
    if (!allRecipients.length) {
      return throwError("notification.No_recipients_found", StatusCodes.NOT_FOUND)
    }

    // Create notifications for all recipients
    const notifications = await Promise.all(
      allRecipients.map(recipient =>
        Notification.create({
          userId: recipient._id,
          senderId,
          userType: recipient.userType,
          title: "New Company Notification",
          senderType: UserType.GUARD,
          description: "You have a new notification from your company",
          notificationType: "info",
          isRead: false,
        })
      )
    );

    // Prepare response data
    const responseData = {
      notifications,
      totalRecipients: {
        guards: guards.length,
        sites: sites.length,
        supervisors: supervisors.length
      },
      recipients: {
        guards: guards.map(({ _id, name, email, checkInTime }) => ({ _id, name, email, checkInTime })),
        sites: sites.map(({ _id, name, email }) => ({ _id, name, email })),
        supervisors: supervisors.map(({ _id, name, email }) => ({ _id, name, email }))
      }
    };

    return prepareSuccessResponse(StatusCodes.CREATED, req, res, "notification.Notifications_created", responseData)
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR,
    )
  }
}

// export const createSOSAlert = async (req: Request, res: Response) => {
//   try {
//     const userId = (req.user as any)?._id;
//     if (!userId) {
//       return throwError("auth.User_not_authenticated", StatusCodes.UNAUTHORIZED);
//     }

//     const {
//       alertType = "emergency",
//       alertTime,
//       address,
//       location,
//       notes
//     } = req.body;

//     // Validate required location fields
//     if (!location || !Array.isArray(location.coordinates) || location.coordinates.length !== 2) {
//       return throwError("sos.Invalid_location_coordinates", StatusCodes.BAD_REQUEST);
//     }


//     // Create Notification
//     await Notification.create({
//       userId: new Types.ObjectId(userId),             // The recipient (could be changed based on your logic)
//       senderId: new Types.ObjectId(userId),           // The sender (who triggered the SOS)
//       userType: UserType.GUARD,   // You may customize based on current user role
//       senderType: UserType.GUARD,
//       title: "Emergency Alert Triggered",
//       description: `An SOS alert has been triggered at ${address?.fullAddress || 'an unspecified location'}.`,
//       notificationType: "alert",
//       isRead: false,
//     });

//     return prepareSuccessResponse(StatusCodes.OK, req, res, "sos.SOS_created", { sos: newSos });

//   } catch (error: any) {
//     return prepareErrorResponse(
//       req,
//       res,
//       error?.message || "error.internal_server_error",
//       error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
//     );
//   }
// };




export const getsos = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user as any;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 10;
    const skip = (page - 1) * limit;
    const search = (req.query.search as string)?.trim();
    const guardId = req.query.guardId as string;
    const siteId = req.query.siteId as string;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;

    const match: any = { isDeleted: 0 };

    // Filter based on user type
    if (userType === UserType.GUARD || userType === UserType.SITES) {
      // Guards and Sites see only their own alerts
      match.userId = new Types.ObjectId(_id);
    } else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      // Company or Supervisor: get guards and sites under company
      const companyId = await getCompanyId(req); // your helper to get companyId

      const guardList = await User.find({
        companyId,
        userType: UserType.GUARD,
      }).select("_id");

      const siteList = await User.find({
        companyId,
        userType: UserType.SITES,
      }).select("_id");

      const guardIds = guardList.map((g) => g._id.toString());
      const siteIds = siteList.map((s) => s._id.toString());

      // Apply guardId filter if valid and belongs to company
      if (guardId && Types.ObjectId.isValid(guardId)) {
        if (guardIds.includes(guardId)) {
          match.userId = new Types.ObjectId(guardId);
        } else {
          // Invalid guardId, no results
          match.userId = null;
        }
      }

      // Apply siteId filter if valid and belongs to company
      if (siteId && Types.ObjectId.isValid(siteId)) {
        if (!siteIds.includes(siteId)) {
          return throwError("sos.Invalid_site_id", StatusCodes.BAD_REQUEST);
        }
        // siteId filter overrides guardId filter logically
        match.userId = new Types.ObjectId(siteId);
      }

      // If no guardId or siteId filters, include both
      if (!guardId && !siteId) {
        match.userId = {
          $in: [...guardIds, ...siteIds].map((id) => new Types.ObjectId(id)),
        };
      }

      // Date range filter
      if (fromDate && toDate) {
        const start = new Date(fromDate);
        const end = new Date(toDate);
        start.setHours(0, 0, 0, 0);
        end.setHours(23, 59, 59, 999);
        match.alertTime = { $gte: start, $lte: end };
      }
    }

    // Search filter on alertType, address.fullAddress, and notes
    if (search) {
      match.$or = [
        { alertType: { $regex: search, $options: "i" } },
        { "address.fullAddress": { $regex: search, $options: "i" } },
        { notes: { $regex: search, $options: "i" } },
      ];
    }

    const pipeline: any[] = [
      { $match: match },

      // Lookup user who triggered the alert
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },

      // Lookup company info from user's companyId
      {
        $lookup: {
          from: "users",
          localField: "user.companyId",
          foreignField: "_id",
          as: "company",
        },
      },
      { $unwind: { path: "$company", preserveNullAndEmptyArrays: true } },

      // Lookup site(s) belonging to the user's company
      {
        $lookup: {
          from: "users",
          let: { companyId: "$user.companyId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$companyId", "$$companyId"] },
                    { $eq: ["$userType", UserType.SITES] }
                  ]
                }
              }
            },
            { $limit: 1 } // optional, or remove to get all sites
          ],
          as: "site",
        },
      },
      { $unwind: { path: "$site", preserveNullAndEmptyArrays: true } },

      // Add guard and site fields
      {
        $addFields: {
          guard: {
            $cond: [{ $eq: ["$user.userType", UserType.GUARD] }, "$user", "$$REMOVE"],
          },
          site: "$site",
        },
      },

      // Faceted pagination and count
      {
        $facet: {
          data: [
            { $sort: { alertTime: -1 } },
            { $skip: skip },
            { $limit: limit },
            {
              $project: {
                createdAt: 0,
                updatedAt: 0,
                __v: 0,
                isDeleted: 0,
                "user.password": 0,
                "company.password": 0,
                "guard.password": 0,
                "site.password": 0,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const result = await sos.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.totalCount[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page,
      limit,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};





export default {
  createNotification,
  // createSOSAlert,
  getsos
}