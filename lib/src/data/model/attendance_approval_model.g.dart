// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_approval_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceApprovalModel _$AttendanceApprovalModelFromJson(
  Map<String, dynamic> json,
) => AttendanceApprovalModel(
  id: json['_id'] as String,
  attendanceId: json['attendanceId'] as String?,
  guardId: json['guardId'] as String?,
  siteId: json['siteId'] as String?,
  schedulingId: json['schedulingId'] as String?,
  type: (json['type'] as num?)?.toInt(),
  scheduledTime: json['scheduledTime'] == null
      ? null
      : DateTime.parse(json['scheduledTime'] as String),
  actualTime: json['actualTime'] == null
      ? null
      : DateTime.parse(json['actualTime'] as String),
  graceMinutes: (json['graceMinutes'] as num?)?.toInt(),
  minutesDeviation: (json['minutesDeviation'] as num?)?.toInt(),
  siteApprovedBy: json['siteApprovedBy'] as String?,
  siteApprovedAt: json['siteApprovedAt'] == null
      ? null
      : DateTime.parse(json['siteApprovedAt'] as String),
  companyApprovedBy: json['companyApprovedBy'] as String?,
  companyApprovedAt: json['companyApprovedAt'] == null
      ? null
      : DateTime.parse(json['companyApprovedAt'] as String),
  rejectedBy: json['rejectedBy'] as String?,
  rejectionReason: json['rejectionReason'] as String?,
  rejectionActionType: (json['rejectionActionType'] as num?)?.toInt(),
  penaltyAmount: json['penaltyAmount'] as num?,
  shiftRejectionId: json['shiftRejectionId'] as String?,
  rejectedAt: json['rejectedAt'] == null
      ? null
      : DateTime.parse(json['rejectedAt'] as String),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  effectiveStatus: (json['effectiveStatus'] as num?)?.toInt(),
  guard: json['guard'] == null
      ? null
      : AttendanceApprovalGuard.fromJson(json['guard'] as Map<String, dynamic>),
  status: (json['status'] as num?)?.toInt(),
  siteStatus: (json['siteStatus'] as num?)?.toInt(),
  companyStatus: (json['companyStatus'] as num?)?.toInt(),
  sameShiftRequestSequence: (json['sameShiftRequestSequence'] as num?)?.toInt(),
  isManualEntry: json['isManualEntry'] as bool?,
  isRepeatCheckIn: json['isRepeatCheckIn'] as bool?,
  isRepeatCheckOut: json['isRepeatCheckOut'] as bool?,
  canSiteUpdate: json['canSiteUpdate'] as bool?,
  shiftContext: json['shiftContext'] == null
      ? null
      : ShiftContext.fromJson(json['shiftContext'] as Map<String, dynamic>),
  requestActionHistory: (json['requestActionHistory'] as List<dynamic>?)
      ?.map(
        (e) => RequestActionHistoryEntry.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  shiftActionHistoryByRequest:
      (json['shiftActionHistoryByRequest'] as List<dynamic>?)
          ?.map(
            (e) =>
                ShiftActionHistoryByRequest.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
  actionType: (json['actionType'] as num?)?.toInt(),
  checkInTime: json['checkInTime'] as String?,
  checkOutTime: json['checkOutTime'] as String?,
  appliedActionType: (json['appliedActionType'] as num?)?.toInt(),
  appliedCheckInTime: json['appliedCheckInTime'] as String?,
  appliedCheckOutTime: json['appliedCheckOutTime'] as String?,
  appliedPenaltyAmount: json['appliedPenaltyAmount'] as num?,
  reason: json['reason'] as String?,
  source: (json['source'] as num?)?.toInt(),
  requestedBy: json['requestedBy'] as String?,
  requestedByUserType: (json['requestedByUserType'] as num?)?.toInt(),
  appliedBy: json['appliedBy'] as String?,
  appliedAt: json['appliedAt'] == null
      ? null
      : DateTime.parse(json['appliedAt'] as String),
  date: json['date'] as String?,
  shift: json['shift'] == null
      ? null
      : ManualEntryShift.fromJson(json['shift'] as Map<String, dynamic>),
  targetAttendance: json['targetAttendance'] == null
      ? null
      : ManualEntryTargetAttendance.fromJson(
          json['targetAttendance'] as Map<String, dynamic>,
        ),
  site: json['site'] == null
      ? null
      : AttendanceApprovalSite.fromJson(json['site'] as Map<String, dynamic>),
  penaltyRevoked: json['penaltyRevoked'] as bool?,
  penaltyRevokeReason: json['penaltyRevokeReason'] as String?,
  revokeReason: json['revokeReason'] as String?,
  isDayFinalAttendanceAction: json['isDayFinalAttendanceAction'] as bool?,
  hasPreviousDayFinalAction: json['hasPreviousDayFinalAction'] as bool?,
  previousDayFinalActionLabel: json['previousDayFinalActionLabel'] as String?,
  previousDayFinalRejectionActionType:
      (json['previousDayFinalRejectionActionType'] as num?)?.toInt(),
  previousDayFinalPenaltyAmount: json['previousDayFinalPenaltyAmount'] as num?,
);

Map<String, dynamic> _$AttendanceApprovalModelToJson(
  AttendanceApprovalModel instance,
) => <String, dynamic>{
  '_id': instance.id,
  'site': ?instance.site,
  'attendanceId': ?instance.attendanceId,
  'guardId': ?instance.guardId,
  'siteId': ?instance.siteId,
  'schedulingId': ?instance.schedulingId,
  'type': ?instance.type,
  'scheduledTime': ?instance.scheduledTime?.toIso8601String(),
  'actualTime': ?instance.actualTime?.toIso8601String(),
  'graceMinutes': ?instance.graceMinutes,
  'minutesDeviation': ?instance.minutesDeviation,
  'siteApprovedBy': ?instance.siteApprovedBy,
  'siteApprovedAt': ?instance.siteApprovedAt?.toIso8601String(),
  'companyApprovedBy': ?instance.companyApprovedBy,
  'companyApprovedAt': ?instance.companyApprovedAt?.toIso8601String(),
  'rejectedBy': ?instance.rejectedBy,
  'rejectionReason': ?instance.rejectionReason,
  'rejectionActionType': ?instance.rejectionActionType,
  'penaltyAmount': ?instance.penaltyAmount,
  'shiftRejectionId': ?instance.shiftRejectionId,
  'rejectedAt': ?instance.rejectedAt?.toIso8601String(),
  'createdAt': ?instance.createdAt?.toIso8601String(),
  'effectiveStatus': ?instance.effectiveStatus,
  'guard': ?instance.guard,
  'status': ?instance.status,
  'siteStatus': ?instance.siteStatus,
  'companyStatus': ?instance.companyStatus,
  'sameShiftRequestSequence': ?instance.sameShiftRequestSequence,
  'isManualEntry': ?instance.isManualEntry,
  'isRepeatCheckIn': ?instance.isRepeatCheckIn,
  'isRepeatCheckOut': ?instance.isRepeatCheckOut,
  'canSiteUpdate': ?instance.canSiteUpdate,
  'shiftContext': ?instance.shiftContext,
  'requestActionHistory': ?instance.requestActionHistory,
  'shiftActionHistoryByRequest': ?instance.shiftActionHistoryByRequest,
  'actionType': ?instance.actionType,
  'checkInTime': ?instance.checkInTime,
  'checkOutTime': ?instance.checkOutTime,
  'appliedActionType': ?instance.appliedActionType,
  'appliedCheckInTime': ?instance.appliedCheckInTime,
  'appliedCheckOutTime': ?instance.appliedCheckOutTime,
  'appliedPenaltyAmount': ?instance.appliedPenaltyAmount,
  'reason': ?instance.reason,
  'source': ?instance.source,
  'requestedBy': ?instance.requestedBy,
  'requestedByUserType': ?instance.requestedByUserType,
  'appliedBy': ?instance.appliedBy,
  'appliedAt': ?instance.appliedAt?.toIso8601String(),
  'date': ?instance.date,
  'shift': ?instance.shift,
  'targetAttendance': ?instance.targetAttendance,
  'penaltyRevoked': ?instance.penaltyRevoked,
  'penaltyRevokeReason': ?instance.penaltyRevokeReason,
  'revokeReason': ?instance.revokeReason,
  'isDayFinalAttendanceAction': ?instance.isDayFinalAttendanceAction,
  'hasPreviousDayFinalAction': ?instance.hasPreviousDayFinalAction,
  'previousDayFinalActionLabel': ?instance.previousDayFinalActionLabel,
  'previousDayFinalRejectionActionType':
      ?instance.previousDayFinalRejectionActionType,
  'previousDayFinalPenaltyAmount': ?instance.previousDayFinalPenaltyAmount,
};

AttendanceApprovalGuard _$AttendanceApprovalGuardFromJson(
  Map<String, dynamic> json,
) => AttendanceApprovalGuard(
  name: json['name'] as String?,
  email: json['email'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$AttendanceApprovalGuardToJson(
  AttendanceApprovalGuard instance,
) => <String, dynamic>{
  'name': ?instance.name,
  'email': ?instance.email,
  'profileImage': ?instance.profileImage,
};

ShiftContext _$ShiftContextFromJson(Map<String, dynamic> json) => ShiftContext(
  guardId: json['guardId'] as String?,
  guardName: json['guardName'] as String?,
  siteName: json['siteName'] as String?,
  shiftDate: json['shiftDate'] == null
      ? null
      : DateTime.parse(json['shiftDate'] as String),
  shiftName: json['shiftName'] as String?,
  schedulingId: json['schedulingId'] as String?,
  existingRequestActions: (json['existingRequestActions'] as List<dynamic>?)
      ?.map((e) => ExistingRequestAction.fromJson(e as Map<String, dynamic>))
      .toList(),
  displayableExistingActions:
      (json['displayableExistingActions'] as List<dynamic>?)
          ?.map(
            (e) => ExistingRequestAction.fromJson(e as Map<String, dynamic>),
          )
          .toList(),
  dayRequests: (json['dayRequests'] as List<dynamic>?)
      ?.map((e) => ExistingRequestAction.fromJson(e as Map<String, dynamic>))
      .toList(),
  warningMessageKey: json['warningMessageKey'] as String?,
);

Map<String, dynamic> _$ShiftContextToJson(ShiftContext instance) =>
    <String, dynamic>{
      'guardId': ?instance.guardId,
      'guardName': ?instance.guardName,
      'siteName': ?instance.siteName,
      'shiftDate': ?instance.shiftDate?.toIso8601String(),
      'shiftName': ?instance.shiftName,
      'schedulingId': ?instance.schedulingId,
      'existingRequestActions': ?instance.existingRequestActions,
      'displayableExistingActions': ?instance.displayableExistingActions,
      'dayRequests': ?instance.dayRequests,
      'warningMessageKey': ?instance.warningMessageKey,
    };

ExistingRequestAction _$ExistingRequestActionFromJson(
  Map<String, dynamic> json,
) => ExistingRequestAction(
  approvalRequestId: json['approvalRequestId'] as String?,
  requestLabel: json['requestLabel'] as String?,
  requestNumber: (json['requestNumber'] as num?)?.toInt(),
  actionLabel: json['actionLabel'] as String?,
  performedByName: json['performedByName'] as String?,
  performedAt: json['performedAt'] == null
      ? null
      : DateTime.parse(json['performedAt'] as String),
  status: (json['status'] as num?)?.toInt(),
  actionType: (json['actionType'] as num?)?.toInt(),
  rejectionActionType: (json['rejectionActionType'] as num?)?.toInt(),
  penaltyAmount: json['penaltyAmount'] as num?,
  checkInTime: json['checkInTime'] as String?,
  checkOutTime: json['checkOutTime'] as String?,
  siteApprovedAt: json['siteApprovedAt'] == null
      ? null
      : DateTime.parse(json['siteApprovedAt'] as String),
  companyApprovedAt: json['companyApprovedAt'] == null
      ? null
      : DateTime.parse(json['companyApprovedAt'] as String),
  scheduledTime: json['scheduledTime'] == null
      ? null
      : DateTime.parse(json['scheduledTime'] as String),
  actualTime: json['actualTime'] == null
      ? null
      : DateTime.parse(json['actualTime'] as String),
  performedByUserType: (json['performedByUserType'] as num?)?.toInt(),
  companyStatus: (json['companyStatus'] as num?)?.toInt(),
  siteStatus: (json['siteStatus'] as num?)?.toInt(),
  type: (json['type'] as num?)?.toInt(),
  requestId: json['requestId'] as String?,
  manualEntryRequestId: json['manualEntryRequestId'] as String?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$ExistingRequestActionToJson(
  ExistingRequestAction instance,
) => <String, dynamic>{
  'requestId': ?instance.requestId,
  'manualEntryRequestId': ?instance.manualEntryRequestId,
  'createdAt': ?instance.createdAt?.toIso8601String(),
  'approvalRequestId': ?instance.approvalRequestId,
  'requestLabel': ?instance.requestLabel,
  'requestNumber': ?instance.requestNumber,
  'actionLabel': ?instance.actionLabel,
  'performedByName': ?instance.performedByName,
  'performedAt': ?instance.performedAt?.toIso8601String(),
  'status': ?instance.status,
  'actionType': ?instance.actionType,
  'rejectionActionType': ?instance.rejectionActionType,
  'penaltyAmount': ?instance.penaltyAmount,
  'checkInTime': ?instance.checkInTime,
  'checkOutTime': ?instance.checkOutTime,
  'siteApprovedAt': ?instance.siteApprovedAt?.toIso8601String(),
  'companyApprovedAt': ?instance.companyApprovedAt?.toIso8601String(),
  'scheduledTime': ?instance.scheduledTime?.toIso8601String(),
  'actualTime': ?instance.actualTime?.toIso8601String(),
  'performedByUserType': ?instance.performedByUserType,
  'companyStatus': ?instance.companyStatus,
  'siteStatus': ?instance.siteStatus,
  'type': ?instance.type,
};

RequestActionHistoryEntry _$RequestActionHistoryEntryFromJson(
  Map<String, dynamic> json,
) => RequestActionHistoryEntry(
  id: json['_id'] as String,
  approvalRequestId: json['approvalRequestId'] as String?,
  eventType: (json['eventType'] as num?)?.toInt(),
  previousStatus: (json['previousStatus'] as num?)?.toInt(),
  newStatus: (json['newStatus'] as num?)?.toInt(),
  previousActionLabel: json['previousActionLabel'] as String?,
  newActionLabel: json['newActionLabel'] as String?,
  previousRejectionActionType: (json['previousRejectionActionType'] as num?)
      ?.toInt(),
  newRejectionActionType: (json['newRejectionActionType'] as num?)?.toInt(),
  previousPenaltyAmount: json['previousPenaltyAmount'] as num?,
  newPenaltyAmount: json['newPenaltyAmount'] as num?,
  remark: json['remark'] as String?,
  performedByName: json['performedByName'] as String?,
  performedAt: json['performedAt'] == null
      ? null
      : DateTime.parse(json['performedAt'] as String),
  requestLabel: json['requestLabel'] as String?,
  requestType: (json['requestType'] as num?)?.toInt(),
  requestOrder: (json['requestOrder'] as num?)?.toInt(),
  performedByUserType: (json['performedByUserType'] as num?)?.toInt(),
  supersededByRequestNumber: (json['supersededByRequestNumber'] as num?)
      ?.toInt(),
  supersededByRequestLabel: json['supersededByRequestLabel'] as String?,
);

Map<String, dynamic> _$RequestActionHistoryEntryToJson(
  RequestActionHistoryEntry instance,
) => <String, dynamic>{
  '_id': instance.id,
  'approvalRequestId': ?instance.approvalRequestId,
  'eventType': ?instance.eventType,
  'previousStatus': ?instance.previousStatus,
  'newStatus': ?instance.newStatus,
  'previousActionLabel': ?instance.previousActionLabel,
  'newActionLabel': ?instance.newActionLabel,
  'previousRejectionActionType': ?instance.previousRejectionActionType,
  'newRejectionActionType': ?instance.newRejectionActionType,
  'previousPenaltyAmount': ?instance.previousPenaltyAmount,
  'newPenaltyAmount': ?instance.newPenaltyAmount,
  'remark': ?instance.remark,
  'performedByName': ?instance.performedByName,
  'performedAt': ?instance.performedAt?.toIso8601String(),
  'requestLabel': ?instance.requestLabel,
  'requestType': ?instance.requestType,
  'requestOrder': ?instance.requestOrder,
  'performedByUserType': ?instance.performedByUserType,
  'supersededByRequestNumber': ?instance.supersededByRequestNumber,
  'supersededByRequestLabel': ?instance.supersededByRequestLabel,
};

ShiftActionHistoryByRequest _$ShiftActionHistoryByRequestFromJson(
  Map<String, dynamic> json,
) => ShiftActionHistoryByRequest(
  approvalRequestId: json['approvalRequestId'] as String?,
  manualEntryRequestId: json['manualEntryRequestId'] as String?,
  requestLabel: json['requestLabel'] as String?,
  requestNumber: (json['requestNumber'] as num?)?.toInt(),
  requestType: (json['requestType'] as num?)?.toInt(),
  actionType: (json['actionType'] as num?)?.toInt(),
  status: (json['status'] as num?)?.toInt(),
  displayStatus: (json['displayStatus'] as num?)?.toInt(),
  entries: (json['entries'] as List<dynamic>?)
      ?.map(
        (e) => RequestActionHistoryEntry.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  supersededByRequestId: json['supersededByRequestId'] as String?,
  supersededByRequestNumber: (json['supersededByRequestNumber'] as num?)
      ?.toInt(),
  supersededByRequestLabel: json['supersededByRequestLabel'] as String?,
);

Map<String, dynamic> _$ShiftActionHistoryByRequestToJson(
  ShiftActionHistoryByRequest instance,
) => <String, dynamic>{
  'approvalRequestId': ?instance.approvalRequestId,
  'manualEntryRequestId': ?instance.manualEntryRequestId,
  'requestLabel': ?instance.requestLabel,
  'requestNumber': ?instance.requestNumber,
  'requestType': ?instance.requestType,
  'actionType': ?instance.actionType,
  'status': ?instance.status,
  'displayStatus': ?instance.displayStatus,
  'entries': ?instance.entries,
  'supersededByRequestId': ?instance.supersededByRequestId,
  'supersededByRequestNumber': ?instance.supersededByRequestNumber,
  'supersededByRequestLabel': ?instance.supersededByRequestLabel,
};

ManualEntryShift _$ManualEntryShiftFromJson(Map<String, dynamic> json) =>
    ManualEntryShift(
      shiftName: json['shiftName'] as String?,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
    );

Map<String, dynamic> _$ManualEntryShiftToJson(ManualEntryShift instance) =>
    <String, dynamic>{
      'shiftName': ?instance.shiftName,
      'startTime': ?instance.startTime,
      'endTime': ?instance.endTime,
    };

ManualEntryTargetAttendance _$ManualEntryTargetAttendanceFromJson(
  Map<String, dynamic> json,
) => ManualEntryTargetAttendance(
  checkIn: json['checkIn'] as String?,
  checkOut: json['checkOut'] as String?,
);

Map<String, dynamic> _$ManualEntryTargetAttendanceToJson(
  ManualEntryTargetAttendance instance,
) => <String, dynamic>{
  'checkIn': ?instance.checkIn,
  'checkOut': ?instance.checkOut,
};
