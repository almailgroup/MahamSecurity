import 'package:json_annotation/json_annotation.dart';

part 'leave_approve_request.g.dart';

@JsonSerializable(includeIfNull: false)
class LeaveApproveRequest {
  LeaveApproveRequest({
    required this.leaveId,
    this.status,
    this.rejectionReason,
  });

  final String? leaveId;
  final int? status;
  final String? rejectionReason;

  factory LeaveApproveRequest.fromJson(Map<String, dynamic> json) => _$LeaveApproveRequestFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveApproveRequestToJson(this);

}

class BulkLeaveStatusItem {
  const BulkLeaveStatusItem({required this.leaveId, required this.status, this.rejectionReason});

  final String leaveId;
  final int status;
  final String? rejectionReason;

  Map<String, dynamic> toJson() => {
    'leaveId': leaveId,
    'status': status,
    if (rejectionReason != null && rejectionReason!.trim().isNotEmpty) 'rejectionReason': rejectionReason!.trim(),
  };
}
