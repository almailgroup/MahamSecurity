import cron from "node-cron";
import { ProfileUpdateRequest } from "../models/profileUpdateRequestModel";
import { User } from "../models/userModel";
import { CompnaySetting } from "../models/SettingModel";
import { ProfileUpdateStatus, NotificationType, IsSiteTransfer } from "../utils/enum";
import { sendNotification } from "../controllers/notification/notificationController";
import { Company } from "../models/companyModel";
import { Scheduling } from "../models/schedulingModel";
import { Guard } from "../models/guardModel";
import { SiteSupervisor } from "../models/siteSupervisorModel";
import { acquireLock, releaseLock } from "../utils/redisLock";
import moment from "moment-timezone";
import { AccountDeleteRequest } from "../models/accountDeleteRequestModel";
import { AccountDeleteRequestStatus, UserType } from "../utils/enum";
import { getSiteSupervisorUserIdsForSite } from "../utils/helper/siteSupervisorHelper";
import {
  handleGuardSiteChangeForChat,
  handleSiteSupervisorReassignedForChat,
} from "../utils/helper/chatSiteChangeHelper";
import { io } from "../server";
import { Types } from "mongoose";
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
      .select("_id guardId companyId siteManagementId createdAt")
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

    // Escalate when threshold expired OR no active site supervisor on the request's site
    const dueByThresholdOrNoSupervisor: typeof pendingRequests = [];
    for (const request of pendingRequests) {
      const thresholdMinutes =
        thresholdByCompanyId.get(String(request.companyId)) ?? DEFAULT_PROFILE_UPDATE_THRESHOLD_MINUTES;
      const createdAtMs = new Date(request.createdAt).getTime();
      const thresholdExpired = createdAtMs + thresholdMinutes * 60 * 1000 <= nowMs;

      let noActiveSupervisor = false;
      if (request.siteManagementId) {
        const supervisors = await getSiteSupervisorUserIdsForSite(
          request.siteManagementId,
          request.companyId
        );
        noActiveSupervisor = supervisors.length === 0;
      }

      if (thresholdExpired || noActiveSupervisor) {
        dueByThresholdOrNoSupervisor.push(request);
      }
    }

    if (!dueByThresholdOrNoSupervisor.length) {
      return;
    }

    const relatedUserIds = new Set<string>();
    for (const request of dueByThresholdOrNoSupervisor) {
      relatedUserIds.add(String(request.companyId));
      relatedUserIds.add(String(request.siteManagementId));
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

    const requestsToEscalate = dueByThresholdOrNoSupervisor.filter((request) => {
      const companyUser = activeUserById.get(String(request.companyId));
      const siteUser = activeUserById.get(String(request.siteManagementId));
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
            senderId: String(request.siteManagementId),
            recipientId: String(request.companyId),
            notificationType: NotificationType.PROFILE_UPDATE_ESCALATED,
            profileRequestId: String(request._id),
            guardId: String(request.guardId),
            siteManagementId: request.siteManagementId,
            message: `A profile update request for employee ${guardUser?.name || "Employee"} has been escalated to the company.`,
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

const DEFAULT_ACCOUNT_DELETE_THRESHOLD_MINUTES = 2880;
const ACCOUNT_DELETE_ESCALATION_CRON_LOCK_KEY = "lock:account-delete:cron:escalation";
const ACCOUNT_DELETE_ESCALATION_CRON_LOCK_TTL_MS = 5 * 60 * 1000;

const processAccountDeleteRequestEscalation = async () => {
  const lock = await acquireLock(
    ACCOUNT_DELETE_ESCALATION_CRON_LOCK_KEY,
    ACCOUNT_DELETE_ESCALATION_CRON_LOCK_TTL_MS
  );
  if (!lock) {
    console.log("Account delete request escalation cron skipped: lock not acquired");
    return;
  }

  try {
    const now = new Date();
    const nowMs = now.getTime();

    const pendingRequests = await AccountDeleteRequest.find({
      status: AccountDeleteRequestStatus.PENDING,
      siteStatus: AccountDeleteRequestStatus.PENDING,
      isDeleted: 0,
    })
      .select("_id userId companyId siteManagementId createdAt")
      .lean();

    if (!pendingRequests.length) {
      return;
    }

    const companyIds = [...new Set(pendingRequests.map((request) => request.companyId).filter(Boolean))];
    const settings = await CompnaySetting.find({
      companyId: { $in: companyIds },
      isDeleted: 0,
    })
      .select("companyId accountDeleteThreshold")
      .lean();

    const thresholdByCompanyId = new Map<string, number>(
      settings.map((setting) => [
        String(setting.companyId),
        (setting as any).accountDeleteThreshold ?? DEFAULT_ACCOUNT_DELETE_THRESHOLD_MINUTES,
      ])
    );

    const dueByThresholdOrNoSupervisor: typeof pendingRequests = [];
    for (const request of pendingRequests) {
      if (!request.companyId) continue;
      const thresholdMinutes =
        thresholdByCompanyId.get(String(request.companyId)) ??
        DEFAULT_ACCOUNT_DELETE_THRESHOLD_MINUTES;
      const createdAtMs = new Date(request.createdAt as Date).getTime();
      const thresholdExpired = createdAtMs + thresholdMinutes * 60 * 1000 <= nowMs;

      let noActiveSupervisor = !request.siteManagementId;
      if (request.siteManagementId) {
        const supervisors = await getSiteSupervisorUserIdsForSite(
          request.siteManagementId,
          request.companyId
        );
        noActiveSupervisor = supervisors.length === 0;
      }

      if (thresholdExpired || noActiveSupervisor) {
        dueByThresholdOrNoSupervisor.push(request);
      }
    }

    if (!dueByThresholdOrNoSupervisor.length) {
      return;
    }

    const relatedUserIds = new Set<string>();
    for (const request of dueByThresholdOrNoSupervisor) {
      relatedUserIds.add(String(request.companyId));
      if (request.siteManagementId) relatedUserIds.add(String(request.siteManagementId));
      relatedUserIds.add(String(request.userId));
    }

    const activeUsers = await User.find({
      _id: { $in: [...relatedUserIds] },
      isActive: 1,
      isDeleted: 0,
    })
      .select("_id name companyId")
      .lean();

    const activeUserById = new Map(activeUsers.map((user) => [String(user._id), user]));

    const requestsToEscalate = dueByThresholdOrNoSupervisor.filter((request) => {
      const companyUser = activeUserById.get(String(request.companyId));
      const guardUser = activeUserById.get(String(request.userId));
      if (!companyUser || !guardUser) return false;
      return String(guardUser.companyId) === String(request.companyId);
    });

    if (!requestsToEscalate.length) {
      return;
    }

    await AccountDeleteRequest.bulkWrite(
      requestsToEscalate.map((request) => ({
        updateOne: {
          filter: {
            _id: request._id,
            status: AccountDeleteRequestStatus.PENDING,
            siteStatus: AccountDeleteRequestStatus.PENDING,
            isDeleted: 0,
          },
          update: {
            $set: {
              siteStatus: AccountDeleteRequestStatus.ESCALATED,
              escalatedAt: now,
            },
          },
        },
      }))
    );

    await Promise.allSettled(
      requestsToEscalate.map(async (request) => {
        const guardUser = activeUserById.get(String(request.userId));
        try {
          await sendNotification({
            senderId: String(request.siteManagementId || request.companyId),
            recipientId: String(request.companyId),
            notificationType: NotificationType.ACCOUNT_DELETE_ESCALATED,
            siteManagementId: request.siteManagementId || undefined,
            message: `An account deletion request for employee ${guardUser?.name || "Employee"} has been escalated to the company.`,
          });
        } catch (notificationError) {
          console.error(
            `Failed to send escalation notification for account delete request ${request._id}:`,
            notificationError
          );
        }
      })
    );
  } catch (error) {
    console.error("Error in account delete request escalation cron:", error);
  } finally {
    await releaseLock(lock);
  }
};

const TRANSFER_CRON_LOCK_KEY = "lock:profile-update:cron:transfer";
const TRANSFER_CRON_LOCK_TTL_MS = 10 * 60 * 1000;

/**
 * Daily schedule-based site sync for guards and pending profile update requests.
 *
 * Runs once per company per local calendar day (tracked via lastScheduleTransferDate).
 *
 * Example: Guard A is scheduled 10-06 to 20-06 at Site X. On 19-06 they submit a
 * profile update request (siteStatus = PENDING, not yet escalated). When their next
 * active schedule starts at Site Y, this cron syncs the guard and moves that request
 * to Site Y. Escalated requests (siteStatus = ESCALATED) are never transferred.
 *
 * Flow per guard (each guard has only one active schedule at a time):
 * 1. Find today's active schedule for the company (company timezone)
 * 2. Compare active schedule siteId vs guard default siteId
 *    - Same → skip guard update
 *    - Different → update guard default siteId to active schedule siteId
 * 3. If a non-escalated pending request exists for that guard and its siteId differs
 *    from the active schedule site → transfer request to the active schedule site
 */
const processPendingRequestScheduleTransfer = async () => {
  // Prevent overlapping runs when the cron fires while a previous run is still in progress
  const lock = await acquireLock(TRANSFER_CRON_LOCK_KEY, TRANSFER_CRON_LOCK_TTL_MS);
  if (!lock) {
    console.log("Pending request schedule transfer skipped: lock not acquired");
    return;
  }

  try {
    const executionTime = new Date();

    // Load all active companies along with timezone and last processed date
    const companies = await Company.find({ isDeleted: 0 }).select("_id attendanceTimezone company lastScheduleTransferDate").lean();

    if (!companies.length) {
      return;
    }

    for (const company of companies) {
      const timezone = company.attendanceTimezone || "UTC";

      // Resolve today's date in the company's local timezone
      const companyTime = moment.tz(executionTime, timezone);
      const todayLocalDate = companyTime.format("YYYY-MM-DD");

      // Each company is processed at most once per local day
      if (company.lastScheduleTransferDate === todayLocalDate) {
        continue;
      }

      console.log(`Processing pending request schedule transfer for company ${company.company} for date ${todayLocalDate} in timezone ${timezone}`);

      const todayLocalStart = companyTime.clone().startOf("day").toDate();
      const todayLocalEnd = companyTime.clone().endOf("day").toDate();

      // Step 1: Find schedules starting today for this company
      const activeSchedules = await Scheduling.find({
        companyId: company.company,
        fromDate: { $gte: todayLocalStart, $lte: todayLocalEnd },
        isCancel: 1,
        isDeleted: 0,
      })
        .select("assigneeId siteManagementId assigneeUserType")
        .lean();

      for (const schedule of activeSchedules) {
        const guardId = String(schedule.assigneeId);

        // Schedule must have a site assigned
        if (!schedule.siteManagementId) {
          continue;
        }

        // Active user must exist
        const assigneeUser = await User.findOne({
          _id: schedule.assigneeId,
          isActive: 1,
          isDeleted: 0,
        }).select("name userType");
        if (!assigneeUser) {
          continue;
        }

        const scheduleSiteId = String(schedule.siteManagementId);
        const isSiteSupervisorSchedule =
          Number((schedule as any).assigneeUserType) === UserType.SITE_SUPERVISOR ||
          Number(assigneeUser.userType) === UserType.SITE_SUPERVISOR;

        // Site Supervisor: add schedule site to assignments (keep existing sites)
        if (isSiteSupervisorSchedule) {
          const siteUser = await User.findOne({
            _id: schedule.siteManagementId,
            isActive: 1,
            isDeleted: 0,
          });
          if (!siteUser) continue;

          const ssProfile = await SiteSupervisor.findOne({
            user: schedule.assigneeId,
            companyId: company.company,
          })
            .select("siteManagementIds")
            .lean();
          if (!ssProfile) continue;

          const alreadyAssigned = (ssProfile.siteManagementIds || []).some(
            (id) => String(id) === scheduleSiteId
          );
          if (!alreadyAssigned) {
            await SiteSupervisor.updateOne(
              { user: schedule.assigneeId, companyId: company.company },
              { $addToSet: { siteManagementIds: new Types.ObjectId(scheduleSiteId) } }
            );
            await handleSiteSupervisorReassignedForChat({
              siteSupervisorUserId: guardId,
              addedSiteManagementIds: [scheduleSiteId],
              io,
            });
            console.log(
              `Added site ${scheduleSiteId} to site supervisor ${guardId} from schedule start`
            );
          }
          continue;
        }

        // Step 2: Load guard profile siteId from the guard table
        const guardProfile = await Guard.findOne({ user: schedule.assigneeId })
          .select("siteManagementId")
          .lean();
        if (!guardProfile) {
          continue;
        }
        const guardSiteId = guardProfile.siteManagementId
          ? String(guardProfile.siteManagementId)
          : null;
        // console.log("guardSiteId", guardSiteId);
        // console.log("scheduleSiteId", scheduleSiteId);
        const guardSiteMatchesSchedule = guardSiteId && scheduleSiteId === guardSiteId;

        // Active schedule site must be a valid, active user before any sync or transfer
        const siteUser = await User.findOne({
          _id: schedule.siteManagementId,
          isActive: 1,
          isDeleted: 0,
        });

        if (!siteUser) {
          continue;
        }

        // Step 3: Update guard default site only when it differs from the active schedule site
        if (!guardSiteMatchesSchedule) {
          await Guard.updateOne(
            { user: schedule.assigneeId },
            { $set: { siteManagementId: schedule.siteManagementId } }
          );
          await handleGuardSiteChangeForChat({
            guardUserId: guardId,
            previousSiteId: guardSiteId,
            newSiteId: scheduleSiteId,
            io,
          });

          // Sync pending account delete request to the active schedule Site Management
          await AccountDeleteRequest.updateOne(
            {
              userId: schedule.assigneeId,
              companyId: company.company,
              status: AccountDeleteRequestStatus.PENDING,
            },
            {
              $set: {
                siteManagementId: schedule.siteManagementId,
              },
            }
          );
          console.log(
            `Updated guard ${guardId} default siteManagementId from ${guardSiteId} to ${scheduleSiteId}`
          );

          // Step 4: Transfer non-escalated pending requests to the active schedule site
          // Only siteStatus = PENDING — escalated requests stay with the company, not transferred
          const pendingRequest = await ProfileUpdateRequest.findOne({
            guardId: schedule.assigneeId,
            companyId: company.company,
            siteStatus: ProfileUpdateStatus.PENDING,
          });

          if (!pendingRequest) {
            continue;
          }

          console.log(
            `Transferring request ${pendingRequest._id} from site ${pendingRequest.siteManagementId} to active schedule site ${schedule.siteManagementId}`
          );

          // Resolve supervisors at notify time only — not stored on the request.
          const transferSupervisorIds = await getSiteSupervisorUserIdsForSite(
            schedule.siteManagementId,
            company.company
          );
          pendingRequest.previousSiteManagementId = pendingRequest.siteManagementId;
          pendingRequest.siteManagementId = schedule.siteManagementId as any;
          pendingRequest.isSiteTransfer = IsSiteTransfer.YES;
          pendingRequest.isSiteTransferAt = new Date();
          await pendingRequest.save();

          const transferRecipients = [
            String(schedule.siteManagementId),
            ...transferSupervisorIds.map(String),
          ];
          const uniqueTransferRecipients = [...new Set(transferRecipients)];
          const transferMessage = `Employee ${assigneeUser.name || "Employee"} has requested a profile update. Please review and approve.`;

          const transferSupervisorIdSet = new Set(
            transferSupervisorIds.map((id) => String(id))
          );
          for (const recipientId of uniqueTransferRecipients) {
            try {
              await sendNotification({
                senderId: pendingRequest.guardId.toString(),
                recipientId,
                notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
                profileRequestId: pendingRequest._id.toString(),
                message: transferMessage,
                siteManagementId: schedule.siteManagementId,
                siteSupervisorId: transferSupervisorIdSet.has(String(recipientId))
                  ? recipientId
                  : undefined,
              });
            } catch (notificationError) {
              console.error(
                `Failed to send transfer notification to ${recipientId} for request ${pendingRequest._id}:`,
                notificationError
              );
            }
          }
        } else {
          console.log("Guard site matches schedule site and no profile update request pending");
        }
      }

      // Mark this company as processed for today so the cron does not repeat the same work
      await Company.updateOne(
        { _id: company._id },
        { $set: { lastScheduleTransferDate: todayLocalDate } }
      );
    }
  } catch (error) {
    console.error("Error in pending request schedule transfer cron:", error);
  } finally {
    await releaseLock(lock);
  }
};

export const initializeProfileUpdateRequestCron = () => {
  cron.schedule(
    "*/30 * * * *", // Run every 30 minutes
    async () => {
      await processProfileUpdateRequestEscalation();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  cron.schedule(
    "*/30 * * * *", // Run every 30 minutes
    async () => {
      await processAccountDeleteRequestEscalation();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );

  cron.schedule(
    "*/30 * * * *", // Every 30 min — checks each company's local date and runs schedule transfer once per day
    async () => {
      await processPendingRequestScheduleTransfer();
    },
    {
      scheduled: true,
    }
  );

  console.log(
    "Profile update / account delete request crons initialized (escalation and schedule-based transfer)"
  );
};
