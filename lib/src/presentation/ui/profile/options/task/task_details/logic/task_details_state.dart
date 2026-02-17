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
  });

  final ProgressStatus<bool> status;
  final TaskDetailsArgs? args;

  @override
  List<Object?> get props => super.props..add([status, args]);

  @override
  TaskDetailsState copyWith({
    bool? loading,
    List<ScheduleTaskResponse>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
    TaskDetailsArgs? args,
  }) {
    return TaskDetailsState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
      args: args ?? this.args,
    );
  }
}
