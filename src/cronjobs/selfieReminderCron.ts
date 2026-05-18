import cron from "node-cron";
import moment from "moment-timezone";
import { Attendance } from "../models/attendanceModel";
import { Company } from "../models/companyModel";
import { User } from "../models/userModel";
import { sendNotification } from "../controllers/notification/notificationController";
import { NotificationType } from "../utils/enum";
const resolveZone = (tz?: string | null) =>
  tz && String(tz).trim() && moment.tz.zone(String(tz).trim()) ? String(tz).trim() : "UTC";

const hasUploadedSelfieVerification = (attendance: any): boolean => {
  const imageUrl = attendance?.selfieVerifications?.imageUrl;
  return typeof imageUrl === "string" && imageUrl.trim().length > 0;
};

let isSelfieReminderCronRunning = false;

const processSelfieReminderNotifications = async () => {
  if (isSelfieReminderCronRunning) {
    console.log("Selfie reminder cron skipped: previous run still in progress");
    return;
  }

  isSelfieReminderCronRunning = true;

  try {
    const candidates = await Attendance.find({
      isDeleted: 0,
      checkIn: { $ne: null },
      checkOut: null,
      selfieReminderSentAt: { $exists: false },
      $or: [
        { selfieVerifications: { $exists: false } },
        { "selfieVerifications.imageUrl": { $exists: false } },
        { "selfieVerifications.imageUrl": "" },
      ],
    }).select("_id userId checkIn selfieVerifications selfieReminderSentAt");

    if (!candidates.length) {
      return;
    }

    for (const attendance of candidates) {
      if (!attendance.checkIn || hasUploadedSelfieVerification(attendance) || attendance.selfieReminderSentAt) {
        continue;
      }

      const guardUser = await User.findOne({
        _id: attendance.userId,
        isDeleted: 0,
      }).select("_id companyId userType");

      if (!guardUser?.companyId) {
        continue;
      }

      const companyProfile = await Company.findOne({
        company: guardUser.companyId,
        isDeleted: 0,
      }).select("attendanceTimezone");

      const zone = resolveZone(companyProfile?.attendanceTimezone);
      const nowInCompanyTz = moment.tz(zone);
      const checkInInCompanyTz = moment.tz(attendance.checkIn, zone);
      const elapsedMinutes = nowInCompanyTz.diff(checkInInCompanyTz, "minutes");
      
      if (elapsedMinutes < 5) {
        continue;
      }

      // Atomic claim: only one overlapping cron run can process this attendance.
      const claimAt = new Date();
      const claimedAttendance = await Attendance.findOneAndUpdate(
        {
          _id: attendance._id,
          selfieReminderSentAt: { $exists: false },
        },
        {
          $set: { selfieReminderSentAt: claimAt },
        },
        { new: true }
      );

      if (!claimedAttendance) {
        // Another cron run already claimed/processed it.
        continue;
      }

      try {
        await sendNotification({
          senderId: guardUser.companyId.toString(),
          recipientId: guardUser._id.toString(),
          notificationType: NotificationType.SELFIE_REMINDER,
          message: "Please upload your attendance image within 5 minutes. If not uploaded, the system will mark you absent automatically",
          attendanceId: attendance._id.toString(),
        });
      } catch (notificationError) {
        // Rollback claim so next cron tick can retry.
        await Attendance.updateOne(
          {
            _id: attendance._id,
            selfieReminderSentAt: claimAt,
          },
          {
            $set: { selfieReminderSentAt: null },
          }
        );
        console.error(`Failed to send selfie reminder for attendance ${attendance._id}:`, notificationError);
      }
    }
  } catch (error) {
    console.error("Error in selfie reminder cron:", error);
  } finally {
    isSelfieReminderCronRunning = false;
  }
};

export const initializeSelfieReminderCron = () => {
  cron.schedule(
    "*/1 * * * *",
    async () => {
      await processSelfieReminderNotifications();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  console.log("✅ Selfie reminder cron initialized (every 1 minute)");
};

