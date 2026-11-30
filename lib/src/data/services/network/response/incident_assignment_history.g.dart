// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'incident_assignment_history.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

IncidentAssignmentHistory _$IncidentAssignmentHistoryFromJson(
  Map<String, dynamic> json,
) => IncidentAssignmentHistory(
  id: json['_id'] as String?,
  incidentReportId: json['incidentReportId'] as String?,
  roleCode: json['roleCode'] as String?,
  action: json['action'] as String?,
  assignedTo: (json['assignedTo'] as List<dynamic>?)
      ?.map((e) => AssignedUser.fromJson(e as Map<String, dynamic>))
      .toList(),
  assignedBy: json['assignedBy'] == null
      ? null
      : AssignedUser.fromJson(json['assignedBy'] as Map<String, dynamic>),
  assignmentNotes: json['assignmentNotes'] as String?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$IncidentAssignmentHistoryToJson(
  IncidentAssignmentHistory instance,
) => <String, dynamic>{
  '_id': instance.id,
  'incidentReportId': instance.incidentReportId,
  'roleCode': instance.roleCode,
  'action': instance.action,
  'assignedTo': instance.assignedTo,
  'assignedBy': instance.assignedBy,
  'assignmentNotes': instance.assignmentNotes,
  'createdAt': instance.createdAt?.toIso8601String(),
};

AssignedUser _$AssignedUserFromJson(Map<String, dynamic> json) => AssignedUser(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$AssignedUserToJson(AssignedUser instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'profileImage': instance.profileImage,
    };
