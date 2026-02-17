import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';

base class BankBonusOvertimeListState extends PaginationListState<BankBonusOvertimeResponse> {
  const BankBonusOvertimeListState({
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
  BankBonusOvertimeListState copyWith({
    bool? loading,
    List<BankBonusOvertimeResponse>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
  }) {
    return BankBonusOvertimeListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
