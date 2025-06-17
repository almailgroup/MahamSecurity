// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'support_ticket_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TicketListModel _$TicketListModelFromJson(Map<String, dynamic> json) =>
    TicketListModel(
      userId: json['userId'] as String?,
      userType: (json['userType'] as num?)?.toInt(),
      subject: json['subject'] as String?,
      message: json['message'] as String?,
      msgType: (json['msgType'] as num?)?.toInt(),
      mediaMessage: (json['mediaMessage'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      status: (json['status'] as num?)?.toInt(),
      ticketNo: json['ticketNo'] as String?,
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      ticketId: json['ticketId'] as String?,
      userData: json['userData'] == null
          ? null
          : SendMessageUserData.fromJson(
              json['userData'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$TicketListModelToJson(TicketListModel instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'userType': instance.userType,
      'subject': instance.subject,
      'message': instance.message,
      'msgType': instance.msgType,
      'mediaMessage': instance.mediaMessage,
      'status': instance.status,
      'ticketNo': instance.ticketNo,
      'createdAt': instance.createdAt?.toIso8601String(),
      'ticketId': instance.ticketId,
      'userData': instance.userData,
    };

CreateTicketRequest _$CreateTicketRequestFromJson(Map<String, dynamic> json) =>
    CreateTicketRequest(
      subject: json['subject'] as String?,
      msgType: (json['msgType'] as num?)?.toInt(),
      message: json['message'] as String?,
      mediaMessage: (json['mediaMessage'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$CreateTicketRequestToJson(
        CreateTicketRequest instance) =>
    <String, dynamic>{
      'subject': instance.subject,
      'msgType': instance.msgType,
      'message': instance.message,
      'mediaMessage': instance.mediaMessage,
    };

ChatListRequest _$ChatListRequestFromJson(Map<String, dynamic> json) =>
    ChatListRequest(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      ticketId: json['ticketId'] as String,
    );

Map<String, dynamic> _$ChatListRequestToJson(ChatListRequest instance) =>
    <String, dynamic>{
      'ticketId': instance.ticketId,
      'page': instance.page,
      'limit': instance.limit,
    };

ChatListDataRequest _$ChatListDataRequestFromJson(Map<String, dynamic> json) =>
    ChatListDataRequest(
      msgType: (json['msgType'] as num?)?.toInt(),
      message: json['message'] as String?,
      mediaMessage: (json['mediaMessage'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      ticketId: json['ticketId'] as String?,
    );

Map<String, dynamic> _$ChatListDataRequestToJson(
        ChatListDataRequest instance) =>
    <String, dynamic>{
      'msgType': instance.msgType,
      'message': instance.message,
      'mediaMessage': instance.mediaMessage,
      'ticketId': instance.ticketId,
    };

SendMessageUserData _$SendMessageUserDataFromJson(Map<String, dynamic> json) =>
    SendMessageUserData(
      profileImage: json['profileImage'] as String?,
      name: json['name'] as String?,
      userType: (json['userType'] as num?)?.toInt(),
    );

Map<String, dynamic> _$SendMessageUserDataToJson(
        SendMessageUserData instance) =>
    <String, dynamic>{
      'profileImage': instance.profileImage,
      'name': instance.name,
      'userType': instance.userType,
    };
