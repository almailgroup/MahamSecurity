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
    );

Map<String, dynamic> _$ScheduleTaskRequestToJson(
        ScheduleTaskRequest instance) =>
    <String, dynamic>{
      'page': instance.page,
      'limit': instance.limit,
      if (instance.status case final value?) 'status': value,
      if (instance.startDate case final value?) 'startDate': value,
      if (instance.endDate case final value?) 'endDate': value,
    };
