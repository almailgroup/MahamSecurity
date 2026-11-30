// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'penalty_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CreatePenaltyRequest _$CreatePenaltyRequestFromJson(
  Map<String, dynamic> json,
) => CreatePenaltyRequest(
  guardId: json['guardId'] as String,
  comments: json['comments'] as String,
  penaltyAmount: json['penaltyAmount'] as num,
  penaltyOptionId: json['penaltyOptionId'] as String,
  latitude: (json['latitude'] as num?)?.toDouble(),
  longitude: (json['longitude'] as num?)?.toDouble(),
  date: json['date'] as String?,
  siteId: json['siteId'] as String?,
  assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
  scheduledTaskId: json['scheduledTaskId'] as String?,
  attachments: (json['attachments'] as List<dynamic>?)
      ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$CreatePenaltyRequestToJson(
  CreatePenaltyRequest instance,
) => <String, dynamic>{
  'guardId': instance.guardId,
  'comments': instance.comments,
  'penaltyAmount': instance.penaltyAmount,
  'penaltyOptionId': instance.penaltyOptionId,
  'latitude': ?instance.latitude,
  'longitude': ?instance.longitude,
  'date': ?instance.date,
  'siteId': ?instance.siteId,
  'assigneeUserType': ?instance.assigneeUserType,
  'scheduledTaskId': ?instance.scheduledTaskId,
  'attachments': ?instance.attachments,
};

ReviewPenaltyRequest _$ReviewPenaltyRequestFromJson(
  Map<String, dynamic> json,
) => ReviewPenaltyRequest(
  status: (json['status'] as num).toInt(),
  companyPenaltyAmount: json['companyPenaltyAmount'] as num?,
  rejectReason: json['rejectReason'] as String?,
);

Map<String, dynamic> _$ReviewPenaltyRequestToJson(
  ReviewPenaltyRequest instance,
) => <String, dynamic>{
  'status': instance.status,
  'companyPenaltyAmount': ?instance.companyPenaltyAmount,
  'rejectReason': ?instance.rejectReason,
};

RevokePenaltyRequest _$RevokePenaltyRequestFromJson(
  Map<String, dynamic> json,
) => RevokePenaltyRequest(
  revokeReason: json['revokeReason'] as String,
  attendanceAction: json['attendanceAction'] as String?,
);

Map<String, dynamic> _$RevokePenaltyRequestToJson(
  RevokePenaltyRequest instance,
) => <String, dynamic>{
  'revokeReason': instance.revokeReason,
  'attendanceAction': ?instance.attendanceAction,
};

RevokeTaskPenaltyRequest _$RevokeTaskPenaltyRequestFromJson(
  Map<String, dynamic> json,
) => RevokeTaskPenaltyRequest(
  scheduledTaskId: json['scheduledTaskId'] as String,
  revokeReason: json['revokeReason'] as String,
);

Map<String, dynamic> _$RevokeTaskPenaltyRequestToJson(
  RevokeTaskPenaltyRequest instance,
) => <String, dynamic>{
  'scheduledTaskId': instance.scheduledTaskId,
  'revokeReason': instance.revokeReason,
};
