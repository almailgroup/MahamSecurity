import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_balance_logic/leave_balance_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_balance_logic/leave_balance_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_balance_logic/leave_balance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_history_logic/leave_history_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_history_logic/leave_history_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'leave_history_logic/leave_history_event.dart';

class LeaveBalanceScreen extends StatelessWidget {
  const LeaveBalanceScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiBlocProvider(
      providers: [
        BlocProvider<LeaveHistoryBloc>(
          create: (context) => LeaveHistoryBloc(
            const LeaveHistoryState(),
            leaveRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
        ),
        BlocProvider<LeaveBalanceBloc>(
          create: (context) => LeaveBalanceBloc(
            leaveRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          )..add(LeaveBalanceData()),
        ),
      ],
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

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).leaveBalanceAndHistory),
      body: Column(
        children: [
          FillTabBar(
            tabs: [
              Tab(text: localizations.leaveBalance),
              Tab(text: localizations.leaveHistory),
            ],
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

  static String _formatNumber(dynamic value) {
    if (value == '∞') return '∞';
    return double.parse((value ?? 0).toString()).toStringAsFixed(1);
  }

  static List<({String title, dynamic consumed, dynamic available, dynamic annualQuota})> _leaveItemsFrom(
    LeaveData? leaveData,
  ) {
    final rawBalances = leaveData?.leaveBalancesRaw;
    if (rawBalances == null || rawBalances.isEmpty) return [];

    return rawBalances.whereType<Map<String, dynamic>>().map((item) {
      return (
        title: item['leaveName']?.toString() ?? '',
        consumed: (item['takenDays'] as num?)?.toDouble() ?? 0.0,
        available: (item['remainingDays'] as num?)?.toDouble(),
        annualQuota: (item['allocatedDays'] as num?)?.toDouble(),
      );
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return BlocSelector<LeaveBalanceBloc, LeaveBalanceState, LeaveData?>(
      selector: (state) => state.leaveData,
      builder: (context, leaveData) {
        final leaves = _leaveItemsFrom(leaveData);

        if (leaves.isEmpty) {
          return Center(
            child: EmptyDataView(
              icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
              title: localizations.noLeaveTypesFound,
            ),
          );
        }

        return ListView.separated(
          padding: PaddingValue.large,
          itemCount: leaves.length,
          separatorBuilder: (c, _) => const SizedBox(),
          itemBuilder: (context, index) {
            final leave = leaves[index];

            return LeaveBalanceTile(
              title: leave.title,
              consumed: _formatNumber(leave.consumed),
              available: _formatNumber(leave.available),
              annualQuota: _formatNumber(leave.annualQuota),
              onTap: () {
                showModalBottomSheet<void>(
                  context: context,
                  backgroundColor: Colors.transparent,
                  builder: (_) => LeaveBalanceDetailBottomSheet(
                    leaveType: leave.title,
                    available: _formatNumber(leave.available),
                    consumed: _formatNumber(leave.consumed),
                    annualQuota: _formatNumber(leave.annualQuota),
                    ctx: context,
                  ),
                );
              },
            );
          },
        );
      },
    );
  }
}

class _LeaveHistoryTabView extends StatelessWidget {
  const _LeaveHistoryTabView();

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;

    final list = context.select<LeaveHistoryBloc, List<LeaveResponseData>>((value) => value.state.data);

    final state = context.read<LeaveHistoryBloc>().state;
    final localizations = context.localizations;

    return (list.isEmpty || state.loading)
        ? SafeArea(
            child: EmptyStateView<LeaveHistoryBloc>(
              loadingWidget: ListView.separated(
                separatorBuilder: (context, index) {
                  return const Gap(Spacing.large);
                },
                padding: PaddingValue.large,
                itemCount: 20,
                physics: const NeverScrollableScrollPhysics(),
                shrinkWrap: true,
                itemBuilder: (c, _) => const LeaveBalanceItemShimmer(),
              ),
              onRetry: () => context.read<LeaveHistoryBloc>().add(const FetchPaginationList()),
              placeholder: EmptyDataView(
                icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                title: localizations.noLeaveHistoryFound,
              ),
            ),
          )
        : RefreshIndicator(
            displacement: mediaQueryPadding.top + Spacing.small,
            onRefresh: () {
              context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());

              return Future.value();
            },
            child: LoadMoreListener(
              onScrollToEnd: () => context.read<LeaveHistoryBloc>().add(const LoadMorePaginationList()),
              child: SafeArea(
                child: CustomScrollView(
                  slivers: [
                    SliverLeaveBalance(
                      itemCount: list.length,
                      itemBuilder: (context, index) => LeaveBalanceItemView(
                        data: list[index],
                        onTapViewInfo: () {
                          context.push('${context.currentPath}/leave-details', extra: list[index].id ?? '').then((value) {
                            if (value == true && context.mounted) {
                              context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());
                            }
                          });
                        },
                        onTapCancelLeave: () {
                          onCancelLeave(
                            context,
                            onTap: () {
                              context.pop();
                              context.read<LeaveHistoryBloc>().add(
                                CancelLeave(list[index].id ?? '', () {
                                  showSuccessMessage(
                                    context: context,
                                    content: localizations.leaveCancelledSuccessfully,
                                  );
                                }),
                              );
                            },
                          );
                        },
                      ),
                    ),
                    Builder(
                      builder: (context) {
                        final loading = context.select<LeaveHistoryBloc, bool>((value) => value.state.loading);
                        final reachAtEnd = context.select<LeaveHistoryBloc, bool>((value) => value.state.reachAtEnd);

                        final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;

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
                    SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                  ],
                ),
              ),
            ),
          );
  }
}
