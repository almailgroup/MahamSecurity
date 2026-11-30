// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'penalty_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PenaltyGuardRef _$PenaltyGuardRefFromJson(Map<String, dynamic> json) =>
    PenaltyGuardRef(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      mobile: json['mobile'] as String?,
      email: json['email'] as String?,
      profileImage: json['profileImage'] as String?,
    );

Map<String, dynamic> _$PenaltyGuardRefToJson(PenaltyGuardRef instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'name': ?instance.name,
      'mobile': ?instance.mobile,
      'email': ?instance.email,
      'profileImage': ?instance.profileImage,
    };

PenaltySiteRef _$PenaltySiteRefFromJson(Map<String, dynamic> json) =>
    PenaltySiteRef(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
    );

Map<String, dynamic> _$PenaltySiteRefToJson(PenaltySiteRef instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'name': ?instance.name,
      'email': ?instance.email,
    };

PenaltyUserRef _$PenaltyUserRefFromJson(Map<String, dynamic> json) =>
    PenaltyUserRef(id: json['_id'] as String?, name: json['name'] as String?);

Map<String, dynamic> _$PenaltyUserRefToJson(PenaltyUserRef instance) =>
    <String, dynamic>{'_id': ?instance.id, 'name': ?instance.name};

PenaltyModel _$PenaltyModelFromJson(Map<String, dynamic> json) => PenaltyModel(
  id: json['_id'] as String,
  guard: json['guardId'] == null
      ? null
      : PenaltyGuardRef.fromJson(json['guardId'] as Map<String, dynamic>),
  guardName: json['guardName'] as String?,
  site: json['siteManagementId'] == null
      ? null
      : PenaltySiteRef.fromJson(
          json['siteManagementId'] as Map<String, dynamic>,
        ),
  siteName: json['siteName'] as String?,
  companyName: json['companyName'] as String?,
  createdBy: json['createdBy'] == null
      ? null
      : PenaltyUserRef.fromJson(json['createdBy'] as Map<String, dynamic>),
  createdByName: json['createdByName'] as String?,
  actionBy: json['actionBy'] == null
      ? null
      : PenaltyUserRef.fromJson(json['actionBy'] as Map<String, dynamic>),
  actionByName: json['actionByName'] as String?,
  actionAt: json['actionAt'] == null
      ? null
      : DateTime.parse(json['actionAt'] as String),
  sitePenaltyAmount: json['sitePenaltyAmount'] as num?,
  companyPenaltyAmount: json['companyPenaltyAmount'] as num?,
  status: (json['status'] as num?)?.toInt(),
  comments: json['comments'] as String?,
  penaltyOption: _readPenaltyOption(json, 'penaltyOption') == null
      ? null
      : PenaltyOptionModel.fromJson(
          _readPenaltyOption(json, 'penaltyOption') as Map<String, dynamic>,
        ),
  rejectReason: json['rejectReason'] as String?,
  revokeReason: json['revokeReason'] as String?,
  isDayFinalAttendanceAction: json['isDayFinalAttendanceAction'] as bool?,
  hasPreviousDayFinalAction: json['hasPreviousDayFinalAction'] as bool?,
  previousDayFinalActionLabel: json['previousDayFinalActionLabel'] as String?,
  previousDayFinalRejectionActionType:
      (json['previousDayFinalRejectionActionType'] as num?)?.toInt(),
  previousDayFinalPenaltyAmount: json['previousDayFinalPenaltyAmount'] as num?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  date: json['date'] == null ? null : DateTime.parse(json['date'] as String),
  latitude: (_readLatitude(json, 'latitude') as num?)?.toDouble(),
  longitude: (_readLongitude(json, 'longitude') as num?)?.toDouble(),
  attachments: (json['attachments'] as List<dynamic>?)
      ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$PenaltyModelToJson(PenaltyModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'guardId': ?instance.guard,
      'guardName': ?instance.guardName,
      'siteManagementId': ?instance.site,
      'siteName': ?instance.siteName,
      'companyName': ?instance.companyName,
      'createdBy': ?instance.createdBy,
      'createdByName': ?instance.createdByName,
      'actionBy': ?instance.actionBy,
      'actionByName': ?instance.actionByName,
      'actionAt': ?instance.actionAt?.toIso8601String(),
      'sitePenaltyAmount': ?instance.sitePenaltyAmount,
      'companyPenaltyAmount': ?instance.companyPenaltyAmount,
      'status': ?instance.status,
      'comments': ?instance.comments,
      'penaltyOption': ?instance.penaltyOption,
      'rejectReason': ?instance.rejectReason,
      'revokeReason': ?instance.revokeReason,
      'isDayFinalAttendanceAction': ?instance.isDayFinalAttendanceAction,
      'hasPreviousDayFinalAction': ?instance.hasPreviousDayFinalAction,
      'previousDayFinalActionLabel': ?instance.previousDayFinalActionLabel,
      'previousDayFinalRejectionActionType':
          ?instance.previousDayFinalRejectionActionType,
      'previousDayFinalPenaltyAmount': ?instance.previousDayFinalPenaltyAmount,
      'createdAt': ?instance.createdAt?.toIso8601String(),
      'date': ?instance.date?.toIso8601String(),
      'latitude': ?instance.latitude,
      'longitude': ?instance.longitude,
      'attachments': ?instance.attachments,
    };
