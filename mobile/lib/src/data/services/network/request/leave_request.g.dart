// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveRequest _$LeaveRequestFromJson(Map<String, dynamic> json) => LeaveRequest(
  id: json['_id'] as String?,
  guardId: json['guardId'] as String?,
  assigneeId: json['assigneeId'] as String?,
  leaveDate: (json['leaveDate'] as List<dynamic>?)
      ?.map((e) => LeaveDate.fromJson(e as Map<String, dynamic>))
      .toList(),
  leaveType: (json['leaveType'] as num?)?.toInt(),
  companyLeaveTypeId: json['companyLeaveTypeId'] as String?,
  reason: json['reason'] as String?,
  attachments: (json['attachments'] as List<dynamic>?)
      ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
  removeAttachments: json['removeAttachments'] as List<dynamic>?,
);

Map<String, dynamic> _$LeaveRequestToJson(LeaveRequest instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'guardId': ?instance.guardId,
      'assigneeId': ?instance.assigneeId,
      'leaveDate': ?instance.leaveDate,
      'leaveType': ?instance.leaveType,
      'companyLeaveTypeId': ?instance.companyLeaveTypeId,
      'reason': ?instance.reason,
      'attachments': ?instance.attachments,
      'removeAttachments': ?instance.removeAttachments,
    };

LeaveDate _$LeaveDateFromJson(Map<String, dynamic> json) => LeaveDate(
  date: json['date'] as String?,
  durationType: (json['durationType'] as num?)?.toInt(),
);

Map<String, dynamic> _$LeaveDateToJson(LeaveDate instance) => <String, dynamic>{
  'date': instance.date,
  'durationType': instance.durationType,
};
