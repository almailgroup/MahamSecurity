import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddPayrollState extends Equatable with FormzMixin {
  final ExtraInput guard;
  final ExtraInput effectiveDate;
  final ExtraInput basicWage;
  final ExtraInput grossWage;
  final ExtraInput netWage;
  final ExtraInput bankAccountNumber;
  final ExtraInput bankAccountHolderName;
  final ExtraInput bankName;
  final ExtraInput swiftCode;
  final List<GuardResponseData> guardList;
  final PayrollResponseData? args;
  final ProgressStatus<bool> status;
  final int assigneeUserType;

  const AddPayrollState({
    this.guard = const ExtraInput.pure(),
    this.effectiveDate = const ExtraInput.pure(),
    this.basicWage = const ExtraInput.pure(),
    this.grossWage = const ExtraInput.pure(),
    this.netWage = const ExtraInput.pure(),
    this.bankAccountNumber = const ExtraInput.pure(),
    this.bankAccountHolderName = const ExtraInput.pure(),
    this.bankName = const ExtraInput.pure(),
    this.swiftCode = const ExtraInput.pure(),
    this.guardList = const [],
    this.args,
    this.status = const ProgressStatus.initial(),
    this.assigneeUserType = 5,
  });

  @override
  List<Object?> get props => [
    guard,
    effectiveDate,
    basicWage,
    grossWage,
    netWage,
    bankAccountNumber,
    bankAccountHolderName,
    bankName,
    swiftCode,
    guardList,
    args,
    status,
    assigneeUserType,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    guard,
    effectiveDate,
    basicWage,
    grossWage,
    netWage,
    bankAccountNumber,
    bankAccountHolderName,
    bankName,
    swiftCode,
  ];

  AddPayrollState copyWith({
    ExtraInput? guard,
    ExtraInput? effectiveDate,
    ExtraInput? basicWage,
    ExtraInput? grossWage,
    ExtraInput? netWage,
    ExtraInput? bankAccountNumber,
    ExtraInput? bankAccountHolderName,
    ExtraInput? bankName,
    ExtraInput? swiftCode,
    List<GuardResponseData>? guardList,
    PayrollResponseData? args,
    ProgressStatus<bool>? status,
    int? assigneeUserType,
  }) {
    return AddPayrollState(
      guard: guard ?? this.guard,
      effectiveDate: effectiveDate ?? this.effectiveDate,
      basicWage: basicWage ?? this.basicWage,
      grossWage: grossWage ?? this.grossWage,
      netWage: netWage ?? this.netWage,
      bankAccountNumber: bankAccountNumber ?? this.bankAccountNumber,
      bankAccountHolderName: bankAccountHolderName ?? this.bankAccountHolderName,
      bankName: bankName ?? this.bankName,
      swiftCode: swiftCode ?? this.swiftCode,
      guardList: guardList ?? this.guardList,
      args: args ?? this.args,
      status: status ?? this.status,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
    );
  }
}
