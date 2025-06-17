import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';

base class SupervisorListState extends PaginationListState<SupervisorResponseData> {
  const SupervisorListState({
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
  SupervisorListState copyWith({
    bool? loading,
    List<SupervisorResponseData>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return SupervisorListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
    );
  }
}