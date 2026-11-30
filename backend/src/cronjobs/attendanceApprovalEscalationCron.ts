import cron from "node-cron";
import { AttendanceApproval } from "../models/attendanceApprovalModel";
import { CompnaySetting } from "../models/SettingModel";
import { AttendanceApprovalStatus, AttendanceApprovalType, NotificationType } from "../utils/enum";
import { acquireLock, releaseLock } from "../utils/redisLock";
import { sendNotificationToCompanyAndSupervisors } from "../utils/helper/notificationHelper";
import { getSiteSupervisorUserIdsForSite } from "../utils/helper/siteSupervisorHelper";
import { User } from "../models/userModel";

const DEFAULT_ATTENDANCE_APPROVAL_ESCALATION_THRESHOLD_MINUTES = 2880;
const ATTENDANCE_APPROVAL_ESCALATION_CRON_LOCK_KEY = "lock:attendanceApproval:cron:escalation";
const ATTENDANCE_APPROVAL_ESCALATION_CRON_LOCK_TTL_MS = 5 * 60 * 1000;

const processAttendanceApprovalEscalation = async () => {
  const lock = await acquireLock(
    ATTENDANCE_APPROVAL_ESCALATION_CRON_LOCK_KEY,
    ATTENDANCE_APPROVAL_ESCALATION_CRON_LOCK_TTL_MS
  );
  if (!lock) {
    console.log("Attendance approval escalation cron skipped: lock not acquired");
    return;
  }

  try {
    const now = new Date();
    const nowMs = now.getTime();

    const pendingApprovals = await AttendanceApproval.find({
      isDeleted: 0,
      siteStatus: AttendanceApprovalStatus.PENDING,
      companyStatus: AttendanceApprovalStatus.PENDING,
    })
      .select(
        "_id attendanceId guardId companyId siteManagementId schedulingId type createdAt siteStatus companyStatus"
      )
      .lean();

    if (!pendingApprovals.length) {
      return;
    }

    const companyIds = [
      ...new Set(pendingApprovals.map((approval) => String(approval.companyId)).filter(Boolean)),
    ];
    const settings = await CompnaySetting.find({
      companyId: { $in: companyIds },
      isDeleted: 0,
    })
      .select("companyId attendanceApprovalEscalationThreshold")
      .lean();

    const thresholdByCompanyId = new Map<string, number>(
      settings.map((setting) => [
        String(setting.companyId),
        (setting as any).attendanceApprovalEscalationThreshold ??
          DEFAULT_ATTENDANCE_APPROVAL_ESCALATION_THRESHOLD_MINUTES,
      ])
    );

    const guardIds = [...new Set(pendingApprovals.map((approval) => String(approval.guardId)))];
    const guards = await User.find({
      _id: { $in: guardIds },
      isDeleted: 0,
    })
      .select("_id name")
      .lean();
    const guardNameById = new Map(guards.map((guard) => [String(guard._id), guard.name || "Employee"]));

    const approvalsToEscalate: Array<{
      approvalId: string;
      attendanceId: string;
      companyId: string;
      siteManagementId: string;
      schedulingId: string;
      approvalType: AttendanceApprovalType;
      guardId: string;
      guardName: string;
    }> = [];

    for (const approval of pendingApprovals) {
      const companyId = String(approval.companyId);
      const thresholdMinutes =
        thresholdByCompanyId.get(companyId) ??
        DEFAULT_ATTENDANCE_APPROVAL_ESCALATION_THRESHOLD_MINUTES;

      if (!approval.createdAt) continue;
      const createdAtMs = new Date(approval.createdAt).getTime();
      const thresholdExpired = createdAtMs + thresholdMinutes * 60 * 1000 <= nowMs;

      const supervisors = await getSiteSupervisorUserIdsForSite(
        approval.siteManagementId,
        approval.companyId
      );
      const noActiveSs = supervisors.length === 0;

      if (thresholdExpired || noActiveSs) {
        approvalsToEscalate.push({
          approvalId: String(approval._id),
          attendanceId: String(approval.attendanceId),
          companyId,
          siteManagementId: String(approval.siteManagementId),
          schedulingId: String(approval.schedulingId),
          approvalType: approval.type as AttendanceApprovalType,
          guardId: String(approval.guardId),
          guardName: guardNameById.get(String(approval.guardId)) || "Employee",
        });
      }
    }

    if (!approvalsToEscalate.length) {
      return;
    }

    await AttendanceApproval.bulkWrite(
      approvalsToEscalate.map((item) => ({
        updateOne: {
          filter: {
            _id: item.approvalId,
            isDeleted: 0,
            siteStatus: AttendanceApprovalStatus.PENDING,
            companyStatus: AttendanceApprovalStatus.PENDING,
          },
          update: {
            $set: {
              siteStatus: AttendanceApprovalStatus.ESCALATED,
              escalatedAt: now,
            },
          },
        },
      }))
    );

    await Promise.allSettled(
      approvalsToEscalate.map(async (item) => {
        try {
          await sendNotificationToCompanyAndSupervisors(
            item.companyId,
            {
              senderId: item.guardId,
              notificationType: NotificationType.ATTENDANCE_APPROVAL_ESCALATED,
              attendanceId: item.attendanceId,
              schedulingId: item.schedulingId,
              approvalType: item.approvalType,
              siteManagementId: item.siteManagementId,
              message: item.approvalType === AttendanceApprovalType.EARLY_CHECK_OUT
                ? `Early check-out request for ${item.guardName} has been escalated.`
                : `Late check-in request for ${item.guardName} has been escalated.`,
            },
            "attendance"
          );
        } catch (notificationError) {
          console.error(
            `Failed to send attendance approval escalation notification for ${item.approvalId}:`,
            notificationError
          );
        }
      })
    );
  } catch (error) {
    console.error("Error in attendance approval escalation cron:", error);
  } finally {
    await releaseLock(lock);
  }
};

export const initializeAttendanceApprovalEscalationCron = () => {
  cron.schedule(
    "*/30 * * * *",
    async () => {
      await processAttendanceApprovalEscalation();
    },
    {
      scheduled: true,
      timezone: "UTC",
    }
  );
};

export { processAttendanceApprovalEscalation };
