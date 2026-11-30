// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_notification_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendNotificationTargetData _$SendNotificationTargetDataFromJson(
  Map<String, dynamic> json,
) => SendNotificationTargetData(
  id: json['id'] as String?,
  name: json['name'] as String?,
);

Map<String, dynamic> _$SendNotificationTargetDataToJson(
  SendNotificationTargetData instance,
) => <String, dynamic>{'id': instance.id, 'name': instance.name};

SendNotificationRecipientData _$SendNotificationRecipientDataFromJson(
  Map<String, dynamic> json,
) => SendNotificationRecipientData(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  userType: (json['userType'] as num?)?.toInt(),
);

Map<String, dynamic> _$SendNotificationRecipientDataToJson(
  SendNotificationRecipientData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'userType': instance.userType,
};

SendNotificationData _$SendNotificationDataFromJson(
  Map<String, dynamic> json,
) => SendNotificationData(
  id: json['_id'] as String?,
  message: json['message'] as String?,
  targetType: json['targetType'] as String?,
  title: json['title'] as String?,
  description: json['description'] as String?,
  selectedTargets:
      (json['selectedTargets'] as List<dynamic>?)
          ?.map(
            (e) =>
                SendNotificationTargetData.fromJson(e as Map<String, dynamic>),
          )
          .toList() ??
      const [],
  recipients:
      (json['recipients'] as List<dynamic>?)
          ?.map(
            (e) => SendNotificationRecipientData.fromJson(
              e as Map<String, dynamic>,
            ),
          )
          .toList() ??
      const [],
  recipientCount: (json['recipientCount'] as num?)?.toInt() ?? 0,
  contents: (json['contents'] as Map<String, dynamic>?)?.map(
    (k, e) => MapEntry(
      k,
      SendNotificationContentData.fromJson(e as Map<String, dynamic>),
    ),
  ),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$SendNotificationDataToJson(
  SendNotificationData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'message': instance.message,
  'targetType': instance.targetType,
  'title': instance.title,
  'description': instance.description,
  'selectedTargets': instance.selectedTargets,
  'recipients': instance.recipients,
  'recipientCount': instance.recipientCount,
  'contents': instance.contents,
  'createdAt': instance.createdAt?.toIso8601String(),
};
