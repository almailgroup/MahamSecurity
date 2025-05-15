// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NotificationData _$NotificationDataFromJson(Map<String, dynamic> json) =>
    NotificationData(
      id: json['_id'] as String,
      message: json['message'] as String,
      title: json['title'] as String,
      notificationType: (json['notificationType'] as num).toInt(),
      isRead: json['isRead'] as bool,
      data: json['data'] as String?,
      createdAt: parseUtcDateTime(json['createdAt'] as String),
      updatedAt: parseUtcDateTime(json['updatedAt'] as String),
    );

Map<String, dynamic> _$NotificationDataToJson(NotificationData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'message': instance.message,
      'title': instance.title,
      'notificationType': instance.notificationType,
      'isRead': instance.isRead,
      'data': instance.data,
      'createdAt': toUtcDateTimeString(instance.createdAt),
      'updatedAt': toUtcDateTimeString(instance.updatedAt),
    };
