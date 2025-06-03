// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'shifting.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeleteShiftingRequest _$DeleteShiftingRequestFromJson(
        Map<String, dynamic> json) =>
    DeleteShiftingRequest(
      shiftingId: json['shiftingId'] as String,
    );

Map<String, dynamic> _$DeleteShiftingRequestToJson(
        DeleteShiftingRequest instance) =>
    <String, dynamic>{
      'shiftingId': instance.shiftingId,
    };

ShiftingRequest _$ShiftingRequestFromJson(Map<String, dynamic> json) =>
    ShiftingRequest(
      shiftingId: json['shiftingId'] as String?,
      siteId: json['siteId'] as String?,
      shiftName: json['shiftName'] as String?,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
    );

Map<String, dynamic> _$ShiftingRequestToJson(ShiftingRequest instance) =>
    <String, dynamic>{
      'shiftingId': instance.shiftingId,
      'siteId': instance.siteId,
      'shiftName': instance.shiftName,
      'startTime': instance.startTime,
      'endTime': instance.endTime,
    };
