import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';

part 'notification_model.g.dart';

@JsonSerializable()
class NotificationModel {
  final List<NotificationData>? data;

  NotificationModel({this.data});

  factory NotificationModel.fromJson(Map<String, dynamic> json) => _$NotificationModelFromJson(json);

  Map<String, dynamic> toJson() => _$NotificationModelToJson(this);
}

@JsonSerializable()
class NotificationData extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final String? userId;
  final String? senderId;
  final String? taskId;
  final String? message;
  final int? complainStatus;
  final int? notificationType;
  final int? taskStatus;
  final LocationData? location;
  final Address? address;
  final bool? isRead;
  final DateTime? createdAt;
  final Sender? sender;
  final NotificationLeaveData? leaves;
  final ScheduledTaskData? scheduledTask;
  final ScheduleResponseData? schedulings;
  final ComplaintResponseData? complains;
  final TicketListModel? supportTicketDetails;

  const NotificationData({
    this.id,
    this.userId,
    this.senderId,
    this.taskId,
    this.message,
    this.complainStatus,
    this.notificationType,
    this.taskStatus,
    this.location,
    this.address,
    this.isRead,
    this.createdAt,
    this.sender,
    this.leaves,
    this.scheduledTask,
    this.schedulings,
    this.complains,
    this.supportTicketDetails,
  });

  @override
  List<Object?> get props => [
    id,
    userId,
    senderId,
    taskId,
    message,
    complainStatus,
    notificationType,
    taskStatus,
    location,
    address,
    isRead,
    createdAt,
    sender,
    leaves,
    scheduledTask,
    schedulings,
    complains,
    supportTicketDetails,
  ];

  factory NotificationData.fromJson(Map<String, dynamic> json) => _$NotificationDataFromJson(json);

  Map<String, dynamic> toJson() => _$NotificationDataToJson(this);

  NotificationData copyWith({
    String? id,
    String? userId,
    String? senderId,
    String? taskId,
    String? message,
    int? complainStatus,
    int? notificationType,
    int? taskStatus,
    LocationData? location,
    Address? address,
    bool? isRead,
    DateTime? createdAt,
    Sender? sender,
    NotificationLeaveData? leaves,
    ScheduledTaskData? scheduledTask,
    ScheduleResponseData? schedulings,
    ComplaintResponseData? complains,
    TicketListModel? supportTicketDetails,
  }) {
    return NotificationData(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      senderId: senderId ?? this.senderId,
      taskId: taskId ?? this.taskId,
      message: message ?? this.message,
      complainStatus: complainStatus ?? this.complainStatus,
      notificationType: notificationType ?? this.notificationType,
      taskStatus: taskStatus ?? this.taskStatus,
      location: location ?? this.location,
      address: address ?? this.address,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt ?? this.createdAt,
      sender: sender ?? this.sender,
      leaves: leaves ?? this.leaves,
      scheduledTask: scheduledTask ?? this.scheduledTask,
      schedulings: schedulings ?? this.schedulings,
      complains: complains ?? this.complains,
      supportTicketDetails: supportTicketDetails ?? this.supportTicketDetails,
    );
  }
}

@JsonSerializable()
class Sender {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? profileImage;

  Sender({this.id, this.name, this.profileImage});

  factory Sender.fromJson(Map<String, dynamic> json) => _$SenderFromJson(json);

  Map<String, dynamic> toJson() => _$SenderToJson(this);
}

@JsonSerializable()
class LocationData {
  final List<double>? coordinates;
  final String? type;

  LocationData({this.coordinates, this.type});

  factory LocationData.fromJson(Map<String, dynamic> json) => _$LocationDataFromJson(json);

  Map<String, dynamic> toJson() => _$LocationDataToJson(this);
}

@JsonSerializable()
class ScheduledTaskData {
  @JsonKey(name: '_id')
  final String? id;
  final DateTime? startDate;
  final DateTime? endDate;
  final int? status;
  final TaskData? task;

  factory ScheduledTaskData.fromJson(Map<String, dynamic> json) => _$ScheduledTaskDataFromJson(json);

  Map<String, dynamic> toJson() => _$ScheduledTaskDataToJson(this);

  const ScheduledTaskData({this.id, this.startDate, this.endDate, this.status, this.task});
}

@JsonSerializable()
class TaskData {
  @JsonKey(name: '_id')
  final String? id;
  final String? title;
  final String? description;

  TaskData({this.id, this.title, this.description});

  factory TaskData.fromJson(Map<String, dynamic> json) => _$TaskDataFromJson(json);

  Map<String, dynamic> toJson() => _$TaskDataToJson(this);
}

@JsonSerializable()
final class NotificationLeaveData extends BaseEntity {
  final String? title;
  final String? userId;
  final double? totalDays;
  final String? reason;
  final Sender? approvedBy;

  NotificationLeaveData({required super.id, this.title, this.userId, this.totalDays, this.reason, this.approvedBy});

  factory NotificationLeaveData.fromJson(Map<String, dynamic> json) => _$NotificationLeaveDataFromJson(json);

  Map<String, dynamic> toJson() => _$NotificationLeaveDataToJson(this);
}
