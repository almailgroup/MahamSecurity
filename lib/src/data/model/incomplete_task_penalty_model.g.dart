// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'incomplete_task_penalty_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IncompleteTaskPenaltyModel _$IncompleteTaskPenaltyModelFromJson(
  Map<String, dynamic> json,
) => IncompleteTaskPenaltyModel(
  id: json['_id'] as String,
  startDate: json['startDate'] == null
      ? null
      : DateTime.parse(json['startDate'] as String),
  endDate: json['endDate'] == null
      ? null
      : DateTime.parse(json['endDate'] as String),
  deadlineAt: json['deadlineAt'] == null
      ? null
      : DateTime.parse(json['deadlineAt'] as String),
  status: (json['status'] as num?)?.toInt(),
  incompletePenaltyDecision: (json['incompletePenaltyDecision'] as num?)
      ?.toInt(),
  incompletePenaltyAmount: json['incompletePenaltyAmount'] as num?,
  incompletePenaltyComments: json['incompletePenaltyComments'] as String?,
  guardId: json['guardId'] as String?,
  guardName: json['guardName'] as String?,
  taskTitle: json['taskTitle'] as String?,
  taskId: json['taskId'] as String?,
);

Map<String, dynamic> _$IncompleteTaskPenaltyModelToJson(
  IncompleteTaskPenaltyModel instance,
) => <String, dynamic>{
  '_id': instance.id,
  'startDate': ?instance.startDate?.toIso8601String(),
  'endDate': ?instance.endDate?.toIso8601String(),
  'deadlineAt': ?instance.deadlineAt?.toIso8601String(),
  'status': ?instance.status,
  'incompletePenaltyDecision': ?instance.incompletePenaltyDecision,
  'incompletePenaltyAmount': ?instance.incompletePenaltyAmount,
  'incompletePenaltyComments': ?instance.incompletePenaltyComments,
  'guardId': ?instance.guardId,
  'guardName': ?instance.guardName,
  'taskTitle': ?instance.taskTitle,
  'taskId': ?instance.taskId,
};

IncompleteTaskDecision _$IncompleteTaskDecisionFromJson(
  Map<String, dynamic> json,
) => IncompleteTaskDecision(
  scheduledTaskId: json['scheduledTaskId'] as String,
  applyPenalty: json['applyPenalty'] as bool,
  penaltyAmount: json['penaltyAmount'] as num?,
  comments: json['comments'] as String?,
);

Map<String, dynamic> _$IncompleteTaskDecisionToJson(
  IncompleteTaskDecision instance,
) => <String, dynamic>{
  'scheduledTaskId': instance.scheduledTaskId,
  'applyPenalty': instance.applyPenalty,
  'penaltyAmount': ?instance.penaltyAmount,
  'comments': ?instance.comments,
};

IncompleteTaskPenaltyDecisionPayload
_$IncompleteTaskPenaltyDecisionPayloadFromJson(Map<String, dynamic> json) =>
    IncompleteTaskPenaltyDecisionPayload(
      month: (json['month'] as num).toInt(),
      year: (json['year'] as num).toInt(),
      decisions: (json['decisions'] as List<dynamic>)
          .map(
            (e) => IncompleteTaskDecision.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
    );

Map<String, dynamic> _$IncompleteTaskPenaltyDecisionPayloadToJson(
  IncompleteTaskPenaltyDecisionPayload instance,
) => <String, dynamic>{
  'month': instance.month,
  'year': instance.year,
  'decisions': instance.decisions,
};
