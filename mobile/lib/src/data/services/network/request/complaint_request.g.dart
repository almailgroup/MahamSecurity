// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'complaint_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ComplaintRequest _$ComplaintRequestFromJson(Map<String, dynamic> json) =>
    ComplaintRequest(
      complainId: json['complainId'] as String?,
      subject: json['subject'] as String?,
      description: json['description'] as String?,
      complainDocument: (json['complainDocument'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      removecomplainDocument: json['removecomplainDocument'] as List<dynamic>?,
      status: (json['status'] as num?)?.toInt(),
      reply: json['reply'] as String?,
      replyDocument: (json['replyDocument'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      removereplyDocument: json['removereplyDocument'] as List<dynamic>?,
      assignToRoleId: json['assignToRoleId'] as String?,
      priority: (json['priority'] as num?)?.toInt(),
    );

Map<String, dynamic> _$ComplaintRequestToJson(ComplaintRequest instance) =>
    <String, dynamic>{
      'subject': ?instance.subject,
      'description': ?instance.description,
      'complainDocument': ?instance.complainDocument,
      'removecomplainDocument': ?instance.removecomplainDocument,
      'status': ?instance.status,
      'complainId': ?instance.complainId,
      'reply': ?instance.reply,
      'replyDocument': ?instance.replyDocument,
      'removereplyDocument': ?instance.removereplyDocument,
      'assignToRoleId': ?instance.assignToRoleId,
      'priority': ?instance.priority,
    };
