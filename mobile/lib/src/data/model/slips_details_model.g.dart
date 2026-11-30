// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'slips_details_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SlipsDetailsModel _$SlipsDetailsModelFromJson(Map<String, dynamic> json) =>
    SlipsDetailsModel(
      data: json['data'] == null
          ? null
          : SlipsDetailsData.fromJson(json['data'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$SlipsDetailsModelToJson(SlipsDetailsModel instance) =>
    <String, dynamic>{'data': instance.data};

SlipsDetailsData _$SlipsDetailsDataFromJson(Map<String, dynamic> json) =>
    SlipsDetailsData(
      id: json['_id'] as String?,
      assigneeId: json['assigneeId'] == null
          ? null
          : AssignUserData.fromJson(json['assigneeId'] as Map<String, dynamic>),
      company: json['company'] as String?,
      month: (json['month'] as num?)?.toInt(),
      year: (json['year'] as num?)?.toInt(),
      basicWage: (json['basicWage'] as num?)?.toDouble(),
      grossWage: (json['grossWage'] as num?)?.toDouble(),
      netWage: (json['netWage'] as num?)?.toDouble(),
      totalWorkingDays: (json['totalWorkingDays'] as num?)?.toInt(),
      totalAttendanceDays: (json['totalAttendanceDays'] as num?)?.toInt(),
      totalPresentDays: (json['totalPresentDays'] as num?)?.toInt(),
      totalHolidays: (json['totalHolidays'] as num?)?.toInt(),
      totalGrossMinutes: (json['totalGrossMinutes'] as num?)?.toInt(),
      totalEffectiveMinutes: (json['totalEffectiveMinutes'] as num?)?.toInt(),
      perDayWage: (json['perDayWage'] as num?)?.toDouble(),
      presentDaysWage: (json['presentDaysWage'] as num?)?.toDouble(),
      hourlyWage: (json['hourlyWage'] as num?)?.toInt(),
      overTimeWage: (json['overTimeWage'] as num?)?.toDouble(),
      overtimeMinutes: (json['overtimeMinutes'] as num?)?.toInt(),
      overtimeAmount: (json['overtimeAmount'] as num?)?.toDouble(),
      leaveDeductions: (json['leaveDeductions'] as num?)?.toDouble(),
      absentDeductions: (json['absentDeductions'] as num?)?.toDouble(),
      penaltyDeductions: (json['penaltyDeductions'] as num?)?.toDouble(),
      leaves: json['leaves'] == null
          ? null
          : Leaves.fromJson(json['leaves'] as Map<String, dynamic>),
      taxAmount: (json['taxAmount'] as num?)?.toInt(),
      bankDetails: json['bankDetails'] == null
          ? null
          : BankDetails.fromJson(json['bankDetails'] as Map<String, dynamic>),
      bonus: (json['bonus'] as num?)?.toDouble(),
      bonusNote: json['bonusNote'] as String?,
      finalSalary: (json['finalSalary'] as num?)?.toDouble(),
      status: (json['status'] as num?)?.toInt(),
      releasedAt: json['releasedAt'] == null
          ? null
          : DateTime.parse(json['releasedAt'] as String),
      releasedBy: json['releasedBy'] == null
          ? null
          : Guard.fromJson(json['releasedBy'] as Map<String, dynamic>),
      isDeleted: (json['isDeleted'] as num?)?.toInt(),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      v: (json['__v'] as num?)?.toInt(),
    );

Map<String, dynamic> _$SlipsDetailsDataToJson(SlipsDetailsData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'assigneeId': instance.assigneeId,
      'company': instance.company,
      'month': instance.month,
      'year': instance.year,
      'basicWage': instance.basicWage,
      'grossWage': instance.grossWage,
      'netWage': instance.netWage,
      'totalWorkingDays': instance.totalWorkingDays,
      'totalAttendanceDays': instance.totalAttendanceDays,
      'totalPresentDays': instance.totalPresentDays,
      'totalHolidays': instance.totalHolidays,
      'totalGrossMinutes': instance.totalGrossMinutes,
      'totalEffectiveMinutes': instance.totalEffectiveMinutes,
      'perDayWage': instance.perDayWage,
      'presentDaysWage': instance.presentDaysWage,
      'hourlyWage': instance.hourlyWage,
      'overTimeWage': instance.overTimeWage,
      'overtimeMinutes': instance.overtimeMinutes,
      'overtimeAmount': instance.overtimeAmount,
      'leaveDeductions': instance.leaveDeductions,
      'absentDeductions': instance.absentDeductions,
      'penaltyDeductions': instance.penaltyDeductions,
      'leaves': instance.leaves,
      'taxAmount': instance.taxAmount,
      'bankDetails': instance.bankDetails,
      'bonus': instance.bonus,
      'bonusNote': instance.bonusNote,
      'finalSalary': instance.finalSalary,
      'status': instance.status,
      'releasedAt': instance.releasedAt?.toIso8601String(),
      'releasedBy': instance.releasedBy,
      'isDeleted': instance.isDeleted,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      '__v': instance.v,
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

AssignUserData _$AssignUserDataFromJson(Map<String, dynamic> json) =>
    AssignUserData(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
    );

Map<String, dynamic> _$AssignUserDataToJson(AssignUserData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'mobile': instance.mobile,
    };
