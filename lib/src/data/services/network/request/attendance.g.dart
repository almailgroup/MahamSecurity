// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceRequest _$AttendanceRequestFromJson(Map<String, dynamic> json) =>
    AttendanceRequest(
      guardId: json['guardId'] as String?,
      schedulingId: json['schedulingId'] as String?,
      date: json['date'] as String?,
      checkInTime: json['checkInTime'] as String?,
      checkOutTime: json['checkOutTime'] as String?,
    );

Map<String, dynamic> _$AttendanceRequestToJson(AttendanceRequest instance) =>
    <String, dynamic>{
      'guardId': ?instance.guardId,
      'schedulingId': ?instance.schedulingId,
      'date': ?instance.date,
      'checkInTime': ?instance.checkInTime,
      'checkOutTime': ?instance.checkOutTime,
    };

UpdateAttendanceRequest _$UpdateAttendanceRequestFromJson(
  Map<String, dynamic> json,
) => UpdateAttendanceRequest(
  type: (json['type'] as num?)?.toInt(),
  attendanceId: json['attendanceId'] as String?,
  date: json['date'] as String?,
  time: json['time'] as String?,
);

Map<String, dynamic> _$UpdateAttendanceRequestToJson(
  UpdateAttendanceRequest instance,
) => <String, dynamic>{
  'type': ?instance.type,
  'attendanceId': ?instance.attendanceId,
  'date': ?instance.date,
  'time': ?instance.time,
};
