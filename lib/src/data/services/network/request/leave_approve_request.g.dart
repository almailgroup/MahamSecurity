// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_approve_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveApproveRequest _$LeaveApproveRequestFromJson(Map<String, dynamic> json) =>
    LeaveApproveRequest(
      leaveId: json['leaveId'] as String?,
      status: (json['status'] as num?)?.toInt(),
      rejectionReason: json['rejectionReason'] as String?,
    );

Map<String, dynamic> _$LeaveApproveRequestToJson(
  LeaveApproveRequest instance,
) => <String, dynamic>{
  'leaveId': ?instance.leaveId,
  'status': ?instance.status,
  'rejectionReason': ?instance.rejectionReason,
};
