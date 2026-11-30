// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sos_history_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SosHistoryResponse _$SosHistoryResponseFromJson(Map<String, dynamic> json) =>
    SosHistoryResponse(
      id: json['_id'] as String?,
      userId: json['userId'] as String?,
      companyId: json['companyId'] as String?,
      siteId: json['siteId'] as String?,
      alertType: json['alertType'] as String?,
      alertTime: json['alertTime'] == null
          ? null
          : DateTime.parse(json['alertTime'] as String),
      message: json['message'] as String?,
      address: json['address'] == null
          ? null
          : Address.fromJson(json['address'] as Map<String, dynamic>),
      location: json['location'] == null
          ? null
          : Location.fromJson(json['location'] as Map<String, dynamic>),
      responses: (json['responses'] as List<dynamic>?)
          ?.map((e) => AlertResponse.fromJson(e as Map<String, dynamic>))
          .toList(),
      isDeleted: (json['isDeleted'] as num?)?.toInt(),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      sender: json['sender'] == null
          ? null
          : Sender.fromJson(json['sender'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$SosHistoryResponseToJson(SosHistoryResponse instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'userId': instance.userId,
      'companyId': instance.companyId,
      'siteId': instance.siteId,
      'alertType': instance.alertType,
      'alertTime': instance.alertTime?.toIso8601String(),
      'message': instance.message,
      'address': instance.address,
      'location': instance.location,
      'responses': instance.responses,
      'isDeleted': instance.isDeleted,
      'createdAt': instance.createdAt?.toIso8601String(),
      'sender': instance.sender,
    };

AlertResponse _$AlertResponseFromJson(Map<String, dynamic> json) =>
    AlertResponse(
      userId: json['userId'] as String?,
      message: json['message'] as String?,
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      id: json['_id'] as String?,
      user: json['user'] == null
          ? null
          : Sender.fromJson(json['user'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AlertResponseToJson(AlertResponse instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'message': instance.message,
      'createdAt': instance.createdAt?.toIso8601String(),
      '_id': instance.id,
      'user': instance.user,
    };
