// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_task_update_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleTaskUpdateRequest _$ScheduleTaskUpdateRequestFromJson(
  Map<String, dynamic> json,
) => ScheduleTaskUpdateRequest(
  taskId: json['taskId'] as String?,
  type: (json['type'] as num?)?.toInt(),
  status: (json['status'] as num?)?.toInt(),
  note: json['note'] as String?,
  scheduleDocument: (json['scheduleDocument'] as List<dynamic>?)
      ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
  scheduleremoveDocument: json['scheduleremoveDocument'] as List<dynamic>?,
);

Map<String, dynamic> _$ScheduleTaskUpdateRequestToJson(
  ScheduleTaskUpdateRequest instance,
) => <String, dynamic>{
  'taskId': ?instance.taskId,
  'type': ?instance.type,
  'status': ?instance.status,
  'note': ?instance.note,
  'scheduleDocument': ?instance.scheduleDocument,
  'scheduleremoveDocument': ?instance.scheduleremoveDocument,
};
