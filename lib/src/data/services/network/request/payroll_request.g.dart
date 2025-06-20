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
      if (instance.payrollSettingId case final value?)
        'payrollSettingId': value,
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.basicWage case final value?) 'basicWage': value,
      if (instance.grossWage case final value?) 'grossWage': value,
      if (instance.netWage case final value?) 'netWage': value,
      if (instance.hourlyWage case final value?) 'hourlyWage': value,
      if (instance.overTimeWage case final value?) 'overTimeWage': value,
      if (instance.accountNumber case final value?) 'accountNumber': value,
      if (instance.accountHolderName case final value?)
        'accountHolderName': value,
      if (instance.bankName case final value?) 'bankName': value,
      if (instance.swiftCode case final value?) 'swiftCode': value,
    };

MonthlyPayrollRequest _$MonthlyPayrollRequestFromJson(
        Map<String, dynamic> json) =>
    MonthlyPayrollRequest(
      month: (json['month'] as num?)?.toInt(),
      year: (json['year'] as num?)?.toInt(),
      guardId: json['guardId'] as String?,
    );

Map<String, dynamic> _$MonthlyPayrollRequestToJson(
        MonthlyPayrollRequest instance) =>
    <String, dynamic>{
      if (instance.month case final value?) 'month': value,
      if (instance.year case final value?) 'year': value,
      if (instance.guardId case final value?) 'guardId': value,
    };

ReleasePayrollRequest _$ReleasePayrollRequestFromJson(
        Map<String, dynamic> json) =>
    ReleasePayrollRequest(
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
        ReleasePayrollRequest instance) =>
    <String, dynamic>{
      if (instance.month case final value?) 'month': value,
      if (instance.year case final value?) 'year': value,
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.overtimeMinutes case final value?) 'overtimeMinutes': value,
      if (instance.notes case final value?) 'notes': value,
      if (instance.bonus case final value?) 'bonus': value,
      if (instance.accountNumber case final value?) 'accountNumber': value,
      if (instance.accountHolderName case final value?)
        'accountHolderName': value,
      if (instance.bankName case final value?) 'bankName': value,
      if (instance.swiftCode case final value?) 'swiftCode': value,
    };
