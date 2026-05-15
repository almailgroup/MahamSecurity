// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notification_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NotificationModel _$NotificationModelFromJson(Map<String, dynamic> json) =>
    NotificationModel(
      data: (json['data'] as List<dynamic>?)
          ?.map((e) => NotificationData.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$NotificationModelToJson(NotificationModel instance) =>
    <String, dynamic>{'data': instance.data};

NotificationData _$NotificationDataFromJson(Map<String, dynamic> json) =>
    NotificationData(
      id: json['_id'] as String?,
      userId: json['userId'] as String?,
      senderId: json['senderId'] as String?,
      taskId: json['taskId'] as String?,
      message: json['message'] as String?,
      complainStatus: (json['complainStatus'] as num?)?.toInt(),
      notificationType: (json['notificationType'] as num?)?.toInt(),
      taskStatus: (json['taskStatus'] as num?)?.toInt(),
      location: json['location'] == null
          ? null
          : LocationData.fromJson(json['location'] as Map<String, dynamic>),
      address: json['address'] == null
          ? null
          : Address.fromJson(json['address'] as Map<String, dynamic>),
      isRead: json['isRead'] as bool?,
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      sender: json['sender'] == null
          ? null
          : Sender.fromJson(json['sender'] as Map<String, dynamic>),
      leaves: json['leaves'] == null
          ? null
          : NotificationLeaveData.fromJson(
              json['leaves'] as Map<String, dynamic>,
            ),
      scheduledTask: json['scheduledTask'] == null
          ? null
          : ScheduledTaskData.fromJson(
              json['scheduledTask'] as Map<String, dynamic>,
            ),
      schedulings: json['schedulings'] == null
          ? null
          : ScheduleResponseData.fromJson(
              json['schedulings'] as Map<String, dynamic>,
            ),
      complains: json['complains'] == null
          ? null
          : ComplaintResponseData.fromJson(
              json['complains'] as Map<String, dynamic>,
            ),
      supportTicketDetails: json['supportTicketDetails'] == null
          ? null
          : TicketListModel.fromJson(
              json['supportTicketDetails'] as Map<String, dynamic>,
            ),
    );

Map<String, dynamic> _$NotificationDataToJson(NotificationData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'userId': instance.userId,
      'senderId': instance.senderId,
      'taskId': instance.taskId,
      'message': instance.message,
      'complainStatus': instance.complainStatus,
      'notificationType': instance.notificationType,
      'taskStatus': instance.taskStatus,
      'location': instance.location,
      'address': instance.address,
      'isRead': instance.isRead,
      'createdAt': instance.createdAt?.toIso8601String(),
      'sender': instance.sender,
      'leaves': instance.leaves,
      'scheduledTask': instance.scheduledTask,
      'schedulings': instance.schedulings,
      'complains': instance.complains,
      'supportTicketDetails': instance.supportTicketDetails,
    };

Sender _$SenderFromJson(Map<String, dynamic> json) => Sender(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$SenderToJson(Sender instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'profileImage': instance.profileImage,
};

LocationData _$LocationDataFromJson(Map<String, dynamic> json) => LocationData(
  coordinates: (json['coordinates'] as List<dynamic>?)
      ?.map((e) => (e as num).toDouble())
      .toList(),
  type: json['type'] as String?,
);

Map<String, dynamic> _$LocationDataToJson(LocationData instance) =>
    <String, dynamic>{
      'coordinates': instance.coordinates,
      'type': instance.type,
    };

ScheduledTaskData _$ScheduledTaskDataFromJson(Map<String, dynamic> json) =>
    ScheduledTaskData(
      id: json['_id'] as String?,
      startDate: json['startDate'] == null
          ? null
          : DateTime.parse(json['startDate'] as String),
      endDate: json['endDate'] == null
          ? null
          : DateTime.parse(json['endDate'] as String),
      status: (json['status'] as num?)?.toInt(),
      task: json['task'] == null
          ? null
          : TaskData.fromJson(json['task'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$ScheduledTaskDataToJson(ScheduledTaskData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'startDate': instance.startDate?.toIso8601String(),
      'endDate': instance.endDate?.toIso8601String(),
      'status': instance.status,
      'task': instance.task,
    };

TaskData _$TaskDataFromJson(Map<String, dynamic> json) => TaskData(
  id: json['_id'] as String?,
  title: json['title'] as String?,
  description: json['description'] as String?,
);

Map<String, dynamic> _$TaskDataToJson(TaskData instance) => <String, dynamic>{
  '_id': instance.id,
  'title': instance.title,
  'description': instance.description,
};

NotificationLeaveData _$NotificationLeaveDataFromJson(
  Map<String, dynamic> json,
) => NotificationLeaveData(
  id: json['_id'] as String,
  title: json['title'] as String?,
  userId: json['userId'] as String?,
  totalDays: (json['totalDays'] as num?)?.toDouble(),
  reason: json['reason'] as String?,
  approvedBy: json['approvedBy'] == null
      ? null
      : Sender.fromJson(json['approvedBy'] as Map<String, dynamic>),
);

Map<String, dynamic> _$NotificationLeaveDataToJson(
  NotificationLeaveData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'title': instance.title,
  'userId': instance.userId,
  'totalDays': instance.totalDays,
  'reason': instance.reason,
  'approvedBy': instance.approvedBy,
};
