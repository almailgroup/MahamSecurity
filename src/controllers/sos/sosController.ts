import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { NotificationType, UserType } from "../../utils/enum";
import { User } from "../../models/userModel";
import { Attendance } from "../../models/attendanceModel";
import { sendNotification } from "../notification/notificationController";

export const sosAlertNotification = async (req: Request, res: Response) => {
  try {
    const senderId = (req.user as any)?._id;
    const { address, country, city, state, street, zipcode, coordinates, message } = req.body;
    // Find sender guard and their company ID
    const senderGuard = await User.findOne({
      _id: senderId,
      userType: UserType.GUARD,
      isDeleted: 0,
    }).select("companyId name");

    if (!senderGuard?.companyId) {
      return throwError("notification.Sender_guard_not_found", StatusCodes.NOT_FOUND);
    }

    // Get today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Find all recipients in parallel
    const [guards, sites, supervisors] = await Promise.all([
      // Find checked-in guards
      User.aggregate([
        {
          $match: {
            companyId: senderGuard.companyId,
            userType: UserType.GUARD,
            isDeleted: 0,
          },
        },
        {
          $lookup: {
            from: "attendances",
            let: { guardId: "$_id" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$userId", "$$guardId"] },
                      { $gte: ["$checkIn", today] },
                      { $lt: ["$checkIn", tomorrow] },
                      { $eq: ["$checkOut", null] },
                      { $eq: ["$isDeleted", 0] },
                    ],
                  },
                },
              },
            ],
            as: "todayAttendance",
          },
        },
        {
          $match: { "todayAttendance.0": { $exists: true } },
        },
        {
          $project: {
            _id: 1,
            name: 1,
            email: 1,
            userType: 1,
            checkInTime: { $arrayElemAt: ["$todayAttendance.checkIn", 0] },
          },
        },
      ]),
      // Find sites
      User.find({
        companyId: senderGuard.companyId,
        userType: UserType.SITES,
        isDeleted: 0,
      }).select("_id name email userType"),
      // Find supervisors
      User.find({
        companyId: senderGuard.companyId,
        userType: UserType.SUPERVISOR,
        isDeleted: 0,
      }).select("_id name email userType"),
    ]);
    const allRecipients = [...guards, ...sites, ...supervisors];
    const recipientUsers =
      allRecipients
        ?.filter((recipient) => recipient?._id.toString() !== senderId.toString())
        .map((recipient) => ({
          recipientId: recipient._id.toString(),
          userType: recipient.userType,
        })) || [];

    recipientUsers.push({
      recipientId: senderGuard?.companyId.toString(),
      userType: UserType.COMPANY,
    });

    if (recipientUsers && recipientUsers.length !== 0) {
      let siteId = null;
      const currentAttendance = await Attendance.findOne({
        userId: senderId,
        checkIn: { $gte: today, $lt: tomorrow },
        checkOut: null,
        isDeleted: 0,
      }).populate("schedulingId", "siteId");

      if (currentAttendance && currentAttendance.schedulingId) {
        siteId = (currentAttendance.schedulingId as any).siteId;
      }

      await Promise.all(
        recipientUsers.map(
          async ({ recipientId, userType }) =>
            await sendNotification({
              senderId,
              recipientId,
              notificationType: NotificationType.SOS_NOTIFICATION,
              message,
              address: {
                fullAddress: address,
                country,
                state,
                city,
                street,
                zipCode: zipcode,
              },
              location: { coordinates: coordinates },
              siteId,
            })
        )
      );
    }
    return prepareSuccessResponse(StatusCodes.CREATED, req, res, "sos.sos_send");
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
  sosAlertNotification,
};
