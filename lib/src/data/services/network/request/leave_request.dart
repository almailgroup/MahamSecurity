import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'leave_request.g.dart';

@JsonSerializable(includeIfNull: false)
class LeaveRequest {
  LeaveRequest({
    this.id,
    this.guardId,
    this.assigneeId,
    this.leaveDate,
    this.leaveType,
    this.companyLeaveTypeId,
    this.reason,
    this.attachments,
    this.removeAttachments,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? guardId;
  /// Leave subject user id (employee or site supervisor).
  final String? assigneeId;
  final List<LeaveDate>? leaveDate;
  final int? leaveType;
  final String? companyLeaveTypeId;
  final String? reason;
  final List<UploadFileResponse>? attachments;
  final List<dynamic>? removeAttachments;

  factory LeaveRequest.fromJson(Map<String, dynamic> json) => _$LeaveRequestFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveRequestToJson(this);

}

@JsonSerializable()
class LeaveDate {
  LeaveDate({
    required this.date,
    required this.durationType,
  });

  final String? date;
  final int? durationType;

  factory LeaveDate.fromJson(Map<String, dynamic> json) => _$LeaveDateFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveDateToJson(this);

}
