import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_slidable/flutter_slidable.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/notifications/logic/notification_list_event.dart';
import 'package:security_saas/src/presentation/ui/notifications/widgets/widgets.dart';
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
                        final groupedList = groupNotifications(notifications, timezone);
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
                                final loading = context.select<NotificationListBloc, bool>(
                                  (value) => value.state.loading,
                                );
                                final reachAtEnd = context.select<NotificationListBloc, bool>(
                                  (value) => value.state.reachAtEnd,
                                );

                                final showLoaderMore = loading && !reachAtEnd && notifications.isNotEmpty;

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

List<NotificationGroup> groupNotifications(List<NotificationData> notifications, String timezone) {
  final grouped = <String, List<NotificationData>>{};

  for (final notification in notifications) {
    final label =
        notification.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd HH:mm:ss').creationLabel(timezone) ?? '';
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
    String getNotificationTitle(int? type) {
      switch (type) {
        case 1:
          return l10n.sosAlertTriggered;
        case 2:
          return l10n.taskScheduled;
        case 3:
          return l10n.taskStatusUpdated;
        case 4:
          return l10n.leaveApplied;
        case 5:
          return l10n.leaveApproved;
        case 6:
          return l10n.leaveRejected;
        case 7:
          return l10n.schedulingCreated;
        case 8:
          return l10n.complaintAdded;
        case 9:
          return l10n.complainStatusUpdate;
        case 10:
          return l10n.support;
        case 12:
          return l10n.supportTicketClosed;
        case 13:
          return l10n.leaveAssigned;
        case 14:
          return 'Complaint Escalated';
        case 15:
          return l10n.attendanceAlert;
        case 16:
          return 'New Reply on Complaint';
        case 17:
          return 'Complaint Replied & Status Updated';
        default:
          return notificationType?.getLocalizedValue() ?? '';
      }
    }

    String getNotificationMessage(NotificationData data, int? type, String timezone) {
      switch (type) {
        case 1:
          return context.localizations.sosAlertAddress(
            data.sender?.name ?? '',
            data.message ?? '',
            data.address?.fullAddress ?? context.localizations.unknownLocation,
          );
        case 2:
          final schedulingDate =
              data.scheduledTask?.startDate?.convertUtcToZone(timezone, 'dd-MM-yyyy') ??
              getTimezoneCurrentDate(timezone);

          return context.localizations.assignedTheTask(
            data.sender?.name?.capitalize ?? '',
            data.scheduledTask?.task?.title ?? '',
            data.scheduledTask?.task?.description ?? '',
            schedulingDate,
          );
        case 3:
          final statusCode = data.taskStatus ?? data.scheduledTask?.status ?? 1;
          final TasksStatus? statusText = TasksStatus.values.firstWhereOrNull((e) => e.value == statusCode);
          return context.localizations.taskUpdatedByUser(
            data.scheduledTask?.task?.title ?? '',
            (statusText?.name) ?? context.localizations.updated,
            data.sender?.name ?? '',
          );
        case 4:
          final totalDays = data.leaves?.totalDays.toRound ?? 0;
          if (userType == UserType.sites) {
            return context.localizations.leaveRequestSubmitted(data.sender?.name?.capitalize ?? '', totalDays);
          } else {
            return context.localizations.totalDaysLeaveRequestSubmitted(data.sender?.name?.capitalize ?? '', totalDays);
          }
        case 5:
          return context.localizations.leaveApprovedBy(data.leaves?.approvedBy?.name ?? '');
        case 6:
          return context.localizations.leaveRejectedBy(data.leaves?.approvedBy?.name ?? '');
        case 7:
          final fromDate = data.schedulings?.fromDate?.convertUtcToZone(timezone, 'dd-MM-yyyy');
          final toDate = data.schedulings?.toDate?.convertUtcToZone(timezone, 'dd-MM-yyyy');
          return context.localizations.schedulingAssigned(fromDate ?? '', toDate ?? '');
        case 8:
          return context.localizations.raisedAComplaint(
            data.sender?.name?.capitalize ?? '',
            data.complains?.subject ?? '',
          );
        case 9:
          final statusText = data.complainStatus == ComplaintStatus.pending.value
              ? 'Pending'
              : data.complainStatus == ComplaintStatus.inProgress.value
              ? 'In Progress'
              : data.complainStatus == ComplaintStatus.resolved.value
              ? 'Resolved'
              : data.complainStatus == ComplaintStatus.closed.value
              ? 'Closed'
              : 'Escalated';

          final senderName = data.sender?.name?.capitalize ?? 'Someone';
          final subject = data.complains?.subject ?? 'your complaint';

          return 'Complaint $subject has been marked as $statusText by $senderName.';
        case 10:
          return context.localizations.supportTicketCreated(
            data.sender?.name ?? '',
            '${data.supportTicketDetails?.subject}',
          );
        case 12:
          return context.localizations.supportTicketHasBeenClosed(
            '${data.supportTicketDetails?.subject}',
            data.sender?.name ?? '',
          );
        case 13:
          final totalDays = data.leaves?.totalDays.toRound ?? 0;
          return context.localizations.leaveOnYourBehalf(data.sender?.name ?? '', totalDays);
        case 14:
          final senderName = data.sender?.name?.capitalize ?? 'your supervisor';
          final subject = data.complains?.subject ?? 'your complaint';
          return 'Your complaint $subject has been escalated to higher authority by $senderName.';
        case 15:
          return context.localizations.attendanceWarning;
        case 16:
          final senderName = data.sender?.name?.capitalize ?? 'Someone';
          final subject = data.complains?.subject ?? 'your complaint';
          return '$senderName replied to your complaint $subject.';
        case 17:
          final statusText = data.complainStatus == ComplaintStatus.pending.value
              ? 'Pending'
              : data.complainStatus == ComplaintStatus.inProgress.value
              ? 'In Progress'
              : data.complainStatus == ComplaintStatus.resolved.value
              ? 'Resolved'
              : data.complainStatus == ComplaintStatus.closed.value
              ? 'Closed'
              : 'Escalated';
          final senderName = data.sender?.name?.capitalize ?? 'Someone';
          final subject = data.complains?.subject ?? 'your complaint';
          return '$senderName replied to your complaint $subject and marked it as $statusText.';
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
                    onTap(context);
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
                                child: Text(
                                  (data.sender?.name ?? '').toDefaultProfile(),
                                  style: TextStyle(color: colorScheme.onPrimary),
                                ),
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
                                trimMode: TrimMode.Line,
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

  void onTap(BuildContext context) {
    NotificationType type = NotificationType.values.firstWhere((element) => element.value == data.notificationType);

    switch (type) {
      case NotificationType.sosNotification:
        break;
      case NotificationType.taskSchedule:
        context.push('${context.currentPath}/assign-task-list');
        break;
      case NotificationType.taskStatusUpdate:
        context.push('${context.currentPath}/task-list');
        break;
      case NotificationType.leaveApplied:
        context.push('${context.currentPath}/leave');
        break;
      case NotificationType.approveLeave:
        context.push('${context.currentPath}/leave');
        break;
      case NotificationType.rejectLeave:
        context.push('${context.currentPath}/leave');
        break;
      case NotificationType.leaveAppliedOnBehalf:
        context.push('${context.currentPath}/leave');
        break;
      case NotificationType.schedulingCreated:
        context.push('${context.currentPath}/shift-list');
        break;
      case NotificationType.createSupportTicket:
        context.push('${context.currentPath}/ticket-list');
        break;
      case NotificationType.complain:
        context.push('${context.currentPath}/complaint');
        break;
      case NotificationType.supportTicketChat:
      case NotificationType.supportTicketClose:
        context.push('${context.currentPath}/ticket-list');
        break;
      case NotificationType.complainEscalated:
        context.push('${context.currentPath}/complaint');
        break;
      case NotificationType.attendanceAlert:
        context.push('${context.currentPath}/selfie-verification');
        break;
      case NotificationType.complainReply:
        context.push('${context.currentPath}/complaint');
        break;
      case NotificationType.complainStatusUpdate:
        context.push('${context.currentPath}/complaint');
        break;
      case NotificationType.complainReplyAndStatusUpdate:
        context.push('${context.currentPath}/complaint');
        break;
    }
  }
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
