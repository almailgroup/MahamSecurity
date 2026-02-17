import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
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
    );
  }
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

  Attendance({
    required super.id,
    this.checkIn,
    this.checkOut,
    this.autoCheckedOut,
    this.manualCheckIn,
    this.manualCheckOut,
    this.checkInLocation,
    this.checkOutLocation,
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
base class Site extends BaseEntity {
  final String? name;
  final Address? address;

  Site({required super.id, required this.name, required this.address});

  @override
  List<Object?> get props => [id, name, address];

  factory Site.fromJson(Map<String, dynamic> json) => _$SiteFromJson(json);

  Map<String, dynamic> toJson() => _$SiteToJson(this);
}
