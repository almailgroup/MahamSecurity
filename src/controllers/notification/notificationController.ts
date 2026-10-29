import { Request, Response } from "express";
import { Notification } from "../../models/notificationModel";
import {
  AttendanceApprovalType,
  ComplainStatus,
  NotificationType,
  TaskStatus,
  UserType,
} from "../../utils/enum";
import { AttendanceApproval } from "../../models/attendanceApprovalModel";
import { UserPayload } from "../../utils/interface/user";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import {
  createAndSubscribeNotification,
  createNotification,
  deleteAndUnsubscribeNotifcation,
  firebaseNotification,
  incidentReportNotificationLookupStages,
} from "../../utils/helper/notificationHelper";
import { throwError } from "../../utils/handler/errorHandler";
import mongoose from "mongoose";
import { User } from "../../models/userModel";
import { emitNotificationToUser } from "../../utils/helper/socketHelper";
import moment from "moment";
import { ScheduledTask } from "../../models/scheduledTaskModel";
import { Leave } from "../../models/leaveModel";
import { Scheduling } from "../../models/schedulingModel";
import { complain } from "../../models/complainModel";
import { SupportTicket } from "../../models/supportTicketModel";
import { getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { resolveAttendanceZone } from "../../utils/helper/attendanceDateHelper";
import {
  isCheckInApprovalType,
  isCheckOutApprovalType,
} from "../../utils/helper/attendanceApprovalTypeHelper";

const resolveAttendanceApprovalType = async (
  approvalType: number | undefined,
  attendanceId: string | mongoose.Types.ObjectId | undefined
): Promise<AttendanceApprovalType | undefined> => {
  if (
    approvalType != null &&
    (isCheckInApprovalType(approvalType) || isCheckOutApprovalType(approvalType))
  ) {
    return approvalType as AttendanceApprovalType;
  }
  if (!attendanceId) return undefined;

  const approval = await AttendanceApproval.findOne({ attendanceId, isDeleted: 0 })
    .sort({ createdAt: -1 })
    .select("type")
    .lean();

  return approval?.type as AttendanceApprovalType | undefined;
};

const peerVerificationPushCopy = (
  data: { contents?: Record<string, { title?: string; description?: string }>; message?: string },
  language: string | undefined,
  fallbackTitle: string,
  fallbackBody: string
) => {
  const contents = data.contents;
  const lang = language && contents?.[language]?.description ? language : "en";
  const localized = contents?.[lang] || contents?.en;
  const body = localized?.description || data.message || fallbackBody;
  return {
    title: localized?.title || fallbackTitle,
    body,
    contents,
    message: contents?.en?.description || body,
  };
};

// Send notification
export const sendNotification = async (data: any) => {
  const {
    senderId,
    recipientId,
    notificationType,
    message,
    taskMongoId,
    scheduledTaskId,
    address,
    location,
    taskStatus,
    leaveId,
    schedulingId,
    complainId,
    ticketId,
    attendanceId,
    siteId,
    siteManagementId,
    siteSupervisorId,
    sosId,
    profileRequestId,
    incidentReportId,
    rejectionReason,
    guardId,
    approvalType,
    manualEntryRequestId,
    penaltyId,
    selfieReminderId,
    peerVerificationId,
    announcementId,
    policyId,
    deliveryId,
  } = data;
  let title = data.title || "";
  let body = "";
  let notification;
  let apns;
  let android;
  const receiverData = await User.findOne({ _id: recipientId });
  const senderData = senderId ? await User.findOne({ _id: senderId }) : null;
  // Legacy `siteId` maps to Site Management; siteSupervisorId is optional context.
  const resolvedSiteManagementId = siteManagementId ?? siteId;
  const resolvedSiteSupervisorId =
    siteSupervisorId ??
    (senderData?.userType === UserType.SITE_SUPERVISOR ? senderId : undefined);
  switch (Number(notificationType)) {
    case NotificationType.SOS_NOTIFICATION: {
      title = "SOS Alert Triggered!";
      const messagePart = (message && message !== "undefined" && message !== "null") ? `: "${message}"` : "";
      body = `SOS Alert from ${senderData?.name || "someone"}${messagePart} — Please respond immediately at ${address?.fullAddress || ""}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message,
        notificationType: NotificationType.SOS_NOTIFICATION,
        address,
        location,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        sosId,
      });
      notification = {
        ...notification?.toObject?.(),
        sound: "emergency_alert",
        channel_id: "emergency_channel",
      };
      android = {
        priority: "high",
        ttl: 2419200,
        notification: {
          channel_id: "emergency_channel",
          sound: "emergency_alert",
        },
      };
      apns = {
        payload: {
          aps: {
            sound: "emergency_alert.caf",
            alert: {
              title: "EMERGENCY!",
              body: "This is an emergency alert.",
            },
          },
        },
      };
      break;
    }

    case NotificationType.SOS_RESPONSE: {
      title = "New Response on SOS Alert";
      body = `${senderData?.name} replied to your SOS Alert: "${message}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SOS_RESPONSE,
        sosId,
      });
      break;
    }

    case NotificationType.TASK_SCHEDULED: {
      const findTaskScheduled: any = await ScheduledTask.findOne({ _id: taskMongoId })
        .populate("taskId", "title description")
        .populate("guardId", "name email")
        .populate("siteSupervisorId", "name email");
      const companyUserId =
        senderData?.userType === UserType.COMPANY
          ? senderData?._id
          : senderData?.companyId || receiverData?.companyId;
      const companyAttendanceTz = companyUserId
        ? await getCompanyAttendanceTimezone(String(companyUserId))
        : "UTC";
      const attendanceZone = resolveAttendanceZone(companyAttendanceTz);
      const schedulingDate = moment
        .tz(findTaskScheduled.startDate, attendanceZone)
        .format("DD-MM-YYYY");

      const assigneeName = findTaskScheduled?.userType === UserType.SITE_SUPERVISOR
        ? (findTaskScheduled?.siteSupervisorId?.name || "the site")
        : (findTaskScheduled?.guardId?.name || "the employee");

      title = "Task Scheduled";
      body = `${senderData?.name} has assigned the task "${findTaskScheduled?.taskId?.title}" to ${assigneeName} — ${findTaskScheduled?.taskId?.description} on ${schedulingDate}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.TASK_SCHEDULED,
        taskId: taskMongoId,
      });
      break;
    }

    case NotificationType.TASK_STATUS_UPDATE: {
      const findTaskStatus: any = await ScheduledTask.findOne({ _id: taskMongoId })
        .populate("taskId", "title description")
        .populate("guardId", "name email");
      const statusText =
        taskStatus === TaskStatus.PENDING
          ? "Pending"
          : taskStatus === TaskStatus.IN_PROGRESS
            ? "In Progress"
            : taskStatus === TaskStatus.COMPLETED
              ? "Completed"
              : taskStatus === TaskStatus.RESCHEDULED
                ? "Rescheduled"
                : "Canceled";

      title = "Task Status Updated";
      body = `${senderData?.name} marked '${findTaskStatus?.taskId?.title}' as ${statusText}`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.TASK_STATUS_UPDATE,
        taskId: taskMongoId,
        taskStatus,
      });
      break;
    }

    case NotificationType.TASK_APPROVED:
    case NotificationType.TASK_RESCHEDULED: {
      const isApproved = notificationType === NotificationType.TASK_APPROVED;
      const findTask: any = await ScheduledTask.findOne({ _id: taskMongoId })
        .populate("taskId", "title description");
      const taskTitle = findTask?.taskId?.title || "Task";
      const approverName = senderData?.name || "Someone";
      
      title = isApproved ? "Task Approved" : "Task Rescheduled";
      body = isApproved 
        ? `Your task '${taskTitle}' has been approved by ${approverName}.`
        : `Your task '${taskTitle}' has been rescheduled by ${approverName}.`;
      
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType,
        taskId: taskMongoId,
        scheduledTaskId,
      });
      break;
    }

    case NotificationType.TASK_REMINDER: {
      const findTask: any = await ScheduledTask.findOne({ _id: taskMongoId })
        .populate("taskId", "title description");
      title = "Task Reminder";
      body = `Reminder: Please perform your task "${findTask?.taskId?.title}"`;

      notification = await createNotification({
        userId: recipientId,
        userType: receiverData?.userType,
        message: body,
        notificationType: NotificationType.TASK_REMINDER,
        taskId: taskMongoId,
      });
      break;
    }

    case NotificationType.LEAVE_APPLIED:
    case NotificationType.LEAVE_APPLIED_ON_BEHALF: {
      const leaveData: any = await Leave.findOne({ _id: leaveId }).populate("userId", "name");
      const isOnBehalf = notificationType === NotificationType.LEAVE_APPLIED_ON_BEHALF;
      // Prefer leave subject name so company/site see whose leave it is
      // (e.g. after site supervisor approval, sender may not be the guard).
      const leaveSubjectName = leaveData?.userId?.name || senderData?.name;

      title = isOnBehalf ? "Leave Assigned on Your Behalf" : "New Leave Request Received";
      body = isOnBehalf
        ? `${senderData?.name} has applied leave on ${receiverData?.userType == UserType.GUARD ? "Your" : leaveData?.userId?.name
        } behalf for ${leaveData?.totalDays ?? 0} days.`
        : `${leaveSubjectName} has submitted a leave request for ${leaveData?.totalDays ?? 0} days.` +
        ([UserType.COMPANY, UserType.COMPANY_ROLE].includes(receiverData?.userType)
          ? " Please review the request and take appropriate action."
          : "");

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        leaveId,
      });
      break;
    }

    case NotificationType.APPROVE_LEAVE: {
      const leaveData: any = await Leave.findOne({ _id: leaveId }).populate("userId", "name");
      const leaveSubjectId = String(leaveData?.userId?._id || leaveData?.userId || "");
      const isLeaveSubject =
        Boolean(leaveSubjectId) && String(recipientId) === leaveSubjectId;
      title = "Leave Application Submitted";
      body = `${isLeaveSubject ? "Your" : leaveData?.userId?.name || "Employee"} leave has been approved by ${senderData?.name}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.APPROVE_LEAVE,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        leaveId,
      });
      break;
    }

    case NotificationType.REJECT_LEAVE: {
      const leaveData: any = await Leave.findOne({ _id: leaveId }).populate("userId", "name");
      const leaveSubjectId = String(leaveData?.userId?._id || leaveData?.userId || "");
      const isLeaveSubject =
        Boolean(leaveSubjectId) && String(recipientId) === leaveSubjectId;
      title = "Leave Application Submitted";
      body = `${isLeaveSubject ? "Your" : leaveData?.userId?.name || "Employee"} leave has been rejected by ${senderData?.name}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.REJECT_LEAVE,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        leaveId,
      });
      break;
    }

    case NotificationType.CANCEL_LEAVE: {
      const leaveData: any = await Leave.findOne({ _id: leaveId }).populate("userId", "name");
      const leaveSubjectId = String(leaveData?.userId?._id || leaveData?.userId || "");
      const isLeaveSubject =
        Boolean(leaveSubjectId) && String(recipientId) === leaveSubjectId;
      title = "Leave Cancelled";
      body = `${isLeaveSubject ? "Your" : leaveData?.userId?.name || "Employee"} leave has been cancelled by ${senderData?.name}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.CANCEL_LEAVE,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        leaveId,
      });
      break;
    }

    case NotificationType.LEAVE_PENDING_REMINDER: {
      const leaveData: any = await Leave.findOne({ _id: leaveId }).populate("userId", "name");
      title = "Pending Leave Reminder";
      body = `${leaveData?.userId?.name || "An employee"} has a pending leave request for ${leaveData?.totalDays ?? 0} day(s). Please review and take action.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.LEAVE_PENDING_REMINDER,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        leaveId,
      });
      break;
    }

    case NotificationType.LEAVE_ESCALATED: {
      const leaveData: any = await Leave.findOne({ _id: leaveId }).populate("userId", "name");
      title = "Leave Request Escalated";
      body =
        message ||
        `A leave request for ${leaveData?.userId?.name || "an employee"} has been escalated to the company.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.LEAVE_ESCALATED,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        leaveId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.SCHEDULING_CREATED: {
      const schedulingData: any = await Scheduling.findOne({ _id: schedulingId }).populate(
        "assigneeId",
        "name"
      );
      const fromDate = schedulingData?.fromDate
        ? moment(schedulingData?.fromDate).format("DD MMM YYYY")
        : "";
      const toDate = schedulingData?.toDate
        ? moment(schedulingData?.toDate).format("DD MMM YYYY")
        : "";
      title = "New Scheduling Assigned";
      body = `A new scheduling has been assigned to ${receiverData?.userType == UserType.GUARD ? "You" : schedulingData?.assigneeId?.name
        } from ${fromDate} to ${toDate}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.SCHEDULING_CREATED,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        schedulingId,
      });
      break;
    }

    case NotificationType.COMPLAIN: {
      const complainData = await complain.findOne({ _id: complainId });
      const senderName = senderData?.name || "Someone";
      const subject = complainData?.subject || complainData?.complainNumber || "a complaint";
      title = "New Complaint Raised";
      body = `${senderName} raised a complaint titled "${subject}". Please review it.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.COMPLAIN,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        complainId,
      });
      break;
    }

    case NotificationType.COMPLAIN_STATUS_UPDATE: {
      const complainData = await complain.findOne({ _id: complainId });
      const statusText =
        complainData?.status === ComplainStatus.IN_PROGRESS
          ? "In Progress"
          : complainData?.status === ComplainStatus.RESOLVED
            ? "Resolved"
            : "In Progress";

      const senderName = senderData?.name || "Someone";
      const subject = complainData?.subject || complainData?.complainNumber || "your complaint";
      title = "Complaint Status Updated";
      body = `Complaint "${subject}" has been marked as "${statusText}" by ${senderName}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.COMPLAIN_STATUS_UPDATE,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        complainId,
        complainStatus: complainData?.status,
      });
      break;
    }

    case NotificationType.COMPLAIN_ESCALATED: {
      const complainData = await complain.findOne({ _id: complainId });
      const senderName = senderData?.name || "your supervisor";
      const subject = complainData?.subject || complainData?.complainNumber || "your complaint";
      title = "Complaint Escalated";
      body = `Your complaint "${subject}" has been escalated to higher authority by ${senderName}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.COMPLAIN_ESCALATED,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        complainId,
        complainStatus: complainData?.status,
      });
      break;
    }

    case NotificationType.COMPLAIN_REPLY: {
      const complainData = await complain.findOne({ _id: complainId });
      const senderName = senderData?.name || "Someone";
      const subject = complainData?.subject || complainData?.complainNumber || "your complaint";
      title = "New Reply on Complaint";
      body = `${senderName} replied to your complaint "${subject}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.COMPLAIN_REPLY,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        complainId,
        complainStatus: complainData?.status,
      });
      break;
    }

    case NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE: {
      const complainData = await complain.findOne({ _id: complainId });
      const statusText =
        complainData?.status === ComplainStatus.IN_PROGRESS
          ? "In Progress"
          : complainData?.status === ComplainStatus.RESOLVED
            ? "Resolved"
            : "In Progress";

      const senderName = senderData?.name || "Someone";
      const subject = complainData?.subject || complainData?.complainNumber || "your complaint";
      title = "Complaint Replied & Status Updated";
      body = `${senderName} replied to your complaint "${subject}" and marked it as "${statusText}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.COMPLAIN_REPLY_AND_STATUS_UPDATE,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        complainId,
        complainStatus: complainData?.status,
      });
      break;
    }

    case NotificationType.COMPLAIN_ASSIGNED: {
      const complainData = await complain.findOne({ _id: complainId });
      const subject = complainData?.subject || complainData?.complainNumber || "your complaint";
      title = "Complaint Assigned";
      body = `Complaint "${subject}" has been assigned to you.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        message: body,
        notificationType: NotificationType.COMPLAIN_ASSIGNED,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        complainId,
        complainStatus: complainData?.status,
      });
      break;
    }

    case NotificationType.SUPPORT_TICKET_CREATED: {
      const findTicket = await SupportTicket.findOne({ _id: ticketId });
      title = "New Support Request Received";
      body = `A new support ticket has been created by ${senderData?.name}: "${findTicket?.subject}". Please review.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SUPPORT_TICKET_CREATED,
        ticketId,
      });
      break;
    }

    case NotificationType.SUPPORT_TICKET_REPLY: {
      const findTicket = await SupportTicket.findOne({ _id: ticketId });
      title = findTicket?.subject;
      body = `${message}`;
      notification = {
        notificationType: NotificationType.SUPPORT_TICKET_REPLY,
        ticketId,
        subject: findTicket?.subject,
        status: findTicket?.status,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
      };
      await emitNotificationToUser({
        userId: String(recipientId),
        type: "new",
        payload: notification,
      });
      break;
    }

    case NotificationType.SUPPORT_TICKET_CLOSE: {
      const findTicket = await SupportTicket.findOne({ _id: ticketId });
      title = "Support Ticket Closed";
      body = `Support ticket "${findTicket.subject}" from ${senderData?.name} has been closed.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SUPPORT_TICKET_CLOSE,
        ticketId,
      });
      break;
    }

    case NotificationType.SUPPORT_TICKET_ASSIGNED: {
      const findTicket = await SupportTicket.findOne({ _id: ticketId });
      title = "Support Ticket Assigned";
      body =
        message ||
        `Support ticket "${findTicket?.subject}" has been assigned to you. Please review.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SUPPORT_TICKET_ASSIGNED,
        ticketId,
      });
      break;
    }

    case NotificationType.SUPPORT_TICKET_ESCALATED: {
      const findTicket = await SupportTicket.findOne({ _id: ticketId });
      title = "Support Ticket Escalated";
      body = `Support ticket "${findTicket?.subject}" has been escalated. Immediate action required.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SUPPORT_TICKET_ESCALATED,
        ticketId,
      });
      break;
    }

    case NotificationType.SUPPORT_TICKET_REMINDER: {
      const findTicket = await SupportTicket.findOne({ _id: ticketId });
      title = "Support Ticket Reminder";
      body =
        message ||
        `Please check the support ticket "${findTicket?.subject}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SUPPORT_TICKET_REMINDER,
        ticketId,
      });
      break;
    }

    case NotificationType.COMPLAIN_REMINDER: {
      const complainData = await complain.findOne({ _id: complainId });
      title = "Complaint Reminder";
      body =
        message ||
        `Please check the complaint "${complainData?.subject || complainData?.complainNumber || "Details"}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.COMPLAIN_REMINDER,
        complainId,
      });
      break;
    }


    case NotificationType.SELFIE_REMINDER: {
      title = "Selfie Reminder";
      body =
        message ||
        "Please upload your attendance selfie within the allowed time.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SELFIE_REMINDER,
        attendanceId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        selfieReminderId,
      });
      break;
    }

    case NotificationType.SELFIE_REMINDER_WARNING:
    case 58: {
      title = "Selfie Reminder Warning";
      body =
        message ||
        "Your attendance for today may be at risk if you do not confirm your presence. Upload a geotagged selfie or submit a reason.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SELFIE_REMINDER_WARNING ?? 58,
        attendanceId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        selfieReminderId,
      });
      break;
    }

    case NotificationType.SELFIE_REMINDER_NEEDS_REVIEW: {
      title = "Missed Selfie Needs Review";
      body =
        message ||
        "A selfie reminder missed the deadline and needs review.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SELFIE_REMINDER_NEEDS_REVIEW,
        attendanceId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        selfieReminderId,
      });
      break;
    }

    case NotificationType.SELFIE_REMINDER_ESCALATED: {
      title = "Missed Selfie Escalated";
      body =
        message ||
        "A selfie reminder was escalated to the company because the site supervisor did not respond in time.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.SELFIE_REMINDER_ESCALATED,
        attendanceId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        selfieReminderId,
      });
      break;
    }

    case NotificationType.ATTENDANCE_APPROVAL_REQUEST: {
      const resolvedType = await resolveAttendanceApprovalType(approvalType, attendanceId);
      const guardName = senderData?.name || "An employee";
      const isEarlyCheckOut = resolvedType != null && isCheckOutApprovalType(resolvedType);

      title = isEarlyCheckOut ? "Early Check-out Approval" : "Late Check-in Approval";
      body =
        message ||
        (isEarlyCheckOut
          ? `${guardName} checked out early. Please review and approve the attendance request.`
          : `${guardName} checked in late. Please review and approve the attendance request.`);

          notification = await createNotification({
            userId: recipientId,
            senderId,
            userType: receiverData?.userType,
            senderType: senderData?.userType,
            message: body,
            notificationType: NotificationType.ATTENDANCE_APPROVAL_REQUEST,
            attendanceId,
            schedulingId,
            siteManagementId: resolvedSiteManagementId,
            siteSupervisorId: resolvedSiteSupervisorId,
          });
          break;
        }

    case NotificationType.ATTENDANCE_APPROVAL_ESCALATED: {
      const resolvedType = await resolveAttendanceApprovalType(approvalType, attendanceId);
      const guardName = senderData?.name || "An employee";
      const isEarlyCheckOut = resolvedType != null && isCheckOutApprovalType(resolvedType);

      title = isEarlyCheckOut
        ? "Early Check-out Escalated"
        : "Late Check-in Escalated";
      body =
        message ||
        (isEarlyCheckOut
          ? `Early check-out request for ${guardName} has been escalated to the company.`
          : `Late check-in request for ${guardName} has been escalated to the company.`);

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ATTENDANCE_APPROVAL_ESCALATED,
        attendanceId,
        schedulingId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }
    case NotificationType.PROFILE_UPDATE_REQUESTED: {
      title = "Profile Update Request";
      body = message || "An employee has requested a profile update. Please review it.";
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PROFILE_UPDATE_REQUESTED,
        profileRequestId,
        guardId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.ATTENDANCE_APPROVAL_GRANTED: {
      const resolvedType = await resolveAttendanceApprovalType(approvalType, attendanceId);
      const approverName = senderData?.name || "Manager";
      const isEarlyCheckOut = resolvedType != null && isCheckOutApprovalType(resolvedType);

      title = isEarlyCheckOut ? "Early Check-out Approved" : "Late Check-in Approved";
      body =
        message ||
        (isEarlyCheckOut
          ? `Your early check-out has been approved by ${approverName}.`
          : `Your late check-in has been approved by ${approverName}.`);
          notification = await createNotification({
            userId: recipientId,
            senderId,
            userType: receiverData?.userType,
            senderType: senderData?.userType,
            message: body,
            notificationType: NotificationType.ATTENDANCE_APPROVAL_GRANTED,
            attendanceId,
            schedulingId,
          });
          break;
        }

    case NotificationType.ATTENDANCE_APPROVAL_REJECTED: {
      const resolvedType = await resolveAttendanceApprovalType(approvalType, attendanceId);
      const approverName = senderData?.name || "Manager";
      const isEarlyCheckOut = resolvedType != null && isCheckOutApprovalType(resolvedType);

      title = isEarlyCheckOut ? "Early Check-out Rejected" : "Late Check-in Rejected";
      body =
        message ||
        (isEarlyCheckOut
          ? `Your early check-out has been rejected by ${approverName}.`
          : `Your late check-in has been rejected by ${approverName}.`);
      if (!message && rejectionReason?.trim()) {
        body += ` Reason: ${rejectionReason.trim()}`;
      }

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ATTENDANCE_APPROVAL_REJECTED,
        attendanceId,
        schedulingId,
        rejectionReason,
      });
      break;
    }

    case NotificationType.PROFILE_UPDATE_APPROVED: {
      title = "Profile Update Approved";
      body = message || "Your profile update request has been approved and updated.";
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PROFILE_UPDATE_APPROVED,
        profileRequestId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.PROFILE_UPDATE_REJECTED: {
      title = "Profile Update Rejected";
      body = message || "Your profile update request has been rejected.";
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PROFILE_UPDATE_REJECTED,
        profileRequestId,
        rejectionReason,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.PROFILE_UPDATE_ESCALATED: {
      title = "Profile Request Escalated";
      body = message || "A profile update request has been escalated to the company.";
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PROFILE_UPDATE_ESCALATED,
        profileRequestId,
        guardId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.MANUAL_ENTRY_REQUEST: {
      title = "Manual Entry Request";
      body =
        message ||
        `${senderData?.name || "A site"} submitted a manual entry request. Please review and approve.`;
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.MANUAL_ENTRY_REQUEST,
        manualEntryRequestId,
        schedulingId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.MANUAL_ENTRY_APPROVED: {
      title = "Manual Entry Approved";
      body =
        message ||
        `Your manual entry request has been approved by ${senderData?.name || "Company"}.`;
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.MANUAL_ENTRY_APPROVED,
        manualEntryRequestId,
        schedulingId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.MANUAL_ENTRY_REJECTED: {
      title = "Manual Entry Rejected";
      body =
        message ||
        `Your manual entry request has been rejected by ${senderData?.name || "Company"}.`;
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.MANUAL_ENTRY_REJECTED,
        manualEntryRequestId,
        schedulingId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.INCIDENT_REPORT_CREATED: {
      title = "New Incident Report Created";
      body = `A new incident report has been created: "${message || 'Incident'}"`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.INCIDENT_REPORT_CREATED,
        incidentReportId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.ACCOUNT_DELETE_REQUEST: {
      title = "Account Deletion Request";
      body = message || `An employee has requested account deletion.`;
      
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ACCOUNT_DELETE_REQUEST,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.ACCOUNT_DELETE_APPROVED: {
      title = "Account Deletion Approved";
      body = message || `Your account deletion request has been approved.`;
      
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ACCOUNT_DELETE_APPROVED,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.ACCOUNT_DELETE_ESCALATED: {
      title = "Account Deletion Request Escalated";
      body =
        message ||
        "An account deletion request has been escalated to the company.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ACCOUNT_DELETE_ESCALATED,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.ACCOUNT_DELETE_REJECTED: {
      title = "Account Deletion Rejected";
      body = message || `Your account deletion request has been rejected.`;
      
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ACCOUNT_DELETE_REJECTED,
        rejectionReason,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE: {
      title = "Incident Report Response Updated";
      body = `Company responded to incident report: "${message || "Response updated"}" | Status: ${data?.status ?? "pending"}`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.INCIDENT_REPORT_COMPANY_RESPONSE,
        incidentReportId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        status: data?.status ?? null,
        siteStatus: data?.siteStatus ?? null,
      });
      break;
    }

    case NotificationType.INCIDENT_REPORT_SITE_RESPONSE: {
      title = "Incident Report Site Response Updated";
      body = `Site responded to incident report: "${message || "Response updated"}" | Site Status: ${data?.siteStatus ?? "pending"}`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.INCIDENT_REPORT_SITE_RESPONSE,
        incidentReportId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        status: data?.status ?? null,
        siteStatus: data?.siteStatus ?? null,
      });
      break;
    }

    case NotificationType.INCIDENT_REPORT_ASSIGNED: {
      title = "Incident Report Assigned";
      body = `An incident report has been assigned to you: "${message || "Incident"}"`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.INCIDENT_REPORT_ASSIGNED,
        incidentReportId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
      });
      break;
    }

    case NotificationType.INCIDENT_REMINDER: {
      title = "Incident Report Reminder";
      body = message || "Please respond to your assigned incident report.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.INCIDENT_REMINDER,
        incidentReportId,
      });
      break;
    }

    case NotificationType.INCIDENT_AUTO_UNASSIGNED: {
      title = "Incident Report Auto-Unassigned";
      body = message || "An incident report has been automatically unassigned due to inactivity.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.INCIDENT_AUTO_UNASSIGNED,
        incidentReportId,
      });
      break;
    }

    case NotificationType.PENALTY_ISSUED: {
      title = "New Penalty Request Issued";
      body = `A new penalty request has been issued for ${data?.guardName || "employee"}. Site Penalty Amount: ${data?.sitePenaltyAmount || 0}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PENALTY_ISSUED,
        guardId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        penaltyId,
      });
      break;
    }

    case NotificationType.PENALTY_APPROVED: {
      title = "Penalty Request Approved";
      body = `The penalty request for ${data?.guardName || "employee"} has been APPROVED. Final Approved Amount: ${data?.companyPenaltyAmount || 0}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PENALTY_APPROVED,
        guardId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        penaltyId,
      });
      break;
    }

    case NotificationType.PENALTY_REJECTED: {
      title = "Penalty Request Rejected";
      body = `The penalty request for ${data?.guardName || "employee"} has been REJECTED. Reason: ${rejectionReason || "N/A"}.`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PENALTY_REJECTED,
        guardId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        penaltyId,
        rejectionReason,
      });
      break;
    }

    case NotificationType.PENALTY_REVOKED: {
      title = "Penalty Request Revoked";
      body = `The penalty request for ${data?.guardName || "employee"} has been REVOKED.${
        rejectionReason ? ` Reason: ${rejectionReason}.` : ""
      }`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.PENALTY_REVOKED,
        guardId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        penaltyId,
        rejectionReason,
      });
      break;
    }

    case NotificationType.ANNOUNCEMENT_CREATED: {
      title = "New Announcement";
      body = `${senderData?.name} has posted a new announcement: "${message}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.ANNOUNCEMENT_CREATED,
        announcementId,
      });
      break;
    }

    case NotificationType.POLICY_CREATED: {
      title = "New Policy";
      body = `${senderData?.name} has posted a new policy: "${message}".`;

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.POLICY_CREATED,
        policyId,
      });
      break;
    }

    case NotificationType.DOCUMENT_EXPIRY_REMINDER: {
      title = data.title || "Document Expiring Soon";
      body = message || "A employee's document is expiring soon. Please review and update.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.DOCUMENT_EXPIRY_REMINDER,
        guardId,
        documentName: data.documentName,
      });
      break;
    }

    case NotificationType.PEER_VERIFICATION_ASSIGNED:
    case NotificationType.PEER_VERIFICATION_VERIFIED:
    case NotificationType.PEER_VERIFICATION_FAILED: {
      const fallback =
        Number(notificationType) === NotificationType.PEER_VERIFICATION_VERIFIED
          ? { title: "Peer Verification Completed", body: "A security employee was peer verified." }
          : Number(notificationType) === NotificationType.PEER_VERIFICATION_FAILED
            ? { title: "Peer Verification Failed", body: "Peer Verification failed. Please review it." }
            : { title: "Peer Verification Assigned", body: "Take a live photo of the assigned security employee." };
      const localized = peerVerificationPushCopy(data, receiverData?.language, fallback.title, fallback.body);
      title = localized.title;
      body = localized.body;
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: localized.message,
        contents: localized.contents,
        notificationType: Number(notificationType),
        attendanceId,
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        guardId,
        peerVerificationId,
      });
      break;
    }

    case NotificationType.DOCUMENT_EXPIRED_REMINDER: {
      title = data.title || "Document Expired";
      body = message || "A employee's document has expired. Please review and update.";

      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: NotificationType.DOCUMENT_EXPIRED_REMINDER,
        guardId,
        documentName: data.documentName,
      });
      break;
    }

    case NotificationType.DELIVERY_SUBMITTED:
    case NotificationType.DELIVERY_EXPECTED:
    case NotificationType.DELIVERY_ACCEPTED:
    case NotificationType.DELIVERY_REMINDER:
    case NotificationType.DELIVERY_RECEIVED:
    case NotificationType.DELIVERY_APPROVED:
    case NotificationType.DELIVERY_COMPLETED:
    case NotificationType.DELIVERY_ASSIGNED: {
      const deliveryTitles: Record<number, string> = {
        [NotificationType.DELIVERY_SUBMITTED]: "Delivery received",
        [NotificationType.DELIVERY_EXPECTED]: "Expected delivery",
        [NotificationType.DELIVERY_ACCEPTED]: "Delivery accepted",
        [NotificationType.DELIVERY_REMINDER]: "Delivery reminder",
        [NotificationType.DELIVERY_RECEIVED]: "Delivery received",
        [NotificationType.DELIVERY_APPROVED]: "Delivery approved",
        [NotificationType.DELIVERY_COMPLETED]: "Delivery completed",
        [NotificationType.DELIVERY_ASSIGNED]: "Delivery assigned",
      };
      title = data.title || deliveryTitles[Number(notificationType)] || "Delivery";
      body = message || title;
      notification = await createNotification({
        userId: recipientId,
        senderId,
        userType: receiverData?.userType,
        senderType: senderData?.userType,
        message: body,
        notificationType: Number(notificationType),
        siteManagementId: resolvedSiteManagementId,
        siteSupervisorId: resolvedSiteSupervisorId,
        guardId,
        deliveryId,
      });
      break;
    }

    default:
      console.warn("Unknown notification type:", notificationType);
      break;
  }

  // Send Firebase push notification
  if (title && body) {
    await firebaseNotification(title, body, notification, recipientId, apns, android);
  }
  return notification;
};

// Get notification list
async function notificationList(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const userObjectId = new mongoose.Types.ObjectId(String(userId));
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const notificationType = req.query.notificationType as string;
    const skip = (page - 1) * limit;

    const match: any = {
      $or: [
            { userId: userId },
            {
              notificationType: NotificationType.SEND_NOTIFICATION,
              recipientIds: userObjectId,
              deletedBy: { $nin: [userObjectId] },
            },
          ],
        };

    if (notificationType) {
      match.notificationType = Number(notificationType);
    }
    const notifications = await Notification.aggregate([
      {
        $match: match,
      },
       {
        $addFields: {
          isRead: {
            $cond: [
              { $eq: ["$notificationType", NotificationType.SEND_NOTIFICATION] },
              { $in: [userObjectId, { $ifNull: ["$readBy", []] }] },
              "$isRead",
            ],
          },
        },
      },
      {
        $sort: { createdAt: -1 },
      },
      {
        $lookup: {
          from: "users",
          localField: "senderId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
                profileImage: 1,
              },
            },
          ],
          as: "sender",
        },
      },
      {
        $unwind: {
          path: "$sender",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "scheduledtasks",
          localField: "taskId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "tasks",
                localField: "taskId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      title: 1,
                      description: 1,
                    },
                  },
                ],
                as: "task",
              },
            },
            {
              $unwind: {
                path: "$task",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "guardId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "guard",
              },
            },
            {
              $unwind: {
                path: "$guard",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "siteSupervisorId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "site",
              },
            },
            {
              $unwind: {
                path: "$site",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                _id: 1,
                startDate: 1,
                endDate: 1,
                status: 1,
                task: 1,
                guard: 1,
                site: 1,
              },
            },
          ],
          as: "scheduledTask",
        },
      },
      {
        $unwind: {
          path: "$scheduledTask",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "schedulingId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "assigneeId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "guard",
              },
            },
            {
              $unwind: {
                path: "$guard",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "siteManagementId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "site",
              },
            },
            {
              $unwind: {
                path: "$site",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $project: {
                fromDate: 1,
                toDate: 1,
                isCancel: 1,
                guard: 1,
                site: 1,
              },
            },
          ],
          as: "schedulings",
        },
      },
      {
        $unwind: {
          path: "$schedulings",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "guard",
              },
            },
            {
              $unwind: {
                path: "$guard",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "approvedBy",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "approvedBy",
              },
            },
            {
              $unwind: {
                path: "$approvedBy",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "leaves",
        },
      },
      {
        $unwind: {
          path: "$leaves",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "complains",
          localField: "complainId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                pipeline: [
                  {
                    $project: {
                      name: 1,
                    },
                  },
                ],
                as: "site",
              },
            },
            {
              $unwind: {
                path: "$site",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "complains",
        },
      },
      {
        $unwind: {
          path: "$complains",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "supporttickets",
          localField: "ticketId",
          foreignField: "_id",
          as: "supportTicketDetails",
        },
      },
      {
        $unwind: {
          path: "$supportTicketDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
              },
            },
          ],
          as: "siteDetails",
        },
      },
      {
        $unwind: {
          path: "$siteDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "siteSupervisorId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                name: 1,
              },
            },
          ],
          as: "siteSupervisorDetails",
        },
      },
      {
        $unwind: {
          path: "$siteSupervisorDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "sos",
          localField: "sosId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                message: 1,
              },
            },
          ],
          as: "sosDetails",
        },
      },
      {
        $unwind: {
          path: "$sosDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      ...incidentReportNotificationLookupStages,
      {
         $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                name: 1,
              },
            },
          ],
          as: "guardDetails",
        }
      },
      {
        $lookup: {
          from: "manualentryrequests",
          localField: "manualEntryRequestId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "users",
                localField: "guardId",
                foreignField: "_id",
                pipeline: [{ $project: { name: 1 } }],
                as: "guard",
              },
            },
            { $unwind: { path: "$guard", preserveNullAndEmptyArrays: true } },
            {
              $project: {
                actionType: 1,
                checkInTime: 1,
                checkOutTime: 1,
                penaltyAmount: 1,
                appliedActionType: 1,
                appliedCheckInTime: 1,
                appliedCheckOutTime: 1,
                appliedPenaltyAmount: 1,
                rejectionReason: 1,
                status: 1,
                guard: 1,
              },
            },
          ],
          as: "manualEntryRequest",
        },
      },
      {
        $unwind: {
          path: "$guardDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
       {
        $unwind: {
          path: "$manualEntryRequest",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $lookup: {
          from: "attendanceapprovals",
          localField: "attendanceId",
          foreignField: "attendanceId",
          pipeline: [
            { $match: { isDeleted: 0 } },
            { $sort: { createdAt: -1 } },
            { $limit: 1 },
            { $project: { type: 1 } },
          ],
          as: "attendanceApproval",
        },
      },
      {
        $unwind: {
          path: "$attendanceApproval",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          updatedAt: 0,
          __v: 0,
        },
      },
      {
        $facet: {
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
          total: [{ $count: "count" }],
        },
      },
    ]);

    const data = notifications[0]?.data;
    const totalDocuments = notifications[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total: totalDocuments,
      page: page || 1,
      limit: limit || totalDocuments,
    });
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Read notification
async function readNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const userObjectId = new mongoose.Types.ObjectId(String(userId));
    const notificationId = req.query.notificationId;
    if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId as string)) {
      throwError("notification.Invalid_notification_id", StatusCodes.BAD_REQUEST);
    }
    const notification = await Notification.findOne({
      _id: notificationId,
      $or: [
        { userId: userId },
        {
          notificationType: NotificationType.SEND_NOTIFICATION,
          recipientIds: userObjectId,
        },
      ],
    });
    if (!notification)
      return throwError("notification.notification_not_found", StatusCodes.NOT_FOUND);

    if (notification.notificationType === NotificationType.SEND_NOTIFICATION) {
      await Notification.updateOne(
        { _id: notificationId },
        { $addToSet: { readBy: userObjectId } }
      );
    } else {
      notification.isRead = true;
      await notification.save();
    }
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "read",
      payload: { _id: notificationId },
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.read_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Read all notification
async function readAllNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const userObjectId = new mongoose.Types.ObjectId(String(userId));

    await Notification.updateMany({ userId }, { $set: { isRead: true } });
    await Notification.updateMany(
      {
        notificationType: NotificationType.SEND_NOTIFICATION,
        recipientIds: userObjectId,
        deletedBy: { $nin: [userObjectId] },
      },
      { $addToSet: { readBy: userObjectId } }
    );
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "readAll",
    });
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.read_all_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete notification
async function deleteNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const userObjectId = new mongoose.Types.ObjectId(String(userId));
    const notificationId = req.query.notificationId;
    if (!notificationId || !mongoose.Types.ObjectId.isValid(notificationId as string)) {
      throwError("notification.Invalid_notification_id", StatusCodes.BAD_REQUEST);
    }
    const notification = await Notification.findOne({
      _id: notificationId,
      $or: [
        { userId: userId },
        {
          notificationType: NotificationType.SEND_NOTIFICATION,
          recipientIds: userObjectId,
        },
      ],
    });
    if (!notification)
      return throwError("notification.notification_not_found", StatusCodes.NOT_FOUND);

    if (notification.notificationType === NotificationType.SEND_NOTIFICATION) {
      // Soft-dismiss for this recipient only — keep the shared send history document.
      await Notification.updateOne(
        { _id: notificationId },
        { $addToSet: { deletedBy: userObjectId } }
      );
    } else {
      await Notification.findOneAndDelete({ _id: notificationId, userId });
    }
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "delete",
      payload: { _id: notificationId },
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.delete_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

// Delete all notification
async function deleteAllNotification(req: Request, res: Response) {
  try {
    const { _id: userId } = req.user as UserPayload;
    const userObjectId = new mongoose.Types.ObjectId(String(userId));

    await Notification.deleteMany({ userId });
    await Notification.updateMany(
      {
        notificationType: NotificationType.SEND_NOTIFICATION,
        recipientIds: userObjectId,
      },
      { $addToSet: { deletedBy: userObjectId } }
    );
    await emitNotificationToUser({
      userId: userId.toString(),
      type: "deleteAll",
    });

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "notification.delete_all_notification_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

async function addPushToken(req: Request, res: Response) {
  try {
    let userId = req.user._id;
    let { pushToken, deviceId } = req.body;
    const notification = pushToken ? true : false;

    await User.updateOne({ _id: userId }, { $set: { notification } });
    if (notification) {
      await createAndSubscribeNotification(userId, pushToken, deviceId);
    } else {
      await deleteAndUnsubscribeNotifcation(userId, deviceId);
    }
    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "pushToken.add_push_token_success"
    );
  } catch (error: any) {
    return await prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
}

export default {
  sendNotification,
  notificationList,
  readNotification,
  readAllNotification,
  deleteNotification,
  deleteAllNotification,
  addPushToken,
};
