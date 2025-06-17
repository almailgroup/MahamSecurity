// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_task_update_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleTaskUpdateRequest _$ScheduleTaskUpdateRequestFromJson(
        Map<String, dynamic> json) =>
    ScheduleTaskUpdateRequest(
      taskId: json['taskId'] as String?,
      type: (json['type'] as num?)?.toInt(),
      status: (json['status'] as num?)?.toInt(),
      note: json['note'] as String?,
      scheduleDocument: (json['scheduleDocument'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      scheduleremoveDocument: (json['scheduleremoveDocument'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$ScheduleTaskUpdateRequestToJson(
        ScheduleTaskUpdateRequest instance) =>
    <String, dynamic>{
      if (instance.taskId case final value?) 'taskId': value,
      if (instance.type case final value?) 'type': value,
      if (instance.status case final value?) 'status': value,
      if (instance.note case final value?) 'note': value,
      if (instance.scheduleDocument case final value?)
        'scheduleDocument': value,
      if (instance.scheduleremoveDocument case final value?)
        'scheduleremoveDocument': value,
    };
