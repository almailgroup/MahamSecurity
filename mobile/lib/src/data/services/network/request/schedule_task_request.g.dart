// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'schedule_task_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ScheduleTaskRequest _$ScheduleTaskRequestFromJson(Map<String, dynamic> json) =>
    ScheduleTaskRequest(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      status: (json['status'] as num?)?.toInt(),
      startDate: json['startDate'] as String?,
      endDate: json['endDate'] as String?,
      taskId: json['taskId'] as String?,
      search: json['search'] as String?,
      type: (json['type'] as num?)?.toInt(),
      isApproved: (json['isApproved'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ScheduleTaskRequestToJson(
  ScheduleTaskRequest instance,
) => <String, dynamic>{
  'page': instance.page,
  'limit': instance.limit,
  'status': ?instance.status,
  'startDate': ?instance.startDate,
  'endDate': ?instance.endDate,
  'taskId': ?instance.taskId,
  'search': ?instance.search,
  'type': ?instance.type,
  'isApproved': ?instance.isApproved,
};
