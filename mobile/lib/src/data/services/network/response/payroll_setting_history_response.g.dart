// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'payroll_setting_history_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PayrollSettingHistoryItem _$PayrollSettingHistoryItemFromJson(
  Map<String, dynamic> json,
) => PayrollSettingHistoryItem(
  id: json['_id'] as String?,
  payrollSettingId: json['payrollSettingId'] as String?,
  basicWage: (json['basicWage'] as num?)?.toInt(),
  grossWage: (json['grossWage'] as num?)?.toInt(),
  netWage: (json['netWage'] as num?)?.toInt(),
  effectedDate: json['effectedDate'] == null
      ? null
      : DateTime.parse(json['effectedDate'] as String),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  isCurrent: json['isCurrent'] as bool?,
);

Map<String, dynamic> _$PayrollSettingHistoryItemToJson(
  PayrollSettingHistoryItem instance,
) => <String, dynamic>{
  '_id': instance.id,
  'payrollSettingId': instance.payrollSettingId,
  'basicWage': instance.basicWage,
  'grossWage': instance.grossWage,
  'netWage': instance.netWage,
  'effectedDate': instance.effectedDate?.toIso8601String(),
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'isCurrent': instance.isCurrent,
};

PayrollSettingHistoryResponse _$PayrollSettingHistoryResponseFromJson(
  Map<String, dynamic> json,
) => PayrollSettingHistoryResponse(
  employee: json['employee'] == null
      ? null
      : GuardData.fromJson(json['employee'] as Map<String, dynamic>),
  records:
      (json['records'] as List<dynamic>?)
          ?.map(
            (e) =>
                PayrollSettingHistoryItem.fromJson(e as Map<String, dynamic>),
          )
          .toList() ??
      const [],
);

Map<String, dynamic> _$PayrollSettingHistoryResponseToJson(
  PayrollSettingHistoryResponse instance,
) => <String, dynamic>{
  'employee': instance.employee,
  'records': instance.records,
};
