import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/data/model/slips_details_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/payslips/payslips_details/widgets/widgets.dart';

final class PayslipsDetailsState extends Equatable {
  final SlipsDetailsData? slipsDetailsData;
  final MonthlyPayrollSummaryData? payrollSummary;
  final PaySlipsDetailsArgs? args;
  final bool? isDownloading;
  final bool? isLoading;

  @override
  List<Object?> get props => [slipsDetailsData, payrollSummary, args, isDownloading, isLoading];

  const PayslipsDetailsState({
    this.slipsDetailsData,
    this.payrollSummary,
    this.args,
    this.isDownloading,
    this.isLoading,
  });

  PayslipsDetailsState copyWith({
    SlipsDetailsData? slipsDetailsData,
    MonthlyPayrollSummaryData? payrollSummary,
    PaySlipsDetailsArgs? args,
    bool? isDownloading,
    bool? isLoading,
  }) {
    return PayslipsDetailsState(
      slipsDetailsData: slipsDetailsData ?? this.slipsDetailsData,
      payrollSummary: payrollSummary ?? this.payrollSummary,
      args: args ?? this.args,
      isDownloading: isDownloading ?? this.isDownloading,
      isLoading: isLoading ?? this.isLoading,
    );
  }
}
