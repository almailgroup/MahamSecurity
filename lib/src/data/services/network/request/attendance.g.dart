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
