// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'missed_selfie_action_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MissedSelfieActionModel _$MissedSelfieActionModelFromJson(
  Map<String, dynamic> json,
) => MissedSelfieActionModel(
  id: json['_id'] as String?,
  sentAt: json['sentAt'] as String?,
  deadlineAt: json['deadlineAt'] as String?,
  warningAt: json['warningAt'] as String?,
  graceDeadlineAt: json['graceDeadlineAt'] as String?,
  guardReason: json['guardReason'] as String?,
  selfieImageUrl: json['selfieImageUrl'] as String?,
  reviewNotes: json['reviewNotes'] as String?,
  siteReviewNotes: json['siteReviewNotes'] as String?,
  reviewedAt: json['reviewedAt'] as String?,
  source: (json['source'] as num?)?.toInt(),
  penalty: json['penalty'] == null
      ? null
      : MissedSelfiePenaltyData.fromJson(
          json['penalty'] as Map<String, dynamic>,
        ),
  requestedBy: selfieReminderIdFromJson(json['requestedBy']),
  siteReviewedBy: selfieReminderIdFromJson(json['siteReviewedBy']),
  companyReviewedBy: selfieReminderIdFromJson(json['companyReviewedBy']),
  reviewDecision: (json['reviewDecision'] as num?)?.toInt(),
  reviewAction: (json['reviewAction'] as num?)?.toInt(),
  siteReviewDecision: (json['siteReviewDecision'] as num?)?.toInt(),
  siteReviewAction: (json['siteReviewAction'] as num?)?.toInt(),
  siteStatus: (json['siteStatus'] as num?)?.toInt(),
  companyStatus: (json['companyStatus'] as num?)?.toInt(),
  requestedByUserType: (json['requestedByUserType'] as num?)?.toInt(),
  actionStatus: (json['actionStatus'] as num?)?.toInt(),
  guard: json['guard'] == null
      ? null
      : MissedSelfieGuardData.fromJson(json['guard'] as Map<String, dynamic>),
  site: json['site'] == null
      ? null
      : SiteDataShort.fromJson(json['site'] as Map<String, dynamic>),
  shift: json['shift'] == null
      ? null
      : ShiftDataShort.fromJson(json['shift'] as Map<String, dynamic>),
  requestedByUser: json['requestedByUser'] == null
      ? null
      : MissedSelfieActorData.fromJson(
          json['requestedByUser'] as Map<String, dynamic>,
        ),
  status: (json['status'] as num?)?.toInt(),
  isDayFinalAttendanceAction: json['isDayFinalAttendanceAction'] as bool?,
  dayFinalRevoked: json['dayFinalRevoked'] as bool?,
  dayFinalRevokeReason: json['dayFinalRevokeReason'] as String?,
  hasPreviousDayFinalAction: json['hasPreviousDayFinalAction'] as bool?,
  previousDayFinalActionLabel: json['previousDayFinalActionLabel'] as String?,
  previousDayFinalRejectionActionType:
      (json['previousDayFinalRejectionActionType'] as num?)?.toInt(),
  previousDayFinalPenaltyAmount: json['previousDayFinalPenaltyAmount'] as num?,
);

Map<String, dynamic> _$MissedSelfieActionModelToJson(
  MissedSelfieActionModel instance,
) => <String, dynamic>{
  '_id': instance.id,
  'sentAt': instance.sentAt,
  'deadlineAt': instance.deadlineAt,
  'warningAt': instance.warningAt,
  'graceDeadlineAt': instance.graceDeadlineAt,
  'guardReason': instance.guardReason,
  'selfieImageUrl': instance.selfieImageUrl,
  'reviewNotes': instance.reviewNotes,
  'siteReviewNotes': instance.siteReviewNotes,
  'reviewedAt': instance.reviewedAt,
  'source': instance.source,
  'penalty': instance.penalty?.toJson(),
  'requestedBy': instance.requestedBy,
  'siteReviewedBy': instance.siteReviewedBy,
  'companyReviewedBy': instance.companyReviewedBy,
  'reviewDecision': instance.reviewDecision,
  'reviewAction': instance.reviewAction,
  'siteReviewDecision': instance.siteReviewDecision,
  'siteReviewAction': instance.siteReviewAction,
  'siteStatus': instance.siteStatus,
  'companyStatus': instance.companyStatus,
  'requestedByUserType': instance.requestedByUserType,
  'actionStatus': instance.actionStatus,
  'guard': instance.guard?.toJson(),
  'site': instance.site?.toJson(),
  'shift': instance.shift?.toJson(),
  'requestedByUser': instance.requestedByUser?.toJson(),
  'status': instance.status,
  'isDayFinalAttendanceAction': instance.isDayFinalAttendanceAction,
  'dayFinalRevoked': instance.dayFinalRevoked,
  'dayFinalRevokeReason': instance.dayFinalRevokeReason,
  'hasPreviousDayFinalAction': instance.hasPreviousDayFinalAction,
  'previousDayFinalActionLabel': instance.previousDayFinalActionLabel,
  'previousDayFinalRejectionActionType':
      instance.previousDayFinalRejectionActionType,
  'previousDayFinalPenaltyAmount': instance.previousDayFinalPenaltyAmount,
};

MissedSelfieGuardData _$MissedSelfieGuardDataFromJson(
  Map<String, dynamic> json,
) => MissedSelfieGuardData(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$MissedSelfieGuardDataToJson(
  MissedSelfieGuardData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'profileImage': instance.profileImage,
};

SiteDataShort _$SiteDataShortFromJson(Map<String, dynamic> json) =>
    SiteDataShort(id: json['_id'] as String?, name: json['name'] as String?);

Map<String, dynamic> _$SiteDataShortToJson(SiteDataShort instance) =>
    <String, dynamic>{'_id': instance.id, 'name': instance.name};

ShiftDataShort _$ShiftDataShortFromJson(Map<String, dynamic> json) =>
    ShiftDataShort(
      shiftName: json['shiftName'] as String?,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
    );

Map<String, dynamic> _$ShiftDataShortToJson(ShiftDataShort instance) =>
    <String, dynamic>{
      'shiftName': instance.shiftName,
      'startTime': instance.startTime,
      'endTime': instance.endTime,
    };

MissedSelfieActorData _$MissedSelfieActorDataFromJson(
  Map<String, dynamic> json,
) => MissedSelfieActorData(
  name: json['name'] as String?,
  userType: (json['userType'] as num?)?.toInt(),
);

Map<String, dynamic> _$MissedSelfieActorDataToJson(
  MissedSelfieActorData instance,
) => <String, dynamic>{'name': instance.name, 'userType': instance.userType};

MissedSelfiePenaltyData _$MissedSelfiePenaltyDataFromJson(
  Map<String, dynamic> json,
) => MissedSelfiePenaltyData(
  sitePenaltyAmount: json['sitePenaltyAmount'] as num?,
  companyPenaltyAmount: json['companyPenaltyAmount'] as num?,
);

Map<String, dynamic> _$MissedSelfiePenaltyDataToJson(
  MissedSelfiePenaltyData instance,
) => <String, dynamic>{
  'sitePenaltyAmount': instance.sitePenaltyAmount,
  'companyPenaltyAmount': instance.companyPenaltyAmount,
};
