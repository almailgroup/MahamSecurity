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
      'taskId': ?instance.taskId,
      'title': ?instance.title,
      'guardId': ?instance.guardId,
      'description': ?instance.description,
      'startDate': ?instance.startDate,
      'endDate': ?instance.endDate,
      'type': ?instance.type,
      'taskDocument': ?instance.taskDocument,
      'removeTaskDocument': ?instance.removeTaskDocument,
    };
