import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/widgets/widgets.dart';

final class ReleaseSalaryState extends Equatable {
  final MonthlyPayrollSummaryData? monthlyPayrollSummaryData;
  final ReleaseSalaryArgs? args;
  final String? monthValue;
  final String? yearValue;
  final bool? isDownloading;
  final bool? isLoading;
  final GuardResponseData? guardResponseData;

  @override
  List<Object?> get props => [
    monthlyPayrollSummaryData,
    args,
    monthValue,
    yearValue,
    isDownloading,
    isLoading,
    guardResponseData,
  ];

  const ReleaseSalaryState({
    this.monthlyPayrollSummaryData,
    this.args,
    this.monthValue,
    this.yearValue,
    this.isDownloading,
    this.isLoading,
    this.guardResponseData,
  });

  ReleaseSalaryState copyWith({
    MonthlyPayrollSummaryData? monthlyPayrollSummaryData,
    ReleaseSalaryArgs? args,
    String? monthValue,
    String? yearValue,
    bool? isDownloading,
    bool? isLoading,
    GuardResponseData? guardResponseData,
  }) {
    return ReleaseSalaryState(
      monthlyPayrollSummaryData: monthlyPayrollSummaryData ?? this.monthlyPayrollSummaryData,
      args: args ?? this.args,
      monthValue: monthValue ?? this.monthValue,
      yearValue: yearValue ?? this.yearValue,
      isDownloading: isDownloading ?? this.isDownloading,
      isLoading: isLoading ?? this.isLoading,
      guardResponseData: guardResponseData ?? this.guardResponseData,
    );
  }
}
