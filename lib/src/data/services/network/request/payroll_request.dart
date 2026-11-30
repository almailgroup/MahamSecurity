import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'payroll_request.g.dart';

@JsonSerializable(includeIfNull: false)
class PayrollRequest extends Equatable {
  const PayrollRequest({
    this.payrollSettingId,
    this.guardId,
    this.basicWage,
    this.grossWage,
    this.netWage,
    this.effectedDate,
    this.accountNumber,
    this.accountHolderName,
    this.bankName,
    this.swiftCode,
  });

  final String? payrollSettingId;
  final String? guardId;
  final int? basicWage;
  final int? grossWage;
  final int? netWage;
  final String? effectedDate;
  final String? accountNumber;
  final String? accountHolderName;
  final String? bankName;
  final String? swiftCode;

  factory PayrollRequest.fromJson(Map<String, dynamic> json) => _$PayrollRequestFromJson(json);

  Map<String, dynamic> toJson() => _$PayrollRequestToJson(this);

  @override
  List<Object?> get props => [
    payrollSettingId,
    guardId,
    basicWage,
    grossWage,
    netWage,
    effectedDate,
    accountNumber,
    accountHolderName,
    bankName,
    swiftCode,
  ];

  PayrollRequest copyWith({
    String? payrollSettingId,
    String? guardId,
    int? basicWage,
    int? grossWage,
    int? netWage,
    String? effectedDate,
    String? accountNumber,
    String? accountHolderName,
    String? bankName,
    String? swiftCode,
  }) {
    return PayrollRequest(
      payrollSettingId: payrollSettingId ?? this.payrollSettingId,
      guardId: guardId ?? this.guardId,
      basicWage: basicWage ?? this.basicWage,
      grossWage: grossWage ?? this.grossWage,
      netWage: netWage ?? this.netWage,
      effectedDate: effectedDate ?? this.effectedDate,
      accountNumber: accountNumber ?? this.accountNumber,
      accountHolderName: accountHolderName ?? this.accountHolderName,
      bankName: bankName ?? this.bankName,
      swiftCode: swiftCode ?? this.swiftCode,
    );
  }
}

@JsonSerializable(includeIfNull: false)
class MonthlyPayrollRequest extends Equatable {
  final int? month;
  final int? year;
  final int? page;
  final int? limit;
  final int? assigneeUserType;
  final String? guardId;

  const MonthlyPayrollRequest({this.month, this.year, this.page, this.limit, this.assigneeUserType, this.guardId});

  @override
  List<Object?> get props => [month, year, page, limit, assigneeUserType, guardId];

  factory MonthlyPayrollRequest.fromJson(Map<String, dynamic> json) => _$MonthlyPayrollRequestFromJson(json);

  Map<String, dynamic> toJson() => _$MonthlyPayrollRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class BulkMonthlyPayrollRequest extends Equatable {
  final int? month;
  final int? year;
  final String? guardId;
  final String? guardTypeId;
  final String? search;
  final int? page;
  final int? limit;
  final int? assigneeUserType;

  const BulkMonthlyPayrollRequest({
    this.month,
    this.year,
    this.guardId,
    this.guardTypeId,
    this.search,
    this.page,
    this.limit,
    this.assigneeUserType,
  });

  @override
  List<Object?> get props => [month, year, guardId, guardTypeId, search, page, limit, assigneeUserType];

  factory BulkMonthlyPayrollRequest.fromJson(Map<String, dynamic> json) => _$BulkMonthlyPayrollRequestFromJson(json);

  Map<String, dynamic> toJson() => _$BulkMonthlyPayrollRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class ReleasePayrollRequest extends Equatable {
  final int? month;
  final int? year;
  final String? guardId;
  final int? overtimeMinutes;
  final String? notes;
  final int? bonus;
  final String? accountNumber;
  final String? accountHolderName;
  final String? bankName;
  final String? swiftCode;

  @override
  List<Object?> get props => [
    month,
    year,
    guardId,
    overtimeMinutes,
    notes,
    bonus,
    accountNumber,
    accountHolderName,
    bankName,
    swiftCode,
  ];

  factory ReleasePayrollRequest.fromJson(Map<String, dynamic> json) => _$ReleasePayrollRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ReleasePayrollRequestToJson(this);

  const ReleasePayrollRequest({
    this.month,
    this.year,
    this.guardId,
    this.overtimeMinutes,
    this.notes,
    this.bonus,
    this.accountNumber,
    this.accountHolderName,
    this.bankName,
    this.swiftCode,
  });
}

@JsonSerializable(includeIfNull: false)
class UpdateSalaryRequest extends Equatable {
  final int? month;
  final int? year;
  final int? assigneeUserType;

  const UpdateSalaryRequest({this.month, this.year, this.assigneeUserType});

  @override
  List<Object?> get props => [month, year, assigneeUserType];

  factory UpdateSalaryRequest.fromJson(Map<String, dynamic> json) => _$UpdateSalaryRequestFromJson(json);

  Map<String, dynamic> toJson() => _$UpdateSalaryRequestToJson(this);
}

class BonusGuardUpdate {
  const BonusGuardUpdate({
    required this.id,
    required this.bonus,
    required this.bonusNote,
    required this.penaltyDeductions,
  });

  final String id;
  final double bonus;
  final String bonusNote;
  final double penaltyDeductions;

  Map<String, dynamic> toJson() => {
    'id': id,
    'bonus': bonus,
    'bonusNote': bonusNote,
    'penaltyDeductions': penaltyDeductions,
  };
}

class BankGuardUpdate {
  const BankGuardUpdate({
    required this.guardId,
    required this.accountNumber,
    required this.accountHolderName,
    required this.bankName,
    required this.swiftCode,
  });

  final String guardId;
  final String accountNumber;
  final String accountHolderName;
  final String bankName;
  final String swiftCode;

  Map<String, dynamic> toJson() => {
    'guardId': guardId,
    'accountNumber': accountNumber,
    'accountHolderName': accountHolderName,
    'bankName': bankName,
    'swiftCode': swiftCode,
  };
}

class UpdateMultipleBankDetailsRequest {
  const UpdateMultipleBankDetailsRequest({required this.month, required this.year, required this.guards});

  final int month;
  final int year;
  final List<BankGuardUpdate> guards;

  Map<String, dynamic> toJson() => {
    'month': month,
    'year': year,
    'guards': guards.map((guard) => guard.toJson()).toList(),
  };
}

class UpdateBonusOvertimeRequest {
  const UpdateBonusOvertimeRequest({required this.month, required this.year, required this.guards});

  final int month;
  final int year;
  final List<BonusGuardUpdate> guards;

  Map<String, dynamic> toJson() => {
    'month': month,
    'year': year,
    'guards': guards.map((guard) => guard.toJson()).toList(),
  };
}
