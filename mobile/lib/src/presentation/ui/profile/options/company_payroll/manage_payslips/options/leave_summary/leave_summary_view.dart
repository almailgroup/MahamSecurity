import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/request/leave_approve_request.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/logic/leave_summary_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/leave_summary/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../../../../../core/core.dart';
import 'logic/leave_summary_bloc.dart';

class LeaveSummaryArgs {
  final String? startDate;
  final String? endDate;
  final int? assigneeUserType;

  const LeaveSummaryArgs({this.startDate, this.endDate, this.assigneeUserType});

  Map<String, dynamic> toMap() {
    return {'startDate': startDate, 'endDate': endDate, 'assigneeUserType': assigneeUserType};
  }

  factory LeaveSummaryArgs.fromMap(Map<String, dynamic> map) {
    return LeaveSummaryArgs(
      startDate: map['startDate'] as String?,
      endDate: map['endDate'] as String?,
      assigneeUserType: map['assigneeUserType'] as int?,
    );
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
  late final TextEditingController _searchController;
  final Set<String> _selected = {};
  final Map<String, String> _reasons = {};
  final Map<String, String> _reasonErrors = {};

  LeaveSummaryBloc get cubit => BlocProvider.of<LeaveSummaryBloc>(context);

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
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<LeaveSummaryBloc, List<LeaveResponseData>>((value) => value.state.data);
    final bloc = context.read<LeaveSummaryBloc>();

    final canDecide = canDecidePayrollLeave(context);
    final pendingIds = list
        .where((leave) => leave.status == LeaveRequestStatus.pending && (leave.id?.isNotEmpty ?? false))
        .map((leave) => leave.id!)
        .toList();
    final allPendingSelected = pendingIds.isNotEmpty && pendingIds.every(_selected.contains);

    return BlocListener<LeaveSummaryBloc, PaginationListState<LeaveResponseData>>(
      listenWhen: (previous, current) {
        final previousStamp = previous is LeaveSummaryState ? previous.decisionStamp : 0;
        final currentStamp = current is LeaveSummaryState ? current.decisionStamp : 0;
        return currentStamp != previousStamp && currentStamp != 0;
      },
      listener: (context, state) {
        setState(() {
          _selected.clear();
          _reasonErrors.clear();
        });
      },
      child: Scaffold(
      appBar: CustomAppBar(
        title:
            '${localizations.leaveSummaryLabel} - ${DateFormat('MMMM yyyy', 'en').format(DateTime.parse(cubit.args?.startDate ?? DateTime.now().toString()))}',
      ),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.xMedium),
              child: BlocSelector<LeaveSummaryBloc, PaginationListState<LeaveResponseData>, bool>(
                selector: (_) => bloc.isStatusFilterApplied,
                builder: (context, isStatusFilterApplied) {
                  return SearchTextField(
                    controller: _searchController,
                    hasActiveFilter: isStatusFilterApplied,
                    onChanged: (value) => bloc.add(SearchLeaveSummary(value)),
                    onTapFilter: () => _openStatusFilter(context),
                  );
                },
              ),
            ),
            if (canDecide && pendingIds.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(Spacing.medium, 0, Spacing.large, Spacing.small),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      value: allPendingSelected,
                      title: Text(localizations.selectAll),
                      onChanged: (value) {
                        setState(() {
                          if (value ?? false) {
                            _selected.addAll(pendingIds);
                          } else {
                            _selected.removeAll(pendingIds);
                          }
                        });
                      },
                    ),
                    if (_selected.isNotEmpty) ...[
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _bulkDecide(approve: true),
                              style: ElevatedButtonPrimaryStyle(context, buttonColor: AppColors.greenColor),
                              child: Text(localizations.approve),
                            ),
                          ),
                          const Gap(Spacing.small),
                          Expanded(
                            child: ElevatedButton(
                              onPressed: () => _bulkDecide(approve: false),
                              style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                              child: Text(localizations.reject),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            Expanded(
              child: EmptyStateView<LeaveSummaryBloc>(
                loadingWidget: ListView.separated(
                  separatorBuilder: (context, index) => const Gap(Spacing.large),
                  padding: PaddingValue.large,
                  itemCount: 20,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (c, _) => const LeaveSummaryListItemShimmer(),
                ),
                onRetry: () => bloc.add(const FetchPaginationList()),
                placeholder: list.isEmpty
                    ? EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                        title: localizations.noLeaveListFound,
                      )
                    : RefreshIndicator(
                        displacement: mediaQueryPadding.top + Spacing.small,
                        onRefresh: () {
                          bloc.add(const RefreshPaginationList());
                          return Future.value();
                        },
                        child: LoadMoreListener(
                          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                          child: CustomScrollView(
                            slivers: [
                              SliverPayrollList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  final leave = list[index];
                                  final leaveId = leave.id ?? '';
                                  return LeaveSummaryListItem(
                                    data: leave,
                                    showDecision: canDecide,
                                    isSelected: _selected.contains(leaveId),
                                    reasonError: _reasonErrors[leaveId],
                                    onSelected: (selected) {
                                      setState(() {
                                        if (selected) {
                                          _selected.add(leaveId);
                                        } else {
                                          _selected.remove(leaveId);
                                          _reasonErrors.remove(leaveId);
                                        }
                                      });
                                    },
                                    onReasonChanged: (reason) {
                                      _reasons[leaveId] = reason;
                                      if (_reasonErrors.containsKey(leaveId)) {
                                        setState(() => _reasonErrors.remove(leaveId));
                                      }
                                    },
                                  );
                                },
                              ),
                              Builder(
                                builder: (context) {
                                  final loading = context.select<LeaveSummaryBloc, bool>((value) => value.state.loading);
                                  final reachAtEnd = context.select<LeaveSummaryBloc, bool>(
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
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          ),
                        ),
                      ),
              ),
            ),
          ],
        ),
      ),
    ),
    );
  }

  Future<void> _bulkDecide({required bool approve}) async {
    final localizations = context.localizations;
    final pendingIds = context
        .read<LeaveSummaryBloc>()
        .state
        .data
        .where((leave) => leave.status == LeaveRequestStatus.pending)
        .map((leave) => leave.id)
        .whereType<String>()
        .toSet();
    final selectedIds = _selected.where(pendingIds.contains).toList();
    if (selectedIds.isEmpty) return;

    if (!approve) {
      final missing = selectedIds.where((id) => (_reasons[id]?.trim().length ?? 0) < 2).toList();
      if (missing.isNotEmpty) {
        setState(() {
          _reasonErrors
            ..clear()
            ..addEntries(missing.map((id) => MapEntry(id, localizations.rejectionReasonEmptyError)));
        });
        showErrorMessage(context: context, content: localizations.rejectionReasonEmptyError);
        return;
      }
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return CustomAlertDialog(
          title: approve ? localizations.approve : localizations.reject,
          description: approve ? localizations.approveDesc : localizations.areYouSureYouWantToRejectTheLeaveIf,
          action: Row(
            spacing: Spacing.small,
            children: [
              Flexible(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(false),
                  style: ElevatedButtonSecondaryStyle(dialogContext),
                  child: Text(localizations.cancel),
                ),
              ),
              Flexible(
                child: ElevatedButton(
                  onPressed: () => dialogContext.pop(true),
                  style: ElevatedButtonPrimaryStyle(
                    dialogContext,
                    buttonColor: approve ? AppColors.greenColor : dialogContext.colorScheme.error,
                  ),
                  child: Text(approve ? localizations.approve : localizations.reject),
                ),
              ),
            ],
          ),
        );
      },
    );
    if (confirmed != true || !mounted) return;

    final status = approve ? LeaveRequestStatus.approved.value! : LeaveRequestStatus.rejected.value!;
    context.read<LeaveSummaryBloc>().add(
      BulkDecidePayrollLeaves([
        for (final id in selectedIds)
          BulkLeaveStatusItem(
            leaveId: id,
            status: status,
            rejectionReason: approve ? null : _reasons[id]?.trim(),
          ),
      ]),
    );
  }

  Future<void> _openStatusFilter(BuildContext context) async {
    final bloc = context.read<LeaveSummaryBloc>();
    final result = await showLeaveSummaryStatusFilter(
      context: context,
      selectedStatus: bloc.selectStatus.getLocalizedValue().toLowerCase().capitalize,
      onClearFilter: bloc.isStatusFilterApplied ? () => bloc.add(const ClearLeaveSummaryStatusFilter()) : null,
    );
    if (result == null || !context.mounted) return;
    bloc.add(ApplyLeaveSummaryStatusFilter(result));
  }
}

Future<String?> showLeaveSummaryStatusFilter({
  required BuildContext context,
  required String? selectedStatus,
  VoidCallback? onClearFilter,
}) {
  final l10n = context.localizations;
  final statusList = LeaveRequestStatus.values
      .map((element) => element.getLocalizedValue().toLowerCase().capitalize)
      .toList();
  var tempStatus = selectedStatus;

  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.selectStatus,
            onClear: onClearFilter == null
                ? null
                : () {
                    onClearFilter();
                    ctx.pop();
                  },
            onApply: () => ctx.pop(tempStatus),
            child: InputFieldDecoration(
              labelText: l10n.selectStatus,
              child: CustomDropDown<String?>(
                items: statusList,
                value: tempStatus,
                dropDownPadding: false,
                onChanged: (value) => setState(() => tempStatus = value),
                hintText: l10n.selectStatus,
              ),
            ),
          );
        },
      );
    },
  );
}
