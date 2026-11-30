import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'incomplete_task_penalty_model.g.dart';

@JsonSerializable(includeIfNull: false)
base class IncompleteTaskPenaltyModel extends BaseEntity {
  const IncompleteTaskPenaltyModel({
    required super.id,
    this.startDate,
    this.endDate,
    this.deadlineAt,
    this.status,
    this.incompletePenaltyDecision,
    this.incompletePenaltyAmount,
    this.incompletePenaltyComments,
    this.guardId,
    this.guardName,
    this.taskTitle,
    this.taskId,
  });

  final DateTime? startDate;
  final DateTime? endDate;
  final DateTime? deadlineAt;
  final int? status;
  final int? incompletePenaltyDecision;
  final num? incompletePenaltyAmount;
  final String? incompletePenaltyComments;
  final String? guardId;
  final String? guardName;
  final String? taskTitle;
  final String? taskId;

  factory IncompleteTaskPenaltyModel.fromJson(Map<String, dynamic> json) => _$IncompleteTaskPenaltyModelFromJson(json);

  Map<String, dynamic> toJson() => _$IncompleteTaskPenaltyModelToJson(this);
}

@JsonSerializable(includeIfNull: false)
class IncompleteTaskDecision {
  const IncompleteTaskDecision({
    required this.scheduledTaskId,
    required this.applyPenalty,
    this.penaltyAmount,
    this.comments,
  });

  final String scheduledTaskId;
  final bool applyPenalty;
  final num? penaltyAmount;
  final String? comments;

  factory IncompleteTaskDecision.fromJson(Map<String, dynamic> json) => _$IncompleteTaskDecisionFromJson(json);

  Map<String, dynamic> toJson() => _$IncompleteTaskDecisionToJson(this);
}

@JsonSerializable(includeIfNull: false)
class IncompleteTaskPenaltyDecisionPayload {
  const IncompleteTaskPenaltyDecisionPayload({
    required this.month,
    required this.year,
    required this.decisions,
  });

  final int month;
  final int year;
  final List<IncompleteTaskDecision> decisions;

  factory IncompleteTaskPenaltyDecisionPayload.fromJson(Map<String, dynamic> json) => _$IncompleteTaskPenaltyDecisionPayloadFromJson(json);

  Map<String, dynamic> toJson() => _$IncompleteTaskPenaltyDecisionPayloadToJson(this);
}
