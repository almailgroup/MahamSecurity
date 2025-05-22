import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'logic/notification_list_bloc.dart';
import 'logic/notification_list_event.dart';

class NotificationListScreen extends StatelessWidget {
  const NotificationListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        return NotificationListBloc(userRepository: RepositoryProvider.of(context))..add(const FetchNotificationList());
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

    return Scaffold(
      appBar: CustomAppBar(title: localizations.notificationScreenTitle, showLeading: false),
      body:
          showPlaceholders
              ? EmptyStateView<NotificationListBloc>(
                onRetry: () => context.read<NotificationListBloc>().add(const FetchNotificationList()),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyNotificationsTitle,
                    description: localizations.emptyNotificationsDescription,
                  ),
                ),
              )
              : Scrollbar(
                child: RefreshIndicator(
                  displacement: mediaQueryPadding.top + Spacing.small,
                  onRefresh: () {
                    context.read<NotificationListBloc>().add(const RefreshNotificationList());
                    return Future.value();
                  },
                  child: LoadMoreListener(
                    onScrollToEnd: () => context.read<NotificationListBloc>().add(const LoadMoreNotificationList()),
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
                              itemBuilder: (context, index) => _NotificationItemView(data: notifications[index]),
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
  const _NotificationItemView({required this.data});

  final NotificationData data;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: ListTile(
            leading: CircleAvatar(
              radius: 24,
              child: SvgImageFromAsset.square(SvgIcons.security, size: 24, color: context.colorScheme.surface),
            ),
            trailing: data.isRead ? null : CircleAvatar(radius: 4, backgroundColor: context.colorScheme.primary),
            contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
            titleAlignment: ListTileTitleAlignment.titleHeight,
            title: Text(data.title),
            subtitle: Text(data.message, style: TextStyle(color: colorScheme.onSurfaceVariant)),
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
