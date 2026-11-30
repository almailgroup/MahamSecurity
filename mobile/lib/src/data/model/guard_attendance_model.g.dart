// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard_attendance_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GuardAttendanceModel _$GuardAttendanceModelFromJson(
  Map<String, dynamic> json,
) => GuardAttendanceModel(
  data: (json['data'] as List<dynamic>)
      .map((e) => GuardAttendanceData.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$GuardAttendanceModelToJson(
  GuardAttendanceModel instance,
) => <String, dynamic>{'data': instance.data};

GuardAttendanceData _$GuardAttendanceDataFromJson(Map<String, dynamic> json) =>
    GuardAttendanceData(
      id: json['_id'] as String?,
      date: json['date'] == null
          ? null
          : DateTime.parse(json['date'] as String),
      status: (json['status'] as num?)?.toInt(),
      type: (json['type'] as num?)?.toInt(),
      grossMinutes: (json['grossMinutes'] as num?)?.toInt(),
      autoAttendanceStatus: (json['autoAttendanceStatus'] as num?)?.toInt(),
      effectiveMinutes: (json['effectiveMinutes'] as num?)?.toInt(),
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
          : Shifting.fromJson(json['shifting'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$GuardAttendanceDataToJson(
  GuardAttendanceData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'date': instance.date?.toIso8601String(),
  'status': instance.status,
  'type': instance.type,
  'grossMinutes': instance.grossMinutes,
  'effectiveMinutes': instance.effectiveMinutes,
  'autoAttendanceStatus': instance.autoAttendanceStatus,
  'attendances': instance.attendances,
  'holiday': instance.holiday,
  'schedule': instance.schedule,
  'site': instance.site,
  'shifting': instance.shifting,
};

Holiday _$HolidayFromJson(Map<String, dynamic> json) => Holiday(
  id: json['_id'] as String?,
  title: json['title'] as String?,
  date: json['date'] == null ? null : DateTime.parse(json['date'] as String),
);

Map<String, dynamic> _$HolidayToJson(Holiday instance) => <String, dynamic>{
  '_id': instance.id,
  'title': instance.title,
  'date': instance.date?.toIso8601String(),
};

Schedule _$ScheduleFromJson(Map<String, dynamic> json) => Schedule(
  id: json['_id'] as String?,
  fromDate: json['fromDate'] == null
      ? null
      : DateTime.parse(json['fromDate'] as String),
  toDate: json['toDate'] == null
      ? null
      : DateTime.parse(json['toDate'] as String),
);

Map<String, dynamic> _$ScheduleToJson(Schedule instance) => <String, dynamic>{
  '_id': instance.id,
  'fromDate': instance.fromDate?.toIso8601String(),
  'toDate': instance.toDate?.toIso8601String(),
};

Site _$SiteFromJson(Map<String, dynamic> json) => Site(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SiteToJson(Site instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'address': instance.address,
};

Shifting _$ShiftingFromJson(Map<String, dynamic> json) => Shifting(
  id: json['_id'] as String?,
  shiftName: json['shiftName'] as String?,
  startTime: json['startTime'] as String?,
  endTime: json['endTime'] as String?,
);

Map<String, dynamic> _$ShiftingToJson(Shifting instance) => <String, dynamic>{
  '_id': instance.id,
  'shiftName': instance.shiftName,
  'startTime': instance.startTime,
  'endTime': instance.endTime,
};
