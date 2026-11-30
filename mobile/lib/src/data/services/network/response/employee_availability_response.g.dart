// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'employee_availability_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

EmployeeAvailabilityResponse _$EmployeeAvailabilityResponseFromJson(
  Map<String, dynamic> json,
) => EmployeeAvailabilityResponse(
  guardId: json['guardId'] as String?,
  guardName: json['guardName'] as String?,
  siteName: json['siteName'] as String?,
  siteId: json['siteId'] as String?,
  scheduleFrom: json['scheduleFrom'] == null
      ? null
      : DateTime.parse(json['scheduleFrom'] as String),
  scheduleTo: json['scheduleTo'] == null
      ? null
      : DateTime.parse(json['scheduleTo'] as String),
  daysLeft: (json['daysLeft'] as num?)?.toInt(),
  status: json['status'] as String?,
  hasUpcomingScheduleGap: json['hasUpcomingScheduleGap'] as bool?,
  gapFreeDays: (json['gapFreeDays'] as num?)?.toInt(),
);

Map<String, dynamic> _$EmployeeAvailabilityResponseToJson(
  EmployeeAvailabilityResponse instance,
) => <String, dynamic>{
  'guardId': instance.guardId,
  'guardName': instance.guardName,
  'siteName': instance.siteName,
  'siteId': instance.siteId,
  'scheduleFrom': instance.scheduleFrom?.toIso8601String(),
  'scheduleTo': instance.scheduleTo?.toIso8601String(),
  'daysLeft': instance.daysLeft,
  'status': instance.status,
  'hasUpcomingScheduleGap': instance.hasUpcomingScheduleGap,
  'gapFreeDays': instance.gapFreeDays,
};
