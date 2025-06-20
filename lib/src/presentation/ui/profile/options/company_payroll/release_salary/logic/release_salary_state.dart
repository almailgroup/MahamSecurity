import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';

final class ReleaseSalaryState extends Equatable {
  final MonthlyPayrollSummaryData? monthlyPayrollSummaryData;
  final ReleaseSalaryArgs? args;
  final String? monthValue;
  final String? yearValue;
  final bool? isDownloading;
  final bool? isLoading;

  @override
  List<Object?> get props => [monthlyPayrollSummaryData, args, monthValue, yearValue, isDownloading, isLoading];

  const ReleaseSalaryState({
    this.monthlyPayrollSummaryData,
    this.args,
    this.monthValue,
    this.yearValue,
    this.isDownloading,
    this.isLoading,
  });

  ReleaseSalaryState copyWith({
    MonthlyPayrollSummaryData? monthlyPayrollSummaryData,
    ReleaseSalaryArgs? args,
    String? monthValue,
    String? yearValue,
    bool? isDownloading,
    bool? isLoading,
  }) {
    return ReleaseSalaryState(
      monthlyPayrollSummaryData: monthlyPayrollSummaryData ?? this.monthlyPayrollSummaryData,
      args: args ?? this.args,
      monthValue: monthValue ?? this.monthValue,
      yearValue: yearValue ?? this.yearValue,
      isDownloading: isDownloading ?? this.isDownloading,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
