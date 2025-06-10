// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskRequest _$TaskRequestFromJson(Map<String, dynamic> json) => TaskRequest(
      taskId: json['taskId'] as String?,
      title: json['title'] as String?,
      guardId: json['guardId'] as String?,
      description: json['description'] as String?,
      startDate: json['startDate'] as String?,
      endDate: json['endDate'] as String?,
      type: (json['type'] as num?)?.toInt(),
      taskDocument: (json['taskDocument'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      removeTaskDocument: json['removeTaskDocument'] as List<dynamic>?,
    );

Map<String, dynamic> _$TaskRequestToJson(TaskRequest instance) =>
    <String, dynamic>{
      if (instance.taskId case final value?) 'taskId': value,
      if (instance.title case final value?) 'title': value,
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.description case final value?) 'description': value,
      if (instance.startDate case final value?) 'startDate': value,
      if (instance.endDate case final value?) 'endDate': value,
      if (instance.type case final value?) 'type': value,
      if (instance.taskDocument case final value?) 'taskDocument': value,
      if (instance.removeTaskDocument case final value?)
        'removeTaskDocument': value,
    };
