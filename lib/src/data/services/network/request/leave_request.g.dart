// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveRequest _$LeaveRequestFromJson(Map<String, dynamic> json) => LeaveRequest(
      id: json['_id'] as String?,
      guardId: json['guardId'] as String?,
      leaveDate: (json['leaveDate'] as List<dynamic>?)
          ?.map((e) => LeaveDate.fromJson(e as Map<String, dynamic>))
          .toList(),
      leaveType: (json['leaveType'] as num?)?.toInt(),
      reason: json['reason'] as String?,
      attachments: (json['attachments'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      removeAttachments: json['removeAttachments'] as List<dynamic>?,
    );

Map<String, dynamic> _$LeaveRequestToJson(LeaveRequest instance) =>
    <String, dynamic>{
      if (instance.id case final value?) '_id': value,
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.leaveDate case final value?) 'leaveDate': value,
      if (instance.leaveType case final value?) 'leaveType': value,
      if (instance.reason case final value?) 'reason': value,
      if (instance.attachments case final value?) 'attachments': value,
      if (instance.removeAttachments case final value?)
        'removeAttachments': value,
    };

LeaveDate _$LeaveDateFromJson(Map<String, dynamic> json) => LeaveDate(
      date:
          json['date'] == null ? null : DateTime.parse(json['date'] as String),
      durationType: (json['durationType'] as num?)?.toInt(),
    );

Map<String, dynamic> _$LeaveDateToJson(LeaveDate instance) => <String, dynamic>{
      'date': instance.date?.toIso8601String(),
      'durationType': instance.durationType,
    };
