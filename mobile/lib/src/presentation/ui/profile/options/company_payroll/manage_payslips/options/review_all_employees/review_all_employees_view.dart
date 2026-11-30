import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/logic/review_all_employees_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/review_all_employees_event.dart';

class ReviewAllEmployeesView extends StatelessWidget {
  final MonthlySalaryArgs? args;

  const ReviewAllEmployeesView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider<ReviewAllEmployeesBloc>(
      create: (context) => ReviewAllEmployeesBloc(
        userRepository: RepositoryProvider.of(context),
        args: args,
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _ReviewAllEmployeesView(),
    );
  }
}

class _ReviewAllEmployeesView extends StatefulWidget {
  const _ReviewAllEmployeesView();

  @override
  State<_ReviewAllEmployeesView> createState() => _ReviewAllEmployeesViewState();
}

class _ReviewAllEmployeesViewState extends State<_ReviewAllEmployeesView> {
  @override
  Widget build(BuildContext context) {
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<ReviewAllEmployeesBloc, List<MonthlyPayrollSummaryData>>((value) => value.state.data);
    final args = context.select<ReviewAllEmployeesBloc, MonthlySalaryArgs?>((value) => value.args);
    final loading = context.select<ReviewAllEmployeesBloc, bool>((value) => value.state.loading);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.monthlySalarySummary),
      body: (list.isEmpty || loading)
          ? SafeArea(
              child: EmptyStateView<ReviewAllEmployeesBloc>(
                loadingWidget: ListView.separated(
                  separatorBuilder: (context, index) => const Gap(Spacing.large),
                  padding: PaddingValue.large,
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const SalarySummeryItemShimmer(),
                ),
                onRetry: () => context.read<ReviewAllEmployeesBloc>().add(const FetchPaginationList()),
                placeholder: Padding(
                  padding: const EdgeInsetsGeometry.symmetric(horizontal: Spacing.large),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noMonthlySalarySummaryFound,
                    // description: localizations.noScheduleDesc,
                  ),
                ),
              ),
            )
          : SafeArea(
              top: false,
              child: RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<ReviewAllEmployeesBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<ReviewAllEmployeesBloc>().add(const LoadMorePaginationList()),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      if (args?.month == DateTime.now().month && args?.year == DateTime.now().year) ...[
                        const Gap(Spacing.small),
                        Row(
                          children: [
                            const Expanded(child: SizedBox()),
                            Flexible(
                              child: ElevatedButton(
                                onPressed: () => context.read<ReviewAllEmployeesBloc>().add(GetSalaryUpdate()),
                                style: ElevatedButtonPrimaryStyle(context),
                                child:  Text(localizations.processPayroll),
                              ),
                            ),
                            const Gap(Spacing.large),
                          ],
                        ),
                        const Gap(Spacing.xSmall),
                        Padding(
                          padding: const EdgeInsetsGeometry.only(right: Spacing.large),
                          child: Text(
                            "${localizations.lastProcessed}: ${list.first.company?.companyDetails?.salaryUpdateAt?.convertUtcToZone(timezone, 'MMMM d, y, h:mm a') ?? ''}",
                            style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.primary),
                          ),
                        ),
                        const Gap(Spacing.small),
                      ],
                      Expanded(
                        child: CustomScrollView(
                          shrinkWrap: true,
                          slivers: [
                            SliverSalarySummaryList(
                              topSpacing: args?.month == DateTime.now().month && args?.year == DateTime.now().year
                                  ? Spacing.small
                                  : Spacing.large,
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                return ReviewAllEmployeeContent(data: list[index]);
                              },
                            ),
                            Builder(
                              builder: (context) {
                                final loading = context.select<ReviewAllEmployeesBloc, bool>(
                                  (value) => value.state.loading,
                                );
                                final reachAtEnd = context.select<ReviewAllEmployeesBloc, bool>(
                                  (value) => value.state.reachAtEnd,
                                );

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
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
    );
  }
}
