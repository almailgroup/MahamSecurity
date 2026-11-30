import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'scheduling.g.dart';

@JsonSerializable(includeIfNull: false)
class SchedulingRequest extends Equatable {
  const SchedulingRequest({
    this.schedulingId,
    this.siteId,
    this.shiftId,
    this.assigneeId,
    this.assigneeUserType,
    this.guardId,
    this.fromDate,
    this.toDate,
    this.instructions,
  });

  final String? schedulingId;
  final String? siteId;
  final String? shiftId;
  final String? assigneeId;
  final int? assigneeUserType;
  final String? guardId;
  final String? fromDate;
  final String? toDate;
  final List<String>? instructions;

  @override
  List<Object?> get props => [schedulingId, siteId, shiftId, assigneeId, assigneeUserType, guardId, fromDate, toDate, instructions];

  factory SchedulingRequest.fromJson(Map<String, dynamic> json) => _$SchedulingRequestFromJson(json);

  Map<String, dynamic> toJson() => _$SchedulingRequestToJson(this);
}
