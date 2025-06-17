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
  });

  factory ScheduleTaskRequest.fromJson(Map<String, dynamic> json) => _$ScheduleTaskRequestFromJson(json);

  final int page;
  final int limit;
  final int? status;
  final String? startDate;
  final String? endDate;

  @override
  List<Object?> get props => [page, limit];

  Map<String, dynamic> toJson() => _$ScheduleTaskRequestToJson(this);
}
