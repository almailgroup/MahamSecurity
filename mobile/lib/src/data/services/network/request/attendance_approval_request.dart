import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'attendance_approval_request.g.dart';

@JsonSerializable(includeIfNull: false)
class ApproveAttendanceApprovalRequest extends Equatable {
  const ApproveAttendanceApprovalRequest({required this.approvalRequestId});

  final String approvalRequestId;

  factory ApproveAttendanceApprovalRequest.fromJson(Map<String, dynamic> json) =>
      _$ApproveAttendanceApprovalRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ApproveAttendanceApprovalRequestToJson(this);

  @override
  List<Object?> get props => [approvalRequestId];
}

@JsonSerializable(includeIfNull: false)
class RejectAttendanceApprovalRequest extends Equatable {
  const RejectAttendanceApprovalRequest({
    required this.approvalRequestId,
    required this.rejectionReason,
    required this.rejectionActionType,
    this.penaltyAmount,
    this.penaltyOptionId,
  });

  final String approvalRequestId;
  final String rejectionReason;

  /// 1 = Full day absent, 2 = Half day leave, 3 = Penalty deduction
  final int rejectionActionType;
  final num? penaltyAmount;
  final String? penaltyOptionId;

  factory RejectAttendanceApprovalRequest.fromJson(Map<String, dynamic> json) =>
      _$RejectAttendanceApprovalRequestFromJson(json);

  Map<String, dynamic> toJson() => _$RejectAttendanceApprovalRequestToJson(this);

  @override
  List<Object?> get props => [
        approvalRequestId,
        rejectionReason,
        rejectionActionType,
        penaltyAmount,
        penaltyOptionId,
      ];
}

@JsonSerializable(includeIfNull: false)
class ApproveManualEntryRequest extends Equatable {
  const ApproveManualEntryRequest({
    required this.requestId,
    this.appliedActionType,
    this.appliedCheckInTime,
    this.appliedCheckOutTime,
    this.appliedPenaltyAmount,
  });

  final String requestId;
  final int? appliedActionType;
  final String? appliedCheckInTime;
  final String? appliedCheckOutTime;
  final num? appliedPenaltyAmount;

  factory ApproveManualEntryRequest.fromJson(Map<String, dynamic> json) =>
      _$ApproveManualEntryRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ApproveManualEntryRequestToJson(this);

  @override
  List<Object?> get props => [
        requestId,
        appliedActionType,
        appliedCheckInTime,
        appliedCheckOutTime,
        appliedPenaltyAmount,
      ];
}

@JsonSerializable(includeIfNull: false)
class RejectManualEntryRequest extends Equatable {
  const RejectManualEntryRequest({
    required this.requestId,
    required this.rejectionReason,
  });

  final String requestId;
  final String rejectionReason;

  factory RejectManualEntryRequest.fromJson(Map<String, dynamic> json) =>
      _$RejectManualEntryRequestFromJson(json);

  Map<String, dynamic> toJson() => _$RejectManualEntryRequestToJson(this);

  @override
  List<Object?> get props => [requestId, rejectionReason];
}

@JsonSerializable(includeIfNull: false)
class CancelManualEntryRequest extends Equatable {
  const CancelManualEntryRequest({required this.requestId});

  final String requestId;

  factory CancelManualEntryRequest.fromJson(Map<String, dynamic> json) =>
      _$CancelManualEntryRequestFromJson(json);

  Map<String, dynamic> toJson() => _$CancelManualEntryRequestToJson(this);

  @override
  List<Object?> get props => [requestId];
}

@JsonSerializable(includeIfNull: false)
class RevokeAttendancePenaltyRequest extends Equatable {
  const RevokeAttendancePenaltyRequest({
    required this.approvalRequestId,
    required this.revokeReason,
    this.attendanceAction,
  });

  final String approvalRequestId;
  final String revokeReason;

  /// `approve` or `keep_previous`.
  final String? attendanceAction;

  factory RevokeAttendancePenaltyRequest.fromJson(Map<String, dynamic> json) =>
      _$RevokeAttendancePenaltyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$RevokeAttendancePenaltyRequestToJson(this);

  @override
  List<Object?> get props => [approvalRequestId, revokeReason, attendanceAction];
}

@JsonSerializable(includeIfNull: false)
class RevokeManualEntryPenaltyRequest extends Equatable {
  const RevokeManualEntryPenaltyRequest({
    required this.requestId,
    required this.revokeReason,
    this.attendanceAction,
  });

  final String requestId;
  final String revokeReason;

  /// `approve` or `keep_previous`.
  final String? attendanceAction;

  factory RevokeManualEntryPenaltyRequest.fromJson(Map<String, dynamic> json) =>
      _$RevokeManualEntryPenaltyRequestFromJson(json);

  Map<String, dynamic> toJson() => _$RevokeManualEntryPenaltyRequestToJson(this);

  @override
  List<Object?> get props => [requestId, revokeReason, attendanceAction];
}
