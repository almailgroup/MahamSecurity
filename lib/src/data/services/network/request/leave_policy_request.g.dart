// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_policy_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeavePolicyRequest _$LeavePolicyRequestFromJson(Map<String, dynamic> json) =>
    LeavePolicyRequest(
      leaveType: (json['leaveType'] as num).toInt(),
      description: json['description'] as String?,
    );

Map<String, dynamic> _$LeavePolicyRequestToJson(LeavePolicyRequest instance) =>
    <String, dynamic>{
      'leaveType': instance.leaveType,
      if (instance.description case final value?) 'description': value,
    };
