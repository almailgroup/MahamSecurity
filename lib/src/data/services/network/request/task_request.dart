import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'task_request.g.dart';

@JsonSerializable(includeIfNull: false)
class TaskRequest extends Equatable {
  const TaskRequest({
    this.taskId,
    this.title,
    this.guardId,
    this.siteId,
    this.scheduleId,
    this.description,
    this.startDate,
    this.endDate,
    this.type,
    this.userType,
    this.priority,
    this.daysOfWeek,
    this.taskDocument,
    this.removeTaskDocument,
  });

  final String? taskId;
  final String? title;
  final String? guardId;
  @JsonKey(name: 'siteSupervisorId')
  final String? siteId;
  final String? scheduleId;
  final String? description;
  final String? startDate;
  final String? endDate;
  final int? type;
  final int? userType;
  final int? priority;
  final List<int>? daysOfWeek;
  final List<UploadFileResponse>? taskDocument;
  final List<dynamic>? removeTaskDocument;

  factory TaskRequest.fromJson(Map<String, dynamic> json) => _$TaskRequestFromJson(json);

  Map<String, dynamic> toJson() => _$TaskRequestToJson(this);

  @override
  List<Object?> get props => [
    taskId,
    title,
    guardId,
    siteId,
    scheduleId,
    description,
    startDate,
    endDate,
    type,
    userType,
    priority,
    daysOfWeek,
    taskDocument,
    removeTaskDocument,
  ];
}
