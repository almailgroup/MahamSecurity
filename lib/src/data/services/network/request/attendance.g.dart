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
      if (instance.guardId case final value?) 'guardId': value,
      if (instance.schedulingId case final value?) 'schedulingId': value,
      if (instance.date case final value?) 'date': value,
      if (instance.checkInTime case final value?) 'checkInTime': value,
      if (instance.checkOutTime case final value?) 'checkOutTime': value,
    };

UpdateAttendanceRequest _$UpdateAttendanceRequestFromJson(
        Map<String, dynamic> json) =>
    UpdateAttendanceRequest(
      type: (json['type'] as num?)?.toInt(),
      attendanceId: json['attendanceId'] as String?,
      date: json['date'] as String?,
      time: json['time'] as String?,
    );

Map<String, dynamic> _$UpdateAttendanceRequestToJson(
        UpdateAttendanceRequest instance) =>
    <String, dynamic>{
      if (instance.type case final value?) 'type': value,
      if (instance.attendanceId case final value?) 'attendanceId': value,
      if (instance.date case final value?) 'date': value,
      if (instance.time case final value?) 'time': value,
    };
