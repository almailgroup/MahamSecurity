// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceResponse _$AttendanceResponseFromJson(
  Map<String, dynamic> json,
) => AttendanceResponse(
  id: json['_id'] as String,
  date: json['date'] == null ? null : DateTime.parse(json['date'] as String),
  status: (json['status'] as num?)?.toInt(),
  autoAttendanceStatus: (json['autoAttendanceStatus'] as num?)?.toInt(),
  type: (json['type'] as num?)?.toInt(),
  grossMinutes: (json['grossMinutes'] as num?)?.toInt(),
  effectiveMinutes: (json['effectiveMinutes'] as num?)?.toInt(),
  guard: json['guard'] == null
      ? null
      : Guard.fromJson(json['guard'] as Map<String, dynamic>),
  attendances: (json['attendances'] as List<dynamic>?)
      ?.map((e) => Attendance.fromJson(e as Map<String, dynamic>))
      .toList(),
  holiday: json['holiday'] == null
      ? null
      : Holiday.fromJson(json['holiday'] as Map<String, dynamic>),
  schedule: json['schedule'] == null
      ? null
      : Schedule.fromJson(json['schedule'] as Map<String, dynamic>),
  site: json['site'] == null
      ? null
      : Site.fromJson(json['site'] as Map<String, dynamic>),
  shifting: json['shifting'] == null
      ? null
      : Shift.fromJson(json['shifting'] as Map<String, dynamic>),
  pendingManualEntryRequests:
      (json['pendingManualEntryRequests'] as List<dynamic>?)
          ?.map(
            (e) =>
                PendingManualEntryRequest.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
  selfieReminders: (json['selfieReminders'] as List<dynamic>?)
      ?.map((e) => SelfieReminder.fromJson(e as Map<String, dynamic>))
      .toList(),
  manualEntrySource: (json['manualEntrySource'] as num?)?.toInt(),
  manualEntryRequestedByName: json['manualEntryRequestedByName'] as String?,
  manualEntryAppliedByName: json['manualEntryAppliedByName'] as String?,
  hasManualEntryAction: json['hasManualEntryAction'] as bool?,
  manualEntryActionType: (json['manualEntryActionType'] as num?)?.toInt(),
  hasApprovalRejection: json['hasApprovalRejection'] as bool?,
  approvalRejectionActionType: (json['approvalRejectionActionType'] as num?)
      ?.toInt(),
  latestPendingManualEntryActionType:
      (json['latestPendingManualEntryActionType'] as num?)?.toInt(),
  manualEntryPenaltyAmount: json['manualEntryPenaltyAmount'] as num?,
  dayFinalActionSource: (json['dayFinalActionSource'] as num?)?.toInt(),
  dayFinalActionType: (json['dayFinalActionType'] as num?)?.toInt(),
  dayFinalActionPenaltyAmount: json['dayFinalActionPenaltyAmount'] as num?,
  dayFinalActionApprovalType: (json['dayFinalActionApprovalType'] as num?)
      ?.toInt(),
);

Map<String, dynamic> _$AttendanceResponseToJson(AttendanceResponse instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'date': ?instance.date?.toIso8601String(),
      'status': ?instance.status,
      'autoAttendanceStatus': ?instance.autoAttendanceStatus,
      'type': ?instance.type,
      'grossMinutes': ?instance.grossMinutes,
      'effectiveMinutes': ?instance.effectiveMinutes,
      'guard': ?instance.guard,
      'attendances': ?instance.attendances,
      'holiday': ?instance.holiday,
      'schedule': ?instance.schedule,
      'site': ?instance.site,
      'shifting': ?instance.shifting,
      'pendingManualEntryRequests': ?instance.pendingManualEntryRequests,
      'selfieReminders': ?instance.selfieReminders,
      'manualEntrySource': ?instance.manualEntrySource,
      'manualEntryRequestedByName': ?instance.manualEntryRequestedByName,
      'manualEntryAppliedByName': ?instance.manualEntryAppliedByName,
      'hasManualEntryAction': ?instance.hasManualEntryAction,
      'manualEntryActionType': ?instance.manualEntryActionType,
      'hasApprovalRejection': ?instance.hasApprovalRejection,
      'approvalRejectionActionType': ?instance.approvalRejectionActionType,
      'latestPendingManualEntryActionType':
          ?instance.latestPendingManualEntryActionType,
      'manualEntryPenaltyAmount': ?instance.manualEntryPenaltyAmount,
      'dayFinalActionSource': ?instance.dayFinalActionSource,
      'dayFinalActionType': ?instance.dayFinalActionType,
      'dayFinalActionPenaltyAmount': ?instance.dayFinalActionPenaltyAmount,
      'dayFinalActionApprovalType': ?instance.dayFinalActionApprovalType,
    };

AttendanceApprovalRequest _$AttendanceApprovalRequestFromJson(
  Map<String, dynamic> json,
) => AttendanceApprovalRequest(
  id: json['_id'] as String,
  type: (json['type'] as num?)?.toInt(),
  siteStatus: $enumDecodeNullable(
    _$AttendanceApprovalStatusEnumMap,
    json['siteStatus'],
  ),
  companyStatus: $enumDecodeNullable(
    _$AttendanceApprovalStatusEnumMap,
    json['companyStatus'],
  ),
  rejectionReason: json['rejectionReason'] as String?,
  rejectionActionType: (json['rejectionActionType'] as num?)?.toInt(),
  penaltyAmount: json['penaltyAmount'] as num?,
);

Map<String, dynamic> _$AttendanceApprovalRequestToJson(
  AttendanceApprovalRequest instance,
) => <String, dynamic>{
  '_id': instance.id,
  'type': ?instance.type,
  'siteStatus': ?_$AttendanceApprovalStatusEnumMap[instance.siteStatus],
  'companyStatus': ?_$AttendanceApprovalStatusEnumMap[instance.companyStatus],
  'rejectionReason': ?instance.rejectionReason,
  'rejectionActionType': ?instance.rejectionActionType,
  'penaltyAmount': ?instance.penaltyAmount,
};

const _$AttendanceApprovalStatusEnumMap = {
  AttendanceApprovalStatus.pending: 1,
  AttendanceApprovalStatus.approved: 2,
  AttendanceApprovalStatus.rejected: 3,
  AttendanceApprovalStatus.escalated: 4,
};

Attendance _$AttendanceFromJson(Map<String, dynamic> json) => Attendance(
  id: json['_id'] as String,
  checkIn: json['checkIn'] == null
      ? null
      : DateTime.parse(json['checkIn'] as String),
  checkOut: json['checkOut'] == null
      ? null
      : DateTime.parse(json['checkOut'] as String),
  autoCheckedOut: json['autoCheckedOut'] as bool?,
  manualCheckIn: json['manualCheckIn'] as bool?,
  manualCheckOut: json['manualCheckOut'] as bool?,
  checkInLocation: json['checkInLocation'] == null
      ? null
      : CheckLocation.fromJson(json['checkInLocation'] as Map<String, dynamic>),
  checkOutLocation: json['checkOutLocation'] == null
      ? null
      : CheckLocation.fromJson(
          json['checkOutLocation'] as Map<String, dynamic>,
        ),
  checkInApprovalStatus: $enumDecodeNullable(
    _$AttendanceApprovalStatusEnumMap,
    json['checkInApprovalStatus'],
  ),
  checkOutApprovalStatus: $enumDecodeNullable(
    _$AttendanceApprovalStatusEnumMap,
    json['checkOutApprovalStatus'],
  ),
  checkInApprovalRequest: json['checkInApprovalRequest'] == null
      ? null
      : AttendanceApprovalRequest.fromJson(
          json['checkInApprovalRequest'] as Map<String, dynamic>,
        ),
  checkOutApprovalRequest: json['checkOutApprovalRequest'] == null
      ? null
      : AttendanceApprovalRequest.fromJson(
          json['checkOutApprovalRequest'] as Map<String, dynamic>,
        ),
  selfieVerifications: json['selfieVerifications'] == null
      ? null
      : SelfieVerification.fromJson(
          json['selfieVerifications'] as Map<String, dynamic>,
        ),
  checkOutSelfieVerifications: json['checkOutSelfieVerifications'] == null
      ? null
      : SelfieVerification.fromJson(
          json['checkOutSelfieVerifications'] as Map<String, dynamic>,
        ),
  manualEntryRequestedByName: json['manualEntryRequestedByName'] as String?,
  manualCheckInByName: json['manualCheckInByName'] as String?,
  manualCheckOutByName: json['manualCheckOutByName'] as String?,
  checkInPenaltyAmount: json['checkInPenaltyAmount'] as num?,
  checkOutPenaltyAmount: json['checkOutPenaltyAmount'] as num?,
);

Map<String, dynamic> _$AttendanceToJson(Attendance instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'checkIn': ?instance.checkIn?.toIso8601String(),
      'checkOut': ?instance.checkOut?.toIso8601String(),
      'autoCheckedOut': ?instance.autoCheckedOut,
      'manualCheckIn': ?instance.manualCheckIn,
      'manualCheckOut': ?instance.manualCheckOut,
      'checkInLocation': ?instance.checkInLocation,
      'checkOutLocation': ?instance.checkOutLocation,
      'checkInApprovalStatus':
          ?_$AttendanceApprovalStatusEnumMap[instance.checkInApprovalStatus],
      'checkOutApprovalStatus':
          ?_$AttendanceApprovalStatusEnumMap[instance.checkOutApprovalStatus],
      'checkInApprovalRequest': ?instance.checkInApprovalRequest,
      'checkOutApprovalRequest': ?instance.checkOutApprovalRequest,
      'selfieVerifications': ?instance.selfieVerifications,
      'checkOutSelfieVerifications': ?instance.checkOutSelfieVerifications,
      'manualEntryRequestedByName': ?instance.manualEntryRequestedByName,
      'manualCheckInByName': ?instance.manualCheckInByName,
      'manualCheckOutByName': ?instance.manualCheckOutByName,
      'checkInPenaltyAmount': ?instance.checkInPenaltyAmount,
      'checkOutPenaltyAmount': ?instance.checkOutPenaltyAmount,
    };

CheckLocation _$CheckLocationFromJson(Map<String, dynamic> json) =>
    CheckLocation(
      address: json['address'] == null
          ? null
          : Address.fromJson(json['address'] as Map<String, dynamic>),
      countryId: json['countryId'] as String?,
      stateId: json['stateId'] as String?,
      cityId: json['cityId'] as String?,
      location: Location.fromJson(json['location'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$CheckLocationToJson(CheckLocation instance) =>
    <String, dynamic>{
      'address': ?instance.address,
      'countryId': ?instance.countryId,
      'stateId': ?instance.stateId,
      'cityId': ?instance.cityId,
      'location': instance.location,
    };

Location _$LocationFromJson(Map<String, dynamic> json) => Location(
  type: json['type'] as String,
  coordinates: (json['coordinates'] as List<dynamic>)
      .map((e) => (e as num).toDouble())
      .toList(),
);

Map<String, dynamic> _$LocationToJson(Location instance) => <String, dynamic>{
  'type': instance.type,
  'coordinates': instance.coordinates,
};

Holiday _$HolidayFromJson(Map<String, dynamic> json) => Holiday(
  title: json['title'] as String?,
  date: json['date'] == null ? null : DateTime.parse(json['date'] as String),
  id: json['_id'] as String,
);

Map<String, dynamic> _$HolidayToJson(Holiday instance) => <String, dynamic>{
  '_id': instance.id,
  'title': ?instance.title,
  'date': ?instance.date?.toIso8601String(),
};

Schedule _$ScheduleFromJson(Map<String, dynamic> json) => Schedule(
  id: json['_id'] as String,
  siteId: json['siteId'] as String?,
  fromDate: json['fromDate'] == null
      ? null
      : DateTime.parse(json['fromDate'] as String),
  toDate: json['toDate'] == null
      ? null
      : DateTime.parse(json['toDate'] as String),
);

Map<String, dynamic> _$ScheduleToJson(Schedule instance) => <String, dynamic>{
  '_id': instance.id,
  'siteId': ?instance.siteId,
  'fromDate': ?instance.fromDate?.toIso8601String(),
  'toDate': ?instance.toDate?.toIso8601String(),
};

SelfieVerification _$SelfieVerificationFromJson(Map<String, dynamic> json) =>
    SelfieVerification(imageUrl: json['imageUrl'] as String?);

Map<String, dynamic> _$SelfieVerificationToJson(SelfieVerification instance) =>
    <String, dynamic>{'imageUrl': ?instance.imageUrl};

PendingManualEntryRequest _$PendingManualEntryRequestFromJson(
  Map<String, dynamic> json,
) => PendingManualEntryRequest(
  id: json['_id'] as String?,
  actionType: (json['actionType'] as num?)?.toInt(),
  checkInTime: json['checkInTime'] as String?,
  checkOutTime: json['checkOutTime'] as String?,
  penaltyAmount: json['penaltyAmount'] as num?,
  requestedByName: json['requestedByName'] as String?,
);

Map<String, dynamic> _$PendingManualEntryRequestToJson(
  PendingManualEntryRequest instance,
) => <String, dynamic>{
  '_id': ?instance.id,
  'actionType': ?instance.actionType,
  'checkInTime': ?instance.checkInTime,
  'checkOutTime': ?instance.checkOutTime,
  'penaltyAmount': ?instance.penaltyAmount,
  'requestedByName': ?instance.requestedByName,
};

Site _$SiteFromJson(Map<String, dynamic> json) => Site(
  id: json['_id'] as String,
  name: json['name'] as String?,
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SiteToJson(Site instance) => <String, dynamic>{
  '_id': instance.id,
  'name': ?instance.name,
  'address': ?instance.address,
};

SelfieReminder _$SelfieReminderFromJson(Map<String, dynamic> json) =>
    SelfieReminder(
      id: json['_id'] as String?,
      sentAt: json['sentAt'] == null
          ? null
          : DateTime.parse(json['sentAt'] as String),
      source: (json['source'] as num?)?.toInt(),
      status: (json['status'] as num?)?.toInt(),
      selfieImageUrl: json['selfieImageUrl'] as String?,
      selfieUploadedAt: json['selfieUploadedAt'] == null
          ? null
          : DateTime.parse(json['selfieUploadedAt'] as String),
    );

Map<String, dynamic> _$SelfieReminderToJson(SelfieReminder instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'sentAt': ?instance.sentAt?.toIso8601String(),
      'source': ?instance.source,
      'status': ?instance.status,
      'selfieImageUrl': ?instance.selfieImageUrl,
      'selfieUploadedAt': ?instance.selfieUploadedAt?.toIso8601String(),
    };
