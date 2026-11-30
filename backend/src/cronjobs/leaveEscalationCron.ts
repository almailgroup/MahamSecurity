import cron from "node-cron";
import { Leave } from "../models/leaveModel";
import { User } from "../models/userModel";
import { CompnaySetting } from "../models/SettingModel";
import { LeaveApprovalStatus, NotificationType, UserType } from "../utils/enum";
import { acquireLock, releaseLock } from "../utils/redisLock";
import { sendNotificationToCompanyAndSupervisors } from "../utils/helper/notificationHelper";
import { hasActiveSiteSupervisorForLeave } from "../services/leaveApprovalService";

const DEFAULT_LEAVE_ESCALATION_THRESHOLD_MINUTES = 2880;
const LEAVE_ESCALATION_CRON_LOCK_KEY = "lock:leave:cron:escalation";
const LEAVE_ESCALATION_CRON_LOCK_TTL_MS = 5 * 60 * 1000;

const processLeaveEscalation = async () => {
  const lock = await acquireLock(
    LEAVE_ESCALATION_CRON_LOCK_KEY,
    LEAVE_ESCALATION_CRON_LOCK_TTL_MS
  );
  if (!lock) {
    console.log("Leave escalation cron skipped: lock not acquired");
    return;
  }

  try {
    const now = new Date();
    const nowMs = now.getTime();

    const pendingLeaves = await Leave.find({
      isDeleted: 0,
      isCancelled: { $ne: true },
      siteStatus: LeaveApprovalStatus.PENDING,
      companyStatus: LeaveApprovalStatus.PENDING,
    })
      .select("_id userId leaveDate createdAt siteStatus companyStatus")
      .lean();

    if (!pendingLeaves.length) {
      return;
    }

    const guardIds = [...new Set(pendingLeaves.map((leave) => String(leave.userId)))];
    const guards = await User.find({
      _id: { $in: guardIds },
      isDeleted: 0,
      isActive: 1,
    })
      .select("_id name companyId userType")
      .lean();

    const guardById = new Map(guards.map((guard) => [String(guard._id), guard]));

    const companyIds = [
      ...new Set(guards.map((guard) => String(guard.companyId)).filter(Boolean)),
    ];
    const settings = await CompnaySetting.find({
      companyId: { $in: companyIds },
      isDeleted: 0,
    })
      .select("companyId leaveEscalationThreshold")
      .lean();

    const thresholdByCompanyId = new Map<string, number>(
      settings.map((setting) => [
        String(setting.companyId),
        (setting as any).leaveEscalationThreshold ?? DEFAULT_LEAVE_ESCALATION_THRESHOLD_MINUTES,
      ])
    );

    const leavesToEscalate: Array<{
      leaveId: string;
      companyId: string;
      guardName: string;
    }> = [];

    for (const leave of pendingLeaves) {
      const guard = guardById.get(String(leave.userId));
      if (!guard?.companyId) continue;

      // Site Supervisor subjects skip site approval — should not be pending at site.
      if (guard.userType === UserType.SITE_SUPERVISOR) continue;

      const companyId = String(guard.companyId);
      const thresholdMinutes =
        thresholdByCompanyId.get(companyId) ?? DEFAULT_LEAVE_ESCALATION_THRESHOLD_MINUTES;
      if (!leave.createdAt) continue;
      const createdAtMs = new Date(leave.createdAt).getTime();
      const thresholdExpired = createdAtMs + thresholdMinutes * 60 * 1000 <= nowMs;

      const ssCheck = await hasActiveSiteSupervisorForLeave(
        leave.userId,
        companyId,
        leave.leaveDate || []
      );

      if (thresholdExpired || !ssCheck.hasSupervisor) {
        leavesToEscalate.push({
          leaveId: String(leave._id),
          companyId,
          guardName: guard.name || "Employee",
        });
      }
    }

    if (!leavesToEscalate.length) {
      return;
    }

    await Leave.bulkWrite(
      leavesToEscalate.map((item) => ({
        updateOne: {
          filter: {
            _id: item.leaveId,
            isDeleted: 0,
            isCancelled: { $ne: true },
            siteStatus: LeaveApprovalStatus.PENDING,
            companyStatus: LeaveApprovalStatus.PENDING,
          },
          update: {
            $set: {
              siteStatus: LeaveApprovalStatus.ESCALATED,
              escalatedAt: now,
            },
          },
        },
      }))
    );

    await Promise.allSettled(
      leavesToEscalate.map(async (item) => {
        try {
          await sendNotificationToCompanyAndSupervisors(
            item.companyId,
            {
              senderId: item.companyId,
              leaveId: item.leaveId,
              notificationType: NotificationType.LEAVE_ESCALATED,
              message: `A leave request for employee ${item.guardName} has been escalated to the company.`,
            },
            "leave"
          );
        } catch (notificationError) {
          console.error(
            `Failed to send leave escalation notification for leave ${item.leaveId}:`,
            notificationError
          );
        }
      })
    );
  } catch (error) {
    console.error("Error in leave escalation cron:", error);
  } finally {
    await releaseLock(lock);
  }
};

export const initializeLeaveEscalationCron = () => {
  cron.schedule(
    "*/30 * * * *",
    async () => {
      await processLeaveEscalation();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );
};

export { processLeaveEscalation };
