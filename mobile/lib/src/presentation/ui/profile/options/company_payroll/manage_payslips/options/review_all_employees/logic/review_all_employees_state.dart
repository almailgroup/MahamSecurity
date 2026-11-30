import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/manage_payslips/options/review_all_employees/widgets/widgets.dart';

base class ReviewAllEmployeesState extends PaginationListState<MonthlyPayrollSummaryData> {
  const ReviewAllEmployeesState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
    this.args,
  });

  final int currentIndex;
  final ProgressStatus<bool> status;
  final MonthlySalaryArgs? args;

  @override
  List<Object?> get props => super.props..add([currentIndex, status, args]);

  @override
  ReviewAllEmployeesState copyWith({
    bool? loading,
    List<MonthlyPayrollSummaryData>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
    MonthlySalaryArgs? args,
  }) {
    return ReviewAllEmployeesState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
      args: args ?? this.args,
    );
  }
}
