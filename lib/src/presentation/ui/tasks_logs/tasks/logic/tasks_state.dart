import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/presentation/presentation.dart';

base class TasksState extends PaginationListState<ScheduleTaskResponse> {
  const TasksState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
    required this.args,
  });

  final ProgressStatus<bool> status;
  final TasksLogsArgument args;

  @override
  List<Object?> get props => super.props..add([status, args]);

  @override
  TasksState copyWith({
    bool? loading,
    List<ScheduleTaskResponse>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
    TasksLogsArgument? args,
  }) {
    return TasksState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
      args: args ?? this.args,
    );
  }
}
