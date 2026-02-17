import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/logic/process_payroll_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/process_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ProcessPayrollScreen extends StatelessWidget {
  final ProcessPayrollArgs? args;

  const ProcessPayrollScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ProcessPayrollBloc(
        const ProcessPayrollState(),
        args: args,
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(const FetchData()),
      child: _ProcessPayrollScreen(args: args),
    );
  }
}

class _ProcessPayrollScreen extends StatefulWidget {
  final ProcessPayrollArgs? args;

  const _ProcessPayrollScreen({this.args});

  @override
  State<_ProcessPayrollScreen> createState() => _ProcessPayrollScreenState();
}

class _ProcessPayrollScreenState extends State<_ProcessPayrollScreen> {
  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final selectedMonth = Month.fromValue(widget.args?.month ?? 1);
    final monthLabel = selectedMonth?.label ?? '';
    return Scaffold(
      appBar: CustomAppBar(
        title: 'Guards - $monthLabel,${widget.args?.year} ',
        action: [
          BlocSelector<ProcessPayrollBloc, ProcessPayrollState, List<dynamic>>(
            selector: (state) {
              final allIds = state.data.map((e) => e.guard?.id).whereType<String>().toList();
              final selectedIds = state.selectedIds ?? {};
              final allSelected = selectedIds.length == allIds.length && allIds.isNotEmpty;
              final allDisabled = state.data.every((e) => (e.isSalaryGiven ?? false) && (e.isEmailSent ?? false));
              return [allIds, allSelected, allDisabled];
            },
            builder: (context, value) {
              final allIds = value[0] as List<String>;
              final allSelected = value[1] as bool;
              final allDisabled = value[2] as bool;
              if (allDisabled) {
                return const SizedBox.shrink();
              }
              return Padding(
                padding: const EdgeInsetsDirectional.only(end: Spacing.normal),
                child: Checkbox(
                  value: allSelected,
                  onChanged: (value) {
                    context.read<ProcessPayrollBloc>().add(ToggleSelectAllPayrollItems(allIds, value ?? false));
                  },
                ),
              );
            },
          ),
        ],
      ),
      body: BlocBuilder<ProcessPayrollBloc, ProcessPayrollState>(
        builder: (context, state) {
          return (state.data.isEmpty && !state.isLoading)
              ? SafeArea(
                  child: EmptyStateView<ProcessPayrollBloc>(
                    onRetry: () => context.read<ProcessPayrollBloc>().add(const RefreshPage()),
                    placeholder: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: localizations.noProcessPayroll,
                    ),
                  ),
                )
              : SafeArea(
                  top: false,
                  child: Scrollbar(
                    child: RefreshIndicator(
                      displacement: mediaQueryPadding.top + Spacing.small,
                      onRefresh: () {
                        context.read<ProcessPayrollBloc>().add(const RefreshPage());
                        return Future.value();
                      },
                      child: LoadMoreListener(
                        onScrollToEnd: () => context.read<ProcessPayrollBloc>().add(const LoadMore()),
                        child: Column(
                          children: [
                            Padding(
                              padding: const EdgeInsetsGeometry.symmetric(
                                horizontal: Spacing.large,
                                vertical: Spacing.normal,
                              ),
                              child: Builder(
                                builder: (context) {
                                  final selectedIds = state.selectedIds ?? {};
                                  final selectedItems = state.data
                                      .where((e) => selectedIds.contains(e.guard?.id))
                                      .toList();
                                  final releasableIds = selectedItems
                                      .where((e) => !(e.isSalaryGiven ?? false))
                                      .map((e) => e.guard?.id)
                                      .whereType<String>()
                                      .toSet()
                                      .toList();

                                  final emailableIds = selectedItems
                                      .where((e) => ((e.isSalaryGiven ?? false) && !(e.isEmailSent ?? false)))
                                      .map((e) => e.guard?.id)
                                      .whereType<String>()
                                      .toSet()
                                      .toList();
                                  return IntrinsicHeight(
                                    child: Row(
                                      children: [
                                        Expanded(
                                          child: SizedBox.expand(
                                            child: ElevatedButton(
                                              style: ElevatedButtonPrimaryStyle(context),
                                              onPressed: (releasableIds.isNotEmpty)
                                                  ? () {
                                                      context.read<ProcessPayrollBloc>().add(
                                                        ReleasePayslips(releasableIds),
                                                      );
                                                    }
                                                  : null,
                                              child: Text(localizations.releasePayslips, textAlign: TextAlign.center),
                                            ),
                                          ),
                                        ),
                                        const SizedBox(width: Spacing.small),
                                        Expanded(
                                          child: SizedBox.expand(
                                            child: ElevatedButton(
                                              style: ElevatedButtonPrimaryStyle(context),
                                              onPressed: (emailableIds.isNotEmpty)
                                                  ? () {
                                                      context.read<ProcessPayrollBloc>().add(
                                                        SendPayslipsByEmail(emailableIds),
                                                      );
                                                    }
                                                  : null,
                                              child: Text(
                                                localizations.sendPayslipsByEmail,
                                                textAlign: TextAlign.center,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                            ),
                            Expanded(
                              child: Builder(
                                builder: (context) {
                                  if (state.isLoading && state.data.isEmpty) {
                                    return ListView.separated(
                                      padding: const EdgeInsets.only(
                                        left: Spacing.large,
                                        right: Spacing.large,
                                        bottom: Spacing.large,
                                      ),
                                      itemCount: 20,
                                      physics: const NeverScrollableScrollPhysics(),
                                      shrinkWrap: true,
                                      itemBuilder: (c, _) => const ProcessPayrollShimmer(),
                                      separatorBuilder: (context, index) {
                                        return const Gap(Spacing.large);
                                      },
                                    );
                                  }
                                  return CustomScrollView(
                                    slivers: [
                                      SliverProcessPayroll(
                                        itemCount: state.data.length,
                                        itemBuilder: (context, index) {
                                          final item = state.data[index];
                                          final selectedIds = context.watch<ProcessPayrollBloc>().state.selectedIds;
                                          return ProcessPayrollItemView(
                                            data: item,
                                            isSelected: selectedIds?.contains(item.guard?.id) ?? false,
                                            onChanged: (value) {
                                              context.read<ProcessPayrollBloc>().add(
                                                TogglePayrollItemSelection(item.guard?.id ?? '', value ?? false),
                                              );
                                            },
                                          );
                                        },
                                      ),
                                      Builder(
                                        builder: (context) {
                                          final loading = context.select<ProcessPayrollBloc, bool>(
                                            (value) => value.state.isLoading,
                                          );
                                          final reachAtEnd = context.select<ProcessPayrollBloc, bool>(
                                            (value) => value.state.reachAtEnd,
                                          );

                                          final showLoaderMore = loading && !reachAtEnd && state.data.isNotEmpty;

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
                                  );
                                },
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                );
        },
      ),
    );
  }
}
