// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_task_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleTaskResponse _$ScheduleTaskResponseFromJson(
  Map<String, dynamic> json,
) => ScheduleTaskResponse(
  id: json['_id'] as String?,
  note: json['note'] as String?,
  startDate: json['startDate'] == null
      ? null
      : DateTime.parse(json['startDate'] as String),
  endDate: json['endDate'] == null
      ? null
      : DateTime.parse(json['endDate'] as String),
  type: $enumDecodeNullable(_$TaskTypeEnumMap, json['type']),
  status: $enumDecodeNullable(_$TasksStatusEnumMap, json['status']),
  task: json['task'] == null
      ? null
      : TaskResponseData.fromJson(json['task'] as Map<String, dynamic>),
  guard: json['guard'] == null
      ? null
      : GuardData.fromJson(json['guard'] as Map<String, dynamic>),
  scheduledTaskDocuments: (json['scheduledTaskDocuments'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  taskDocuments: (json['taskDocuments'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ScheduleTaskResponseToJson(
  ScheduleTaskResponse instance,
) => <String, dynamic>{
  '_id': instance.id,
  'note': instance.note,
  'startDate': instance.startDate?.toIso8601String(),
  'endDate': instance.endDate?.toIso8601String(),
  'type': _$TaskTypeEnumMap[instance.type],
  'status': _$TasksStatusEnumMap[instance.status],
  'task': instance.task,
  'guard': instance.guard,
  'scheduledTaskDocuments': instance.scheduledTaskDocuments,
  'taskDocuments': instance.taskDocuments,
};

const _$TaskTypeEnumMap = {
  TaskType.all: null,
  TaskType.daily: 1,
  TaskType.weekly: 2,
};

const _$TasksStatusEnumMap = {
  TasksStatus.all: null,
  TasksStatus.pending: 1,
  TasksStatus.inProgress: 2,
  TasksStatus.completed: 3,
  TasksStatus.cancel: 4,
};
