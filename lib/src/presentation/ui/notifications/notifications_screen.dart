import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_slidable/flutter_slidable.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/notifications/logic/notification_list_event.dart';
import 'package:security_saas/src/presentation/ui/notifications/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/qr_attendance/selfie_verification_route_extra.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/ticket_conversation_view.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/support_ticket_flow.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/notification_list_bloc.dart';

class NotificationListScreen extends StatelessWidget {
  const NotificationListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        return NotificationListBloc(
          notificationRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );
      },
      child: const _NotificationListView(),
    );
  }
}

class _NotificationListView extends StatelessWidget {
  const _NotificationListView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;

    final notifications = context.select<NotificationListBloc, List<NotificationData>>((value) => value.state.data);
    final state = context.read<NotificationListBloc>().state;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    return Scaffold(
      appBar: CustomAppBar(
        title: localizations.notificationScreenTitle,
        action: [
          notifications.isNullOrEmpty
              ? const SizedBox.shrink()
              : PopupMenuButton(
                  offset: const Offset(1, 40),
                  menuPadding: PaddingValue.small,
                  padding: PaddingValue.zero,
                  iconColor: context.colorScheme.onSurface,
                  color: context.colorScheme.surfaceContainerHighest,
                  onSelected: (value) {
                    if (value == localizations.readallValue) {
                      context.read<NotificationListBloc>().add(
                        ReadAllNotificationEvent(() {
                          showSuccessMessage(context: context, content: localizations.allNotificationReadSuccessfully);
                        }),
                      );
                    } else {
                      onDeleteNotification(
                        isAllNotificationDelete: true,
                        context,
                        onTap: () {
                          context.pop();
                          context.read<NotificationListBloc>().add(
                            DeleteAllNotificationEvent(() {
                              showSuccessMessage(
                                context: context,
                                content: localizations.allNotificationDeleteSuccessfully,
                              );
                            }),
                          );
                        },
                      );
                    }
                  },
                  borderRadius: ShapeBorderRadius.small,
                  style: const ButtonStyle(padding: WidgetStatePropertyAll(EdgeInsets.zero)),
                  itemBuilder: (context) {
                    return [
                      PopupMenuItem(
                        value: localizations.readallValue,
                        height: 40,
                        child: Text(
                          localizations.readAllLabel,
                          style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface),
                        ),
                      ),
                      PopupMenuItem(
                        value: localizations.deleteallValue,
                        height: 40,
                        child: Text(
                          localizations.deleteAllLabel,
                          style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface),
                        ),
                      ),
                    ];
                  },
                ),
        ],
      ),
      body: (notifications.isEmpty || state.loading)
          ? SafeArea(
              child: EmptyStateView<NotificationListBloc>(
                loadingWidget: ListView.separated(
                  separatorBuilder: (context, index) => const Gap(Spacing.large),
                  padding: PaddingValue.large,
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const _NotificationItemShimmer(),
                ),
                onRetry: () => context.read<NotificationListBloc>().add(const FetchPaginationList()),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyNotificationsTitle,
                    description: localizations.emptyNotificationsDescription,
                  ),
                ),
              ),
            )
          : SafeArea(
              child: Scrollbar(
                child: RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () {
                    context.read<NotificationListBloc>().add(const RefreshPaginationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => context.read<NotificationListBloc>().add(const LoadMorePaginationList()),
                    child: Builder(
                      builder: (context) {
                        final groupedList = groupNotifications(notifications, timezone, context);
                        return CustomScrollView(
                          slivers: [
                            const SliverGap(Spacing.large),
                            for (final group in groupedList) ...[
                              SliverToBoxAdapter(
                                child: Padding(
                                  padding: const EdgeInsetsGeometry.symmetric(
                                    horizontal: Spacing.large,
                                    vertical: Spacing.xSmall,
                                  ),
                                  child: Text(group.label, style: context.textTheme.labelLarge),
                                ),
                              ),
                              SliverList.builder(
                                itemCount: group.items.length,
                                itemBuilder: (context, index) {
                                  final data = group.items[index];

                                  final timeAgo =
                                      data.createdAt
                                          ?.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss')
                                          .timeAgoLabel(timezone) ??
                                      '';
                                  return Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: Spacing.large,
                                      vertical: Spacing.xSmall,
                                    ),
                                    child: _NotificationItemView(data: data, index: index, timeAgo: timeAgo),
                                  );
                                },
                              ),
                            ],
                            Builder(
                              builder: (context) {
                                final reachAtEnd = context.select<NotificationListBloc, bool>(
                                  (value) => value.state.reachAtEnd,
                                );

                                final showLoaderMore = !reachAtEnd && notifications.isNotEmpty;

                                return SliverVisibility(
                                  visible: showLoaderMore,
                                  sliver: const SliverMainAxisGroup(
                                    slivers: [
                                      SliverPadding(
                                        padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                        sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                      ),
                                    ],
                                  ),
                                );
                              },
                            ),
                            const SliverGap(Spacing.normal),
                          ],
                        );
                      },
                    ),
                  ),
                ),
              ),
            ),
    );
  }
}

class NotificationGroup {
  final String label;
  final List<NotificationData> items;

  NotificationGroup({required this.label, required this.items});
}

List<NotificationGroup> groupNotifications(
  List<NotificationData> notifications,
  String timezone,
  BuildContext context,
) {
  final grouped = <String, List<NotificationData>>{};

  for (final notification in notifications) {
    final label =
        notification.createdAt
            ?.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss')
            .creationLabel(timezone, context.localizations) ??
        '';
    grouped.putIfAbsent(label, () => []).add(notification);
  }

  return grouped.entries.map((e) => NotificationGroup(label: e.key, items: e.value)).toList();
}

class _NotificationItemView extends StatelessWidget {
  const _NotificationItemView({required this.data, required this.index, required this.timeAgo});

  final NotificationData data;
  final int index;
  final String timeAgo;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final notificationType = NotificationType.values.firstWhereOrNull(
      (element) => element.value == data.notificationType,
    );
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);

    String getNotificationTitle(int? type) {
      switch (NotificationTypeExtension.fromValue(type)) {
        case NotificationType.sosNotification:
          return l10n.sosAlertTriggered;
        case NotificationType.taskSchedule:
          return l10n.taskScheduled;
        case NotificationType.taskStatusUpdate:
          return l10n.taskStatusUpdated;
        case NotificationType.leaveApplied:
          return l10n.leaveApplied;
        case NotificationType.approveLeave:
          return l10n.leaveApproved;
        case NotificationType.rejectLeave:
          return l10n.leaveRejected;
        case NotificationType.cancelLeave:
          return l10n.leaveCancelled;
        case NotificationType.schedulingCreated:
          return l10n.schedulingCreated;
        case NotificationType.complain:
          return l10n.complaintAdded;
        case NotificationType.complainStatusUpdate:
          return l10n.complainStatusUpdate;
        case NotificationType.createSupportTicket:
          return l10n.support;
        case NotificationType.supportTicketChat:
          return l10n.supportTicketChat;
        case NotificationType.supportTicketClose:
          return l10n.supportTicketClosed;
        case NotificationType.leaveAppliedOnBehalf:
          final currentUserId = userData?.id;
          final leaveSubjectId = data.leaves?.guard?.id ?? data.leaves?.userId;
          final isOwnLeave =
              currentUserId != null && leaveSubjectId != null && currentUserId == leaveSubjectId;
          return isOwnLeave ? l10n.leaveAssigned : l10n.leaveAppliedOnBehalf;
        case NotificationType.complainEscalated:
          return l10n.complaintEscalated;
        case NotificationType.attendanceAlert:
          return l10n.attendanceAlert;
        case NotificationType.complainReply:
          return l10n.newReplyOnComplaint;
        case NotificationType.complainReplyAndStatusUpdate:
          return l10n.complaintRepliedStatusUpdated;
        case NotificationType.sosRespond:
          return l10n.sosRespondTitle;
        case NotificationType.profileUpdateRequested:
          return l10n.profileUpdateRequested;
        case NotificationType.profileUpdateApproved:
          return l10n.profileUpdateApproved;
        case NotificationType.profileUpdateRejected:
          return l10n.profileUpdateRejected;
        case NotificationType.profileUpdateEscalated:
          return l10n.profileUpdateEscalated;
        case NotificationType.attendanceApprovalRequest:
          return l10n.lateCheckInApproval;
        case NotificationType.attendanceApprovalEscalated:
          return data.attendanceApprovalType == 2 ? l10n.earlyCheckOutEscalated : l10n.lateCheckInEscalated;
        case NotificationType.attendanceApprovalGranted:
          return l10n.lateCheckInApproved;
        case NotificationType.incidentReportSiteResponse:
          return l10n.incidentReportSiteResponseUpdated;
        case NotificationType.taskReminder:
          return l10n.taskReminder;
        case NotificationType.supportTicketAssigned:
          return l10n.supportTicketAssigned;
        case NotificationType.supportTicketEscalated:
          return l10n.supportTicketEscalated;
        case NotificationType.supportTicketReminder:
          return l10n.supportTicketReminderLabel;
        case NotificationType.manualEntryRequest:
          return l10n.manualEntryRequest;
        case NotificationType.manualEntryApproved:
          return l10n.manualEntryApproved;
        case NotificationType.manualEntryRejected:
          return l10n.manualEntryRejected;
        case NotificationType.incidentReportCreated:
          return l10n.newIncidentReportCreated;
        case NotificationType.incidentReportCompanyResponse:
          return l10n.incidentReportResponseUpdated;
        case NotificationType.leavePendingReminder:
          return l10n.pendingLeaveReminder;
        case NotificationType.leaveEscalated:
          return l10n.leaveRequestEscalated;
        case NotificationType.penaltyIssued:
          return l10n.penaltyIssued;
        case NotificationType.penaltyRevoked:
          return l10n.penaltyRequestRevoked;

        case NotificationType.incidentReportAssigned:
          return l10n.incidentReportAssigned;
        case NotificationType.incidentReminder:
          return l10n.incidentReminder;
        case NotificationType.incidentAutoUnassigned:
          return l10n.incidentAutoUnassigned;
        case NotificationType.accountDeleteRequest:
          return l10n.accountDeleteRequest;
        case NotificationType.accountDeleteApproved:
          return l10n.accountDeleteApproved;
        case NotificationType.accountDeleteRejected:
          return l10n.accountDeleteRejected;
        case NotificationType.accountDeleteEscalated:
          return l10n.accountDeleteRequestEscalated;
        case NotificationType.complainAssigned:
          return l10n.complainAssigned;
        case NotificationType.complainReminder:
          return l10n.complainReminder;
        case NotificationType.attendanceApprovalRejected:
          return l10n.attendanceApprovalRejected;
        case NotificationType.taskApproved:
        case NotificationType.taskRescheduled:
          return data.scheduledTask?.task?.title ?? notificationType?.getLocalizedValue() ?? '';
        case NotificationType.announcementCreated:
          return l10n.newAnnouncement;
        case NotificationType.policyPosted:
          return l10n.policy;
        case NotificationType.penaltyApproved:
        case NotificationType.penaltyRejected:
          return l10n.penalties;
        case NotificationType.sendNotification:
          final lang = commonRepo.getLanguageCode() ?? 'en';
          final contents = data.contents;
          if (contents != null) {
            if (contents[lang] != null && contents[lang]['title'] != null) {
              return contents[lang]['title'].toString();
            } else if (contents['en'] != null && contents['en']['title'] != null) {
              return contents['en']['title'].toString();
            }
          }
          return notificationType?.getLocalizedValue() ?? '';
        default:
          return notificationType?.getLocalizedValue() ?? '';
      }
    }

    String getNotificationMessage(NotificationData data, int? type, String timezone) {
      final senderName = data.sender?.name?.capitalize ?? context.localizations.someone;
      switch (NotificationTypeExtension.fromValue(type)) {
        case NotificationType.sosNotification:
          return context.localizations.sosAlertAddress(
            data.sender?.name ?? '',
            data.siteDetails?.name ?? '',
            data.address?.fullAddress ?? context.localizations.unknownLocation,
            DateFormat(
              'd MMM yyyy, hh:mm a',
              commonRepo.getLanguageCode() ?? 'en',
            ).format(data.createdAt?.toCompanyTimeZone(timezone) ?? getTimezoneCurrentDate(timezone)),
          );
        case NotificationType.taskSchedule:
          final schedulingDate =
              data.scheduledTask?.startDate?.convertUtcToZone(timezone, 'dd-MM-yyyy') ??
              getTimezoneCurrentDate(timezone);

          return context.localizations.assignedTheTask(
            data.sender?.name?.capitalize ?? '',
            data.scheduledTask?.task?.title ?? '',
            data.scheduledTask?.task?.description ?? '',
            schedulingDate,
          );
        case NotificationType.taskStatusUpdate:
          final statusCode = data.taskStatus ?? data.scheduledTask?.status ?? 1;
          final TasksStatus? statusText = TasksStatus.values.firstWhereOrNull((e) => e.value == statusCode);
          return context.localizations.taskUpdatedByUser(
            data.scheduledTask?.task?.title ?? '',
            (statusText?.name) ?? context.localizations.updated,
            data.sender?.name ?? '',
          );
        case NotificationType.leaveApplied:
          final totalDays = data.leaves?.totalDays.toRound ?? 0;
          if (userType == UserType.siteSupervisor) {
            return context.localizations.leaveRequestSubmitted(data.sender?.name?.capitalize ?? '', totalDays);
          } else {
            return context.localizations.totalDaysLeaveRequestSubmitted(data.sender?.name?.capitalize ?? '', totalDays);
          }
        case NotificationType.approveLeave:
          return context.localizations.leaveApprovedBy(data.leaves?.approvedBy?.name ?? '');
        case NotificationType.rejectLeave:
          return context.localizations.leaveRejectedBy(data.leaves?.approvedBy?.name ?? '');
        case NotificationType.cancelLeave:
          return context.localizations.leaveCancelledDesc(senderName);
        case NotificationType.schedulingCreated:
          final fromDate = data.schedulings?.fromDate?.convertUtcToZone(timezone, 'dd-MM-yyyy');
          final toDate = data.schedulings?.toDate?.convertUtcToZone(timezone, 'dd-MM-yyyy');
          return context.localizations.schedulingAssigned(fromDate ?? '', toDate ?? '');
        case NotificationType.complain:
          return context.localizations.raisedAComplaint(
            data.sender?.name?.capitalize ?? '',
            data.complains?.subject ?? '',
          );
        case NotificationType.complainStatusUpdate:
          final statusText = data.complainStatus == ComplaintStatus.pending.value
              ? context.localizations.pending
              : data.complainStatus == ComplaintStatus.inProgress.value
              ? context.localizations.inprogress
              : data.complainStatus == ComplaintStatus.resolved.value
              ? context.localizations.resolved
              : context.localizations.escalated;

          final subject = data.complains?.subject ?? context.localizations.yourComplaint;

          return context.localizations.complaintSubjectHasBeenMarkedAsStatusTextBySenderName(
            subject,
            statusText,
            senderName,
          );
        case NotificationType.createSupportTicket:
          return context.localizations.supportTicketCreated(
            data.sender?.name ?? '',
            '${data.supportTicketDetails?.subject}',
          );
        case NotificationType.supportTicketChat:
          return data.message ?? '';
        case NotificationType.supportTicketClose:
          return context.localizations.supportTicketHasBeenClosed(
            '${data.supportTicketDetails?.subject}',
            data.sender?.name ?? '',
          );
        case NotificationType.leaveAppliedOnBehalf:
          final totalDays = data.leaves?.totalDays.toRound ?? 0;
          final senderName = data.sender?.name ?? '';
          final currentUserId = userData?.id;
          final leaveSubjectId = data.leaves?.guard?.id ?? data.leaves?.userId;
          final isOwnLeave =
              currentUserId != null && leaveSubjectId != null && currentUserId == leaveSubjectId;
          if (isOwnLeave) {
            return context.localizations.leaveOnYourBehalf(senderName, totalDays);
          }
          final guardName = data.leaves?.guard?.name?.trim();
          final employeeName = (guardName == null || guardName.isEmpty) ? context.localizations.employee : guardName;
          return context.localizations.leaveAppliedOnBehalfOfEmployee(senderName, employeeName, totalDays);
        case NotificationType.complainEscalated:
          final subject = data.complains?.subject ?? context.localizations.yourComplaint;
          return context.localizations.yourComplaintSubjectHasBeenEscalatedToHigherAuthorityBy(subject, senderName);
        case NotificationType.attendanceAlert:
          return data.message.isNullOrEmpty ? context.localizations.attendanceWarning : data.message!;
        case NotificationType.complainReply:
          final subject = data.complains?.subject ?? context.localizations.yourComplaint;
          return context.localizations.senderNameRepliedToYourComplaintSubject(senderName, subject);
        case NotificationType.complainReplyAndStatusUpdate:
          final statusText = data.complainStatus == ComplaintStatus.pending.value
              ? context.localizations.pending
              : data.complainStatus == ComplaintStatus.inProgress.value
              ? context.localizations.inprogress
              : data.complainStatus == ComplaintStatus.resolved.value
              ? context.localizations.resolved
              : context.localizations.escalated;
          final subject = data.complains?.subject ?? context.localizations.yourComplaint;
          return context.localizations.senderNameRepliedToYourComplaintSubjectAndMarkedItAs(
            senderName,
            subject,
            statusText,
          );
        case NotificationType.sosRespond:
          final sosTitle = data.sosDetails?.message ?? '';
          return context.localizations.sosRespondMessage(senderName, sosTitle);
        case NotificationType.profileUpdateRequested:
          final senderUserType = data.senderType ?? data.sender?.userType;
          final isEmployeeRequest =
              senderUserType == UserType.guard.value || (senderUserType == null && userType == UserType.siteSupervisor);
          final employeeName =
              (isEmployeeRequest ? (data.sender?.name ?? data.guardDetails?.name) : data.guardDetails?.name)?.trim();
          final name = (employeeName == null || employeeName.isEmpty) ? context.localizations.employee : employeeName;
          if (isEmployeeRequest) {
            return context.localizations.profileUpdateRequestedByEmployeeDesc(name);
          }
          return context.localizations.profileUpdateRequestedDesc(name);
        case NotificationType.profileUpdateApproved:
          return context.localizations.profileUpdateApprovedDesc;
        case NotificationType.profileUpdateRejected:
          return data.sender?.userType == UserType.siteSupervisor.value
              ? context.localizations.profileUpdateRejectedBySiteDesc(data.rejectionReason ?? '')
              : context.localizations.profileUpdateRejectedByCompanyDesc(data.rejectionReason ?? '');
        case NotificationType.profileUpdateEscalated:
          return context.localizations.profileUpdateEscalatedDesc(data.guardDetails?.name ?? '');
        case NotificationType.attendanceApprovalRequest:
          return data.message ?? (context.localizations.isLateCheckInDesc(senderName));
        case NotificationType.attendanceApprovalEscalated:
          return context.localizations.attendanceApprovalEscalatedDesc(
            _escalatedAttendanceGuardName(data, senderName),
          );
        case NotificationType.attendanceApprovalGranted:
          return data.message ?? (context.localizations.isLateCheckInApprovedDesc(senderName));
        case NotificationType.incidentReportSiteResponse:
          String message = data.incidentReportDetails?.subject ?? '';
          return context.localizations.siteRespondedToIncidentReport(message);
        case NotificationType.taskReminder:
          return data.message ?? '';
        case NotificationType.supportTicketAssigned:
          String subject = data.supportTicketDetails?.subject ?? '';
          return context.localizations.supportTicketAssignedYou(subject);
        case NotificationType.supportTicketEscalated:
          String subject = data.supportTicketDetails?.subject ?? '';
          return context.localizations.supportTicketEscalatedYou(subject);
        case NotificationType.supportTicketReminder:
          String subject = data.supportTicketDetails?.subject ?? '';
          return context.localizations.supportTicketReminderNotificationDesc(subject);
        case NotificationType.manualEntryRequest:
          return context.localizations.manualEntryRequestDesc(senderName);
        case NotificationType.manualEntryApproved:
          return context.localizations.manualEntryApprovedDesc(senderName);
        case NotificationType.manualEntryRejected:
          return data.message ?? context.localizations.manualEntryRejectedDesc(senderName);
        case NotificationType.incidentReportCreated:
          String message = data.incidentReportDetails?.subject ?? '';
          return context.localizations.aNewIncidentReportHasBeenCreated(message);
        case NotificationType.incidentReportCompanyResponse:
          String message = data.incidentReportDetails?.subject ?? '';
          return context.localizations.companyRespondedToIncidentReport(message);
        case NotificationType.leavePendingReminder:
          final leaveData = data.leaves;
          final totalDays = leaveData?.totalDays ?? 0;
          return context.localizations.leavePendingReminderDesc(senderName, totalDays);
        case NotificationType.leaveEscalated:
          return context.localizations.leaveEscalatedDesc(_escalatedPersonName(data, senderName));

        case NotificationType.accountDeleteRequest:
          return context.localizations.aGuardHasRequestedAccountDeletion;
        case NotificationType.accountDeleteApproved:
          return context.localizations.yourAccountDeletionRequestHasBeenApproved;
        case NotificationType.accountDeleteRejected:
          return context.localizations.yourAccountDeletionRequestHasBeenRejected;
        case NotificationType.accountDeleteEscalated:
          return context.localizations.accountDeleteEscalatedDesc(_escalatedPersonName(data, senderName));
        case NotificationType.complainAssigned:
          String subject = data.complains?.subject ?? '';
          return context.localizations.complaintAssignedDesc(subject);
        case NotificationType.complainReminder:
          String subject = data.complains?.subject ?? '';
          return context.localizations.complaintReminderNotificationDesc(subject);
        case NotificationType.attendanceApprovalRejected:
          return data.message ?? '';
        case NotificationType.taskApproved:
          return data.message ?? '';
        case NotificationType.taskRescheduled:
          return data.message ?? context.localizations.taskRescheduledDesc(senderName);
        case NotificationType.announcementCreated:
          return data.message ?? '';
        case NotificationType.policyPosted:
          return data.message ?? '';
        case NotificationType.penaltyApproved:
        case NotificationType.penaltyRejected:
        case NotificationType.penaltyIssued:
          return data.message ?? context.localizations.penaltyIssuedDesc(senderName);
        case NotificationType.penaltyRevoked:
          final reason = data.rejectionReason?.trim();
          final guardName = _escalatedPersonName(data, senderName);
          if (reason != null && reason.isNotEmpty) {
            return context.localizations.penaltyRevokedWithReasonDesc(guardName, senderName, reason);
          }
          return context.localizations.penaltyRevokedDesc(guardName, senderName);
        case NotificationType.incidentReportAssigned:
          return data.message ?? context.localizations.incidentReportAssignedDesc;
        case NotificationType.incidentReminder:
          return data.message ?? context.localizations.incidentReminderDesc;
        case NotificationType.incidentAutoUnassigned:
          return data.message ?? context.localizations.incidentAutoUnassignedDesc;
        case NotificationType.sendNotification:
          final lang = commonRepo.getLanguageCode() ?? 'en';
          final contents = data.contents;
          if (contents != null) {
            if (contents[lang] != null && contents[lang]['description'] != null) {
              return contents[lang]['description'].toString();
            } else if (contents['en'] != null && contents['en']['description'] != null) {
              return contents['en']['description'].toString();
            }
          }
          return data.message ?? '';
        case NotificationType.documentExpiryReminder:
        case NotificationType.documentExpiredReminder:
          return data.message ?? '';
        case NotificationType.deliverySubmitted:
        case NotificationType.deliveryExpected:
        case NotificationType.deliveryAccepted:
        case NotificationType.deliveryReminder:
        case NotificationType.deliveryReceived:
        case NotificationType.deliveryApproved:
        case NotificationType.deliveryCompleted:
        case NotificationType.deliveryAssigned:
          return data.message ?? notificationType?.getLocalizedValue() ?? '';
        case NotificationType.selfieReminder:
        case NotificationType.selfieReminderWarning:
        case NotificationType.selfieReminderNeedsReview:
        case NotificationType.selfieReminderEscalated:
          return data.message ?? notificationType?.getLocalizedValue() ?? '';
        default:
          return notificationType?.getLocalizedValue() ?? '';
      }
    }

    final ThemeData(:colorScheme) = context.theme;
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          borderRadius: ShapeBorderRadius.medium,
          child: ClipRRect(
            borderRadius: ShapeBorderRadius.medium,
            child: Slidable(
              endActionPane: ActionPane(
                extentRatio: 0.3,
                motion: const ScrollMotion(),
                children: [
                  SlidableAction(
                    flex: 1,
                    onPressed: (_) {
                      onDeleteNotification(
                        isAllNotificationDelete: false,
                        context,
                        onTap: () {
                          context.pop();
                          context.read<NotificationListBloc>().add(
                            DeleteSingleNotificationEvent(() {
                              showSuccessMessage(context: context, content: l10n.notificationDeleteSuccessfully);
                            }, data.id ?? ''),
                          );
                        },
                      );
                    },
                    backgroundColor: colorScheme.error,
                    foregroundColor: colorScheme.onPrimary,
                    icon: Icons.delete,
                    label: l10n.delete,
                  ),
                ],
              ),
              child: Container(
                decoration: BoxDecoration(
                  border: !(data.isRead ?? false)
                      ? Border(
                          right: BorderSide(
                            color: colorScheme.primary, // or Colors.blue
                            width: 4.0,
                          ),
                        )
                      : null,
                ),
                child: InkWell(
                  onTap: () {
                    onTap(context, userType);
                    if (!(data.isRead ?? false)) {
                      context.read<NotificationListBloc>().add(
                        ReadSingleNotificationEvent(data.id ?? '', () {}, index),
                      );
                    }
                  },
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
                    child: Row(
                      children: [
                        data.sender?.profileImage != null && !data.sender!.profileImage.isNullOrEmpty
                            ? Container(
                                decoration: BoxDecoration(
                                  shape: BoxShape.circle,
                                  border: Border.all(color: colorScheme.onSecondaryContainer),
                                ),
                                child: ClipOval(
                                  child: NetworkImageBuilder(
                                    imageUrl:
                                        '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.sender?.profileImage}',
                                    fit: BoxFit.cover,
                                    height: 48,
                                    width: 48,
                                    placeholderBuilder: (context) => const UserAvatar(),
                                  ),
                                ),
                              )
                            : CircleAvatar(
                                radius: 24,
                                child: (data.sender?.name != null && data.sender!.name!.isNotEmpty)
                                    ? Text(
                                        data.sender!.name!.toDefaultProfile(),
                                        style: TextStyle(color: colorScheme.onPrimary),
                                      )
                                    : Icon(Icons.notifications, color: colorScheme.onPrimary),
                              ),
                        const Gap(Spacing.medium),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(getNotificationTitle(notificationType?.value), style: context.textTheme.titleMedium),
                              const Gap(Spacing.xSmall),
                              ReadMoreText(
                                getNotificationMessage(data, notificationType?.value, timezone),
                                trimMode: TrimMode.line,
                                trimLines: 2,
                                trimCollapsedText: l10n.readMore,
                                trimExpandedText: l10n.readLess,
                                style: TextStyle(color: colorScheme.onPrimaryContainer),
                                lessStyle: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                moreStyle: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                readOnTap: () {
                                  if (!(data.isRead ?? false)) {
                                    context.read<NotificationListBloc>().add(
                                      ReadSingleNotificationEvent(data.id ?? '', () {}, index),
                                    );
                                  }
                                },
                              ),
                            ],
                          ),
                        ),
                        const Gap(Spacing.small),
                        Text(
                          data.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss').timeAgoLabel(timezone) ??
                              '',
                          style: context.textTheme.bodySmall?.copyWith(color: colorScheme.onSurface, fontSize: 11),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  void onTap(BuildContext context, UserType? userType) {
    NotificationType type = NotificationType.values.firstWhere((element) => element.value == data.notificationType);

    switch (type) {
      case NotificationType.sosNotification:
      case NotificationType.sosRespond:
        final sosId = data.sosId;
        if (sosId != null && sosId.isNotEmpty) {
          context.push('${context.currentPath}/alert-details', extra: sosId);
        }
        break;
      case NotificationType.taskSchedule:
      case NotificationType.taskStatusUpdate:
      case NotificationType.taskReminder:
      case NotificationType.taskApproved:
      case NotificationType.taskRescheduled:
        if (userType == UserType.guard) {
          context.push('${context.currentPath}/assign-task-list');
        } else if (userType == UserType.siteSupervisor) {
          // Workaround logic:
          // A site only receives an employee task notification if they created it and a guard updates it.
          final isEmployeeTask =
              data.notificationType == NotificationType.taskStatusUpdate.value &&
              data.senderType == UserType.guard.value;

          if (isEmployeeTask) {
            final taskId = data.scheduledTask?.task?.id;
            if (taskId != null && taskId.isNotEmpty) {
              context.push('${context.currentPath}/task-list/task-details', extra: TaskDetailsArgs(id: taskId));
            } else {
              context.push('${context.currentPath}/task-list');
            }
          } else {
            // Site's own task
            context.push('${context.currentPath}/assign-task-list');
          }
        } else {
          // Company or Supervisor
          final taskId = data.scheduledTask?.task?.id;
          if (taskId != null && taskId.isNotEmpty) {
            context.push('${context.currentPath}/task-list/task-details', extra: TaskDetailsArgs(id: taskId));
          } else {
            context.push('${context.currentPath}/task-list');
          }
        }
        break;
      case NotificationType.leaveApplied:
      case NotificationType.approveLeave:
      case NotificationType.rejectLeave:
      case NotificationType.cancelLeave:
      case NotificationType.leaveAppliedOnBehalf:
      case NotificationType.leavePendingReminder:
      case NotificationType.leaveEscalated:
        final leaveId = data.leaves?.id;
        if (leaveId != null && leaveId.isNotEmpty) {
          context.push('${context.currentPath}/leave/leave-details', extra: leaveId);
        } else {
          context.push('${context.currentPath}/leave');
        }
        break;
      case NotificationType.schedulingCreated:
        if (userType == UserType.guard || userType == UserType.siteSupervisor) {
          context.push('${context.currentPath}/shift-list');
        } else {
          context.push('${context.currentPath}/schedule-list');
        }
        break;
      case NotificationType.createSupportTicket:
      case NotificationType.supportTicketClose:
      case NotificationType.supportTicketAssigned:
      case NotificationType.supportTicketEscalated:
      case NotificationType.supportTicketReminder:
        final ticket = data.supportTicketDetails;
        if (ticket != null && ticket.ticketId != null && ticket.ticketId!.isNotEmpty) {
          context.push(
            '${context.currentPath}/ticket-list/ticket-conversation',
            extra: _ticketConversationArgs(context, viewer: userType, ticket: ticket),
          );
        } else {
          if (userType == UserType.guard || userType == UserType.siteSupervisor) {
            context.push('${context.currentPath}/ticket-list');
          } else {
            context.push('${context.currentPath}/ticket-list/list', extra: data.supportTicketDetails?.userType);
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
        final complainData = data.complains;
        if (complainData != null && complainData.id != null && complainData.id!.isNotEmpty) {
          context.push('${context.currentPath}/complaint/complaint-details', extra: complainData);
        } else {
          context.push('${context.currentPath}/complaint');
        }
        break;
      case NotificationType.supportTicketChat:
        context.push(
          '${context.currentPath}/ticket-list/ticket-conversation',
          extra: _ticketConversationArgs(context, viewer: userType, ticket: data.supportTicketDetails),
        );
        break;

      case NotificationType.attendanceAlert:
      case NotificationType.selfieReminder:
      case NotificationType.selfieReminderWarning:
        final attendanceId = data.attendanceId;
        final selfieReminderId = data.selfieReminderId;
        context.push(
          '${context.currentPath}/selfie-verification',
          extra:
              (attendanceId != null && attendanceId.isNotEmpty) ||
                  (selfieReminderId != null && selfieReminderId.isNotEmpty)
              ? SelfieVerificationRouteExtra(
                  attendanceId: attendanceId,
                  selfieReminderId: selfieReminderId,
                  isWarning: type == NotificationType.selfieReminderWarning,
                )
              : null,
        );
        break;
      case NotificationType.selfieReminderNeedsReview:
      case NotificationType.selfieReminderEscalated:
        if (userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor) {
          context.push('${context.currentPath}/missed-selfie-actions');
        }
        break;

      case NotificationType.profileUpdateRequested:
        final id = data.profileRequestId;
        context.push('${context.currentPath}/profile-update-request-details', extra: {'requestId': id ?? ''});
        break;
      case NotificationType.profileUpdateApproved:
        if (userType == UserType.guard) {
          context.push('${context.currentPath}/edit-profile');
        } else {
          final approvedId = data.profileRequestId;
          context.push('${context.currentPath}/profile-update-request-details', extra: {'requestId': approvedId ?? ''});
        }
        break;
      case NotificationType.profileUpdateRejected:
        final rejectedId = data.profileRequestId;
        if (rejectedId != null && rejectedId.isNotEmpty) {
          context.push('${context.currentPath}/profile-update-request-details', extra: {'requestId': rejectedId});
        } else {
          context.push('${context.currentPath}/edit-profile');
        }
        break;
      case NotificationType.profileUpdateEscalated:
        final id = data.profileRequestId;
        context.push('${context.currentPath}/profile-update-request-details', extra: {'requestId': id ?? ''});
        break;
      case NotificationType.attendanceApprovalRequest:
      case NotificationType.attendanceApprovalEscalated:
        if (userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor) {
          context.push('${context.currentPath}/attendance-approval');
        }
        break;
      case NotificationType.attendanceApprovalGranted:
      case NotificationType.attendanceApprovalRejected:
        break;

      case NotificationType.manualEntryRequest:
        if (userType == UserType.company || userType == UserType.companyRole) {
          context.push('${context.currentPath}/manual-entry');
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
        final reportData = data.incidentReportDetails;
        if (reportData != null && reportData.id != null && reportData.id!.isNotEmpty) {
          context.push('${context.currentPath}/incident-reports/incident-report-details', extra: reportData);
        } else {
          context.push('${context.currentPath}/incident-reports');
        }
        break;
      case NotificationType.accountDeleteRequest:
      case NotificationType.accountDeleteEscalated:
        context.push('${context.currentPath}/account-delete-requests');
        break;
      case NotificationType.accountDeleteApproved:
      case NotificationType.accountDeleteRejected:
        break;
      case NotificationType.sendNotification:
        break;
      case NotificationType.announcementCreated:
        if (userType == UserType.company || userType == UserType.companyRole) {
          context.push('/home/announcements');
        } else {
          context.push('/home/my-announcements');
        }
        break;
      case NotificationType.policyPosted:
        if (userType == UserType.company || userType == UserType.companyRole) {
          context.push('${context.currentPath}/policy');
        } else {
          context.push('${context.currentPath}/my-policy');
        }
        break;
      case NotificationType.penaltyIssued:
      case NotificationType.penaltyApproved:
      case NotificationType.penaltyRejected:
      case NotificationType.penaltyRevoked:
        if (userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor) {
          context.push('${context.currentPath}/attendance-hub');
        } else if (userType == UserType.guard) {
          context.push('${context.currentPath}/attendance-info', extra: {'initialIndex': 0});
        }
        break;
      case NotificationType.peerVerificationAssigned:
      case NotificationType.peerVerificationVerified:
      case NotificationType.peerVerificationFailed:
        context.push('${context.currentPath}/peer-verifications');
        break;
      case NotificationType.deliverySubmitted:
      case NotificationType.deliveryExpected:
      case NotificationType.deliveryAccepted:
      case NotificationType.deliveryReminder:
      case NotificationType.deliveryReceived:
      case NotificationType.deliveryApproved:
      case NotificationType.deliveryCompleted:
      case NotificationType.deliveryAssigned:
        final id = data.deliveryId?.trim() ?? '';
        if (id.isNotEmpty) {
          context.push('${context.currentPath}/delivery/delivery-details', extra: id);
        } else {
          context.push('${context.currentPath}/delivery');
        }
        break;
      case NotificationType.localDownload:
        break;
      case NotificationType.chatMessage:
        context.go('/home/chat');
        break;
      case NotificationType.documentExpiryReminder:
      case NotificationType.documentExpiredReminder:
        if (userType == UserType.company || userType == UserType.siteSupervisor) {
          if (data.guardId != null && data.guardId!.isNotEmpty) {
            context.push('${context.currentPath}/guard-details', extra: GuardResponseData(id: data.guardId!));
          }
        } else {
          context.push('${context.currentPath}/edit-profile');
        }
        break;
    }
  }
}

TicketConversationArgument _ticketConversationArgs(
  BuildContext context, {
  required UserType? viewer,
  required TicketListModel? ticket,
}) {
  final profile = context.read<UserProfileBloc>().state;
  final permissions = profile.rolePermissionList;
  final canSend = ticket == null
      ? viewer == UserType.guard
      : canSendSupportTicketMessage(
          ticket: ticket,
          viewer: viewer,
          viewerId: profile.data?.id,
          viewerRoleId: profile.data?.roleId,
          canSupervisorSend: permissions.contains(RolePermissionEnum.supervisorSupportTicketSendMessage.key),
        );
  final canClose = ticket == null
      ? false
      : canCloseSupportTicket(
          ticket: ticket,
          viewer: viewer,
          viewerId: profile.data?.id,
          canSupervisorClose: permissions.contains(RolePermissionEnum.supervisorSupportTicketClose.key),
        );
  return TicketConversationArgument(
    subject: ticket?.subject,
    status: ticket?.status,
    ticketId: ticket?.ticketId,
    userType: ticket?.userType ?? viewer?.value,
    isChat: canSend,
    canClose: canClose,
  );
}

String _escalatedAttendanceGuardName(NotificationData data, String fallback) {
  return _namedPerson(
    data,
    fallback,
    patterns: [RegExp(r'for (.+?) has been escalated', caseSensitive: false)],
  );
}

String _escalatedPersonName(NotificationData data, String fallback) {
  return _namedPerson(
    data,
    fallback,
    patterns: [
      RegExp(r'for employee (.+?) has been escalated', caseSensitive: false),
      RegExp(r'for (.+?) has been escalated', caseSensitive: false),
      RegExp(r'for (.+?) has been revoked', caseSensitive: false),
    ],
  );
}

String _namedPerson(NotificationData data, String fallback, {required List<RegExp> patterns}) {
  final names = [data.guardDetails?.name, data.leaves?.guard?.name];
  for (final name in names) {
    final trimmed = name?.trim();
    if (trimmed != null && trimmed.isNotEmpty) return trimmed;
  }

  final message = data.message ?? '';
  for (final pattern in patterns) {
    final extracted = pattern.firstMatch(message)?.group(1)?.trim();
    if (extracted != null && extracted.isNotEmpty) return extracted;
  }
  return fallback;
}

class _NotificationItemShimmer extends StatelessWidget {
  const _NotificationItemShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: ListTile(
            leading: IconShimmer(),
            contentPadding: EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
            titleAlignment: ListTileTitleAlignment.titleHeight,
            title: TextShimmer(width: 120),
            subtitle: TextShimmer(),
          ),
        ),
      ),
    );
  }
}
