// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payroll_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayrollResponseData _$PayrollResponseDataFromJson(Map<String, dynamic> json) =>
    PayrollResponseData(
      id: json['_id'] as String?,
      guard: json['guard'] as String?,
      moduleType: json['moduleType'] as String?,
      basicWage: (json['basicWage'] as num?)?.toInt(),
      grossWage: (json['grossWage'] as num?)?.toInt(),
      netWage: (json['netWage'] as num?)?.toInt(),
      hourlyWage: (json['hourlyWage'] as num?)?.toInt(),
      overTimeWage: (json['overTimeWage'] as num?)?.toDouble(),
      pfContributionType: (json['pfContributionType'] as num?)?.toInt(),
      bankDetails: json['bankDetails'] == null
          ? null
          : BankDetails.fromJson(json['bankDetails'] as Map<String, dynamic>),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      guardDetails: json['guardDetails'] == null
          ? null
          : GuardData.fromJson(json['guardDetails'] as Map<String, dynamic>),
      isReleasedAllMonthSalary: json['isReleasedAllMonthSalary'] as bool?,
      hasValidWorkPeriod: json['hasValidWorkPeriod'] as bool?,
    );

Map<String, dynamic> _$PayrollResponseDataToJson(
  PayrollResponseData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'guard': instance.guard,
  'moduleType': instance.moduleType,
  'basicWage': instance.basicWage,
  'grossWage': instance.grossWage,
  'netWage': instance.netWage,
  'hourlyWage': instance.hourlyWage,
  'overTimeWage': instance.overTimeWage,
  'pfContributionType': instance.pfContributionType,
  'bankDetails': instance.bankDetails,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'guardDetails': instance.guardDetails,
  'isReleasedAllMonthSalary': instance.isReleasedAllMonthSalary,
  'hasValidWorkPeriod': instance.hasValidWorkPeriod,
};

BankDetails _$BankDetailsFromJson(Map<String, dynamic> json) => BankDetails(
  accountNumber: json['accountNumber'] as String?,
  accountHolderName: json['accountHolderName'] as String?,
  bankName: json['bankName'] as String?,
  swiftCode: json['swiftCode'] as String?,
  id: json['_id'] as String?,
);

Map<String, dynamic> _$BankDetailsToJson(BankDetails instance) =>
    <String, dynamic>{
      'accountNumber': instance.accountNumber,
      'accountHolderName': instance.accountHolderName,
      'bankName': instance.bankName,
      'swiftCode': instance.swiftCode,
      '_id': instance.id,
    };
