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
      if (instance.status case final value?) 'status': value,
      if (instance.complainId case final value?) 'complainId': value,
      if (instance.reply case final value?) 'reply': value,
      if (instance.replyDocument case final value?) 'replyDocument': value,
      if (instance.removereplyDocument case final value?)
        'removereplyDocument': value,
    };
