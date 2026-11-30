import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'schedule_task_update_request.g.dart';

@JsonSerializable(includeIfNull: false)
class ScheduleTaskUpdateRequest extends Equatable {
  const ScheduleTaskUpdateRequest({
    this.taskId,
    this.type,
    this.status,
    this.note,
    this.scheduleDocument,
    this.scheduleremoveDocument,
  });

  final String? taskId;
  final int? type;
  final int? status;
  final String? note;
  final List<UploadFileResponse>? scheduleDocument;
  final List<dynamic>? scheduleremoveDocument;

  ScheduleTaskUpdateRequest copyWith({
    String? taskId,
    int? type,
    int? status,
    String? note,
    List<UploadFileResponse>? scheduleDocument,
    List<String>? scheduleremoveDocument,
  }) {
    return ScheduleTaskUpdateRequest(
      taskId: taskId ?? this.taskId,
      type: type ?? this.type,
      status: status ?? this.status,
      note: note ?? this.note,
      scheduleDocument: scheduleDocument ?? this.scheduleDocument,
      scheduleremoveDocument: scheduleremoveDocument ?? this.scheduleremoveDocument,
    );
  }

  factory ScheduleTaskUpdateRequest.fromJson(Map<String, dynamic> json) => _$ScheduleTaskUpdateRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ScheduleTaskUpdateRequestToJson(this);

  @override
  List<Object?> get props => [
    taskId, type, status, note, scheduleDocument, scheduleremoveDocument, ];
}
