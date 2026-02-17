// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payroll_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayrollRequest _$PayrollRequestFromJson(Map<String, dynamic> json) =>
    PayrollRequest(
      payrollSettingId: json['payrollSettingId'] as String?,
      guardId: json['guardId'] as String?,
      basicWage: (json['basicWage'] as num?)?.toInt(),
      grossWage: (json['grossWage'] as num?)?.toInt(),
      netWage: (json['netWage'] as num?)?.toInt(),
      hourlyWage: (json['hourlyWage'] as num?)?.toInt(),
      overTimeWage: (json['overTimeWage'] as num?)?.toDouble(),
      accountNumber: json['accountNumber'] as String?,
      accountHolderName: json['accountHolderName'] as String?,
      bankName: json['bankName'] as String?,
      swiftCode: json['swiftCode'] as String?,
    );

Map<String, dynamic> _$PayrollRequestToJson(PayrollRequest instance) =>
    <String, dynamic>{
      'payrollSettingId': ?instance.payrollSettingId,
      'guardId': ?instance.guardId,
      'basicWage': ?instance.basicWage,
      'grossWage': ?instance.grossWage,
      'netWage': ?instance.netWage,
      'hourlyWage': ?instance.hourlyWage,
      'overTimeWage': ?instance.overTimeWage,
      'accountNumber': ?instance.accountNumber,
      'accountHolderName': ?instance.accountHolderName,
      'bankName': ?instance.bankName,
      'swiftCode': ?instance.swiftCode,
    };

MonthlyPayrollRequest _$MonthlyPayrollRequestFromJson(
  Map<String, dynamic> json,
) => MonthlyPayrollRequest(
  month: (json['month'] as num?)?.toInt(),
  year: (json['year'] as num?)?.toInt(),
  guardId: json['guardId'] as String?,
  page: (json['page'] as num?)?.toInt(),
  limit: (json['limit'] as num?)?.toInt(),
);

Map<String, dynamic> _$MonthlyPayrollRequestToJson(
  MonthlyPayrollRequest instance,
) => <String, dynamic>{
  'month': ?instance.month,
  'year': ?instance.year,
  'guardId': ?instance.guardId,
  'page': ?instance.page,
  'limit': ?instance.limit,
};

BulkMonthlyPayrollRequest _$BulkMonthlyPayrollRequestFromJson(
  Map<String, dynamic> json,
) => BulkMonthlyPayrollRequest(
  month: (json['month'] as num?)?.toInt(),
  year: (json['year'] as num?)?.toInt(),
  guardId: json['guardId'] as String?,
  page: (json['page'] as num?)?.toInt(),
  limit: (json['limit'] as num?)?.toInt(),
);

Map<String, dynamic> _$BulkMonthlyPayrollRequestToJson(
  BulkMonthlyPayrollRequest instance,
) => <String, dynamic>{
  'month': ?instance.month,
  'year': ?instance.year,
  'guardId': ?instance.guardId,
  'page': ?instance.page,
  'limit': ?instance.limit,
};

ReleasePayrollRequest _$ReleasePayrollRequestFromJson(
  Map<String, dynamic> json,
) => ReleasePayrollRequest(
  month: (json['month'] as num?)?.toInt(),
  year: (json['year'] as num?)?.toInt(),
  guardId: json['guardId'] as String?,
  overtimeMinutes: (json['overtimeMinutes'] as num?)?.toInt(),
  notes: json['notes'] as String?,
  bonus: (json['bonus'] as num?)?.toInt(),
  accountNumber: json['accountNumber'] as String?,
  accountHolderName: json['accountHolderName'] as String?,
  bankName: json['bankName'] as String?,
  swiftCode: json['swiftCode'] as String?,
);

Map<String, dynamic> _$ReleasePayrollRequestToJson(
  ReleasePayrollRequest instance,
) => <String, dynamic>{
  'month': ?instance.month,
  'year': ?instance.year,
  'guardId': ?instance.guardId,
  'overtimeMinutes': ?instance.overtimeMinutes,
  'notes': ?instance.notes,
  'bonus': ?instance.bonus,
  'accountNumber': ?instance.accountNumber,
  'accountHolderName': ?instance.accountHolderName,
  'bankName': ?instance.bankName,
  'swiftCode': ?instance.swiftCode,
};

UpdateSalaryRequest _$UpdateSalaryRequestFromJson(Map<String, dynamic> json) =>
    UpdateSalaryRequest(
      month: (json['month'] as num?)?.toInt(),
      year: (json['year'] as num?)?.toInt(),
    );

Map<String, dynamic> _$UpdateSalaryRequestToJson(
  UpdateSalaryRequest instance,
) => <String, dynamic>{'month': ?instance.month, 'year': ?instance.year};
