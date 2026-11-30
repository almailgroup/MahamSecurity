import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/data/services/network/response/task_attempt_model.dart';
import 'package:security_saas/src/data/services/network/response/task_note_model.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'schedule_task_response.g.dart';

@JsonSerializable()
class ScheduleTaskResponse extends Equatable {
  const ScheduleTaskResponse({
    this.id,
    this.note,
    this.notes,
    this.attempts,
    this.startDate,
    this.endDate,
    this.createdAt,
    this.rescheduledReason,
    this.rescheduledAt,
    this.type,
    this.status,
    this.schedule,
    this.task,
    this.guard,
    this.scheduledTaskDocuments,
    this.taskDocuments,
    this.isApproved,
    this.approvedAt,
    this.incompletePenaltyDecision,
    this.incompletePenaltyAmount,
    this.incompletePenaltyComments,
    this.incompletePenaltyDecidedAt,
    this.isIncompletePenaltyLocked,
    this.isSalaryReleasedForTaskMonth,
    this.hasTaskLinkedPenalty,
    this.deadlineAt,
    this.skipReason,
    this.halfDayLeave,
    this.rescheduledFromDate,
    this.rescheduledFromSkipReason,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? note;
  final List<TaskNoteModel>? notes;
  final List<TaskAttemptModel>? attempts;
  final DateTime? startDate;
  final DateTime? endDate;
  final DateTime? createdAt;
  final String? rescheduledReason;
  final DateTime? rescheduledAt;
  final TaskType? type;
  @JsonKey(fromJson: TasksStatus.fromValue)
  final TasksStatus? status;
  final ScheduleResponseData? schedule;
  final TaskResponseData? task;
  final GuardData? guard;
  final List<DocumentResponseModel>? scheduledTaskDocuments;
  final List<DocumentResponseModel>? taskDocuments;
  final TaskApprovalStatus? isApproved;
  final DateTime? approvedAt;
  final int? incompletePenaltyDecision;
  final num? incompletePenaltyAmount;
  final String? incompletePenaltyComments;
  final DateTime? incompletePenaltyDecidedAt;
  final bool? isIncompletePenaltyLocked;
  final bool? isSalaryReleasedForTaskMonth;
  final bool? hasTaskLinkedPenalty;
  final DateTime? deadlineAt;
  final int? skipReason;
  final bool? halfDayLeave;
  final DateTime? rescheduledFromDate;
  final int? rescheduledFromSkipReason;

  factory ScheduleTaskResponse.fromJson(Map<String, dynamic> json) => _$ScheduleTaskResponseFromJson(json);

  Map<String, dynamic> toJson() => _$ScheduleTaskResponseToJson(this);

  @override
  List<Object?> get props => [
    id,
    note,
    notes,
    attempts,
    startDate,
    endDate,
    createdAt,
    rescheduledReason,
    rescheduledAt,
    type,
    status,
    schedule,
    task,
    guard,
    scheduledTaskDocuments,
    taskDocuments,
    isApproved,
    approvedAt,
    incompletePenaltyDecision,
    incompletePenaltyAmount,
    incompletePenaltyComments,
    incompletePenaltyDecidedAt,
    isIncompletePenaltyLocked,
    isSalaryReleasedForTaskMonth,
    hasTaskLinkedPenalty,
    deadlineAt,
    skipReason,
    halfDayLeave,
    rescheduledFromDate,
    rescheduledFromSkipReason,
  ];

  ScheduleTaskResponse copyWith({
    String? id,
    String? note,
    List<TaskNoteModel>? notes,
    List<TaskAttemptModel>? attempts,
    DateTime? startDate,
    DateTime? endDate,
    DateTime? createdAt,
    String? rescheduledReason,
    DateTime? rescheduledAt,
    TaskType? type,
    TasksStatus? status,
    ScheduleResponseData? schedule,
    TaskResponseData? task,
    GuardData? guard,
    List<DocumentResponseModel>? scheduledTaskDocuments,
    List<DocumentResponseModel>? taskDocuments,
    TaskApprovalStatus? isApproved,
    DateTime? approvedAt,
    int? incompletePenaltyDecision,
    num? incompletePenaltyAmount,
    String? incompletePenaltyComments,
    DateTime? incompletePenaltyDecidedAt,
    bool? isIncompletePenaltyLocked,
    bool? isSalaryReleasedForTaskMonth,
    bool? hasTaskLinkedPenalty,
    DateTime? deadlineAt,
    int? skipReason,
    bool? halfDayLeave,
    DateTime? rescheduledFromDate,
    int? rescheduledFromSkipReason,
  }) {
    return ScheduleTaskResponse(
      id: id ?? this.id,
      note: note ?? this.note,
      notes: notes ?? this.notes,
      attempts: attempts ?? this.attempts,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      createdAt: createdAt ?? this.createdAt,
      rescheduledReason: rescheduledReason ?? this.rescheduledReason,
      rescheduledAt: rescheduledAt ?? this.rescheduledAt,
      type: type ?? this.type,
      status: status ?? this.status,
      schedule: schedule ?? this.schedule,
      task: task ?? this.task,
      guard: guard ?? this.guard,
      scheduledTaskDocuments: scheduledTaskDocuments ?? this.scheduledTaskDocuments,
      taskDocuments: taskDocuments ?? this.taskDocuments,
      isApproved: isApproved ?? this.isApproved,
      approvedAt: approvedAt ?? this.approvedAt,
      incompletePenaltyDecision: incompletePenaltyDecision ?? this.incompletePenaltyDecision,
      incompletePenaltyAmount: incompletePenaltyAmount ?? this.incompletePenaltyAmount,
      incompletePenaltyComments: incompletePenaltyComments ?? this.incompletePenaltyComments,
      incompletePenaltyDecidedAt: incompletePenaltyDecidedAt ?? this.incompletePenaltyDecidedAt,
      isIncompletePenaltyLocked: isIncompletePenaltyLocked ?? this.isIncompletePenaltyLocked,
      isSalaryReleasedForTaskMonth: isSalaryReleasedForTaskMonth ?? this.isSalaryReleasedForTaskMonth,
      hasTaskLinkedPenalty: hasTaskLinkedPenalty ?? this.hasTaskLinkedPenalty,
      deadlineAt: deadlineAt ?? this.deadlineAt,
      skipReason: skipReason ?? this.skipReason,
      halfDayLeave: halfDayLeave ?? this.halfDayLeave,
      rescheduledFromDate: rescheduledFromDate ?? this.rescheduledFromDate,
      rescheduledFromSkipReason: rescheduledFromSkipReason ?? this.rescheduledFromSkipReason,
    );
  }
}
