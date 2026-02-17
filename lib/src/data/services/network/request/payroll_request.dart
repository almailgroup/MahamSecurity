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
    this.hourlyWage,
    this.overTimeWage,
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
  final int? hourlyWage;
  final double? overTimeWage;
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
    hourlyWage,
    overTimeWage,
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
    int? hourlyWage,
    double? overTimeWage,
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
      hourlyWage: hourlyWage ?? this.hourlyWage,
      overTimeWage: overTimeWage ?? this.overTimeWage,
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
  final String? guardId;
  final int? page;
  final int? limit;

  const MonthlyPayrollRequest({this.month, this.year, this.guardId, this.page, this.limit});

  @override
  List<Object?> get props => [month, year, guardId, page, limit];

  factory MonthlyPayrollRequest.fromJson(Map<String, dynamic> json) => _$MonthlyPayrollRequestFromJson(json);

  Map<String, dynamic> toJson() => _$MonthlyPayrollRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class BulkMonthlyPayrollRequest extends Equatable {
  final int? month;
  final int? year;
  final String? guardId;
  final int? page;
  final int? limit;

  const BulkMonthlyPayrollRequest({this.month, this.year, this.guardId, this.page, this.limit});

  @override
  List<Object?> get props => [month, year, guardId, page, limit];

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

  const UpdateSalaryRequest({this.month, this.year});

  @override
  List<Object?> get props => [month, year];

  factory UpdateSalaryRequest.fromJson(Map<String, dynamic> json) => _$UpdateSalaryRequestFromJson(json);

  Map<String, dynamic> toJson() => _$UpdateSalaryRequestToJson(this);
}
