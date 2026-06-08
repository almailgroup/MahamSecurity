import cron from "node-cron";
import { ProfileUpdateRequest } from "../models/profileUpdateRequestModel";
import { User } from "../models/userModel";
import { CompnaySetting } from "../models/SettingModel";
import { ProfileUpdateStatus, NotificationType } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";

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

export const initializeProfileUpdateRequestCron = () => {
  cron.schedule(
    "*/30 * * * *", // Run every 15 minutes
    async () => {
      await processProfileUpdateRequestAutoTransfer();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  console.log("Profile update request auto-transfer cron initialized (every 48Hrs)");
};
