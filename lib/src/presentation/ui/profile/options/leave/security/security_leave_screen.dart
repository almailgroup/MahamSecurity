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
  const SecurityLeaveScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeaveHistoryBloc(
        const LeaveHistoryState(),
        leaveRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _SecurityLeaveScreen(),
    );
  }
}

class _SecurityLeaveScreen extends StatefulWidget {
  const _SecurityLeaveScreen();

  @override
  State<_SecurityLeaveScreen> createState() => _SecurityLeaveScreenState();
}

class _SecurityLeaveScreenState extends State<_SecurityLeaveScreen> {
  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.leave),
      body: SafeArea(
        child: RefreshIndicator(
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
                          child: Material(
                            child: InkWell(
                              splashColor: context.colorScheme.primary,
                              overlayColor: WidgetStatePropertyAll(context.colorScheme.primary.applyOpacity(0.3)),
                              borderRadius: ShapeBorderRadius.medium,
                              onTap: () => context
                                  .push(
                                    '${context.currentPath}/apply-leave',
                                    extra: LeaveResponseData(moduleType: FormActionType.add.value),
                                  )
                                  .then((value) {
                                    if (context.mounted && value == true) {
                                      context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());
                                    }
                                  }),
                              child: Container(
                                constraints: const BoxConstraints(minHeight: 150),
                                decoration: BoxDecoration(
                                  border: Border.all(color: context.colorScheme.primary),
                                  borderRadius: ShapeBorderRadius.medium,
                                ),
                                padding: PaddingValue.small,
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(vertical: Spacing.xMedium),
                                  child: Column(
                                    spacing: Spacing.xMedium,
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      SvgImageFromAsset(SvgIcons.icnLeave, color: context.colorScheme.onSurface),
                                      Text(localizations.applyLeave, style: context.textTheme.titleMedium),
                                      Text(localizations.applyForYourNextLeaveHere, style: context.textTheme.bodySmall),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                        Expanded(
                          child: Material(
                            child: InkWell(
                              splashColor: context.colorScheme.primary,
                              overlayColor: WidgetStatePropertyAll(context.colorScheme.primary.applyOpacity(0.3)),
                              borderRadius: ShapeBorderRadius.medium,
                              onTap: () => context.push('${context.currentPath}/leave-balance').then((value) {
                                if (context.mounted) {
                                  context.read<LeaveHistoryBloc>().add(const RefreshPaginationList());
                                }
                              }),
                              child: Container(
                                constraints: const BoxConstraints(minHeight: 150),
                                decoration: BoxDecoration(
                                  border: Border.all(color: context.colorScheme.primary), // Border color
                                  borderRadius: ShapeBorderRadius.medium, // Rounded corners
                                ),
                                padding: PaddingValue.small,
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(vertical: Spacing.xMedium),
                                  child: Column(
                                    spacing: Spacing.xMedium,
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      SvgImageFromAsset(SvgIcons.icnLeave, color: context.colorScheme.onSurface),
                                      Text(localizations.leaveBalances, style: context.textTheme.titleMedium),
                                      Text(
                                        localizations.viewYourLeaveBalancesAndHistory,
                                        style: context.textTheme.bodySmall,
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    Text(localizations.leaveList, style: context.textTheme.titleMedium),
                  ],
                ),
              ),
              const Expanded(child: _LeaveHistoryView()),
            ],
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
                title: localizations.noLeaveListFound,
              ),
            ),
          )
        : LoadMoreListener(
            onScrollToEnd: () => context.read<LeaveHistoryBloc>().add(const LoadMorePaginationList()),
            child: CustomScrollView(
              slivers: [
                SliverLeaveList(
                  itemCount: list.length,
                  itemBuilder: (context, index) => LeaveBalanceItemView(
                    data: list[index],
                    onTapViewInfo: () {
                      context.push('${context.currentPath}/leave-details', extra: list[index].id ?? '');
                    },
                    onTapCancelLeave: () {
                      onCancelLeave(
                        context,
                        onTap: () {
                          context.pop();
                          context.read<LeaveHistoryBloc>().add(
                            CancelLeave(list[index].id ?? '', () {
                              showSuccessMessage(context: context, content: localizations.leaveCancelledSuccessfully);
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
          );
  }
}
