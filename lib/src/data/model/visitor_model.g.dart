// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visitor_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorData _$VisitorDataFromJson(Map<String, dynamic> json) => VisitorData(
  id: json['_id'] as String,
  fullName: json['fullName'] as String,
  mobileNumber: json['mobileNumber'] as String,
  purposeOfVisit: json['purposeOfVisit'] as String,
  dateTime: DateTime.parse(json['dateTime'] as String),
  vehicleType: json['vehicleType'] as String,
  vehicleNumber: json['vehicleNumber'] as String,
  createdAt: parseUtcDateTime(json['createdAt'] as String),
  updatedAt: parseUtcDateTime(json['updatedAt'] as String),
);

Map<String, dynamic> _$VisitorDataToJson(VisitorData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'fullName': instance.fullName,
      'mobileNumber': instance.mobileNumber,
      'purposeOfVisit': instance.purposeOfVisit,
      'dateTime': instance.dateTime.toIso8601String(),
      'vehicleType': instance.vehicleType,
      'vehicleNumber': instance.vehicleNumber,
      'createdAt': toUtcDateTimeString(instance.createdAt),
      'updatedAt': toUtcDateTimeString(instance.updatedAt),
    };
