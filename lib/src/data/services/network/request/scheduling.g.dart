// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'scheduling.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SchedulingRequest _$SchedulingRequestFromJson(Map<String, dynamic> json) =>
    SchedulingRequest(
      schedulingId: json['schedulingId'] as String?,
      siteId: json['siteId'] as String?,
      shiftId: json['shiftId'] as String?,
      guardId: json['guardId'] as String?,
      fromDate: json['fromDate'] as String?,
      toDate: json['toDate'] as String?,
      instructions:
          (json['instructions'] as List<dynamic>?)
              ?.map((e) => e as String)
              .toList(),
    );

Map<String, dynamic> _$SchedulingRequestToJson(SchedulingRequest instance) =>
    <String, dynamic>{
      if (instance.schedulingId case final value?) 'schedulingId': value,
      if (instance.siteId case final value?) 'siteId': value,
      if (instance.shiftId case final value?) 'shiftId': value,
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.fromDate case final value?) 'fromDate': value,
      if (instance.toDate case final value?) 'toDate': value,
      if (instance.instructions case final value?) 'instructions': value,
    };
