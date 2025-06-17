import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/enum.dart';

import 'guard_response_data.dart';

part 'task_response_data.g.dart';

@JsonSerializable()
class TaskResponseData extends Equatable {
  const TaskResponseData({
    this.id,
    this.title,
    this.description,
    this.moduleType,
    this.startDate,
    this.endDate,
    this.type,
    this.guard,
    this.taskDocument,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? title;
  final String? description;
  final String? moduleType;
  final DateTime? startDate;
  final DateTime? endDate;
  final TaskType? type;
  final GuardResponseData? guard;
  final List<DocumentResponseModel>? taskDocument;

  factory TaskResponseData.fromJson(Map<String, dynamic> json) => _$TaskResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$TaskResponseDataToJson(this);

  @override
  List<Object?> get props => [id, title, description, startDate, endDate, type, guard, taskDocument, moduleType];

  TaskResponseData copyWith({
    String? id,
    String? title,
    String? description,
    String? moduleType,
    DateTime? startDate,
    DateTime? endDate,
    TaskType? type,
    GuardResponseData? guard,
    List<DocumentResponseModel>? taskDocument,
  }) {
    return TaskResponseData(
      id: id ?? this.id,
      title: title ?? this.title,
      description: description ?? this.description,
      moduleType: moduleType ?? this.moduleType,
      startDate: startDate ?? this.startDate,
      endDate: endDate ?? this.endDate,
      type: type ?? this.type,
      guard: guard ?? this.guard,
      taskDocument: taskDocument ?? this.taskDocument,
    );
  }
}
