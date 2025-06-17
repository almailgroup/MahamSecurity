import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import '../widgets/widgets.dart';

final class ReleaseSalaryState extends Equatable {
  final MonthlyPayrollSummaryData? monthlyPayrollSummaryData;
  final ReleaseSalaryArgs? args;

  @override
  List<Object?> get props => [monthlyPayrollSummaryData, args];

  const ReleaseSalaryState({this.monthlyPayrollSummaryData, this.args});

  ReleaseSalaryState copyWith({MonthlyPayrollSummaryData? monthlyPayrollSummaryData, ReleaseSalaryArgs? args}) {
    return ReleaseSalaryState(
      monthlyPayrollSummaryData: monthlyPayrollSummaryData ?? this.monthlyPayrollSummaryData,
      args: args ?? this.args,
    );
  }
}
