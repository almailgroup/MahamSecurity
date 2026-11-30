import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/selfie_verification_route_extra.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/utils/enum.dart';

abstract interface class NotificationHelper {
  static bool isNavigateFromNotification = false;

  static void handleNotificationTap({
    required BuildContext context,
    required NotificationType? type,
    String? bookingId,
    String? referenceId,
    String? supportTicketId,
    String? subject,
    String? status,
    String? userType,
    int? supportTicketDetailsUserType,
    String? attendanceId,
    String? sosAlertId,
    String? profileRequestId,
    String? selfieReminderId,
    String? complainId,
    String? guardId,
    String? announcementId,
    String? policyId,
    String? penaltyId,
    String? leaveId,
    String? incidentReportId,
    String? taskId,
    String? deliveryId,
    String? chatCommonId,
    String? chatSenderId,
  }) {
    isNavigateFromNotification = true;
    if (type == null) return;

    // Helper for pages that never carry an ID
    void goStatic(String route, {Object? extra}) => context.go(route, extra: extra);

    switch (type) {
      case NotificationType.sosNotification:
      case NotificationType.sosRespond:
        final sosId = sosAlertId?.trim();
        if (sosId != null && sosId.isNotEmpty) {
          goStatic('/home/notification-screen/alert-details', extra: sosId);
        } else {
          goStatic('/home');
        }
        break;
      case NotificationType.taskSchedule:
      case NotificationType.taskStatusUpdate:
      case NotificationType.taskReminder:
      case NotificationType.taskApproved:
      case NotificationType.taskRescheduled:
        if (userType == UserType.guard.value.toString()) {
          goStatic('/home/notification-screen/assign-task-list');
        } else {
          final tId = taskId?.trim();
          if (tId != null && tId.isNotEmpty) {
            goStatic('/home/notification-screen/task-list/task-details', extra: TaskDetailsArgs(id: tId));
          } else {
            goStatic('/home/notification-screen/task-list');
          }
        }
        break;
      case NotificationType.leaveApplied:
      case NotificationType.leaveAppliedOnBehalf:
      case NotificationType.approveLeave:
      case NotificationType.rejectLeave:
      case NotificationType.cancelLeave:
      case NotificationType.leavePendingReminder:
      case NotificationType.leaveEscalated:
        final id = leaveId?.trim();
        if (id != null && id.isNotEmpty) {
          goStatic('/home/notification-screen/leave/leave-details', extra: id);
        } else {
          goStatic('/home/notification-screen/leave');
        }
        break;
      case NotificationType.schedulingCreated:
        goStatic('/home/notification-screen/shift-list');
        break;
      case NotificationType.createSupportTicket:
      case NotificationType.supportTicketClose:
      case NotificationType.supportTicketAssigned:
      case NotificationType.supportTicketEscalated:
      case NotificationType.supportTicketReminder:
        final tId = supportTicketId?.trim();
        if (tId != null && tId.isNotEmpty) {
          goStatic(
            '/home/notification-screen/ticket-list/ticket-conversation',
            extra: _supportTicketConversationArgs(
              subject: subject,
              status: status,
              ticketId: tId,
              userType: userType,
            ),
          );
        } else {
          if (userType == UserType.guard.value.toString() || userType == UserType.siteSupervisor.value.toString()) {
            goStatic('/home/notification-screen/ticket-list');
          } else {
            goStatic(
              '/home/notification-screen/ticket-list/list',
              extra: supportTicketDetailsUserType == UserType.guard.value
                  ? UserType.guard.value
                  : supportTicketDetailsUserType == UserType.siteSupervisor.value
                  ? UserType.siteSupervisor.value
                  : null,
            );
          }
        }
        break;
      case NotificationType.complain:
      case NotificationType.complainEscalated:
      case NotificationType.complainReply:
      case NotificationType.complainStatusUpdate:
      case NotificationType.complainReplyAndStatusUpdate:
      case NotificationType.complainAssigned:
      case NotificationType.complainReminder:
        final id = complainId?.trim();
        if (id != null && id.isNotEmpty) {
          goStatic('/home/notification-screen/complaint/complaint-details', extra: ComplaintResponseData(id: id));
        } else {
          goStatic('/home/notification-screen/complaint');
        }
        break;
      case NotificationType.supportTicketChat:
        goStatic(
          '/home/notification-screen/ticket-list/ticket-conversation',
          extra: _supportTicketConversationArgs(
            subject: subject,
            status: status,
            ticketId: supportTicketId,
            userType: userType,
          ),
        );
        break;

      case NotificationType.attendanceAlert:
      case NotificationType.selfieReminder:
      case NotificationType.selfieReminderWarning:
        final id = attendanceId?.trim();
        final sId = selfieReminderId?.trim();
        goStatic(
          '/home/notification-screen/selfie-verification',
          extra: (id != null && id.isNotEmpty) || (sId != null && sId.isNotEmpty)
              ? SelfieVerificationRouteExtra(
                  attendanceId: id,
                  selfieReminderId: sId,
                  isWarning: type == NotificationType.selfieReminderWarning,
                )
              : null,
        );
        break;
      case NotificationType.selfieReminderNeedsReview:
      case NotificationType.selfieReminderEscalated:
        if (userType == UserType.company.value.toString() ||
            userType == UserType.companyRole.value.toString() ||
            userType == UserType.siteSupervisor.value.toString()) {
          goStatic('/home/notification-screen/missed-selfie-actions');
        }
        break;

      case NotificationType.profileUpdateRequested:
      case NotificationType.profileUpdateEscalated:
        final id = profileRequestId?.trim();
        if (id != null && id.isNotEmpty) {
          goStatic('/home/notification-screen/profile-update-request-details', extra: {'requestId': id});
        }
        break;
      case NotificationType.profileUpdateApproved:
        if (userType == UserType.guard.value.toString()) {
          goStatic('/home/notification-screen/edit-profile');
        } else {
          final id = profileRequestId?.trim();
          if (id != null && id.isNotEmpty) {
            goStatic('/home/notification-screen/profile-update-request-details', extra: {'requestId': id});
          }
        }
        break;
      case NotificationType.profileUpdateRejected:
        final id = profileRequestId?.trim();
        if (id != null && id.isNotEmpty) {
          goStatic('/home/notification-screen/profile-update-request-details', extra: {'requestId': id});
        } else {
          goStatic('/home/notification-screen/edit-profile');
        }
        break;

      case NotificationType.attendanceApprovalRequest:
      case NotificationType.attendanceApprovalEscalated:
        if (userType == UserType.company.value.toString() || userType == UserType.companyRole.value.toString() || userType == UserType.siteSupervisor.value.toString()) {
          goStatic('/home/notification-screen/attendance-approval');
        }
        break;
      case NotificationType.attendanceApprovalGranted:
      case NotificationType.attendanceApprovalRejected:
        if (userType == UserType.guard.value.toString()) {
          // Guard goes to home
          goStatic('/home');
        }
        break;

      case NotificationType.manualEntryRequest:
        if (userType == UserType.company.value.toString() || userType == UserType.companyRole.value.toString()) {
          goStatic('/home/notification-screen/manual-entry');
        }
        break;
      case NotificationType.manualEntryApproved:
      case NotificationType.manualEntryRejected:
        break;

      case NotificationType.incidentReportCreated:
      case NotificationType.incidentReportCompanyResponse:
      case NotificationType.incidentReportSiteResponse:
      case NotificationType.incidentReportAssigned:
      case NotificationType.incidentReminder:
      case NotificationType.incidentAutoUnassigned:
        final id = incidentReportId?.trim();
        if (id != null && id.isNotEmpty) {
          goStatic(
            '/home/notification-screen/incident-reports/incident-report-details',
            extra: IncidentReportResponseData(id: id),
          );
        } else {
          goStatic('/home/notification-screen/incident-reports');
        }
        break;
      case NotificationType.accountDeleteRequest:
      case NotificationType.accountDeleteEscalated:
        goStatic('/home/notification-screen/account-delete-requests');
        break;
      case NotificationType.accountDeleteApproved:
      case NotificationType.accountDeleteRejected:
        break;
      case NotificationType.documentExpiryReminder:
      case NotificationType.documentExpiredReminder:
        if (userType == UserType.company.value.toString() || userType == UserType.siteSupervisor.value.toString()) {
          final id = guardId?.trim();
          if (id != null && id.isNotEmpty) {
            goStatic('/home/notification-screen/guard-details', extra: GuardResponseData(id: id));
          }
        } else {
          goStatic('/home/notification-screen/edit-profile');
        }
        break;
      case NotificationType.sendNotification:
        break;
      case NotificationType.announcementCreated:
        if (userType == UserType.company.value.toString() || userType == UserType.companyRole.value.toString()) {
          goStatic('/home/announcements');
        } else {
          goStatic('/home/my-announcements');
        }
        break;
      case NotificationType.policyPosted:
        if (userType == UserType.company.value.toString() || userType == UserType.companyRole.value.toString()) {
          goStatic('/home/notification-screen/policy');
        } else {
          goStatic('/home/notification-screen/my-policy');
        }
        break;
      case NotificationType.penaltyApproved:
      case NotificationType.penaltyRejected:
      case NotificationType.penaltyIssued:
      case NotificationType.penaltyRevoked:
        if (userType == UserType.company.value.toString() ||
            userType == UserType.companyRole.value.toString() ||
            userType == UserType.siteSupervisor.value.toString()) {
          goStatic('/home/notification-screen/attendance-hub');
        } else if (userType == UserType.guard.value.toString()) {
          goStatic('/home/notification-screen/attendance-info', extra: {'initialIndex': 0});
        }
        break;
      case NotificationType.peerVerificationAssigned:
      case NotificationType.peerVerificationVerified:
      case NotificationType.peerVerificationFailed:
        goStatic('/home/notification-screen/peer-verifications');
        break;
      case NotificationType.deliverySubmitted:
      case NotificationType.deliveryExpected:
      case NotificationType.deliveryAccepted:
      case NotificationType.deliveryReminder:
      case NotificationType.deliveryReceived:
      case NotificationType.deliveryApproved:
      case NotificationType.deliveryCompleted:
      case NotificationType.deliveryAssigned:
        final id = deliveryId?.trim();
        if (id != null && id.isNotEmpty) {
          goStatic('/home/notification-screen/delivery/delivery-details', extra: id);
        } else {
          goStatic('/home/notification-screen/delivery');
        }
        break;
      case NotificationType.localDownload:
        break;
      case NotificationType.chatMessage:
        final id = chatCommonId?.trim() ?? '';
        if (id.isEmpty) {
          goStatic('/home/chat');
          break;
        }
        final query = <String, String>{'commonId': id};
        final senderId = chatSenderId?.trim() ?? '';
        if (senderId.isNotEmpty) query['senderId'] = senderId;
        goStatic(Uri(path: '/home/chat', queryParameters: query).toString());
        break;
    }
  }
}

/// Push payloads carry the recipient [userType]. A guard can reply unless the ticket is closed.
TicketConversationArgument _supportTicketConversationArgs({
  String? subject,
  String? status,
  String? ticketId,
  String? userType,
}) {
  final parsedStatus = status != null ? int.tryParse(status) : null;
  final parsedUserType = userType != null ? int.tryParse(userType) : null;
  final guardCanReply = parsedUserType == UserType.guard.value && parsedStatus != SupportTicketType.closed.value;
  return TicketConversationArgument(
    subject: subject,
    status: parsedStatus,
    ticketId: ticketId,
    userType: parsedUserType,
    isChat: guardCanReply,
  );
}
