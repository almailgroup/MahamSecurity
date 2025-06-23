import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';

base class ComplaintListState extends PaginationListState<ComplaintResponseData> {
  const ComplaintListState({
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
  ComplaintListState copyWith({
    bool? loading,
    List<ComplaintResponseData>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
  }) {
    return ComplaintListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
