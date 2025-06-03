import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';

part 'leave_request.g.dart';

@JsonSerializable(includeIfNull: false)
class LeaveRequest {
  LeaveRequest({
    this.id,
    this.guardId,
    this.leaveDate,
    this.leaveType,
    this.reason,
    this.attachments,
    this.removeAttachments,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? guardId;
  final List<LeaveDate>? leaveDate;
  final int? leaveType;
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

  final DateTime? date;
  final int? durationType;

  factory LeaveDate.fromJson(Map<String, dynamic> json) => _$LeaveDateFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveDateToJson(this);

}
