import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';
import 'package:security_saas/src/data/services/network/response/task_response_data.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'schedule_task_response.g.dart';

@JsonSerializable()
class ScheduleTaskResponse extends Equatable {
  const ScheduleTaskResponse({
    this.id,
    this.note,
    this.startDate,
    this.endDate,
    this.type,
    this.status,
    this.task,
    this.guard,
    this.scheduledTaskDocuments,
    this.taskDocuments,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? note;
  final DateTime? startDate;
  final DateTime? endDate;
  final TaskType? type;
  final TasksStatus? status;
  final TaskResponseData? task;
  final GuardData? guard;
  final List<DocumentResponseModel>? scheduledTaskDocuments;
  final List<DocumentResponseModel>? taskDocuments;

  factory ScheduleTaskResponse.fromJson(Map<String, dynamic> json) => _$ScheduleTaskResponseFromJson(json);

  Map<String, dynamic> toJson() => _$ScheduleTaskResponseToJson(this);

  @override
  List<Object?> get props => [id, startDate, endDate, type, status, task, guard, scheduledTaskDocuments, taskDocuments];

  ScheduleTaskResponse copyWith({
    String? id,
    String? note,
    DateTime? startDate,
    DateTime? endDate,
    TaskType? type,
    TasksStatus? status,
    TaskResponseData? task,
    GuardData? guard,
    List<DocumentResponseModel>? scheduledTaskDocuments,
    List<DocumentResponseModel>? taskDocuments,
  }) {
    return ScheduleTaskResponse(
      id: id ?? this.id,
      note: note ?? this.note,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      type: type ?? this.type,
      status: status ?? this.status,
      task: task ?? this.task,
      guard: guard ?? this.guard,
      scheduledTaskDocuments: scheduledTaskDocuments ?? this.scheduledTaskDocuments,
      taskDocuments: taskDocuments ?? this.taskDocuments,
    );
  }
}
