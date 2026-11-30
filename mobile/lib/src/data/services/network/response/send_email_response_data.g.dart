// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_email_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendEmailTargetData _$SendEmailTargetDataFromJson(Map<String, dynamic> json) =>
    SendEmailTargetData(
      id: json['id'] as String?,
      name: json['name'] as String?,
    );

Map<String, dynamic> _$SendEmailTargetDataToJson(
  SendEmailTargetData instance,
) => <String, dynamic>{'id': instance.id, 'name': instance.name};

SendEmailRecipientData _$SendEmailRecipientDataFromJson(
  Map<String, dynamic> json,
) => SendEmailRecipientData(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  userType: (json['userType'] as num?)?.toInt(),
);

Map<String, dynamic> _$SendEmailRecipientDataToJson(
  SendEmailRecipientData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'userType': instance.userType,
};

SendEmailAttachmentData _$SendEmailAttachmentDataFromJson(
  Map<String, dynamic> json,
) => SendEmailAttachmentData(
  path: json['path'] as String?,
  fileName: json['fileName'] as String?,
  mimeType: json['mimeType'] as String?,
  size: (json['size'] as num?)?.toInt(),
);

Map<String, dynamic> _$SendEmailAttachmentDataToJson(
  SendEmailAttachmentData instance,
) => <String, dynamic>{
  'path': instance.path,
  'fileName': instance.fileName,
  'mimeType': instance.mimeType,
  'size': instance.size,
};

SendEmailData _$SendEmailDataFromJson(
  Map<String, dynamic> json,
) => SendEmailData(
  id: json['_id'] as String?,
  targetType: json['targetType'] as String?,
  subject: json['subject'] as String?,
  description: json['description'] as String?,
  selectedTargets:
      (json['selectedTargets'] as List<dynamic>?)
          ?.map((e) => SendEmailTargetData.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const [],
  recipients:
      (json['recipients'] as List<dynamic>?)
          ?.map(
            (e) => SendEmailRecipientData.fromJson(e as Map<String, dynamic>),
          )
          .toList() ??
      const [],
  recipientCount: (json['recipientCount'] as num?)?.toInt() ?? 0,
  contents: (json['contents'] as Map<String, dynamic>?)?.map(
    (k, e) =>
        MapEntry(k, SendEmailContentData.fromJson(e as Map<String, dynamic>)),
  ),
  attachments:
      (json['attachments'] as List<dynamic>?)
          ?.map(
            (e) => SendEmailAttachmentData.fromJson(e as Map<String, dynamic>),
          )
          .toList() ??
      const [],
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$SendEmailDataToJson(SendEmailData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'targetType': instance.targetType,
      'subject': instance.subject,
      'description': instance.description,
      'selectedTargets': instance.selectedTargets,
      'recipients': instance.recipients,
      'recipientCount': instance.recipientCount,
      'contents': instance.contents,
      'attachments': instance.attachments,
      'createdAt': instance.createdAt?.toIso8601String(),
    };
