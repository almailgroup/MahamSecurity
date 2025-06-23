import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_slidable/flutter_slidable.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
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

    bool showPlaceholders = context.select<NotificationListBloc, bool>(
      (value) => !value.state.loading && !value.state.hasData,
    );
    final data = context.select<NotificationListBloc, List<NotificationData>>((value) => value.state.data);
    return Scaffold(
      appBar: CustomAppBar(
        title: localizations.notificationScreenTitle,
        action: [
          data.isNullOrEmpty
              ? const SizedBox.shrink()
              : PopupMenuButton(
                offset: const Offset(1, 40),
                menuPadding: PaddingValue.small,
                padding: PaddingValue.zero,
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
                      child: Text(localizations.readAllLabel, style: context.textTheme.bodyMedium),
                    ),
                    PopupMenuItem(
                      value: localizations.deleteallValue,
                      height: 40,
                      child: Text(localizations.deleteAllLabel, style: context.textTheme.bodyMedium),
                    ),
                  ];
                },
              ),
        ],
      ),
      body:
          showPlaceholders
              ? EmptyStateView<NotificationListBloc>(
                onRetry: () {},
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyNotificationsTitle,
                    description: localizations.emptyNotificationsDescription,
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
                          final notifications = context.select<NotificationListBloc, List<NotificationData>>(
                            (value) => value.state.data,
                          );

                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.normal),
                              _SliverNotificationList(
                                itemCount: notifications.length,
                                itemBuilder:
                                    (context, index) => _NotificationItemView(data: notifications[index], index: index),
                              ),
                              Builder(
                                builder: (context) {
                                  final loading = context.select<NotificationListBloc, bool>(
                                    (value) => value.state.loading,
                                  );

                                  return SliverVisibility(
                                    visible: loading,
                                    sliver: SliverMainAxisGroup(
                                      slivers: <Widget>[
                                        if (notifications.isNotEmpty) const SliverGap(Spacing.normal),
                                        _SliverNotificationList(
                                          itemCount: 10,
                                          itemBuilder: (context, index) => const _NotificationItemShimmer(),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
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

class _SliverNotificationList extends StatelessWidget {
  const _SliverNotificationList({required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

class _NotificationItemView extends StatelessWidget {
  const _NotificationItemView({required this.data, required this.index});

  final NotificationData data;
  final int index;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final notificationType = NotificationType.values.firstWhereOrNull(
      (element) => element.value == data.notificationType,
    );
    final tasksStatus = TasksStatus.values.firstWhereOrNull((element) => element.value == data.taskStatus);
    String getNotificationTitle(int? type) {
      switch (type) {
        case 1:
          return l10n.sosAlertTriggered;
        case 2:
          return l10n.taskScheduled;
        case 3:
          return l10n.taskStatusUpdated;
        default:
          return notificationType?.title ?? '';
      }
    }

    String getNotificationMessage(NotificationData data, int? type) {
      switch (type) {
        case 1:
          return 'Guard ${data.sender?.name} sent an emergency alert at ${data.address?.fullAddress}.';
        case 2:
          return 'Patrol Duty” has been scheduled for 21 June, 08:00 AM at Site A. Assigned to Guard John Doe.';
        case 3:
          return 'Task ${data.scheduledTask?.task?.title} updated to ${tasksStatus?.name} by ${data.sender?.name} on ${data.createdAt?.toLocal().dateFormat('yyyy-MM-dd hh:mm a')}.';
        default:
          return notificationType?.title ?? '';
      }
    }

    final ThemeData(:colorScheme) = context.theme;
    return Center(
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
                            showSuccessMessage(
                              context: context,
                              content: AppLocalizations.of(context).notificationDeleteSuccessfully,
                            );
                          }, data.id ?? ''),
                        );
                      },
                    );
                  },
                  backgroundColor: colorScheme.error,
                  foregroundColor: colorScheme.onPrimary,
                  icon: Icons.delete,
                  label: AppLocalizations.of(context).delete,
                ),
              ],
            ),
            child: ListTile(
              onTap: () {
                if (!(data.isRead ?? false)) {
                  context.read<NotificationListBloc>().add(
                    ReadSingleNotificationEvent(data.id ?? '', () {
                      showSuccessMessage(
                        context: context,
                        content: AppLocalizations.of(context).notificationReadSuccessfully,
                      );
                    }, index),
                  );
                }
              },
              leading:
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
              trailing: (data.isRead ?? false) ? null : CircleAvatar(radius: 4, backgroundColor: colorScheme.primary),
              contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.none),
              titleAlignment: ListTileTitleAlignment.titleHeight,
              title: Text(getNotificationTitle(notificationType?.value), style: context.textTheme.titleMedium),
              subtitle: ReadMoreText(
                getNotificationMessage(data, notificationType?.value),
                trimMode: TrimMode.Line,
                trimLines: 2,
                trimCollapsedText: AppLocalizations.of(context).readMore,
                trimExpandedText: AppLocalizations.of(context).readLess,
                style: TextStyle(color: colorScheme.onPrimaryContainer),
                lessStyle: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                moreStyle: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
              ),
            ),
          ),
        ),
      ),
    );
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
