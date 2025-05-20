// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'attendance_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AttendanceModel _$AttendanceModelFromJson(Map<String, dynamic> json) =>
    AttendanceModel(
      id: json['_id'] as String,
      dateTime: DateTime.parse(json['dateTime'] as String),
      location: json['location'] as String,
      duration: json['duration'] as String,
      clockIn: DateTime.parse(json['clockIn'] as String),
      clockOut: DateTime.parse(json['clockOut'] as String),
    );

Map<String, dynamic> _$AttendanceModelToJson(AttendanceModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'dateTime': instance.dateTime.toIso8601String(),
      'clockIn': instance.clockIn.toIso8601String(),
      'clockOut': instance.clockOut.toIso8601String(),
      'location': instance.location,
      'duration': instance.duration,
    };
