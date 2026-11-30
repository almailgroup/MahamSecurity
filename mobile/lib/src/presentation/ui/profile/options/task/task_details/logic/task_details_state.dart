import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/task/task_details/widgets/widgets.dart';

base class TaskDetailsState extends PaginationListState<ScheduleTaskResponse> {
  const TaskDetailsState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
    this.args,
    this.selectedAttemptIndexMap = const {},
    this.search = '',
    this.statusFilter,
    this.approvalStatusFilter,
    this.startDateFilter,
    this.endDateFilter,
  });

  final ProgressStatus<bool> status;
  final TaskDetailsArgs? args;
  final Map<int, int> selectedAttemptIndexMap;
  final String search;
  final int? statusFilter;
  final int? approvalStatusFilter;
  final String? startDateFilter;
  final String? endDateFilter;

  bool get isFilterApplied =>
      search.trim().isNotEmpty ||
      statusFilter != null ||
      approvalStatusFilter != null ||
      (startDateFilter?.trim() ?? '').isNotEmpty ||
      (endDateFilter?.trim() ?? '').isNotEmpty;

  @override
  List<Object?> get props => super.props..add([
        status,
        args,
        selectedAttemptIndexMap,
        search,
        statusFilter,
        approvalStatusFilter,
        startDateFilter,
        endDateFilter,
      ]);

  @override
  TaskDetailsState copyWith({
    bool? loading,
    List<ScheduleTaskResponse>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
    TaskDetailsArgs? args,
    Map<int, int>? selectedAttemptIndexMap,
    String? search,
    int? statusFilter,
    int? approvalStatusFilter,
    String? startDateFilter,
    String? endDateFilter,
  }) {
    return TaskDetailsState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
      args: args ?? this.args,
      selectedAttemptIndexMap: selectedAttemptIndexMap ?? this.selectedAttemptIndexMap,
      search: search ?? this.search,
      statusFilter: statusFilter ?? this.statusFilter,
      approvalStatusFilter: approvalStatusFilter ?? this.approvalStatusFilter,
      startDateFilter: startDateFilter ?? this.startDateFilter,
      endDateFilter: endDateFilter ?? this.endDateFilter,
    );
  }
}
