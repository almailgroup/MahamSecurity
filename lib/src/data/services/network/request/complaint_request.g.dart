// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'complaint_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ComplaintRequest _$ComplaintRequestFromJson(Map<String, dynamic> json) =>
    ComplaintRequest(
      complainId: json['complainId'] as String?,
      status: (json['status'] as num?)?.toInt(),
      reply: json['reply'] as String?,
      replyDocument: (json['replyDocument'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      removereplyDocument: json['removereplyDocument'] as List<dynamic>?,
    );

Map<String, dynamic> _$ComplaintRequestToJson(ComplaintRequest instance) =>
    <String, dynamic>{
      'status': ?instance.status,
      'complainId': ?instance.complainId,
      'reply': ?instance.reply,
      'replyDocument': ?instance.replyDocument,
      'removereplyDocument': ?instance.removereplyDocument,
    };
