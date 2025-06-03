import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'leave_response.g.dart';

@JsonSerializable()
class LeaveResponseData {
  LeaveResponseData({
    required this.id,
    required this.userId,
    required this.leaveType,
    required this.startDate,
    required this.endDate,
    required this.totalDays,
    required this.durationType,
    required this.reason,
    required this.status,
    required this.approvedAt,
    required this.rejectionReason,
    required this.createdAt,
    required this.document,
  });

  @JsonKey(name: '_id')
  final String? id;
  final UserId? userId;
  final LeaveRequestType? leaveType;
  final DateTime? startDate;
  final DateTime? endDate;
  final int? totalDays;
  final int? durationType;
  final String? reason;
  final LeaveRequestStatus? status;
  final dynamic approvedAt;
  final dynamic rejectionReason;
  final DateTime? createdAt;
  final List<DocumentResponseModel>? document;

  factory LeaveResponseData.fromJson(Map<String, dynamic> json) => _$LeaveResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$LeaveResponseDataToJson(this);

}

@JsonSerializable()
class UserId {
  UserId({
    required this.id,
    required this.name,
    required this.email,
    required this.companyId,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? companyId;

  factory UserId.fromJson(Map<String, dynamic> json) => _$UserIdFromJson(json);

  Map<String, dynamic> toJson() => _$UserIdToJson(this);

}
