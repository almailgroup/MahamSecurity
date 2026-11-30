// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveSettingResponse _$LeaveSettingResponseFromJson(
  Map<String, dynamic> json,
) => LeaveSettingResponse(
  message: json['message'] as String?,
  data: json['data'] == null
      ? null
      : LeaveData.fromJson(json['data'] as Map<String, dynamic>),
);

Map<String, dynamic> _$LeaveSettingResponseToJson(
  LeaveSettingResponse instance,
) => <String, dynamic>{'message': instance.message, 'data': instance.data};

LeaveData _$LeaveDataFromJson(Map<String, dynamic> json) => LeaveData(
  allowed: json['allowed'] == null
      ? null
      : LeaveDataMetaData.fromJson(json['allowed'] as Map<String, dynamic>),
  remaining: json['remaining'] == null
      ? null
      : LeaveDataMetaData.fromJson(json['remaining'] as Map<String, dynamic>),
  useingLeave: json['useingLeave'] == null
      ? null
      : LeaveDataMetaData.fromJson(json['useingLeave'] as Map<String, dynamic>),
  annualPaidLeave: (json['annualPaidLeave'] as num?)?.toDouble(),
  annualCompOffsLeave: (json['annualCompOffsLeave'] as num?)?.toDouble(),
  annualFloaterLeave: (json['annualFloaterLeave'] as num?)?.toDouble(),
  leaveTypes: (json['leaveTypes'] as List<dynamic>?)
      ?.map((e) => LeaveTypeData.fromJson(e as Map<String, dynamic>))
      .toList(),
  hasAssignment: json['hasAssignment'] as bool? ?? true,
);

Map<String, dynamic> _$LeaveDataToJson(LeaveData instance) => <String, dynamic>{
  'allowed': instance.allowed,
  'remaining': instance.remaining,
  'useingLeave': instance.useingLeave,
  'annualPaidLeave': instance.annualPaidLeave,
  'annualCompOffsLeave': instance.annualCompOffsLeave,
  'annualFloaterLeave': instance.annualFloaterLeave,
  'leaveTypes': instance.leaveTypes,
  'hasAssignment': instance.hasAssignment,
};

LeaveDataMetaData _$LeaveDataMetaDataFromJson(Map<String, dynamic> json) =>
    LeaveDataMetaData(
      annualPaidLeave: (json['annualPaidLeave'] as num?)?.toDouble(),
      annualUnpaidLeave: (json['annualUnpaidLeave'] as num?)?.toDouble(),
      annualCompOffsLeave: (json['annualCompOffsLeave'] as num?)?.toInt(),
      annualFloaterLeave: (json['annualFloaterLeave'] as num?)?.toInt(),
    );

Map<String, dynamic> _$LeaveDataMetaDataToJson(LeaveDataMetaData instance) =>
    <String, dynamic>{
      'annualPaidLeave': instance.annualPaidLeave,
      'annualUnpaidLeave': instance.annualUnpaidLeave,
      'annualCompOffsLeave': instance.annualCompOffsLeave,
      'annualFloaterLeave': instance.annualFloaterLeave,
    };
