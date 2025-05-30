import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/shifting_model.dart';

base class ShiftingListState extends PaginationListState<ShiftingModel> {
  const ShiftingListState({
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
  ShiftingListState copyWith({
    bool? loading,
    List<ShiftingModel>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
  }) {
    return ShiftingListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
