import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';

base class ProcessPayrollState extends ListState<MonthlyPayrollSummaryData> {
  const ProcessPayrollState({
    super.data,
    super.error,
    super.loading,
    this.reachAtEnd = false,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
    this.selectedIds,
    this.isLoading = true,
  });

  final int currentIndex;
  final ProgressStatus<bool> status;
  final Set<String>? selectedIds;
  final bool reachAtEnd;
  final bool isLoading;

  @override
  List<Object?> get props => super.props..add([currentIndex, status, selectedIds, reachAtEnd, isLoading]);

  @override
  ProcessPayrollState copyWith({
    bool? loading,
    List<MonthlyPayrollSummaryData>? data,
    bool? reachAtEnd,
    bool? isLoading,
    Object? error,
    final Set<String>? selectedIds,
    int? currentIndex,
    ProgressStatus<bool>? status,
  }) {
    return ProcessPayrollState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      selectedIds: selectedIds ?? this.selectedIds,
      isLoading: isLoading ?? this.isLoading,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
