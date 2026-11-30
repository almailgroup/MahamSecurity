// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'visitor_scan_history_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorScanHistoryData _$VisitorScanHistoryDataFromJson(
  Map<String, dynamic> json,
) => VisitorScanHistoryData(
  id: json['_id'] as String,
  visitor: json['visitor'] as String?,
  location: json['location'] as String?,
  scanTime: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  scannedBy: json['scannedBy'] == null
      ? null
      : ScannedByUser.fromJson(json['scannedBy'] as Map<String, dynamic>),
);

Map<String, dynamic> _$VisitorScanHistoryDataToJson(
  VisitorScanHistoryData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'visitor': instance.visitor,
  'location': instance.location,
  'createdAt': instance.scanTime?.toIso8601String(),
  'scannedBy': instance.scannedBy,
};

ScannedByUser _$ScannedByUserFromJson(Map<String, dynamic> json) =>
    ScannedByUser(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      userType: (json['userType'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ScannedByUserToJson(ScannedByUser instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'userType': instance.userType,
    };
