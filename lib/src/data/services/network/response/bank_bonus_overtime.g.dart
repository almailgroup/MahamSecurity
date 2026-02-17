// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'bank_bonus_overtime.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

BankBonusOvertimeResponse _$BankBonusOvertimeResponseFromJson(
  Map<String, dynamic> json,
) => BankBonusOvertimeResponse(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  guardDetails: json['guardDetails'] == null
      ? null
      : GuardDetails.fromJson(json['guardDetails'] as Map<String, dynamic>),
  paysettingExist: json['paysettingExist'] as bool?,
  bankDetails: json['bankDetails'] == null
      ? null
      : BankDetails.fromJson(json['bankDetails'] as Map<String, dynamic>),
  payslipReleased: json['payslipReleased'] as bool?,
  profileImage: json['profileImage'] as String?,
  month: json['month'] as String?,
  overtimeMinutes: (json['overtimeMinutes'] as num?)?.toInt(),
  bonusAmount: (json['bonusAmount'] as num?)?.toInt(),
  salaryData: json['salaryData'] == null
      ? null
      : SalaryData.fromJson(json['salaryData'] as Map<String, dynamic>),
);

Map<String, dynamic> _$BankBonusOvertimeResponseToJson(
  BankBonusOvertimeResponse instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'guardDetails': instance.guardDetails,
  'paysettingExist': instance.paysettingExist,
  'bankDetails': instance.bankDetails,
  'payslipReleased': instance.payslipReleased,
  'month': instance.month,
  'profileImage': instance.profileImage,
  'overtimeMinutes': instance.overtimeMinutes,
  'bonusAmount': instance.bonusAmount,
  'salaryData': instance.salaryData,
};

GuardDetails _$GuardDetailsFromJson(Map<String, dynamic> json) => GuardDetails(
  id: json['_id'] as String?,
  guardType: json['guardType'] == null
      ? null
      : GuardType.fromJson(json['guardType'] as Map<String, dynamic>),
  joinDate: json['joinDate'] == null
      ? null
      : DateTime.parse(json['joinDate'] as String),
  guardNumber: json['guardNumber'] as String?,
);

Map<String, dynamic> _$GuardDetailsToJson(GuardDetails instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'guardType': instance.guardType,
      'joinDate': instance.joinDate?.toIso8601String(),
      'guardNumber': instance.guardNumber,
    };

SalaryData _$SalaryDataFromJson(Map<String, dynamic> json) => SalaryData(
  id: json['_id'] as String?,
  overtimeMinutes: (json['overtimeMinutes'] as num?)?.toInt(),
  bankDetails: json['bankDetails'] == null
      ? null
      : BankDetails.fromJson(json['bankDetails'] as Map<String, dynamic>),
  bonus: (json['bonus'] as num?)?.toInt(),
  isSalaryGiven: json['isSalaryGiven'] as bool?,
  isEmailSent: json['isEmailSent'] as bool?,
);

Map<String, dynamic> _$SalaryDataToJson(SalaryData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'overtimeMinutes': instance.overtimeMinutes,
      'bankDetails': instance.bankDetails,
      'bonus': instance.bonus,
      'isSalaryGiven': instance.isSalaryGiven,
      'isEmailSent': instance.isEmailSent,
    };
