// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskResponseData _$TaskResponseDataFromJson(Map<String, dynamic> json) =>
    TaskResponseData(
      id: json['_id'] as String?,
      title: json['title'] as String?,
      description: json['description'] as String?,
      moduleType: json['moduleType'] as String?,
      startDate: json['startDate'] == null
          ? null
          : DateTime.parse(json['startDate'] as String),
      endDate: json['endDate'] == null
          ? null
          : DateTime.parse(json['endDate'] as String),
      type: $enumDecodeNullable(_$TaskTypeEnumMap, json['type']),
      guard: json['guard'] == null
          ? null
          : GuardResponseData.fromJson(json['guard'] as Map<String, dynamic>),
      taskDocument: (json['taskDocument'] as List<dynamic>?)
          ?.map(
            (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
    );

Map<String, dynamic> _$TaskResponseDataToJson(TaskResponseData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'title': instance.title,
      'description': instance.description,
      'moduleType': instance.moduleType,
      'startDate': instance.startDate?.toIso8601String(),
      'endDate': instance.endDate?.toIso8601String(),
      'type': _$TaskTypeEnumMap[instance.type],
      'guard': instance.guard,
      'taskDocument': instance.taskDocument,
    };

const _$TaskTypeEnumMap = {
  TaskType.all: null,
  TaskType.daily: 1,
  TaskType.weekly: 2,
};
