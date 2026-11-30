import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/employee_task_details_view.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/widgets/widgets.dart' hide SliverTaskList;
import 'package:security_saas/src/utils/enum.dart';

// ─────────────────────────────────────────────────────────────────────────────
// TaskListSiteTabBody
// ─────────────────────────────────────────────────────────────────────────────
class TaskListSiteTabBody extends StatefulWidget {
  const TaskListSiteTabBody({super.key});

  @override
  State<TaskListSiteTabBody> createState() => _TaskListSiteTabBodyState();
}

class _TaskListSiteTabBodyState extends State<TaskListSiteTabBody> {
  late final TextEditingController _searchController;
  late DateTime joinDate;
  final userData = DependencyHelper.instance<LocalStorageService>().userData;

  @override
  void initState() {
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    joinDate = DateTime.parse(userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '');
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  /// Opens the Site Task filter bottom sheet and returns the selected filters.
  Future<Map<String, dynamic>?> _openFilterSheet({
    required BuildContext context,
    required TasksBloc bloc,
    required bool isFilterApplied,
  }) {
    final l10n = context.localizations;

    String? currentTasksStatusLabel;
    if (bloc.status != null) {
      currentTasksStatusLabel = TasksStatus.values.firstWhereOrNull((e) => e.value == bloc.status)?.getLocalizedValue();
    }

    String? currentApprovalStatusLabel;
    if (bloc.isApproved == TaskApprovalStatus.pending.value) {
      currentApprovalStatusLabel = l10n.pending;
    }

    return showModalBottomSheet<Map<String, dynamic>?>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => _SiteFilterBottomSheet(
        selectType: bloc.selectType.getLocalizedValue().toLowerCase().capitalize,
        fromDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.startDate)),
        toDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.endDate)),
        joinDate: joinDate,
        selectTasksStatus: currentTasksStatusLabel,
        selectApprovalStatus: currentApprovalStatusLabel,
        onClearFilter: isFilterApplied ? () => context.read<TasksBloc>().add(const ClearSiteTaskFilters()) : null,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<TasksBloc, List<ScheduleTaskResponse>>((value) => value.state.data);
    final l10n = context.localizations;
    final bloc = context.read<TasksBloc>();

    return RefreshIndicator(
      displacement: mediaQueryPadding.top + Spacing.small,
      onRefresh: () {
        bloc.add(const RefreshPaginationList());
        return Future.value();
      },
      child: LoadMoreListener(
        onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
              child: BlocSelector<TasksBloc, PaginationListState<ScheduleTaskResponse>, bool>(
                selector: (state) => bloc.isFilterApplied,
                builder: (context, isFilterApplied) {
                  return SearchTextField(
                    controller: _searchController,
                    hasActiveFilter: isFilterApplied,
                    onChanged: (value) => bloc.add(SearchSiteTaskList(value)),
                    onTapFilter: () async {
                      final result = await _openFilterSheet(
                        context: context,
                        bloc: bloc,
                        isFilterApplied: isFilterApplied,
                      );
                      if (result == null) return;
                      bloc.add(
                        OnApplySiteFilterEvent(
                          selectType: result['selectType'] as String?,
                          startDate: result['fromDate'] as String?,
                          endDate: result['toDate'] as String?,
                          status: result['tasksStatus'] as int?,
                          isApproved: result['pendingApproval'] as int?,
                        ),
                      );
                    },
                  );
                },
              ),
            ),
            Expanded(
              child: list.isEmpty
                  ? EmptyStateView<TasksBloc>(
                      loadingWidget: ListView.separated(
                        separatorBuilder: (context, index) => const Gap(Spacing.normal),
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                        itemCount: 10,
                        physics: const NeverScrollableScrollPhysics(),
                        shrinkWrap: true,
                        itemBuilder: (c, _) => const TaskLogsItemShimmer(tabIndex: 0),
                      ),
                      onRetry: () => bloc.add(const FetchPaginationList()),
                      placeholder: EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                        title: l10n.noTasksListFound,
                      ),
                    )
                  : CustomScrollView(
                      slivers: [
                        SliverTaskList(
                          itemCount: list.length,
                          itemBuilder: (context, index) => TaskLogsItemView(
                            data: list[index],
                            onTap: () {
                              context.push(
                                '/employee-task-details',
                                extra: EmployeeTaskDetailsArgs(
                                  data: list[index],
                                  onTaskUpdated: (updatedTask) {
                                    context.read<TasksBloc>().add(UpdateTaskInList(updatedTask: updatedTask));
                                  },
                                  onRefreshList: () {
                                    context.read<TasksBloc>().add(const RefreshPaginationList());
                                  },
                                ),
                              );
                            },
                          ),
                        ),
                        Builder(
                          builder: (context) {
                            final reachAtEnd = context.select<TasksBloc, bool>((value) => value.state.reachAtEnd);
                            final showLoaderMore = !reachAtEnd && list.isNotEmpty;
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
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// _SiteFilterBottomSheet  (private — only used in this file)
// ─────────────────────────────────────────────────────────────────────────────
class _SiteFilterBottomSheet extends StatefulWidget {
  const _SiteFilterBottomSheet({
    required this.selectType,
    required this.fromDateController,
    required this.toDateController,
    required this.joinDate,
    this.selectTasksStatus,
    this.selectApprovalStatus,
    this.onClearFilter,
  });

  final String? selectType;
  final TextEditingController fromDateController;
  final TextEditingController toDateController;
  final DateTime joinDate;
  final String? selectTasksStatus;
  final String? selectApprovalStatus;
  final VoidCallback? onClearFilter;

  @override
  State<_SiteFilterBottomSheet> createState() => _SiteFilterBottomSheetState();
}

class _SiteFilterBottomSheetState extends State<_SiteFilterBottomSheet> {
  late final ValueNotifier<String?> _typeNotifier;
  late final ValueNotifier<String?> _tasksStatusNotifier;
  late final ValueNotifier<String?> _approvalStatusNotifier;

  @override
  void initState() {
    super.initState();
    _typeNotifier = ValueNotifier(widget.selectType);
    _tasksStatusNotifier = ValueNotifier(widget.selectTasksStatus);
    _approvalStatusNotifier = ValueNotifier(widget.selectApprovalStatus);
  }

  @override
  void dispose() {
    _typeNotifier.dispose();
    _tasksStatusNotifier.dispose();
    _approvalStatusNotifier.dispose();
    super.dispose();
  }

  void _apply() {
    final l10n = context.localizations;

    int? tasksStatusValue;
    if (_tasksStatusNotifier.value != null && _tasksStatusNotifier.value != l10n.all) {
      tasksStatusValue = TasksStatus.values
          .firstWhereOrNull((e) => e.getLocalizedValue() == _tasksStatusNotifier.value)
          ?.value;
    }

    int? approvalStatusValue;
    if (_approvalStatusNotifier.value == l10n.pending) {
      approvalStatusValue = TaskApprovalStatus.pending.value;
    }

    context.pop({
      'selectType': _typeNotifier.value,
      'fromDate': CommonDateFilterField.toApiDate(widget.fromDateController.text),
      'toDate': CommonDateFilterField.toApiDate(widget.toDateController.text),
      'tasksStatus': tasksStatusValue,
      'pendingApproval': approvalStatusValue,
    });
  }

  void _clear() {
    widget.onClearFilter?.call();
    context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    final typeList = TaskType.values.map((e) => e.getLocalizedValue().toLowerCase().capitalize).toList();

    final tasksStatusItems = [l10n.all, l10n.pending, l10n.inprogress, l10n.complete, l10n.cancel, l10n.rescheduled];

    final approvalStatusItems = [l10n.all, l10n.pending];

    return CommonFilterBottomSheet(
      title: l10n.filter,
      subtitle: '${l10n.site} ${l10n.tasks}',
      onApply: _apply,
      onClear: widget.onClearFilter != null ? _clear : null,
      child: Column(
        spacing: Spacing.medium,
        mainAxisSize: MainAxisSize.min,
        children: [
          // Task Type
          InputFieldDecoration(
            labelText: l10n.taskType,
            child: ValueListenableBuilder<String?>(
              valueListenable: _typeNotifier,
              builder: (_, type, _) => CustomDropDown<String?>(
                dropDownPadding: false,
                items: typeList,
                value: type,
                noDataText: l10n.noSiteAvailable,
                onChanged: (v) => _typeNotifier.value = v,
                hintText: l10n.selectType,
              ),
            ),
          ),

          // Task Status
          InputFieldDecoration(
            labelText: l10n.status,
            child: ValueListenableBuilder<String?>(
              valueListenable: _tasksStatusNotifier,
              builder: (_, status, _) => CustomDropDown<String?>(
                dropDownPadding: false,
                items: tasksStatusItems,
                value: status,
                noDataText: l10n.noSiteAvailable,
                onChanged: (v) => _tasksStatusNotifier.value = (v == l10n.all) ? null : v,
                hintText: l10n.status,
              ),
            ),
          ),

          // Approval Status
          InputFieldDecoration(
            labelText: l10n.approvalStatus,
            child: ValueListenableBuilder<String?>(
              valueListenable: _approvalStatusNotifier,
              builder: (_, status, _) => CustomDropDown<String?>(
                dropDownPadding: false,
                items: approvalStatusItems,
                value: status,
                noDataText: l10n.noSiteAvailable,
                onChanged: (v) => _approvalStatusNotifier.value = (v == l10n.all) ? null : v,
                hintText: l10n.approvalStatus,
              ),
            ),
          ),

          // Date Range
          CommonDateRangeRow(
            fromDateController: widget.fromDateController,
            toDateController: widget.toDateController,
            firstDate: widget.joinDate,
          ),
        ],
      ),
    );
  }
}
