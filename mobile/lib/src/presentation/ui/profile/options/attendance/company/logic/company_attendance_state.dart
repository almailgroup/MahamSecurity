import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';

base class CompanyAttendanceState extends PaginationListState<AttendanceResponse> {
  const CompanyAttendanceState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
  });

  final int currentIndex;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => super.props..add([currentIndex, status]);

  @override
  CompanyAttendanceState copyWith({
    bool? loading,
    List<AttendanceResponse>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
  }) {
    return CompanyAttendanceState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
