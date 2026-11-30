import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/monthly_payroll_summary_model.dart';
import 'package:security_saas/src/presentation/ui/profile/options/company_payroll/release_salary/create_pay_slip/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

final class CreatePaySlipState extends Equatable with FormzMixin {
  final MonthlyPayrollSummaryData? monthlyPayrollSummaryData;
  final CreatePaySlipArgs? args;
  final ProgressStatus<bool> status;
  final ExtraInput overTimeMinutes;
  final ExtraInput bonus;
  final ExtraInput accountNumber;
  final ExtraInput accountHolderName;
  final ExtraInput bankName;
  final ExtraInput swiftCode;
  final bool isDownloading;

  @override
  List<Object?> get props => [
    monthlyPayrollSummaryData,
    args,
    status,
    overTimeMinutes,
    bonus,
    accountNumber,
    accountHolderName,
    bankName,
    swiftCode,
    isDownloading,
  ];

  const CreatePaySlipState({
    this.monthlyPayrollSummaryData,
    this.args,
    this.status = const ProgressStatus.processing(),
    this.overTimeMinutes = const ExtraInput.pure(),
    this.bonus = const ExtraInput.pure(),
    this.accountNumber = const ExtraInput.pure(),
    this.accountHolderName = const ExtraInput.pure(),
    this.bankName = const ExtraInput.pure(),
    this.swiftCode = const ExtraInput.pure(),
    this.isDownloading = false,
  });

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    overTimeMinutes,
    bonus,
    accountNumber,
    accountHolderName,
    bankName,
    swiftCode,
  ];

  CreatePaySlipState copyWith({
    MonthlyPayrollSummaryData? monthlyPayrollSummaryData,
    CreatePaySlipArgs? args,
    ProgressStatus<bool>? status,
    ExtraInput? overTimeMinutes,
    ExtraInput? bonus,
    ExtraInput? accountNumber,
    ExtraInput? accountHolderName,
    ExtraInput? bankName,
    ExtraInput? swiftCode,
    bool? isDownloading,
  }) {
    return CreatePaySlipState(
      monthlyPayrollSummaryData: monthlyPayrollSummaryData ?? this.monthlyPayrollSummaryData,
      args: args ?? this.args,
      status: status ?? this.status,
      overTimeMinutes: overTimeMinutes ?? this.overTimeMinutes,
      bonus: bonus ?? this.bonus,
      accountNumber: accountNumber ?? this.accountNumber,
      accountHolderName: accountHolderName ?? this.accountHolderName,
      bankName: bankName ?? this.bankName,
      swiftCode: swiftCode ?? this.swiftCode,
      isDownloading: isDownloading ?? this.isDownloading,
    );
  }
}
