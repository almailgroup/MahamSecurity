import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/payroll_response_data.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

final class AddPayrollState extends Equatable with FormzMixin {
  final ExtraInput guard;
  final ExtraInput basicWage;
  final ExtraInput grossWage;
  final ExtraInput netWage;
  final ExtraInput hourlyWage;
  final ExtraInput overTimeWage;
  final ExtraInput bankAccountNumber;
  final ExtraInput bankAccountHolderName;
  final ExtraInput bankName;
  final ExtraInput swiftCode;
  final List<GuardResponseData> guardList;
  final PayrollResponseData? args;
  final ProgressStatus<bool> status;

  const AddPayrollState({
    this.guard = const ExtraInput.pure(),
    this.basicWage = const ExtraInput.pure(),
    this.grossWage = const ExtraInput.pure(),
    this.netWage = const ExtraInput.pure(),
    this.hourlyWage = const ExtraInput.pure(),
    this.overTimeWage = const ExtraInput.pure(),
    this.bankAccountNumber = const ExtraInput.pure(),
    this.bankAccountHolderName = const ExtraInput.pure(),
    this.bankName = const ExtraInput.pure(),
    this.swiftCode = const ExtraInput.pure(),
    this.guardList = const [],
    this.args,
    this.status = const ProgressStatus.initial(),
  });

  @override
  List<Object?> get props => [
    guard,
    basicWage,
    grossWage,
    netWage,
    hourlyWage,
    overTimeWage,
    bankAccountNumber,
    bankAccountHolderName,
    bankName,
    swiftCode,
    guardList,
    args,
    status,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    guard,
    basicWage,
    grossWage,
    netWage,
    hourlyWage,
    overTimeWage,
    bankAccountNumber,
    bankAccountHolderName,
    bankName,
    swiftCode,
  ];

  AddPayrollState copyWith({
    ExtraInput? guard,
    ExtraInput? basicWage,
    ExtraInput? grossWage,
    ExtraInput? netWage,
    ExtraInput? hourlyWage,
    ExtraInput? overTimeWage,
    ExtraInput? bankAccountNumber,
    ExtraInput? bankAccountHolderName,
    ExtraInput? bankName,
    ExtraInput? swiftCode,
    List<GuardResponseData>? guardList,
    PayrollResponseData? args,
    ProgressStatus<bool>? status,
  }) {
    return AddPayrollState(
      guard: guard ?? this.guard,
      basicWage: basicWage ?? this.basicWage,
      grossWage: grossWage ?? this.grossWage,
      netWage: netWage ?? this.netWage,
      hourlyWage: hourlyWage ?? this.hourlyWage,
      overTimeWage: overTimeWage ?? this.overTimeWage,
      bankAccountNumber: bankAccountNumber ?? this.bankAccountNumber,
      bankAccountHolderName: bankAccountHolderName ?? this.bankAccountHolderName,
      bankName: bankName ?? this.bankName,
      swiftCode: swiftCode ?? this.swiftCode,
      guardList: guardList ?? this.guardList,
      args: args ?? this.args,
      status: status ?? this.status,
    );
  }
}
