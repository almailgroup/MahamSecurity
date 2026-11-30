// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'incident_report_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IncidentReportRequest _$IncidentReportRequestFromJson(
  Map<String, dynamic> json,
) => IncidentReportRequest(
  incidentReportId: json['incidentReportId'] as String?,
  incidentTypeId: json['incidentTypeId'] as String?,
  subject: json['subject'] as String?,
  description: json['description'] as String?,
  incidentDate: json['incidentDate'] as String?,
  document: (json['document'] as List<dynamic>?)
      ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
      .toList(),
  removeDocument: json['removeDocument'] as List<dynamic>?,
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
  latitude: json['latitude'] as String?,
  longitude: json['longitude'] as String?,
  siteId: json['siteId'] as String?,
  siteResponse: json['siteResponse'] as Map<String, dynamic>?,
  companyResponse: json['companyResponse'] as Map<String, dynamic>?,
);

Map<String, dynamic> _$IncidentReportRequestToJson(
  IncidentReportRequest instance,
) => <String, dynamic>{
  'incidentReportId': ?instance.incidentReportId,
  'incidentTypeId': ?instance.incidentTypeId,
  'subject': ?instance.subject,
  'description': ?instance.description,
  'incidentDate': ?instance.incidentDate,
  'document': ?instance.document,
  'removeDocument': ?instance.removeDocument,
  'address': ?instance.address,
  'latitude': ?instance.latitude,
  'longitude': ?instance.longitude,
  'siteId': ?instance.siteId,
  'siteResponse': ?instance.siteResponse,
  'companyResponse': ?instance.companyResponse,
};
