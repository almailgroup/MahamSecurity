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
  userType: (json['userType'] as num?)?.toInt(),
);

Map<String, dynamic> _$BankBonusOvertimeResponseToJson(
  BankBonusOvertimeResponse instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'userType': instance.userType,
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
  penaltyDeductions: (json['penaltyDeductions'] as num?)?.toDouble(),
  bankDetails: json['bankDetails'] == null
      ? null
      : BankDetails.fromJson(json['bankDetails'] as Map<String, dynamic>),
  bonus: (json['bonus'] as num?)?.toDouble(),
  isSalaryGiven: json['isSalaryGiven'] as bool?,
  isEmailSent: json['isEmailSent'] as bool?,
  bonusNote: json['bonusNote'] as String?,
  presentDaysWage: (json['presentDaysWage'] as num?)?.toDouble(),
  overtimeAmount: (json['overtimeAmount'] as num?)?.toDouble(),
  leaveDeductions: (json['leaveDeductions'] as num?)?.toDouble(),
  absentDeductions: (json['absentDeductions'] as num?)?.toDouble(),
  taxAmount: (json['taxAmount'] as num?)?.toDouble(),
);

Map<String, dynamic> _$SalaryDataToJson(SalaryData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'overtimeMinutes': instance.overtimeMinutes,
      'penaltyDeductions': instance.penaltyDeductions,
      'bankDetails': instance.bankDetails,
      'bonus': instance.bonus,
      'bonusNote': instance.bonusNote,
      'presentDaysWage': instance.presentDaysWage,
      'overtimeAmount': instance.overtimeAmount,
      'leaveDeductions': instance.leaveDeductions,
      'absentDeductions': instance.absentDeductions,
      'taxAmount': instance.taxAmount,
      'isSalaryGiven': instance.isSalaryGiven,
      'isEmailSent': instance.isEmailSent,
    };
