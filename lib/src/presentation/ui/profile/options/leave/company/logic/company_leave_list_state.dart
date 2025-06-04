import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';

base class CompanyLeaveHistoryState extends PaginationListState<LeaveResponseData> {
  const CompanyLeaveHistoryState({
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
  CompanyLeaveHistoryState copyWith({
    bool? loading,
    List<LeaveResponseData>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return CompanyLeaveHistoryState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
    );
  }
}
