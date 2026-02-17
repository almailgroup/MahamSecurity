// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_setting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveSettingRequest _$LeaveSettingRequestFromJson(Map<String, dynamic> json) =>
    LeaveSettingRequest(
      annualPaidLeave: (json['annualPaidLeave'] as num?)?.toDouble(),
      annualCompOffsLeave: (json['annualCompOffsLeave'] as num?)?.toDouble(),
      annualFloaterLeave: (json['annualFloaterLeave'] as num?)?.toDouble(),
    );

Map<String, dynamic> _$LeaveSettingRequestToJson(
  LeaveSettingRequest instance,
) => <String, dynamic>{
  'annualPaidLeave': instance.annualPaidLeave,
  'annualCompOffsLeave': instance.annualCompOffsLeave,
  'annualFloaterLeave': instance.annualFloaterLeave,
};

UpdateAttendanceSettingRequest _$UpdateAttendanceSettingRequestFromJson(
  Map<String, dynamic> json,
) => UpdateAttendanceSettingRequest(
  type: (json['type'] as num).toInt(),
  days: (json['days'] as num).toInt(),
);

Map<String, dynamic> _$UpdateAttendanceSettingRequestToJson(
  UpdateAttendanceSettingRequest instance,
) => <String, dynamic>{'type': instance.type, 'days': instance.days};
