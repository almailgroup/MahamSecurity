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
      assigneeId: json['assigneeId'] as String?,
      assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
      guardId: json['guardId'] as String?,
      fromDate: json['fromDate'] as String?,
      toDate: json['toDate'] as String?,
      instructions: (json['instructions'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$SchedulingRequestToJson(SchedulingRequest instance) =>
    <String, dynamic>{
      'schedulingId': ?instance.schedulingId,
      'siteId': ?instance.siteId,
      'shiftId': ?instance.shiftId,
      'assigneeId': ?instance.assigneeId,
      'assigneeUserType': ?instance.assigneeUserType,
      'guardId': ?instance.guardId,
      'fromDate': ?instance.fromDate,
      'toDate': ?instance.toDate,
      'instructions': ?instance.instructions,
    };
