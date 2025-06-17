// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceResponse _$AttendanceResponseFromJson(Map<String, dynamic> json) =>
    AttendanceResponse(
      id: json['_id'] as String,
      date:
          json['date'] == null ? null : DateTime.parse(json['date'] as String),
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
    );

Map<String, dynamic> _$AttendanceResponseToJson(AttendanceResponse instance) =>
    <String, dynamic>{
      '_id': instance.id,
      if (instance.date?.toIso8601String() case final value?) 'date': value,
      if (instance.status case final value?) 'status': value,
      if (instance.autoAttendanceStatus case final value?)
        'autoAttendanceStatus': value,
      if (instance.type case final value?) 'type': value,
      if (instance.grossMinutes case final value?) 'grossMinutes': value,
      if (instance.effectiveMinutes case final value?)
        'effectiveMinutes': value,
      if (instance.guard case final value?) 'guard': value,
      if (instance.attendances case final value?) 'attendances': value,
      if (instance.holiday case final value?) 'holiday': value,
      if (instance.schedule case final value?) 'schedule': value,
      if (instance.site case final value?) 'site': value,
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
          : CheckLocation.fromJson(
              json['checkInLocation'] as Map<String, dynamic>),
      checkOutLocation: json['checkOutLocation'] == null
          ? null
          : CheckLocation.fromJson(
              json['checkOutLocation'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AttendanceToJson(Attendance instance) =>
    <String, dynamic>{
      '_id': instance.id,
      if (instance.checkIn?.toIso8601String() case final value?)
        'checkIn': value,
      if (instance.checkOut?.toIso8601String() case final value?)
        'checkOut': value,
      if (instance.autoCheckedOut case final value?) 'autoCheckedOut': value,
      if (instance.manualCheckIn case final value?) 'manualCheckIn': value,
      if (instance.manualCheckOut case final value?) 'manualCheckOut': value,
      if (instance.checkInLocation case final value?) 'checkInLocation': value,
      if (instance.checkOutLocation case final value?)
        'checkOutLocation': value,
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
      if (instance.address case final value?) 'address': value,
      if (instance.countryId case final value?) 'countryId': value,
      if (instance.stateId case final value?) 'stateId': value,
      if (instance.cityId case final value?) 'cityId': value,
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
      date:
          json['date'] == null ? null : DateTime.parse(json['date'] as String),
      id: json['_id'] as String,
    );

Map<String, dynamic> _$HolidayToJson(Holiday instance) => <String, dynamic>{
      '_id': instance.id,
      if (instance.title case final value?) 'title': value,
      if (instance.date?.toIso8601String() case final value?) 'date': value,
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
      if (instance.siteId case final value?) 'siteId': value,
      if (instance.fromDate?.toIso8601String() case final value?)
        'fromDate': value,
      if (instance.toDate?.toIso8601String() case final value?) 'toDate': value,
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
      if (instance.name case final value?) 'name': value,
      if (instance.address case final value?) 'address': value,
    };
