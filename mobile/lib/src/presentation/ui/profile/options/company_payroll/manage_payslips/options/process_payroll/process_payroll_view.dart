import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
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
        guardRepository: RepositoryProvider.of<GuardRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )
        ..add(const LoadGuardTypes())
        ..add(const FetchData()),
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
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final selectedMonth = Month.fromValue(widget.args?.month ?? 1);
    final monthLabel = selectedMonth?.label ?? '';
    return MultiBlocListener(
      listeners: [
        BlocListener<ProcessPayrollBloc, ProcessPayrollState>(
          listenWhen: (previous, current) =>
              current.showRecalculationWarning && !previous.showRecalculationWarning,
          listener: (context, state) async {
            final bloc = context.read<ProcessPayrollBloc>();
            await showRecalculationRequiredDialog(context: context, bloc: bloc);
            if (!context.mounted) return;

            final missingNetWageNames = List<String>.from(bloc.state.missingNetWageNames);
            final hasMissingNetWage = bloc.state.showMissingNetWageDialog;
            bloc.add(const ClearRecalculationWarning());

            if (hasMissingNetWage && missingNetWageNames.isNotEmpty) {
              await showMissingNetWageDialog(context, names: missingNetWageNames);
              if (context.mounted) bloc.add(const ClearMissingNetWageDialog());
              return;
            }

            final pendingGuardIds = List<String>.from(bloc.state.pendingReleaseGuardIds);
            if (bloc.state.showReleaseConfirmAfterCalculation && pendingGuardIds.isNotEmpty) {
              await showReleasePayslipsConfirmDialog(
                context,
                onConfirm: () => bloc.add(ReleasePayslips(pendingGuardIds)),
              );
            }
            if (context.mounted) {
              bloc.add(const ClearReleaseConfirmAfterCalculation());
            }
          },
        ),
        BlocListener<ProcessPayrollBloc, ProcessPayrollState>(
          listenWhen: (previous, current) =>
              current.showPartialReleaseErrors && !previous.showPartialReleaseErrors,
          listener: (context, state) async {
            final bloc = context.read<ProcessPayrollBloc>();
            await showPartialReleaseErrorsDialog(
              context,
              errors: state.partialReleaseErrors,
            );
            if (context.mounted) {
              bloc.add(const ClearPartialReleaseErrors());
            }
          },
        ),
        BlocListener<ProcessPayrollBloc, ProcessPayrollState>(
          listenWhen: (previous, current) => current.showIncompleteTasksModal != previous.showIncompleteTasksModal,
          listener: (context, state) async {
            final bloc = context.read<ProcessPayrollBloc>();
            if (state.showIncompleteTasksModal) {
              await showIncompleteTasksModal(context, bloc: bloc);
            } else {
              if (Navigator.canPop(context)) {
                Navigator.of(context).pop();
              }
            }
          },
        ),
        BlocListener<ProcessPayrollBloc, ProcessPayrollState>(
          listenWhen: (previous, current) => current.showReleasePayslipsConfirmDialog && !previous.showReleasePayslipsConfirmDialog,
          listener: (context, state) {
            final bloc = context.read<ProcessPayrollBloc>();
            final pendingGuardIds = state.pendingReleaseGuardIds;
            if (pendingGuardIds.isNotEmpty) {
              showReleasePayslipsConfirmDialog(
                context,
                onConfirm: () {
                  bloc.add(ReleasePayslips(pendingGuardIds));
                  bloc.add(const ResetReleasePayslipsConfirmDialog());
                },
              ).then((_) {
                bloc.add(const ResetReleasePayslipsConfirmDialog());
              });
            }
          },
        ),
      ],
      child: Scaffold(
      appBar: CustomAppBar(
        title: 'Guards - $monthLabel,${widget.args?.year} ',
        action: [
          BlocSelector<ProcessPayrollBloc, ProcessPayrollState, List<dynamic>>(
            selector: (state) {
              final allIds = state.data.where(isPayrollRowSelectable).map((e) => e.guard!.id!).toList();
              final selectedIds = state.selectedIds ?? {};
              final allSelected = allIds.isNotEmpty && allIds.every(selectedIds.contains);
              final allDisabled = allIds.isEmpty;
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
          final hasPayrollFilters =
              state.selectedGuardTypeId != null || state.searchQuery.trim().isNotEmpty;
          return (state.data.isEmpty && !state.isLoading && !hasPayrollFilters)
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
                              child: SearchTextField(
                                controller: _searchController,
                                hasActiveFilter: state.selectedGuardTypeId != null,
                                onChanged: (value) =>
                                    context.read<ProcessPayrollBloc>().add(SearchQueryChanged(value)),
                                onTapFilter: () async {
                                  final bloc = context.read<ProcessPayrollBloc>();
                                  final guardTypes = List.of(bloc.state.guardTypes);
                                  if (!context.mounted) return;
                                  final picked = await showProcessPayrollGuardTypeFilterDialog(
                                    context: context,
                                    guardTypeList: guardTypes,
                                    selectedGuardTypeId: bloc.state.selectedGuardTypeId,
                                    onClearFilter: bloc.state.selectedGuardTypeId != null
                                        ? () => context.read<ProcessPayrollBloc>().add(const ApplyGuardTypeFilter(null))
                                        : null,
                                  );
                                  if (!context.mounted || picked == null) return;
                                  final freshBloc = context.read<ProcessPayrollBloc>();
                                  if (picked == freshBloc.state.selectedGuardTypeId) return;
                                  freshBloc.add(ApplyGuardTypeFilter(picked));
                                },
                              ),
                            ),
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
                                                        CheckIncompleteTasksBeforeRelease(releasableIds),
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
                                  final hasPayrollFilters =
                                      state.selectedGuardTypeId != null ||
                                      state.searchQuery.trim().isNotEmpty;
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
                                  if (state.data.isEmpty && !state.isLoading && hasPayrollFilters) {
                                    return CustomScrollView(
                                      slivers: [
                                        SliverFillRemaining(
                                          child: Center(
                                            child: EmptyDataView(
                                              icon: LottieBuilder.asset(
                                                LottieFiles.emptyView,
                                                height: 200,
                                                fit: BoxFit.cover,
                                              ),
                                              title: localizations.noProcessPayroll,
                                            ),
                                          ),
                                        ),
                                      ],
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
    ),
    );
  }
}
