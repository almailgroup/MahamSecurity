import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'guard_attendance_model.g.dart';

@JsonSerializable()
class GuardAttendanceModel {
  List<GuardAttendanceData> data;

  GuardAttendanceModel({required this.data});

  Map<String, dynamic> toJson() => _$GuardAttendanceModelToJson(this);

  factory GuardAttendanceModel.fromJson(Map<String, dynamic> json) => _$GuardAttendanceModelFromJson(json);
}

@JsonSerializable()
class GuardAttendanceData {
  @JsonKey(name: '_id')
  String? id;
  DateTime? date;
  int? status;
  int? type;
  int? grossMinutes;
  int? effectiveMinutes;
  int? autoAttendanceStatus;
  List<Attendance>? attendances;
  Holiday? holiday;
  Schedule? schedule;
  Site? site;
  Shifting? shifting;

  GuardAttendanceData({
    this.id,
    this.date,
    this.status,
    this.type,
    this.grossMinutes,
    this.autoAttendanceStatus,
    this.effectiveMinutes,
    this.attendances,
    this.holiday,
    this.schedule,
    this.site,
    this.shifting,
  });

  List<Object?> get props => [
    id,
    date,
    status,
    type,
    grossMinutes,
    effectiveMinutes,
    attendances,
    holiday,
    schedule,
    site,
    shifting,
    autoAttendanceStatus,
  ];

  GuardAttendanceData copyWith({
    String? id,
    DateTime? date,
    int? status,
    int? type,
    int? grossMinutes,
    int? effectiveMinutes,
    List<Attendance>? attendances,
    Holiday? holiday,
    Schedule? schedule,
    Site? site,
    int? autoAttendanceStatus,
    Shifting? shifting,
  }) => GuardAttendanceData(
    id: id ?? this.id,
    date: date ?? this.date,
    status: status ?? this.status,
    type: type ?? this.type,
    grossMinutes: grossMinutes ?? this.grossMinutes,
    effectiveMinutes: effectiveMinutes ?? this.effectiveMinutes,
    attendances: attendances ?? this.attendances,
    holiday: holiday ?? this.holiday,
    schedule: schedule ?? this.schedule,
    site: site ?? this.site,
    shifting: shifting ?? this.shifting,
    autoAttendanceStatus: autoAttendanceStatus ?? this.autoAttendanceStatus,
  );

  Map<String, dynamic> toJson() => _$GuardAttendanceDataToJson(this);

  factory GuardAttendanceData.fromJson(Map<String, dynamic> json) => _$GuardAttendanceDataFromJson(json);
}

@JsonSerializable()
class Attendance {
  @JsonKey(name: '_id')
  final String? id;
  final DateTime? checkIn;
  final DateTime? checkOut;
  final bool? autoCheckedOut;
  final bool? manualCheckIn;
  final bool? manualCheckOut;
  final CheckLocation? checkInLocation;
  final CheckLocation? checkOutLocation;

  Attendance({
    this.id,
    this.checkIn,
    this.checkOut,
    this.autoCheckedOut,
    this.manualCheckIn,
    this.manualCheckOut,
    this.checkInLocation,
    this.checkOutLocation,
  });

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

  Attendance copyWith({
    String? id,
    DateTime? checkIn,
    DateTime? checkOut,
    bool? autoCheckedOut,
    bool? manualCheckIn,
    bool? manualCheckOut,
    CheckLocation? checkInLocation,
    CheckLocation? checkOutLocation,
  }) => Attendance(
    id: id ?? this.id,
    checkIn: checkIn ?? this.checkIn,
    checkOut: checkOut ?? this.checkOut,
    autoCheckedOut: autoCheckedOut ?? this.autoCheckedOut,
    manualCheckIn: manualCheckIn ?? this.manualCheckIn,
    manualCheckOut: manualCheckOut ?? this.manualCheckOut,
    checkInLocation: checkInLocation ?? this.checkInLocation,
    checkOutLocation: checkOutLocation ?? this.checkOutLocation,
  );

  Map<String, dynamic> toJson() => _$AttendanceToJson(this);

  factory Attendance.fromJson(Map<String, dynamic> json) => _$AttendanceFromJson(json);
}

@JsonSerializable()
class CheckLocation {
  AddressModel? address;
  String? countryId;
  String? stateId;
  String? cityId;
  Location? location;

  CheckLocation({this.address, this.countryId, this.stateId, this.cityId, this.location});

  List<Object?> get props => [address, countryId, stateId, cityId, location];

  CheckLocation copyWith({
    AddressModel? address,
    String? countryId,
    String? stateId,
    String? cityId,
    Location? location,
  }) => CheckLocation(
    address: address ?? this.address,
    countryId: countryId ?? this.countryId,
    stateId: stateId ?? this.stateId,
    cityId: cityId ?? this.cityId,
    location: location ?? this.location,
  );

  Map<String, dynamic> toJson() => _$CheckLocationToJson(this);

  factory CheckLocation.fromJson(Map<String, dynamic> json) => _$CheckLocationFromJson(json);
}

@JsonSerializable()
class Location {
  String? type;
  List<double>? coordinates;

  Location({this.type, this.coordinates});

  List<Object?> get props => [type, coordinates];

  Location copyWith({String? type, List<double>? coordinates}) =>
      Location(type: type ?? this.type, coordinates: coordinates ?? this.coordinates);

  Map<String, dynamic> toJson() => _$LocationToJson(this);

  factory Location.fromJson(Map<String, dynamic> json) => _$LocationFromJson(json);
}

@JsonSerializable()
class Holiday {
  @JsonKey(name: '_id')
  String? id;
  String? title;
  DateTime? date;

  Holiday({this.id, this.title, this.date});

  List<Object?> get props => [id, date, title];

  Holiday copyWith({String? id, String? title, DateTime? date}) =>
      Holiday(id: id ?? this.id, title: title ?? this.title, date: date ?? this.date);

  Map<String, dynamic> toJson() => _$HolidayToJson(this);

  factory Holiday.fromJson(Map<String, dynamic> json) => _$HolidayFromJson(json);
}

@JsonSerializable()
class Schedule {
  @JsonKey(name: '_id')
  String? id;
  DateTime? fromDate;
  DateTime? toDate;

  Schedule({this.id, this.fromDate, this.toDate});

  List<Object?> get props => [id, fromDate, toDate];

  Schedule copyWith({String? id, DateTime? fromDate, DateTime? toDate}) =>
      Schedule(id: id ?? this.id, fromDate: fromDate ?? this.fromDate, toDate: toDate ?? this.toDate);

  Map<String, dynamic> toJson() => _$ScheduleToJson(this);

  factory Schedule.fromJson(Map<String, dynamic> json) => _$ScheduleFromJson(json);
}

@JsonSerializable()
class Site {
  @JsonKey(name: '_id')
  String? id;
  String? name;
  AddressModel? address;

  Site({this.id, this.name, this.address});

  List<Object?> get props => [id, name, address];

  Site copyWith({String? id, DateTime? fromDate, DateTime? toDate}) =>
      Site(id: id ?? this.id, name: name ?? name, address: address ?? address);

  Map<String, dynamic> toJson() => _$SiteToJson(this);

  factory Site.fromJson(Map<String, dynamic> json) => _$SiteFromJson(json);
}

@JsonSerializable()
class Shifting {
  @JsonKey(name: '_id')
  String? id;
  String? shiftName;
  String? startTime;
  String? endTime;

  Shifting({this.id, this.shiftName, this.startTime, this.endTime});

  List<Object?> get props => [id, shiftName, startTime, endTime];

  Shifting copyWith({String? id, DateTime? fromDate, DateTime? toDate}) => Shifting(
    id: id ?? this.id,
    shiftName: shiftName ?? shiftName,
    startTime: startTime ?? startTime,
    endTime: endTime ?? endTime,
  );

  Map<String, dynamic> toJson() => _$ShiftingToJson(this);

  factory Shifting.fromJson(Map<String, dynamic> json) => _$ShiftingFromJson(json);
}
