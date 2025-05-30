// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveSettingResponse _$LeaveSettingResponseFromJson(
        Map<String, dynamic> json) =>
    LeaveSettingResponse(
      message: json['message'] as String?,
      data: json['data'] == null
          ? null
          : LeaveData.fromJson(json['data'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$LeaveSettingResponseToJson(
        LeaveSettingResponse instance) =>
    <String, dynamic>{
      'message': instance.message,
      'data': instance.data,
    };

LeaveData _$LeaveDataFromJson(Map<String, dynamic> json) => LeaveData(
      annualPaidLeave: (json['annualPaidLeave'] as num?)?.toDouble(),
      annualCompOffsLeave: (json['annualCompOffsLeave'] as num?)?.toDouble(),
      annualFloaterLeave: (json['annualFloaterLeave'] as num?)?.toDouble(),
    );

Map<String, dynamic> _$LeaveDataToJson(LeaveData instance) => <String, dynamic>{
      'annualPaidLeave': instance.annualPaidLeave,
      'annualCompOffsLeave': instance.annualCompOffsLeave,
      'annualFloaterLeave': instance.annualFloaterLeave,
    };
