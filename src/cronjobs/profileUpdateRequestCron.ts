import cron from "node-cron";
import { ProfileUpdateRequest } from "../models/profileUpdateRequestModel";
import { User } from "../models/userModel";
import { CompnaySetting } from "../models/SettingModel";
import { ProfileUpdateStatus, NotificationType, IsSiteTransfer } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { Company } from "../models/companyModel";
import { Scheduling } from "../models/schedulingModel";
import moment from "moment-timezone";

let isProfileUpdateRequestCronRunning = false;

const processProfileUpdateRequestAutoTransfer = async () => {
  if (isProfileUpdateRequestCronRunning) {
    console.log("Profile update request cron skipped: previous run still in progress");
    return;
  }

  isProfileUpdateRequestCronRunning = true;

  try {
    const now = new Date();

    // Find requests that are pending at the site supervisor stage
    const pendingRequests = await ProfileUpdateRequest.find({
      status: ProfileUpdateStatus.PENDING,
      siteStatus: ProfileUpdateStatus.PENDING,
    });
    // console.log("pendingRequests", pendingRequests);

    for (const request of pendingRequests) {
      // Verify Company and Site/Supervisor are active and not deleted
      const companyUser = await User.findOne({
        _id: request.companyId,
        isActive: 1,
        isDeleted: 0,
      });

      const siteUser = await User.findOne({
        _id: request.siteId,
        isActive: 1,
        isDeleted: 0,
      });

      const guardUser = await User.findOne({
        _id: request.guardId,
        isActive: 1,
        isDeleted: 0,
      });

      if (!companyUser || !siteUser || !guardUser) {
        continue;
      }

      // Verify guard still belongs to the same company
      if (String(guardUser.companyId) !== String(request.companyId)) {
        continue;
      }

      // Look up the threshold from settings
      const setting = await CompnaySetting.findOne({
        companyId: request.companyId,
        isDeleted: 0,
      });

      const thresholdMinutes = setting && setting.profileUpdateThreshold !== undefined ? setting.profileUpdateThreshold : 2880;
      const createdAtTime = new Date((request as any).createdAt).getTime();

      // Check if threshold time has passed since createdAt
      if (createdAtTime + thresholdMinutes * 60 * 1000 <= now.getTime()) {
        // Update statuses and set the autoTransferAt time
        request.siteStatus = ProfileUpdateStatus.AUTO_TRANSFERRED;
        request.autoTransferAt = now;
        await request.save();

        // Get guard user name for notification message
        const guardUser = await User.findById(request.guardId).select("name");

        // Send notification to Company
        try {
          await sendNotification({
            senderId: request.siteId.toString(),
            recipientId: request.companyId.toString(),
            notificationType: NotificationType.PROFILE_UPDATE_AUTO_TRANSFERRED,
            profileRequestId: request._id.toString(),
            message: `A profile update request for guard ${guardUser?.name || "Guard"} has been automatically transferred to the company.`,
          });
        } catch (notificationError) {
          console.error(`Failed to send auto-transfer notification for profile request ${request._id}:`, notificationError);
        }
      }
    }
  } catch (error) {
    console.error("Error in profile update request auto-transfer cron:", error);
  } finally {
    isProfileUpdateRequestCronRunning = false;
  }
};

let isPendingRequestScheduleTransferRunning = false;

const processPendingRequestScheduleTransfer = async () => {
  if (isPendingRequestScheduleTransferRunning) {
    console.log("Pending request schedule transfer skipped: previous run still in progress");
    return;
  }

  isPendingRequestScheduleTransferRunning = true;

  try {
    const executionTime = new Date();
    // Find all active companies with timezone
    const companies = await Company.find({ isDeleted: 0 }).select("_id attendanceTimezone company lastScheduleTransferDate").lean();

    if (!companies.length) {
      return;
    }

    for (const company of companies) {
      const timezone = company.attendanceTimezone || "UTC";

      // Get current time in company's timezone relative to the frozen execution time
      const companyTime = moment.tz(executionTime, timezone);
      const todayLocalDate = companyTime.format("YYYY-MM-DD");

      // Skip if already processed for this local date
      if (company.lastScheduleTransferDate === todayLocalDate) {
        continue;
      }

      console.log(`Processing pending request schedule transfer for company ${company.company} for date ${todayLocalDate} in timezone ${timezone}`);

      const todayLocalStart = companyTime.clone().startOf("day").toDate();

      // 1. Find all requests for this company where siteStatus = 0 (PENDING)
      const requests = await ProfileUpdateRequest.find({
        companyId: company.company,
        siteStatus: ProfileUpdateStatus.PENDING,
      });

      for (const request of requests) {
        // Verify company and guard are active and not deleted
        const companyUser = await User.findOne({
          _id: request.companyId,
          isActive: 1,
          isDeleted: 0,
        });

        if (!companyUser) {
          continue;
        }

        const guardUser = await User.findOne({
          _id: request.guardId,
          isActive: 1,
          isDeleted: 0,
        }).select("name");


        if (!guardUser) {
          continue;
        }

        // 2. Get active schedule for today's date
        const activeSchedule = await Scheduling.findOne({
          guardId: request.guardId,
          fromDate: { $lte: todayLocalStart },
          toDate: { $gte: todayLocalStart },
          isCancel: 1,
          isDeleted: 0,
        });

        // If no active schedule exists, do nothing (keep at current site)
        if (!activeSchedule) {
          continue;
        }

        // Verify active schedule's site user is active and not deleted
        const siteUser = await User.findOne({
          _id: activeSchedule.siteId,
          isActive: 1,
          isDeleted: 0,
        });
        if (!siteUser) {
          continue;
        }

        // 3. Compare current request siteId with active schedule siteId
        if (String(request.siteId) !== String(activeSchedule.siteId)) {
          console.log(`Transferring request ${request._id} from site ${request.siteId} to active schedule site ${activeSchedule.siteId}`);

          // Transfer request to the active schedule's site
          request.previousSiteId = request.siteId;
          request.siteId = activeSchedule.siteId;
          request.isSiteTransfer = IsSiteTransfer.YES;
          request.isSiteTransferAt = new Date();
          await request.save();

          // Send notification to the new Site Supervisor / Site User
          try {
            await sendNotification({
              senderId: request.guardId.toString(),
              recipientId: activeSchedule.siteId.toString(),
              notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
              profileRequestId: request._id.toString(),
              message: `Guard ${guardUser.name || "Guard"} has requested a profile update. Please review and approve.`,
            });
          } catch (notificationError) {
            console.error(`Failed to send transfer notification to site ${activeSchedule.siteId} for request ${request._id}:`, notificationError);
          }
        }
      }

      // Update lastScheduleTransferDate for the company to prevent re-running today
      await Company.updateOne(
        { _id: company._id },
        { $set: { lastScheduleTransferDate: todayLocalDate } }
      );
    }
  } catch (error) {
    console.error("Error in pending request schedule transfer cron:", error);
  } finally {
    isPendingRequestScheduleTransferRunning = false;
  }
};

export const initializeProfileUpdateRequestCron = () => {
  cron.schedule(
    "*/30 * * * *", // Run every 30 minutes
    async () => {
      await processProfileUpdateRequestAutoTransfer();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  cron.schedule(
    "*/30 * * * *", // Run every 30 minutes to check local midnight
    async () => {
      await processPendingRequestScheduleTransfer();
    },
    {
      scheduled: true,
    }
  );

  console.log("Profile update request crons initialized (auto-transfer and schedule-based transfer)");
};
