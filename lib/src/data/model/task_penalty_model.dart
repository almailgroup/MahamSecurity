import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/model/penalty_model.dart';

part 'task_penalty_model.g.dart';

@JsonSerializable(includeIfNull: false)
class TaskPenaltyTaskRef {
  const TaskPenaltyTaskRef({this.id, this.title});

  @JsonKey(name: '_id')
  final String? id;
  final String? title;

  factory TaskPenaltyTaskRef.fromJson(Map<String, dynamic> json) => _$TaskPenaltyTaskRefFromJson(json);

  Map<String, dynamic> toJson() => _$TaskPenaltyTaskRefToJson(this);
}

@JsonSerializable(includeIfNull: false)
base class TaskPenaltyModel extends BaseEntity {
  const TaskPenaltyModel({
    required super.id,
    this.startDate,
    this.endDate,
    this.status,
    this.createdAt,
    this.incompletePenaltyAmount,
    this.incompletePenaltyComments,
    this.incompletePenaltyDecidedAt,
    this.incompletePenaltyDecision,
    this.guard,
    this.task,
    this.decidedBy,
  });

  final DateTime? startDate;
  final DateTime? endDate;
  final int? status;
  final DateTime? createdAt;
  final num? incompletePenaltyAmount;
  final String? incompletePenaltyComments;
  final DateTime? incompletePenaltyDecidedAt;
  final int? incompletePenaltyDecision;
  final PenaltyGuardRef? guard;
  final TaskPenaltyTaskRef? task;
  final PenaltyUserRef? decidedBy;

  String get displayGuardName => guard?.name ?? '—';
  String get displayTaskTitle => task?.title ?? '—';
  String get displayDecidedBy => decidedBy?.name ?? '—';

  bool get isPenaltyApplied => incompletePenaltyDecision == 1;
  bool get isPenaltySkipped => incompletePenaltyDecision == 2;
  bool get isPenaltyRevoked => incompletePenaltyDecision == 3;

  @override
  List<Object?> get props => [
        id,
        incompletePenaltyDecision,
        incompletePenaltyComments,
        incompletePenaltyAmount,
        incompletePenaltyDecidedAt,
      ];

  TaskPenaltyModel copyWith({
    int? incompletePenaltyDecision,
    String? incompletePenaltyComments,
    DateTime? incompletePenaltyDecidedAt,
  }) {
    return TaskPenaltyModel(
      id: id,
      startDate: startDate,
      endDate: endDate,
      status: status,
      createdAt: createdAt,
      incompletePenaltyAmount: incompletePenaltyAmount,
      incompletePenaltyComments: incompletePenaltyComments ?? this.incompletePenaltyComments,
      incompletePenaltyDecidedAt: incompletePenaltyDecidedAt ?? this.incompletePenaltyDecidedAt,
      incompletePenaltyDecision: incompletePenaltyDecision ?? this.incompletePenaltyDecision,
      guard: guard,
      task: task,
      decidedBy: decidedBy,
    );
  }

  factory TaskPenaltyModel.fromJson(Map<String, dynamic> json) =>
      _$TaskPenaltyModelFromJson(json);

  Map<String, dynamic> toJson() => _$TaskPenaltyModelToJson(this);
}
