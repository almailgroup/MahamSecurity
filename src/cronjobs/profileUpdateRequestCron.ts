import cron from "node-cron";
import { ProfileUpdateRequest } from "../models/profileUpdateRequestModel";
import { User } from "../models/userModel";
import { CompnaySetting } from "../models/SettingModel";
import { ProfileUpdateStatus, NotificationType, IsSiteTransfer } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { Company } from "../models/companyModel";
import { Scheduling } from "../models/schedulingModel";
import { acquireLock, releaseLock } from "../utils/redisLock";
import moment from "moment-timezone";

const DEFAULT_PROFILE_UPDATE_THRESHOLD_MINUTES = 2880;
const ESCALATION_CRON_LOCK_KEY = "lock:profile-update:cron:escalation";
const ESCALATION_CRON_LOCK_TTL_MS = 5 * 60 * 1000; // slightly under 30-min schedule

const processProfileUpdateRequestEscalation = async () => {
  const lock = await acquireLock(ESCALATION_CRON_LOCK_KEY, ESCALATION_CRON_LOCK_TTL_MS);
  if (!lock) {
    console.log("Profile update request escalation cron skipped: lock not acquired");
    return;
  }

  try {
    const now = new Date();
    const nowMs = now.getTime();

    const pendingRequests = await ProfileUpdateRequest.find({
      status: ProfileUpdateStatus.PENDING,
      siteStatus: ProfileUpdateStatus.PENDING,
    })
      .select("_id guardId companyId siteId createdAt")
      .lean();

    if (!pendingRequests.length) {
      return;
    }

    const companyIds = [...new Set(pendingRequests.map((request) => request.companyId))];
    const settings = await CompnaySetting.find({
      companyId: { $in: companyIds },
      isDeleted: 0,
    })
      .select("companyId profileUpdateThreshold")
      .lean();

    const thresholdByCompanyId = new Map<string, number>(
      settings.map((setting) => [
        String(setting.companyId),
        setting.profileUpdateThreshold ?? DEFAULT_PROFILE_UPDATE_THRESHOLD_MINUTES,
      ])
    );

    const thresholdExpiredRequests = pendingRequests.filter((request) => {
      const thresholdMinutes =
        thresholdByCompanyId.get(String(request.companyId)) ?? DEFAULT_PROFILE_UPDATE_THRESHOLD_MINUTES;
      const createdAtMs = new Date(request.createdAt).getTime();
      return createdAtMs + thresholdMinutes * 60 * 1000 <= nowMs;
    });

    if (!thresholdExpiredRequests.length) {
      return;
    }

    const relatedUserIds = new Set<string>();
    for (const request of thresholdExpiredRequests) {
      relatedUserIds.add(String(request.companyId));
      relatedUserIds.add(String(request.siteId));
      relatedUserIds.add(String(request.guardId));
    }

    const activeUsers = await User.find({
      _id: { $in: [...relatedUserIds] },
      isActive: 1,
      isDeleted: 0,
    })
      .select("_id name companyId")
      .lean();

    const activeUserById = new Map(activeUsers.map((user) => [String(user._id), user]));

    const requestsToEscalate = thresholdExpiredRequests.filter((request) => {
      const companyUser = activeUserById.get(String(request.companyId));
      const siteUser = activeUserById.get(String(request.siteId));
      const guardUser = activeUserById.get(String(request.guardId));

      if (!companyUser || !siteUser || !guardUser) {
        return false;
      }

      return String(guardUser.companyId) === String(request.companyId);
    });

    if (!requestsToEscalate.length) {
      return;
    }

    await ProfileUpdateRequest.bulkWrite(
      requestsToEscalate.map((request) => ({
        updateOne: {
          filter: {
            _id: request._id,
            status: ProfileUpdateStatus.PENDING,
            siteStatus: ProfileUpdateStatus.PENDING,
          },
          update: {
            $set: {
              siteStatus: ProfileUpdateStatus.ESCALATED,
              escalatedAt: now,
            },
          },
        },
      }))
    );

    await Promise.allSettled(
      requestsToEscalate.map(async (request) => {
        const guardUser = activeUserById.get(String(request.guardId));
        try {
          await sendNotification({
            senderId: String(request.siteId),
            recipientId: String(request.companyId),
            notificationType: NotificationType.PROFILE_UPDATE_ESCALATED,
            profileRequestId: String(request._id),
            message: `A profile update request for guard ${guardUser?.name || "Guard"} has been escalated to the company.`,
          });
        } catch (notificationError) {
          console.error(`Failed to send escalation notification for profile request ${request._id}:`, notificationError);
        }
      })
    );
  } catch (error) {
    console.error("Error in profile update request escalation cron:", error);
  } finally {
    await releaseLock(lock);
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
    "* * * * *", // Run every 30 minutes
    async () => {
      await processProfileUpdateRequestEscalation();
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

  console.log("Profile update request crons initialized (escalation and schedule-based transfer)");
};
