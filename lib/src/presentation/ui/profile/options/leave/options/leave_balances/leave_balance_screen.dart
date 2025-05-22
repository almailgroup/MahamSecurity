import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/notification_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/components/tab_bar.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/options/leave_balances/logic/leave_balances_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/options/leave_balances/logic/leave_balances_event.dart';

class LeaveBalanceScreen extends StatelessWidget {
  const LeaveBalanceScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => LeaveBalanceBloc(userRepository: RepositoryProvider.of(context))..add(const FetchLeaveBalance()),
      child: const _LeaveBalanceView(),
    );
  }
}

class _LeaveBalanceView extends StatefulWidget {
  const _LeaveBalanceView();

  @override
  State<_LeaveBalanceView> createState() => _LeaveBalanceViewState();
}

class _LeaveBalanceViewState extends State<_LeaveBalanceView> with TickerProviderStateMixin {
  late final TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    bool showPlaceholders = context.select<LeaveBalanceBloc, bool>(
      (value) => !value.state.loading && !value.state.hasData,
    );

    return Scaffold(
      appBar: const CustomAppBar(title: 'Leave Balance and History'),
      body:
          showPlaceholders
              ? EmptyStateView<LeaveBalanceBloc>(
                onRetry: () => context.read<LeaveBalanceBloc>().add(const FetchLeaveBalance()),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyNotificationsTitle,
                    description: localizations.emptyNotificationsDescription,
                  ),
                ),
              )
              : Column(
                children: [
                  FillTabBar(
                    tabs: [Tab(text: localizations.leaveBalance), Tab(text: localizations.leaveHistory)],
                    controller: _tabController,
                    onTap: (index) => _tabController.animateTo(index),
                  ),
                  Expanded(
                    child: TabBarView(
                      controller: _tabController,
                      physics: const NeverScrollableScrollPhysics(),
                      children: const [_LeaveBalanceTabView(), _LeaveHistoryTabView()],
                    ),
                  ),
                ],
              ),
    );
  }
}

class _LeaveBalanceTabView extends StatelessWidget {
  const _LeaveBalanceTabView();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    final leaves = [
      {'title': 'Comp Offs', 'consumed': 0, 'available': 0},
      {'title': 'Floater Leave', 'consumed': 0, 'available': 0},
      {'title': 'Paid Leave', 'consumed': 5, 'available': 0},
      {'title': 'Unpaid Leave', 'consumed': 0, 'available': '∞'},
    ];
    return ListView.separated(
      padding: const EdgeInsets.all(Spacing.normal),
      itemCount: leaves.length,
      separatorBuilder: (_, __) => const Divider(height: 1, color: AppColors.dividerColor),
      itemBuilder: (context, index) {
        final leave = leaves[index];
        return _LeaveBalanceTile(
          title: leave['title'] as String,
          consumed: leave['consumed'].toString(),
          available: leave['available'].toString(),
          onTap: () {
            showModalBottomSheet<void>(
              context: context,
              backgroundColor: Colors.transparent,
              builder:
                  (_) => LeaveBalanceDetailBottomSheet(
                    leaveType: leave['title'] as String,
                    available: leave['available'].toString(),
                    consumed: leave['consumed'].toString(),
                    accrued: '5',
                    annualQuota: '12',
                    ctx: context,
                  ),
            );
          },
        );
      },
    );
  }
}

class _LeaveBalanceTile extends StatelessWidget {
  final String title;
  final String consumed;
  final String available;
  final VoidCallback onTap;

  const _LeaveBalanceTile({required this.title, required this.consumed, required this.available, required this.onTap});

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Spacing.large),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: textTheme.titleMedium),
                  const SizedBox(height: 4),
                  Text(localizations.consumed(consumed), style: textTheme.bodySmall?.copyWith(color: Colors.grey)),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(available, style: textTheme.titleMedium?.copyWith(color: colorScheme.primary)),
                const SizedBox(height: 4),
                Text(localizations.available, style: textTheme.bodySmall?.copyWith(color: Colors.grey)),
              ],
            ),
            const SizedBox(width: 8),
            const Icon(Icons.chevron_right, color: Colors.grey),
          ],
        ),
      ),
    );
  }
}

class LeaveBalanceDetailBottomSheet extends StatelessWidget {
  final String leaveType;
  final String available;
  final String consumed;
  final String accrued;
  final String annualQuota;
  final BuildContext ctx;

  const LeaveBalanceDetailBottomSheet({
    super.key,
    required this.leaveType,
    required this.available,
    required this.consumed,
    required this.accrued,
    required this.annualQuota,
    required this.ctx,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [colorScheme.primary, colorScheme.primary, colorScheme.primary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        color: context.colorScheme.primary,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: const EdgeInsetsDirectional.only(
        start: Spacing.large,
        end: Spacing.large,
        bottom: Spacing.large,
        top: Spacing.large,
      ),
      child: ListView(
        shrinkWrap: true,
        // mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                localizations.leaveTypeBalance(leaveType),
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: colorScheme.onPrimary),
              ),
              GestureDetector(
                onTap: () => Navigator.of(context).pop(),
                child: Icon(Icons.close, color: colorScheme.onPrimary),
              ),
            ],
          ),
          const Gap(20),
          _CircularLeaveStatus(available: available),
          const Gap(20),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _LeaveStat(label: localizations.consumedTitle, value: consumed),
              _LeaveStat(label: localizations.accruedSoFar, value: accrued),
              _LeaveStat(label: localizations.annualQuota, value: annualQuota),
            ],
          ),
          const Gap(20),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: context.colorScheme.onPrimary,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Spacing.medium)),
            ),
            onPressed: () {
              context.pop();
              WidgetsBinding.instance.addPostFrameCallback((_) {
                ctx.push('${ctx.currentPath}/apply-leave');
              });
            },
            child: Text(localizations.applyLeave, style: TextStyle(color: context.colorScheme.primary)),
          ),
          Gap(context.bottomPadding),
        ],
      ),
    );
  }
}

class _LeaveStat extends StatelessWidget {
  final String label;
  final String value;

  const _LeaveStat({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(value, style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: context.colorScheme.onPrimary)),
        const Gap(4),
        Text(label, style: TextStyle(fontSize: 13, color: context.colorScheme.onPrimary)),
      ],
    );
  }
}

class _CircularLeaveStatus extends StatelessWidget {
  final String available;

  const _CircularLeaveStatus({required this.available});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 160,
        height: 160,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          gradient: SweepGradient(colors: [Colors.green, Colors.greenAccent, Colors.green, Colors.green]),
        ),
        child: Center(
          child: Container(
            width: 120,
            height: 120,
            decoration: const BoxDecoration(shape: BoxShape.circle, color: Colors.black),
            alignment: Alignment.center,
            child: Text(
              '$available day\navailable',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 16, color: Colors.white),
            ),
          ),
        ),
      ),
    );
  }
}

class _LeaveHistoryTabView extends StatelessWidget {
  const _LeaveHistoryTabView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;

    final notifications = context.select<LeaveBalanceBloc, List<NotificationData>>((value) => value.state.data);

    final isLoading = context.select<LeaveBalanceBloc, bool>((value) => value.state.loading);

    return RefreshIndicator(
      displacement: mediaQueryPadding.top + Spacing.small,
      onRefresh: () {
        context.read<LeaveBalanceBloc>().add(const RefreshLeaveBalance());
        return Future.value();
      },
      child: LoadMoreListener(
        onScrollToEnd: () => context.read<LeaveBalanceBloc>().add(const LoadMoreLeaveBalance()),
        child: SafeArea(
          child: CustomScrollView(
            slivers: [
              const SliverGap(Spacing.normal),
              _SliverLeaveBalance(
                itemCount: notifications.length,
                itemBuilder: (context, index) => _LeaveBalanceItemView(data: notifications[index]),
              ),
              if (isLoading)
                SliverMainAxisGroup(
                  slivers: [
                    if (notifications.isNotEmpty) const SliverGap(Spacing.normal),
                    _SliverLeaveBalance(
                      itemCount: 10,
                      itemBuilder: (context, index) => const _LeaveBalanceItemShimmer(),
                    ),
                  ],
                ),
              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
            ],
          ),
        ),
      ),
    );
  }
}

class _SliverLeaveBalance extends StatelessWidget {
  const _SliverLeaveBalance({required this.itemCount, required this.itemBuilder});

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

class _LeaveBalanceItemView extends StatelessWidget {
  const _LeaveBalanceItemView({required this.data});

  final NotificationData data;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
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
            subtitle: ReadMoreText(
              data.message,
              trimMode: TrimMode.Line,
              trimLines: 3,
              trimCollapsedText: AppLocalizations.of(context).readMore,
              trimExpandedText: AppLocalizations.of(context).readLess,
              lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w500,
                height: 1.2,
                color: colorScheme.onSurfaceVariant,
              ),
              moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
            ),
          ),
        ),
      ),
    );
  }
}

class _LeaveBalanceItemShimmer extends StatelessWidget {
  const _LeaveBalanceItemShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: ListTile(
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
