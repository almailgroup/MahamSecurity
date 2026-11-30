// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_approval_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ApproveAttendanceApprovalRequest _$ApproveAttendanceApprovalRequestFromJson(
  Map<String, dynamic> json,
) => ApproveAttendanceApprovalRequest(
  approvalRequestId: json['approvalRequestId'] as String,
);

Map<String, dynamic> _$ApproveAttendanceApprovalRequestToJson(
  ApproveAttendanceApprovalRequest instance,
) => <String, dynamic>{'approvalRequestId': instance.approvalRequestId};

RejectAttendanceApprovalRequest _$RejectAttendanceApprovalRequestFromJson(
  Map<String, dynamic> json,
) => RejectAttendanceApprovalRequest(
  approvalRequestId: json['approvalRequestId'] as String,
  rejectionReason: json['rejectionReason'] as String,
  rejectionActionType: (json['rejectionActionType'] as num).toInt(),
  penaltyAmount: json['penaltyAmount'] as num?,
  penaltyOptionId: json['penaltyOptionId'] as String?,
);

Map<String, dynamic> _$RejectAttendanceApprovalRequestToJson(
  RejectAttendanceApprovalRequest instance,
) => <String, dynamic>{
  'approvalRequestId': instance.approvalRequestId,
  'rejectionReason': instance.rejectionReason,
  'rejectionActionType': instance.rejectionActionType,
  'penaltyAmount': ?instance.penaltyAmount,
  'penaltyOptionId': ?instance.penaltyOptionId,
};

ApproveManualEntryRequest _$ApproveManualEntryRequestFromJson(
  Map<String, dynamic> json,
) => ApproveManualEntryRequest(
  requestId: json['requestId'] as String,
  appliedActionType: (json['appliedActionType'] as num?)?.toInt(),
  appliedCheckInTime: json['appliedCheckInTime'] as String?,
  appliedCheckOutTime: json['appliedCheckOutTime'] as String?,
  appliedPenaltyAmount: json['appliedPenaltyAmount'] as num?,
);

Map<String, dynamic> _$ApproveManualEntryRequestToJson(
  ApproveManualEntryRequest instance,
) => <String, dynamic>{
  'requestId': instance.requestId,
  'appliedActionType': ?instance.appliedActionType,
  'appliedCheckInTime': ?instance.appliedCheckInTime,
  'appliedCheckOutTime': ?instance.appliedCheckOutTime,
  'appliedPenaltyAmount': ?instance.appliedPenaltyAmount,
};

RejectManualEntryRequest _$RejectManualEntryRequestFromJson(
  Map<String, dynamic> json,
) => RejectManualEntryRequest(
  requestId: json['requestId'] as String,
  rejectionReason: json['rejectionReason'] as String,
);

Map<String, dynamic> _$RejectManualEntryRequestToJson(
  RejectManualEntryRequest instance,
) => <String, dynamic>{
  'requestId': instance.requestId,
  'rejectionReason': instance.rejectionReason,
};

CancelManualEntryRequest _$CancelManualEntryRequestFromJson(
  Map<String, dynamic> json,
) => CancelManualEntryRequest(requestId: json['requestId'] as String);

Map<String, dynamic> _$CancelManualEntryRequestToJson(
  CancelManualEntryRequest instance,
) => <String, dynamic>{'requestId': instance.requestId};

RevokeAttendancePenaltyRequest _$RevokeAttendancePenaltyRequestFromJson(
  Map<String, dynamic> json,
) => RevokeAttendancePenaltyRequest(
  approvalRequestId: json['approvalRequestId'] as String,
  revokeReason: json['revokeReason'] as String,
  attendanceAction: json['attendanceAction'] as String?,
);

Map<String, dynamic> _$RevokeAttendancePenaltyRequestToJson(
  RevokeAttendancePenaltyRequest instance,
) => <String, dynamic>{
  'approvalRequestId': instance.approvalRequestId,
  'revokeReason': instance.revokeReason,
  'attendanceAction': ?instance.attendanceAction,
};

RevokeManualEntryPenaltyRequest _$RevokeManualEntryPenaltyRequestFromJson(
  Map<String, dynamic> json,
) => RevokeManualEntryPenaltyRequest(
  requestId: json['requestId'] as String,
  revokeReason: json['revokeReason'] as String,
  attendanceAction: json['attendanceAction'] as String?,
);

Map<String, dynamic> _$RevokeManualEntryPenaltyRequestToJson(
  RevokeManualEntryPenaltyRequest instance,
) => <String, dynamic>{
  'requestId': instance.requestId,
  'revokeReason': instance.revokeReason,
  'attendanceAction': ?instance.attendanceAction,
};
