import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/services/network/response/visitor.dart';

base class VisitorListState extends PaginationListState<VisitorData> {
  const VisitorListState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
  });

  final int currentIndex;
  final ProgressStatus<VisitorRunningScheduleData> status;

  @override
  List<Object?> get props => super.props..add([currentIndex, status]);

  @override
  VisitorListState copyWith({
    bool? loading,
    List<VisitorData>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<VisitorRunningScheduleData>? status,
  }) {
    return VisitorListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
