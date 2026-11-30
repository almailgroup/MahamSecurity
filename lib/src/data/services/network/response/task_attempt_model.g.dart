// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_attempt_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskStatusHistoryModel _$TaskStatusHistoryModelFromJson(
  Map<String, dynamic> json,
) => TaskStatusHistoryModel(
  status: (json['status'] as num?)?.toInt(),
  note: json['note'] as String?,
  documents: (json['documents'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  changedAt: json['changedAt'] == null
      ? null
      : DateTime.parse(json['changedAt'] as String),
);

Map<String, dynamic> _$TaskStatusHistoryModelToJson(
  TaskStatusHistoryModel instance,
) => <String, dynamic>{
  'status': instance.status,
  'note': instance.note,
  'documents': instance.documents,
  'changedAt': instance.changedAt?.toIso8601String(),
};

TaskAttemptModel _$TaskAttemptModelFromJson(Map<String, dynamic> json) =>
    TaskAttemptModel(
      attemptNumber: (json['attemptNumber'] as num?)?.toInt(),
      status: (json['status'] as num?)?.toInt(),
      statusHistory: (json['statusHistory'] as List<dynamic>?)
          ?.map(
            (e) => TaskStatusHistoryModel.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
      startedAt: json['startedAt'] == null
          ? null
          : DateTime.parse(json['startedAt'] as String),
      completedAt: json['completedAt'] == null
          ? null
          : DateTime.parse(json['completedAt'] as String),
      rescheduleReason: json['rescheduleReason'] as String?,
      rescheduledAt: json['rescheduledAt'] == null
          ? null
          : DateTime.parse(json['rescheduledAt'] as String),
    );

Map<String, dynamic> _$TaskAttemptModelToJson(TaskAttemptModel instance) =>
    <String, dynamic>{
      'attemptNumber': instance.attemptNumber,
      'status': instance.status,
      'statusHistory': instance.statusHistory,
      'startedAt': instance.startedAt?.toIso8601String(),
      'completedAt': instance.completedAt?.toIso8601String(),
      'rescheduleReason': instance.rescheduleReason,
      'rescheduledAt': instance.rescheduledAt?.toIso8601String(),
    };
