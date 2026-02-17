// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceResponse _$AttendanceResponseFromJson(Map<String, dynamic> json) =>
    AttendanceResponse(
      id: json['_id'] as String,
      date: json['date'] == null
          ? null
          : DateTime.parse(json['date'] as String),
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
