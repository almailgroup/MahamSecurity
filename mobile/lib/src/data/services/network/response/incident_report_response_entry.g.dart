// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'incident_report_response_entry.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IncidentReportResponseEntry _$IncidentReportResponseEntryFromJson(
  Map<String, dynamic> json,
) => IncidentReportResponseEntry(
  action: json['action'] as String?,
  response: json['response'] as String?,
  document: (json['document'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
);

Map<String, dynamic> _$IncidentReportResponseEntryToJson(
  IncidentReportResponseEntry instance,
) => <String, dynamic>{
  'action': instance.action,
  'response': instance.response,
  'document': instance.document,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
};
