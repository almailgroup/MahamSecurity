import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'support_ticket_model.g.dart';

@JsonSerializable()
base class TicketListModel extends Equatable {
  final String? userId;
  final int? userType;
  final String? subject;
  final String? message;
  final int? msgType;
  final List<String>? mediaMessage;
  final int? status;
  final String? ticketNo;
  final DateTime? createdAt;
  final String? ticketId;
  final SendMessageUserData? userData;

  const TicketListModel({
    this.userId,
    this.userType,
    this.subject,
    this.message,
    this.msgType,
    this.mediaMessage,
    this.status,
    this.ticketNo,
    this.createdAt,
    this.ticketId,
    this.userData,
  });

  Map<String, dynamic> toJson() => _$TicketListModelToJson(this);

  factory TicketListModel.fromJson(Map<String, dynamic> json) => _$TicketListModelFromJson(json);

  @override
  List<Object?> get props => [
    userId,
    userType,
    subject,
    message,
    msgType,
    mediaMessage,
    status,
    ticketNo,
    createdAt,
    ticketId,
    userData,
  ];

  TicketListModel copyWith({
    String? userId,
    int? userType,
    String? subject,
    String? message,
    List<String>? mediaMessage,
    int? status,
    int? msgType,
    String? ticketNo,
    DateTime? createdAt,
    String? ticketId,
    SendMessageUserData? userData,
  }) {
    return TicketListModel(
      userId: userId ?? this.userId,
      userType: userType ?? this.userType,
      subject: subject ?? this.subject,
      message: message ?? this.message,
      mediaMessage: mediaMessage ?? this.mediaMessage,
      status: status ?? this.status,
      msgType: msgType ?? this.msgType,
      ticketNo: ticketNo ?? this.ticketNo,
      createdAt: createdAt ?? this.createdAt,
      ticketId: ticketId ?? this.ticketId,
      userData: userData ?? this.userData,
    );
  }
}

@JsonSerializable()
class CreateTicketRequest extends Equatable {
  factory CreateTicketRequest.fromJson(Map<String, dynamic> json) => _$CreateTicketRequestFromJson(json);

  final String? subject;
  final int? msgType;
  final String? message;
  final List<String>? mediaMessage;

  @override
  List<Object?> get props => [subject, msgType, message, mediaMessage];

  Map<String, dynamic> toJson() => _$CreateTicketRequestToJson(this);

  const CreateTicketRequest({this.subject, this.msgType, this.message, this.mediaMessage});
}

@JsonSerializable()
class ChatListRequest extends Equatable {
  const ChatListRequest({required this.page, this.limit = AppConstants.pageSize, required this.ticketId});

  factory ChatListRequest.fromJson(Map<String, dynamic> json) => _$ChatListRequestFromJson(json);
  final String ticketId;
  final int page;
  final int limit;

  @override
  List<Object?> get props => [page, limit, ticketId];

  Map<String, dynamic> toJson() => _$ChatListRequestToJson(this);
}

@JsonSerializable()
class ChatListDataRequest extends Equatable {
  factory ChatListDataRequest.fromJson(Map<String, dynamic> json) => _$ChatListDataRequestFromJson(json);

  final int? msgType;
  final String? message;
  final List<String>? mediaMessage;
  final String? ticketId;

  @override
  List<Object?> get props => [msgType, message, mediaMessage, ticketId];

  const ChatListDataRequest({this.msgType, this.message, this.mediaMessage, this.ticketId});

  Map<String, dynamic> toJson() => _$ChatListDataRequestToJson(this);
}

@JsonSerializable()
class SendMessageUserData extends Equatable {
  factory SendMessageUserData.fromJson(Map<String, dynamic> json) => _$SendMessageUserDataFromJson(json);

  final String? profileImage;
  final String? name;
  final int? userType;

  @override
  List<Object?> get props => [profileImage, name, userType];

  const SendMessageUserData({this.profileImage, this.name, this.userType});

  Map<String, dynamic> toJson() => _$SendMessageUserDataToJson(this);
}
