// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'incident_report_location.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IncidentReportLocation _$IncidentReportLocationFromJson(
  Map<String, dynamic> json,
) => IncidentReportLocation(
  type: json['type'] as String?,
  coordinates: (json['coordinates'] as List<dynamic>?)
      ?.map((e) => (e as num).toDouble())
      .toList(),
);

Map<String, dynamic> _$IncidentReportLocationToJson(
  IncidentReportLocation instance,
) => <String, dynamic>{
  'type': instance.type,
  'coordinates': instance.coordinates,
};
