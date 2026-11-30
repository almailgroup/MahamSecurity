import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';

final class LeaveSummaryState extends PaginationListState<LeaveResponseData> {
  const LeaveSummaryState({
    this.startDate,
    this.endDate,
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
    this.decisionStamp = 0,
  });

  final String? startDate;
  final String? endDate;
  final ProgressStatus<bool> status;
  final int decisionStamp;

  @override
  List<Object?> get props => super.props..add([startDate, endDate, decisionStamp]);

  @override
  LeaveSummaryState copyWith({
    String? startDate,
    String? endDate,
    bool? loading,
    List<LeaveResponseData>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
    int? decisionStamp,
  }) {
    return LeaveSummaryState(
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
      decisionStamp: decisionStamp ?? this.decisionStamp,
    );
  }
}
