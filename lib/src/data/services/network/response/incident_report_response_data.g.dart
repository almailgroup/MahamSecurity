// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'incident_report_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IncidentReportResponseData _$IncidentReportResponseDataFromJson(
  Map<String, dynamic> json,
) => IncidentReportResponseData(
  id: json['_id'] as String?,
  incidentType: IncidentTypeModel.fromJsonAny(json['incidentTypeId']),
  subject: json['subject'] as String?,
  description: json['description'] as String?,
  incidentDate: json['incidentDate'] == null
      ? null
      : DateTime.parse(json['incidentDate'] as String),
  status: json['status'] as String?,
  siteStatus: json['siteStatus'] as String?,
  companyStatus: json['companyStatus'] as String?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  document: (json['document'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
  location: json['location'] == null
      ? null
      : IncidentReportLocation.fromJson(
          json['location'] as Map<String, dynamic>,
        ),
  latitude: json['latitude'] as String?,
  longitude: json['longitude'] as String?,
  siteId: json['siteId'] == null
      ? null
      : UserData.fromJson(json['siteId'] as Map<String, dynamic>),
  companyId: json['companyId'] == null
      ? null
      : UserData.fromJson(json['companyId'] as Map<String, dynamic>),
  guardId: json['guardId'] == null
      ? null
      : UserData.fromJson(json['guardId'] as Map<String, dynamic>),
  siteSupervisors: (json['siteSupervisors'] as List<dynamic>?)
      ?.map((e) => UserData.fromJson(e as Map<String, dynamic>))
      .toList(),
  siteResponse: (json['siteResponse'] as List<dynamic>?)
      ?.map(
        (e) => IncidentReportResponseEntry.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  companyResponse: (json['companyResponse'] as List<dynamic>?)
      ?.map(
        (e) => IncidentReportResponseEntry.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  assignType: incidentAssignTypeFromJson(json['assignType']),
  createdByType: incidentAssignTypeFromJson(json['createdByType']),
  assignedRoleName: incidentAssignedRoleNameFromJson(
    json['assignedToRoleData'],
  ),
  assignedUserNames: json['assignedToUsers'] == null
      ? const []
      : incidentAssignedUserNamesFromJson(json['assignedToUsers']),
  assignedToUserIds: json['assignedTo'] == null
      ? const []
      : incidentAssignedUserIdsFromJson(json['assignedTo']),
  assignedToRoleId: readApiId(json['assignedToRoleId']),
);

Map<String, dynamic> _$IncidentReportResponseDataToJson(
  IncidentReportResponseData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'incidentTypeId': IncidentTypeModel.toJsonAny(instance.incidentType),
  'subject': instance.subject,
  'description': instance.description,
  'incidentDate': instance.incidentDate?.toIso8601String(),
  'status': instance.status,
  'siteStatus': instance.siteStatus,
  'companyStatus': instance.companyStatus,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'document': instance.document,
  'address': instance.address,
  'location': instance.location,
  'latitude': instance.latitude,
  'longitude': instance.longitude,
  'siteId': instance.siteId,
  'companyId': instance.companyId,
  'guardId': instance.guardId,
  'siteSupervisors': instance.siteSupervisors,
  'siteResponse': instance.siteResponse,
  'companyResponse': instance.companyResponse,
  'assignType': instance.assignType,
  'createdByType': instance.createdByType,
  'assignedToRoleData': instance.assignedRoleName,
  'assignedToUsers': instance.assignedUserNames,
  'assignedTo': instance.assignedToUserIds,
  'assignedToRoleId': instance.assignedToRoleId,
};
