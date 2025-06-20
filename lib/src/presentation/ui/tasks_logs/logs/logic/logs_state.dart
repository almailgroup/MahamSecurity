import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';

base class LogsState extends PaginationListState<ScheduleTaskResponse> {
  const LogsState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
  });

  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => super.props..add([ status]);

  @override
  LogsState copyWith({
    bool? loading,
    List<ScheduleTaskResponse>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return LogsState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
    );
  }
}