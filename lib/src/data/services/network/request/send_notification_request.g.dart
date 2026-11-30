// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_notification_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendNotificationContentData _$SendNotificationContentDataFromJson(
  Map<String, dynamic> json,
) => SendNotificationContentData(
  title: json['title'] as String?,
  description: json['description'] as String?,
);

Map<String, dynamic> _$SendNotificationContentDataToJson(
  SendNotificationContentData instance,
) => <String, dynamic>{
  'title': instance.title,
  'description': instance.description,
};

SendNotificationRequest _$SendNotificationRequestFromJson(
  Map<String, dynamic> json,
) => SendNotificationRequest(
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
    (k, e) => MapEntry(
      k,
      SendNotificationContentData.fromJson(e as Map<String, dynamic>),
    ),
  ),
);

Map<String, dynamic> _$SendNotificationRequestToJson(
  SendNotificationRequest instance,
) => <String, dynamic>{
  'targetType': instance.targetType,
  'roleIds': ?instance.roleIds,
  'siteIds': ?instance.siteIds,
  'guardIds': ?instance.guardIds,
  'contents': instance.contents,
};
