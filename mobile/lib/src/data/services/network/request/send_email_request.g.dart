// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_email_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendEmailAttachmentRequest _$SendEmailAttachmentRequestFromJson(
  Map<String, dynamic> json,
) => SendEmailAttachmentRequest(
  path: json['path'] as String,
  fileName: json['fileName'] as String?,
  mimeType: json['mimeType'] as String?,
  size: (json['size'] as num?)?.toInt(),
);

Map<String, dynamic> _$SendEmailAttachmentRequestToJson(
  SendEmailAttachmentRequest instance,
) => <String, dynamic>{
  'path': instance.path,
  'fileName': ?instance.fileName,
  'mimeType': ?instance.mimeType,
  'size': ?instance.size,
};

SendEmailContentData _$SendEmailContentDataFromJson(
  Map<String, dynamic> json,
) => SendEmailContentData(
  subject: json['subject'] as String?,
  description: json['description'] as String?,
);

Map<String, dynamic> _$SendEmailContentDataToJson(
  SendEmailContentData instance,
) => <String, dynamic>{
  'subject': instance.subject,
  'description': instance.description,
};

SendEmailRequest _$SendEmailRequestFromJson(
  Map<String, dynamic> json,
) => SendEmailRequest(
  targetType: json['targetType'] as String,
  roleIds: (json['roleIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  siteIds: (json['siteIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  guardIds: (json['guardIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  contents: (json['contents'] as Map<String, dynamic>).map(
    (k, e) =>
        MapEntry(k, SendEmailContentData.fromJson(e as Map<String, dynamic>)),
  ),
  attachments:
      (json['attachments'] as List<dynamic>?)
          ?.map(
            (e) =>
                SendEmailAttachmentRequest.fromJson(e as Map<String, dynamic>),
          )
          .toList() ??
      const [],
);

Map<String, dynamic> _$SendEmailRequestToJson(SendEmailRequest instance) =>
    <String, dynamic>{
      'targetType': instance.targetType,
      'roleIds': ?instance.roleIds,
      'siteIds': ?instance.siteIds,
      'guardIds': ?instance.guardIds,
      'contents': instance.contents,
      'attachments': instance.attachments,
    };
