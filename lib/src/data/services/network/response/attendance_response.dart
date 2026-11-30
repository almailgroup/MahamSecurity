import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'guard_response_data.dart' hide Guard;

part 'attendance_response.g.dart';

@JsonSerializable(includeIfNull: false)
base class AttendanceResponse extends BaseEntity {
  final DateTime? date;
  final int? status;
  final int? autoAttendanceStatus;
  final int? type;
  final int? grossMinutes;
  final int? effectiveMinutes;
  final Guard? guard;
  final List<Attendance>? attendances;
  final Holiday? holiday;
  final Schedule? schedule;
  final Site? site;
  final Shift? shifting;
  final List<PendingManualEntryRequest>? pendingManualEntryRequests;
  final List<SelfieReminder>? selfieReminders;
  final int? manualEntrySource;
  final String? manualEntryRequestedByName;
  final String? manualEntryAppliedByName;
  final bool? hasManualEntryAction;
  final int? manualEntryActionType;
  final bool? hasApprovalRejection;
  final int? approvalRejectionActionType;
  final int? latestPendingManualEntryActionType;
  final num? manualEntryPenaltyAmount;
  final int? dayFinalActionSource;
  final int? dayFinalActionType;
  final num? dayFinalActionPenaltyAmount;
  final int? dayFinalActionApprovalType;

  AttendanceResponse({
    required super.id,
    this.date,
    this.status,
    this.autoAttendanceStatus,
    this.type,
    this.grossMinutes,
    this.effectiveMinutes,
    this.guard,
    this.attendances,
    this.holiday,
    this.schedule,
    this.site,
    this.shifting,
    this.pendingManualEntryRequests,
    this.selfieReminders,
    this.manualEntrySource,
    this.manualEntryRequestedByName,
    this.manualEntryAppliedByName,
    this.hasManualEntryAction,
    this.manualEntryActionType,
    this.hasApprovalRejection,
    this.approvalRejectionActionType,
    this.latestPendingManualEntryActionType,
    this.manualEntryPenaltyAmount,
    this.dayFinalActionSource,
    this.dayFinalActionType,
    this.dayFinalActionPenaltyAmount,
    this.dayFinalActionApprovalType,
  });

  @override
  List<Object?> get props => [
    id,
    date,
    status,
    autoAttendanceStatus,
    type,
    grossMinutes,
    effectiveMinutes,
    guard,
    attendances,
    holiday,
    schedule,
    site,
    shifting,
    pendingManualEntryRequests,
    selfieReminders,
    manualEntrySource,
    manualEntryRequestedByName,
    manualEntryAppliedByName,
    hasManualEntryAction,
    manualEntryActionType,
    hasApprovalRejection,
    approvalRejectionActionType,
    latestPendingManualEntryActionType,
    manualEntryPenaltyAmount,
    dayFinalActionSource,
    dayFinalActionType,
    dayFinalActionPenaltyAmount,
    dayFinalActionApprovalType,
  ];

  factory AttendanceResponse.fromJson(Map<String, dynamic> json) => _$AttendanceResponseFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceResponseToJson(this);

  AttendanceResponse copyWith({
    DateTime? date,
    int? status,
    int? autoAttendanceStatus,
    int? type,
    int? grossMinutes,
    int? effectiveMinutes,
    Guard? guard,
    List<Attendance>? attendances,
    Holiday? holiday,
    Schedule? schedule,
    Site? site,
    Shift? shifting,
    List<PendingManualEntryRequest>? pendingManualEntryRequests,
    List<SelfieReminder>? selfieReminders,
    int? manualEntrySource,
    String? manualEntryRequestedByName,
    String? manualEntryAppliedByName,
    bool? hasManualEntryAction,
    int? manualEntryActionType,
    bool? hasApprovalRejection,
    int? approvalRejectionActionType,
    int? latestPendingManualEntryActionType,
    num? manualEntryPenaltyAmount,
    int? dayFinalActionSource,
    int? dayFinalActionType,
    num? dayFinalActionPenaltyAmount,
    int? dayFinalActionApprovalType,
  }) {
    return AttendanceResponse(
      id: id,
      date: date ?? this.date,
      status: status ?? this.status,
      autoAttendanceStatus: autoAttendanceStatus ?? this.autoAttendanceStatus,
      type: type ?? this.type,
      grossMinutes: grossMinutes ?? this.grossMinutes,
      effectiveMinutes: effectiveMinutes ?? this.effectiveMinutes,
      guard: guard ?? this.guard,
      attendances: attendances ?? this.attendances,
      holiday: holiday ?? this.holiday,
      schedule: schedule ?? this.schedule,
      site: site ?? this.site,
      shifting: shifting ?? this.shifting,
      pendingManualEntryRequests: pendingManualEntryRequests ?? this.pendingManualEntryRequests,
      selfieReminders: selfieReminders ?? this.selfieReminders,
      manualEntrySource: manualEntrySource ?? this.manualEntrySource,
      manualEntryRequestedByName: manualEntryRequestedByName ?? this.manualEntryRequestedByName,
      manualEntryAppliedByName: manualEntryAppliedByName ?? this.manualEntryAppliedByName,
      hasManualEntryAction: hasManualEntryAction ?? this.hasManualEntryAction,
      manualEntryActionType: manualEntryActionType ?? this.manualEntryActionType,
      hasApprovalRejection: hasApprovalRejection ?? this.hasApprovalRejection,
      approvalRejectionActionType: approvalRejectionActionType ?? this.approvalRejectionActionType,
      latestPendingManualEntryActionType: latestPendingManualEntryActionType ?? this.latestPendingManualEntryActionType,
      manualEntryPenaltyAmount: manualEntryPenaltyAmount ?? this.manualEntryPenaltyAmount,
      dayFinalActionSource: dayFinalActionSource ?? this.dayFinalActionSource,
      dayFinalActionType: dayFinalActionType ?? this.dayFinalActionType,
      dayFinalActionPenaltyAmount: dayFinalActionPenaltyAmount ?? this.dayFinalActionPenaltyAmount,
      dayFinalActionApprovalType: dayFinalActionApprovalType ?? this.dayFinalActionApprovalType,
    );
  }
}

@JsonSerializable(includeIfNull: false)
base class AttendanceApprovalRequest extends BaseEntity {
  final int? type;
  final AttendanceApprovalStatus? siteStatus;
  final AttendanceApprovalStatus? companyStatus;
  final String? rejectionReason;
  final int? rejectionActionType;
  final num? penaltyAmount;

  AttendanceApprovalRequest({
    required super.id,
    this.type,
    this.siteStatus,
    this.companyStatus,
    this.rejectionReason,
    this.rejectionActionType,
    this.penaltyAmount,
  });

  @override
  List<Object?> get props => [
    id,
    type,
    siteStatus,
    companyStatus,
    rejectionReason,
    rejectionActionType,
    penaltyAmount,
  ];

  factory AttendanceApprovalRequest.fromJson(Map<String, dynamic> json) =>
      _$AttendanceApprovalRequestFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceApprovalRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
base class Attendance extends BaseEntity {
  final DateTime? checkIn;
  final DateTime? checkOut;
  final bool? autoCheckedOut;
  final bool? manualCheckIn;
  final bool? manualCheckOut;
  final CheckLocation? checkInLocation;
  final CheckLocation? checkOutLocation;
  final AttendanceApprovalStatus? checkInApprovalStatus;
  final AttendanceApprovalStatus? checkOutApprovalStatus;
  final AttendanceApprovalRequest? checkInApprovalRequest;
  final AttendanceApprovalRequest? checkOutApprovalRequest;
  final SelfieVerification? selfieVerifications;
  final SelfieVerification? checkOutSelfieVerifications;
  final String? manualEntryRequestedByName;
  final String? manualCheckInByName;
  final String? manualCheckOutByName;
  final num? checkInPenaltyAmount;
  final num? checkOutPenaltyAmount;

  Attendance({
    required super.id,
    this.checkIn,
    this.checkOut,
    this.autoCheckedOut,
    this.manualCheckIn,
    this.manualCheckOut,
    this.checkInLocation,
    this.checkOutLocation,
    this.checkInApprovalStatus,
    this.checkOutApprovalStatus,
    this.checkInApprovalRequest,
    this.checkOutApprovalRequest,
    this.selfieVerifications,
    this.checkOutSelfieVerifications,
    this.manualEntryRequestedByName,
    this.manualCheckInByName,
    this.manualCheckOutByName,
    this.checkInPenaltyAmount,
    this.checkOutPenaltyAmount,
  });

  @override
  List<Object?> get props => [
    id,
    checkIn,
    checkOut,
    autoCheckedOut,
    manualCheckIn,
    manualCheckOut,
    checkInLocation,
    checkOutLocation,
    checkInApprovalStatus,
    checkOutApprovalStatus,
    checkInApprovalRequest,
    checkOutApprovalRequest,
    selfieVerifications,
    checkOutSelfieVerifications,
    manualEntryRequestedByName,
    manualCheckInByName,
    manualCheckOutByName,
    checkInPenaltyAmount,
    checkOutPenaltyAmount,
  ];

  factory Attendance.fromJson(Map<String, dynamic> json) => _$AttendanceFromJson(json);

  Map<String, dynamic> toJson() => _$AttendanceToJson(this);

  Attendance copyWith({
    DateTime? checkIn,
    DateTime? checkOut,
    bool? autoCheckedOut,
    bool? manualCheckIn,
    bool? manualCheckOut,
    CheckLocation? checkInLocation,
    CheckLocation? checkOutLocation,
    AttendanceApprovalStatus? checkInApprovalStatus,
    AttendanceApprovalStatus? checkOutApprovalStatus,
    AttendanceApprovalRequest? checkInApprovalRequest,
    AttendanceApprovalRequest? checkOutApprovalRequest,
    SelfieVerification? selfieVerifications,
    SelfieVerification? checkOutSelfieVerifications,
    String? manualEntryRequestedByName,
    String? manualCheckInByName,
    String? manualCheckOutByName,
  }) {
    return Attendance(
      id: id,
      checkIn: checkIn ?? this.checkIn,
      checkOut: checkOut ?? this.checkOut,
      autoCheckedOut: autoCheckedOut ?? this.autoCheckedOut,
      manualCheckIn: manualCheckIn ?? this.manualCheckIn,
      manualCheckOut: manualCheckOut ?? this.manualCheckOut,
      checkInLocation: checkInLocation ?? this.checkInLocation,
      checkOutLocation: checkOutLocation ?? this.checkOutLocation,
      checkInApprovalStatus: checkInApprovalStatus ?? this.checkInApprovalStatus,
      checkOutApprovalStatus: checkOutApprovalStatus ?? this.checkOutApprovalStatus,
      checkInApprovalRequest: checkInApprovalRequest ?? this.checkInApprovalRequest,
      checkOutApprovalRequest: checkOutApprovalRequest ?? this.checkOutApprovalRequest,
      selfieVerifications: selfieVerifications ?? this.selfieVerifications,
      checkOutSelfieVerifications: checkOutSelfieVerifications ?? this.checkOutSelfieVerifications,
      manualEntryRequestedByName: manualEntryRequestedByName ?? this.manualEntryRequestedByName,
      manualCheckInByName: manualCheckInByName ?? this.manualCheckInByName,
      manualCheckOutByName: manualCheckOutByName ?? this.manualCheckOutByName,
    );
  }
}

@JsonSerializable(includeIfNull: false)
class CheckLocation extends Equatable {
  final Address? address;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final Location location;

  const CheckLocation({this.address, this.countryId, this.stateId, this.cityId, required this.location});

  @override
  List<Object?> get props => [address, countryId, stateId, cityId, location];

  factory CheckLocation.fromJson(Map<String, dynamic> json) => _$CheckLocationFromJson(json);

  Map<String, dynamic> toJson() => _$CheckLocationToJson(this);
}

@JsonSerializable(includeIfNull: false)
class Location extends Equatable {
  final String type;
  final List<double> coordinates;

  const Location({required this.type, required this.coordinates});

  @override
  List<Object?> get props => [type, coordinates];

  factory Location.fromJson(Map<String, dynamic> json) => _$LocationFromJson(json);

  Map<String, dynamic> toJson() => _$LocationToJson(this);
}

@JsonSerializable(includeIfNull: false)
base class Holiday extends BaseEntity {
  final String? title;
  final DateTime? date;

  Holiday({this.title, this.date, required super.id});

  @override
  List<Object?> get props => [id, title, date];

  factory Holiday.fromJson(Map<String, dynamic> json) => _$HolidayFromJson(json);

  Map<String, dynamic> toJson() => _$HolidayToJson(this);
}

@JsonSerializable(includeIfNull: false)
base class Schedule extends BaseEntity {
  final String? siteId;
  final DateTime? fromDate;
  final DateTime? toDate;

  Schedule({required super.id, this.siteId, this.fromDate, this.toDate});

  @override
  List<Object?> get props => [id, siteId, fromDate, toDate];

  factory Schedule.fromJson(Map<String, dynamic> json) => _$ScheduleFromJson(json);

  Map<String, dynamic> toJson() => _$ScheduleToJson(this);
}

@JsonSerializable(includeIfNull: false)
class SelfieVerification extends Equatable {
  final String? imageUrl;
  
  const SelfieVerification({this.imageUrl});
  
  @override
  List<Object?> get props => [imageUrl];
  
  factory SelfieVerification.fromJson(Map<String, dynamic> json) => _$SelfieVerificationFromJson(json);
  Map<String, dynamic> toJson() => _$SelfieVerificationToJson(this);
}

@JsonSerializable(includeIfNull: false)
class PendingManualEntryRequest extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final int? actionType;
  final String? checkInTime;
  final String? checkOutTime;
  final num? penaltyAmount;
  final String? requestedByName;
  
  const PendingManualEntryRequest({
    this.id,
    this.actionType,
    this.checkInTime,
    this.checkOutTime,
    this.penaltyAmount,
    this.requestedByName,
  });

  @override
  List<Object?> get props => [
    id,
    actionType,
    checkInTime,
    checkOutTime,
    penaltyAmount,
    requestedByName,
  ];

  factory PendingManualEntryRequest.fromJson(Map<String, dynamic> json) => _$PendingManualEntryRequestFromJson(json);
  Map<String, dynamic> toJson() => _$PendingManualEntryRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
base class Site extends BaseEntity {
  final String? name;
  final Address? address;

  Site({required super.id, required this.name, required this.address});

  @override
  List<Object?> get props => [id, name, address];

  factory Site.fromJson(Map<String, dynamic> json) => _$SiteFromJson(json);

  Map<String, dynamic> toJson() => _$SiteToJson(this);
}

@JsonSerializable(includeIfNull: false)
class SelfieReminder extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final DateTime? sentAt;
  final int? source;
  final int? status;
  final String? selfieImageUrl;
  final DateTime? selfieUploadedAt;

  const SelfieReminder({
    this.id,
    this.sentAt,
    this.source,
    this.status,
    this.selfieImageUrl,
    this.selfieUploadedAt,
  });

  @override
  List<Object?> get props => [
    id,
    sentAt,
    source,
    status,
    selfieImageUrl,
    selfieUploadedAt,
  ];

  factory SelfieReminder.fromJson(Map<String, dynamic> json) => _$SelfieReminderFromJson(json);
  Map<String, dynamic> toJson() => _$SelfieReminderToJson(this);
}
