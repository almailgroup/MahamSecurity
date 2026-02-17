import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../../../../../core/core.dart';
import 'logic/leave_summary_bloc.dart';

class LeaveSummaryArgs {
  final String? startDate;
  final String? endDate;

  const LeaveSummaryArgs({this.startDate, this.endDate});

  Map<String, dynamic> toMap() {
    return {'startDate': startDate, 'endDate': endDate};
  }

  factory LeaveSummaryArgs.fromMap(Map<String, dynamic> map) {
    return LeaveSummaryArgs(startDate: map['startDate'] as String?, endDate: map['endDate'] as String?);
  }
}

class LeaveSummaryView extends StatelessWidget {
  final LeaveSummaryArgs? args;

  const LeaveSummaryView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeaveSummaryBloc(
        LeaveSummaryState(startDate: args?.startDate, endDate: args?.endDate),
        loadingHandler: LoadingDialogHandler(context: context),
        leaveRepository: RepositoryProvider.of(context),
        args: args,
      ),
      child: const _LeaveSummaryView(),
    );
  }
}

class _LeaveSummaryView extends StatefulWidget {
  const _LeaveSummaryView();

  @override
  State<_LeaveSummaryView> createState() => _LeaveSummaryViewState();
}

class _LeaveSummaryViewState extends State<_LeaveSummaryView> {
  LeaveSummaryBloc get cubit => BlocProvider.of<LeaveSummaryBloc>(context);

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final initialState = context.read<LeaveSummaryBloc>().state;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<LeaveSummaryBloc, List<LeaveResponseData>>((value) => value.state.data);

    return Scaffold(
      appBar: CustomAppBar(
        title:
            '${localizations.leaveSummaryLabel} - ${DateFormat('MMMM yyyy', 'en').format(DateTime.parse(cubit.args?.startDate ?? DateTime.now().toString()))}',
      ),
      body: (list.isEmpty || initialState.loading)
          ? SafeArea(
              child: EmptyStateView<LeaveSummaryBloc>(
                loadingWidget: ListView.separated(
                  separatorBuilder: (context, index) {
                    return const Gap(Spacing.large);
                  },
                  padding: PaddingValue.large,
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const LeaveSummaryListItemShimmer(),
                ),
                onRetry: () => context.read<LeaveSummaryBloc>().add(const FetchPaginationList()),
                placeholder: EmptyDataView(
                  icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                  title: localizations.noPayrollListFound,
                  description: localizations.addPayrollDesc,
                ),
              ),
            )
          : RefreshIndicator(
              displacement: mediaQueryPadding.top + Spacing.small,
              onRefresh: () {
                context.read<LeaveSummaryBloc>().add(const RefreshPaginationList());
                return Future.value();
              },
              child: LoadMoreListener(
                onScrollToEnd: () => context.read<LeaveSummaryBloc>().add(const LoadMorePaginationList()),
                child: SafeArea(
                  child: CustomScrollView(
                    slivers: [
                      SliverPayrollList(
                        itemCount: list.length,
                        itemBuilder: (context, index) => LeaveSummaryListItem(data: list[index]),
                      ),
                      Builder(
                        builder: (context) {
                          final loading = context.select<LeaveSummaryBloc, bool>((value) => value.state.loading);
                          final reachAtEnd = context.select<LeaveSummaryBloc, bool>((value) => value.state.reachAtEnd);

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
            ),
    );
  }
}
