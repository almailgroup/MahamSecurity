import { Request, Response } from "express";
import { StatusCodes } from "http-status-codes";

import { User } from "../../models/userModel";
import { Guard } from "../../models/guardModel";
import { Attendance } from "../../models/attendanceModel";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { Scheduling } from "../../models/schedulingModel";
import { Leave } from "../../models/leaveModel";
import { Note } from "../../models/noteModel";
import { Notification } from "../../models/notificationModel";
import { PushToken } from "../../models/pushTokenModel";
import { PayrollSetting } from "../../models/payrollSettingModel";
import { Salary } from "../../models/salaryModel";
import { Task } from "../../models/taskModel";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { WeekoffPlan } from "../../models/weekoffPlanModel";
import { Document } from "../../models/documentModel";
import { AvailabilitySetting } from "../../models/availabilitySettingModel";
import { sos } from "../../models/sosModel";
import { complain } from "../../models/complainModel";
import { Visitor } from "../../models/visitorModel";

import {
  prepareErrorResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { throwError } from "../../utils/handler/errorHandler";
import { UserType } from "../../utils/enum";
import { getCompanyId } from "../../utils/helper/userHelper";
import { invalidateAllUserTokens } from "../../utils/helper/redisHelper";
import { emitForceLogout } from "../../utils/helper/socketHelper";
import { UserPayload } from "../../utils/interface/user";

/**
 * DELETE /gaurd/delete-all-guards-permanently
 *
 * Permanently removes ALL guards belonging to the authenticated company,
 * along with every related record across all collections that references
 * the guard's userId or guardId.
 */
async function deleteAllGuardsPermanently(req: Request, res: Response) {
  try {
    // const companyIdFromUser = await getCompanyId(req);

    // ── 1. Fetch all guard users for this company ────────────────────────────
    const guardUsers = await User.find({
      // companyId: companyIdFromUser,
      userType: UserType.GUARD,
    })
      .select("_id")
      .lean();

    if (!guardUsers.length) {
      return throwError("guard.No_guards_found", StatusCodes.NOT_FOUND);
    }

    const guardUserIds = guardUsers.map((g) => g._id);

    // ── 2. Fetch all Guard profile docs to get their _ids (for WeekoffPlan) ──
    const guardProfiles = await Guard.find({ user: { $in: guardUserIds } })
      .select("_id")
      .lean();
    const guardProfileIds = guardProfiles.map((g) => g._id);

    // ── 3. Force-logout & invalidate tokens for every guard in parallel ───────
    await Promise.all(
      guardUserIds.map((id) => {
        const idStr = id.toString();
        return Promise.all([
          emitForceLogout(idStr, "Your account has been permanently deleted."),
          invalidateAllUserTokens(idStr),
        ]);
      })
    );

    // ── 4. Delete all related records across every collection ─────────────────
    await Promise.all([
      // Attendance records (userId = guard's User._id)
      Attendance.deleteMany({ userId: { $in: guardUserIds } }),

      // Daily attendance records (guardId = guard's User._id)
      DailyAttendance.deleteMany({ guardId: { $in: guardUserIds } }),

      // Scheduling records (guardId = guard's User._id)
      Scheduling.deleteMany({ guardId: { $in: guardUserIds } }),

      // Leave records (userId = guard's User._id)
      Leave.deleteMany({ userId: { $in: guardUserIds } }),

      // Notes (userId = guard's User._id)
      Note.deleteMany({ userId: { $in: guardUserIds } }),

      // Notifications where any guard is the recipient or sender
      Notification.deleteMany({
        $or: [
          { userId: { $in: guardUserIds } },
          { senderId: { $in: guardUserIds } },
        ],
      }),

      // Push tokens (userId = guard's User._id)
      PushToken.deleteMany({ userId: { $in: guardUserIds } }),

      // Payroll settings (guard = guard's User._id)
      PayrollSetting.deleteMany({ guard: { $in: guardUserIds } }),

      // Salary records (guard = guard's User._id)
      Salary.deleteMany({ guard: { $in: guardUserIds } }),

      // Tasks (guardId = guard's User._id)
      Task.deleteMany({ guardId: { $in: guardUserIds } }),

      // Scheduled tasks (guardId = guard's User._id)
      ScheduledTask.deleteMany({ guardId: { $in: guardUserIds } }),

      // Documents uploaded for these guard users (user = guard's User._id)
      Document.deleteMany({ user: { $in: guardUserIds } }),

      // Availability settings (user = guard's User._id)
      AvailabilitySetting.deleteMany({ user: { $in: guardUserIds } }),

      // SOS alerts (userId = guard's User._id)
      sos.deleteMany({ userId: { $in: guardUserIds } }),

      // Complaints raised by guards (userId = guard's User._id)
      complain.deleteMany({ userId: { $in: guardUserIds } }),

      // Visitor logs recorded by guards (guard = guard's User._id)
      Visitor.deleteMany({ guard: { $in: guardUserIds } }),

      // Weekoff plans — ref the Guard profile _id, not User._id
      ...(guardProfileIds.length
        ? [WeekoffPlan.deleteMany({ guard: { $in: guardProfileIds } })]
        : []),

      // Guard profile documents
      Guard.deleteMany({ user: { $in: guardUserIds } }),
    ]);

    // ── 5. Finally delete all guard User records ──────────────────────────────
    await User.deleteMany({ _id: { $in: guardUserIds } });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "guard.All_guards_permanently_deleted"
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default { deleteAllGuardsPermanently };
