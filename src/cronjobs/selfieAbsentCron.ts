import cron from "node-cron";
import moment from "moment-timezone";
import { Attendance } from "../models/attendanceModel";
import { DailyAttendance } from "../models/dailyAttendanceModel";
import { User } from "../models/userModel";
import { DailyAttendanceStatus, DailyAttendanceType } from "../utils/enum";
import { companyLocalDayBoundsFromInstant } from "../utils/helper/attendanceDateHelper";

const hasUploadedSelfieVerification = (attendance: any): boolean => {
  const imageUrl = attendance?.selfieVerifications?.imageUrl;
  return typeof imageUrl === "string" && imageUrl.trim().length > 0;
};

let isSelfieAbsentCronRunning = false;

const processSelfieAbsentMarking = async () => {
  if (isSelfieAbsentCronRunning) {
    console.log("Selfie absent cron skipped: previous run still in progress");
    return;
  }

  isSelfieAbsentCronRunning = true;

  try {
    const candidates = await Attendance.find({
      isDeleted: 0,
      checkIn: { $ne: null },
      checkOut: null,
      selfieAbsentMarkedAt: { $exists: false },
      $or: [
        { selfieVerifications: { $exists: false } },
        { "selfieVerifications.imageUrl": { $exists: false } },
        { "selfieVerifications.imageUrl": "" },
      ],
    }).select("_id userId checkIn selfieVerifications selfieAbsentMarkedAt");

    if (!candidates.length) {
      return;
    }

    for (const attendance of candidates) {
      if (!attendance.checkIn || hasUploadedSelfieVerification(attendance) || attendance.selfieAbsentMarkedAt) {
        continue;
      }

      const guardUser = await User.findOne({
        _id: attendance.userId,
        isDeleted: 0,
      }).select("_id companyId");

      if (!guardUser?.companyId) {
        continue;
      }

      const { startOfDay, endOfDay } = await companyLocalDayBoundsFromInstant(
        guardUser.companyId.toString(),
        attendance.checkIn
      );

      const elapsedMinutes = moment.utc().diff(moment.utc(attendance.checkIn), "minutes");
      if (elapsedMinutes < 15) {
        continue;
      }

      // Atomic claim to avoid duplicate processing across overlapping runs/instances.
      const claimAt = new Date();
      const claimedAttendance = await Attendance.findOneAndUpdate(
        {
          _id: attendance._id,
          selfieAbsentMarkedAt: { $exists: false },
        },
        {
          $set: { selfieAbsentMarkedAt: claimAt },
        },
        { new: true }
      );

      if (!claimedAttendance) {
        continue;
      }

      await DailyAttendance.updateOne(
        {
          guardId: attendance.userId,
          companyId: guardUser.companyId,
          date: { $gte: startOfDay, $lte: endOfDay },
          isDeleted: 0,
        },
        {
          $set: {
            status: DailyAttendanceStatus.ABSENT,
            autoAttendanceStatus: DailyAttendanceStatus.ABSENT,
            type: DailyAttendanceType.MANUAL,
          },
        }
      );
    }
  } catch (error) {
    console.error("Error in selfie absent cron:", error);
  } finally {
    isSelfieAbsentCronRunning = false;
  }
};

export const initializeSelfieAbsentCron = () => {
  cron.schedule(
    "*/1 * * * *",
    async () => {
      await processSelfieAbsentMarking();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  console.log("✅ Selfie absent cron initialized (every 1 minute)");
};

