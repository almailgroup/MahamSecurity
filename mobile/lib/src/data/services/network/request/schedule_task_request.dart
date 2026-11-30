import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'schedule_task_request.g.dart';

@JsonSerializable(includeIfNull: false)
class ScheduleTaskRequest extends Equatable {
  const ScheduleTaskRequest({
    required this.page,
    this.limit = AppConstants.pageSize,
    this.status,
    this.startDate,
    this.endDate,
    this.taskId,
    this.search,
    this.type,
    this.isApproved,
  });

  factory ScheduleTaskRequest.fromJson(Map<String, dynamic> json) => _$ScheduleTaskRequestFromJson(json);

  final int page;
  final int limit;
  final int? status;
  final String? startDate;
  final String? endDate;
  final String? taskId;
  final String? search;
  final int? type;
  final int? isApproved;

  @override
  List<Object?> get props => [page, limit, taskId, status, startDate, endDate, search, type, isApproved];

  Map<String, dynamic> toJson() => _$ScheduleTaskRequestToJson(this);
}
