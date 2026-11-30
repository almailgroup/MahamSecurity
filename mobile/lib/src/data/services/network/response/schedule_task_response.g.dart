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
  notes: (json['notes'] as List<dynamic>?)
      ?.map((e) => TaskNoteModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  attempts: (json['attempts'] as List<dynamic>?)
      ?.map((e) => TaskAttemptModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  startDate: json['startDate'] == null
      ? null
      : DateTime.parse(json['startDate'] as String),
  endDate: json['endDate'] == null
      ? null
      : DateTime.parse(json['endDate'] as String),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  rescheduledReason: json['rescheduledReason'] as String?,
  rescheduledAt: json['rescheduledAt'] == null
      ? null
      : DateTime.parse(json['rescheduledAt'] as String),
  type: $enumDecodeNullable(_$TaskTypeEnumMap, json['type']),
  status: TasksStatus.fromValue(json['status']),
  schedule: json['schedule'] == null
      ? null
      : ScheduleResponseData.fromJson(json['schedule'] as Map<String, dynamic>),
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
  isApproved: $enumDecodeNullable(
    _$TaskApprovalStatusEnumMap,
    json['isApproved'],
  ),
  approvedAt: json['approvedAt'] == null
      ? null
      : DateTime.parse(json['approvedAt'] as String),
  incompletePenaltyDecision: (json['incompletePenaltyDecision'] as num?)
      ?.toInt(),
  incompletePenaltyAmount: json['incompletePenaltyAmount'] as num?,
  incompletePenaltyComments: json['incompletePenaltyComments'] as String?,
  incompletePenaltyDecidedAt: json['incompletePenaltyDecidedAt'] == null
      ? null
      : DateTime.parse(json['incompletePenaltyDecidedAt'] as String),
  isIncompletePenaltyLocked: json['isIncompletePenaltyLocked'] as bool?,
  isSalaryReleasedForTaskMonth: json['isSalaryReleasedForTaskMonth'] as bool?,
  hasTaskLinkedPenalty: json['hasTaskLinkedPenalty'] as bool?,
  deadlineAt: json['deadlineAt'] == null
      ? null
      : DateTime.parse(json['deadlineAt'] as String),
  skipReason: (json['skipReason'] as num?)?.toInt(),
  halfDayLeave: json['halfDayLeave'] as bool?,
  rescheduledFromDate: json['rescheduledFromDate'] == null
      ? null
      : DateTime.parse(json['rescheduledFromDate'] as String),
  rescheduledFromSkipReason: (json['rescheduledFromSkipReason'] as num?)
      ?.toInt(),
);

Map<String, dynamic> _$ScheduleTaskResponseToJson(
  ScheduleTaskResponse instance,
) => <String, dynamic>{
  '_id': instance.id,
  'note': instance.note,
  'notes': instance.notes,
  'attempts': instance.attempts,
  'startDate': instance.startDate?.toIso8601String(),
  'endDate': instance.endDate?.toIso8601String(),
  'createdAt': instance.createdAt?.toIso8601String(),
  'rescheduledReason': instance.rescheduledReason,
  'rescheduledAt': instance.rescheduledAt?.toIso8601String(),
  'type': _$TaskTypeEnumMap[instance.type],
  'status': _$TasksStatusEnumMap[instance.status],
  'schedule': instance.schedule,
  'task': instance.task,
  'guard': instance.guard,
  'scheduledTaskDocuments': instance.scheduledTaskDocuments,
  'taskDocuments': instance.taskDocuments,
  'isApproved': _$TaskApprovalStatusEnumMap[instance.isApproved],
  'approvedAt': instance.approvedAt?.toIso8601String(),
  'incompletePenaltyDecision': instance.incompletePenaltyDecision,
  'incompletePenaltyAmount': instance.incompletePenaltyAmount,
  'incompletePenaltyComments': instance.incompletePenaltyComments,
  'incompletePenaltyDecidedAt': instance.incompletePenaltyDecidedAt
      ?.toIso8601String(),
  'isIncompletePenaltyLocked': instance.isIncompletePenaltyLocked,
  'isSalaryReleasedForTaskMonth': instance.isSalaryReleasedForTaskMonth,
  'hasTaskLinkedPenalty': instance.hasTaskLinkedPenalty,
  'deadlineAt': instance.deadlineAt?.toIso8601String(),
  'skipReason': instance.skipReason,
  'halfDayLeave': instance.halfDayLeave,
  'rescheduledFromDate': instance.rescheduledFromDate?.toIso8601String(),
  'rescheduledFromSkipReason': instance.rescheduledFromSkipReason,
};

const _$TaskTypeEnumMap = {
  TaskType.all: null,
  TaskType.daily: 1,
  TaskType.weekly: 2,
  TaskType.oneTime: 3,
};

const _$TaskApprovalStatusEnumMap = {
  TaskApprovalStatus.pending: 0,
  TaskApprovalStatus.approved: 1,
  TaskApprovalStatus.rejected: 2,
};

const _$TasksStatusEnumMap = {
  TasksStatus.all: null,
  TasksStatus.pending: 1,
  TasksStatus.inProgress: 2,
  TasksStatus.completed: 3,
  TasksStatus.cancel: 4,
  TasksStatus.rescheduled: 5,
};
