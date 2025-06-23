// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'complaint_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ComplaintResponseData _$ComplaintResponseDataFromJson(
        Map<String, dynamic> json) =>
    ComplaintResponseData(
      id: json['_id'] as String?,
      subject: json['subject'] as String?,
      description: json['description'] as String?,
      status: $enumDecodeNullable(_$ComplaintStatusEnumMap, json['status']),
      reply: json['reply'] as String?,
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      user: json['user'] == null
          ? null
          : UserData.fromJson(json['user'] as Map<String, dynamic>),
      documents: (json['documents'] as List<dynamic>?)
          ?.map(
              (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
          .toList(),
      replyDocuments: (json['replyDocuments'] as List<dynamic>?)
          ?.map(
              (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$ComplaintResponseDataToJson(
        ComplaintResponseData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'subject': instance.subject,
      'description': instance.description,
      'status': _$ComplaintStatusEnumMap[instance.status],
      'reply': instance.reply,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'user': instance.user,
      'documents': instance.documents,
      'replyDocuments': instance.replyDocuments,
    };

const _$ComplaintStatusEnumMap = {
  ComplaintStatus.pending: 1,
  ComplaintStatus.inProgress: 2,
  ComplaintStatus.resolved: 3,
  ComplaintStatus.closed: 4,
};
