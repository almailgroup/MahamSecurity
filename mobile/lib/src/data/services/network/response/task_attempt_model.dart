import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'task_attempt_model.g.dart';

@JsonSerializable()
class TaskStatusHistoryModel extends Equatable {
  const TaskStatusHistoryModel({
    this.status,
    this.note,
    this.documents,
    this.changedAt,
  });

  final int? status;
  final String? note;
  final List<String>? documents;
  final DateTime? changedAt;

  factory TaskStatusHistoryModel.fromJson(Map<String, dynamic> json) => _$TaskStatusHistoryModelFromJson(json);

  Map<String, dynamic> toJson() => _$TaskStatusHistoryModelToJson(this);

  @override
  List<Object?> get props => [status, note, documents, changedAt];
}

@JsonSerializable()
class TaskAttemptModel extends Equatable {
  const TaskAttemptModel({
    this.attemptNumber,
    this.status,
    this.statusHistory,
    this.startedAt,
    this.completedAt,
    this.rescheduleReason,
    this.rescheduledAt,
  });

  final int? attemptNumber;
  final int? status;
  final List<TaskStatusHistoryModel>? statusHistory;
  final DateTime? startedAt;
  final DateTime? completedAt;
  final String? rescheduleReason;
  final DateTime? rescheduledAt;

  factory TaskAttemptModel.fromJson(Map<String, dynamic> json) => _$TaskAttemptModelFromJson(json);

  Map<String, dynamic> toJson() => _$TaskAttemptModelToJson(this);

  @override
  List<Object?> get props => [
        attemptNumber,
        status,
        statusHistory,
        startedAt,
        completedAt,
        rescheduleReason,
        rescheduledAt,
      ];
}
