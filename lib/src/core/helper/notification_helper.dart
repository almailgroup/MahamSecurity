import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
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
  }) {
    isNavigateFromNotification = true;
    if (type == null) return;

    // Helper for pages that never carry an ID
    void goStatic(String route, {Object? extra}) => context.go(route, extra: extra);

    switch (type) {
      case NotificationType.sosNotification:
        goStatic('/home');
        break;
      case NotificationType.taskSchedule:
        goStatic('/home/notification-screen/assign-task-list');
        break;
      case NotificationType.taskStatusUpdate:
        goStatic('/home/notification-screen/task-list');
        break;
      case NotificationType.leaveApplied:
      case NotificationType.leaveAppliedOnBehalf:
      case NotificationType.approveLeave:
      case NotificationType.rejectLeave:
        goStatic('/home/notification-screen/leave');
        break;
      case NotificationType.schedulingCreated:
        goStatic('/home/notification-screen/shift-list');
        break;
      case NotificationType.createSupportTicket:
      case NotificationType.supportTicketClose:
        goStatic('/home/notification-screen/ticket-list');
        break;
      case NotificationType.complain:
        goStatic('/home/profile/complaint');
        break;
      case NotificationType.supportTicketChat:
        goStatic(
          '/home/notification-screen/ticket-list/ticket-conversation',
          extra: TicketConversationArgument(
            subject: subject,
            status: status.toInt(),
            ticketId: supportTicketId,
            userType: userType.toInt(),
          ),
        );
        break;
      case NotificationType.complainEscalated:
        goStatic('/home/profile/complaint');
        break;
      case NotificationType.attendanceAlert:
        goStatic('/home/notification-screen/selfie-verification');
        break;
      case NotificationType.complainReply:
        goStatic('/home/profile/complaint');
        break;
      case NotificationType.complainStatusUpdate:
        goStatic('/home/profile/complaint');
        break;
      case NotificationType.complainReplyAndStatusUpdate:
        goStatic('/home/profile/complaint');
        break;
    }
  }
}
