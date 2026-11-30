import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';

base class ShiftState extends PaginationListState<GuardShiftData> {
  const ShiftState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.status = const ProgressStatus.initial(),
  });

  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => super.props..add([status]);

  @override
  ShiftState copyWith({
    bool? loading,
    List<GuardShiftData>? data,
    bool? reachAtEnd,
    Object? error,
    ProgressStatus<bool>? status,
  }) {
    return ShiftState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      status: status ?? this.status,
    );
  }
}
