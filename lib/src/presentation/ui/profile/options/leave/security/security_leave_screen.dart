import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/leave_history_logic/leave_history_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/security/leave_balances/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'leave_balances/leave_history_logic/leave_history_bloc.dart';
import 'leave_balances/leave_history_logic/leave_history_event.dart';

class SecurityLeaveScreen extends StatelessWidget {
  const SecurityLeaveScreen({super.key, this.embedded = false, this.personalLeave = false});

  /// Hides the page app bar when this module sits under another leave screen.
  final bool embedded;

  /// Site supervisor applying their own leave, using the guard leave flow.
  final bool personalLeave;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeaveHistoryBloc(
        const LeaveHistoryState(),
        leaveRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        statusFilter: LeaveRequestStatus.pending,
      ),
      child: _SecurityLeaveScreen(embedded: embedded, personalLeave: personalLeave),
    );
  }
}

class _SecurityLeaveScreen extends StatefulWidget {
  const _SecurityLeaveScreen({required this.embedded, required this.personalLeave});

  final bool embedded;
  final bool personalLeave;

  @override
  State<_SecurityLeaveScreen> createState() => _SecurityLeaveScreenState();
}

class _SecurityLeaveScreenState extends State<_SecurityLeaveScreen> {
  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;

    final content = RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () {
            context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());
            return Future.value();
          },
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: PaddingValue.normal,
                child: Column(
                  spacing: Spacing.small,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      spacing: Spacing.normal,
                      children: [
                        Expanded(
                          child: _buildMenuCard(
                            context: context,
                            iconAsset: SvgIcons.icnLeave,
                            baseColor: context.colorScheme.onPrimaryContainer,
                            title: localizations.applyLeave,
                            subtitle: localizations.applyForYourNextLeaveHere,
                            onTap: () => context
                                .push(
                                  '${context.currentPath}/apply-leave',
                                  extra: LeaveResponseData(
                                    moduleType: FormActionType.add.value,
                                    personalLeave: widget.personalLeave,
                                  ),
                                )
                                .then((value) {
                                  if (context.mounted && value == true) {
                                    context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());
                                  }
                                }),
                          ),
                        ),
                        Expanded(
                          child: _buildMenuCard(
                            context: context,
                            iconAsset: SvgIcons.icnCalendar,
                            baseColor: context.colorScheme.onPrimaryContainer,
                            title: localizations.leaveBalances,
                            subtitle: localizations.viewYourLeaveBalancesAndHistory,
                            onTap: () => context.push('${context.currentPath}/leave-balance').then((value) {
                              if (context.mounted) {
                                context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());
                              }
                            }),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const Expanded(child: _LeaveHistoryView()),
            ],
          ),
    );
    if (widget.embedded) return content;
    return Scaffold(
      appBar: CustomAppBar(title: localizations.leave),
      body: SafeArea(child: content),
    );
  }

  Widget _buildMenuCard({
    required BuildContext context,
    required String iconAsset,
    required Color baseColor,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Container(
      constraints: const BoxConstraints(minHeight: 165),
      decoration: BoxDecoration(
        color: context.colorScheme.surfaceContainer,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.08)),
        boxShadow: [BoxShadow(color: Colors.black.applyOpacity(0.02), offset: const Offset(0, 4), blurRadius: 10)],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          splashColor: baseColor.applyOpacity(0.1),
          overlayColor: WidgetStatePropertyAll(baseColor.applyOpacity(0.05)),
          borderRadius: ShapeBorderRadius.medium,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(Spacing.small),
                  decoration: BoxDecoration(color: baseColor.applyOpacity(0.08), shape: BoxShape.circle),
                  child: SvgImageFromAsset(iconAsset, color: baseColor, height: 22, width: 22),
                ),
                const Gap(Spacing.normal),
                Text(title, style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                const Gap(Spacing.xSmall),
                Text(
                  subtitle,
                  style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _LeaveHistoryView extends StatelessWidget {
  const _LeaveHistoryView();

  @override
  Widget build(BuildContext context) {
    final list = context.select<LeaveHistoryBloc, List<LeaveResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<LeaveHistoryBloc>().state;
    final localizations = context.localizations;

    return (list.isEmpty || state.loading)
        ? SafeArea(
            child: EmptyStateView<LeaveHistoryBloc>(
              loadingWidget: ListView.separated(
                separatorBuilder: (context, index) {
                  return const Gap(Spacing.large);
                },
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                itemCount: 20,
                physics: const NeverScrollableScrollPhysics(),
                shrinkWrap: true,
                itemBuilder: (c, _) => const LeaveBalanceItemShimmer(),
              ),
              onRetry: () => context.read<LeaveHistoryBloc>().add(const FetchPaginationList()),
              placeholder: EmptyDataView(
                icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                title: localizations.noPendingLeaveFound,
              ),
            ),
          )
        : Column(
            crossAxisAlignment: .start,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                child: Text(localizations.pendingLeaveList, style: context.textTheme.titleMedium),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<LeaveHistoryBloc>().add(const LoadMorePaginationList()),
                  child: CustomScrollView(
                    slivers: [
                      SliverLeaveList(
                        itemCount: list.length,
                        itemBuilder: (context, index) => LeaveBalanceItemView(
                          data: list[index],
                          onTapViewInfo: () {
                            context.push('${context.currentPath}/leave-details', extra: list[index].id ?? '').then((
                              value,
                            ) {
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
            ],
          );
  }
}
