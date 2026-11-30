// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_penalty_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskPenaltyTaskRef _$TaskPenaltyTaskRefFromJson(Map<String, dynamic> json) =>
    TaskPenaltyTaskRef(
      id: json['_id'] as String?,
      title: json['title'] as String?,
    );

Map<String, dynamic> _$TaskPenaltyTaskRefToJson(TaskPenaltyTaskRef instance) =>
    <String, dynamic>{'_id': ?instance.id, 'title': ?instance.title};

TaskPenaltyModel _$TaskPenaltyModelFromJson(Map<String, dynamic> json) =>
    TaskPenaltyModel(
      id: json['_id'] as String,
      startDate: json['startDate'] == null
          ? null
          : DateTime.parse(json['startDate'] as String),
      endDate: json['endDate'] == null
          ? null
          : DateTime.parse(json['endDate'] as String),
      status: (json['status'] as num?)?.toInt(),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      incompletePenaltyAmount: json['incompletePenaltyAmount'] as num?,
      incompletePenaltyComments: json['incompletePenaltyComments'] as String?,
      incompletePenaltyDecidedAt: json['incompletePenaltyDecidedAt'] == null
          ? null
          : DateTime.parse(json['incompletePenaltyDecidedAt'] as String),
      incompletePenaltyDecision: (json['incompletePenaltyDecision'] as num?)
          ?.toInt(),
      guard: json['guard'] == null
          ? null
          : PenaltyGuardRef.fromJson(json['guard'] as Map<String, dynamic>),
      task: json['task'] == null
          ? null
          : TaskPenaltyTaskRef.fromJson(json['task'] as Map<String, dynamic>),
      decidedBy: json['decidedBy'] == null
          ? null
          : PenaltyUserRef.fromJson(json['decidedBy'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$TaskPenaltyModelToJson(TaskPenaltyModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'startDate': ?instance.startDate?.toIso8601String(),
      'endDate': ?instance.endDate?.toIso8601String(),
      'status': ?instance.status,
      'createdAt': ?instance.createdAt?.toIso8601String(),
      'incompletePenaltyAmount': ?instance.incompletePenaltyAmount,
      'incompletePenaltyComments': ?instance.incompletePenaltyComments,
      'incompletePenaltyDecidedAt': ?instance.incompletePenaltyDecidedAt
          ?.toIso8601String(),
      'incompletePenaltyDecision': ?instance.incompletePenaltyDecision,
      'guard': ?instance.guard,
      'task': ?instance.task,
      'decidedBy': ?instance.decidedBy,
    };
