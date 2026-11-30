import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/data.dart' hide Guard;
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/data/services/network/response/incident_report_response_data.dart';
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
  final String? sosId;
  final String? taskId;
  final String? guardId;
  final String? message;
  final int? complainStatus;
  final int? notificationType;
  final int? senderType;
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
  final IncidentReportResponseData? incidentReportDetails;
  final Map<String, dynamic>? contents;
  final String? announcementId;
  @JsonKey(fromJson: _readDeliveryId)
  final String? deliveryId;

  /// Present on attendance / selfie-related pushes when the backend includes it.
  final String? attendanceId;
  final SosDetails? sosDetails;
  final Site? siteDetails;
  final Guard? guardDetails;
  final String? rejectionReason;
  final String? selfieReminderId;
  final String? policyId;
  final String? penaltyId;
  @JsonKey(readValue: _readProfileRequestId)
  final String? profileRequestId;

  /// Attendance approval type from the list payload: 1 late check-in, 2 early check-out.
  @JsonKey(readValue: _readAttendanceApprovalType)
  final int? attendanceApprovalType;

  const NotificationData({
    this.id,
    this.userId,
    this.senderId,
    this.sosId,
    this.taskId,
    this.guardId,
    this.attendanceId,
    this.message,
    this.complainStatus,
    this.notificationType,
    this.senderType,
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
    this.sosDetails,
    this.siteDetails,
    this.guardDetails,
    this.rejectionReason,
    this.selfieReminderId,
    this.policyId,
    this.penaltyId,
    this.profileRequestId,
    this.attendanceApprovalType,
    this.incidentReportDetails,
    this.contents,
    this.announcementId,
    this.deliveryId,
  });

  @override
  List<Object?> get props => [
    id,
    userId,
    senderId,
    sosId,
    taskId,
    guardId,
    attendanceId,
    message,
    complainStatus,
    notificationType,
    senderType,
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
    sosDetails,
    siteDetails,
    guardDetails,
    rejectionReason,
    selfieReminderId,
    policyId,
    penaltyId,
    profileRequestId,
    attendanceApprovalType,
    incidentReportDetails,
    contents,
    announcementId,
    deliveryId,
  ];

  factory NotificationData.fromJson(Map<String, dynamic> json) => _$NotificationDataFromJson(json);

  Map<String, dynamic> toJson() => _$NotificationDataToJson(this);

  NotificationData copyWith({
    String? id,
    String? userId,
    String? senderId,
    String? sosId,
    String? taskId,
    String? message,
    int? complainStatus,
    int? notificationType,
    int? senderType,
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
    IncidentReportResponseData? incidentReportDetails,
    String? attendanceId,
    SosDetails? sosDetails,
    Site? siteDetails,
    Guard? guardDetails,
    String? rejectionReason,
    String? selfieReminderId,
    String? policyId,
    String? penaltyId,
    String? profileRequestId,
    int? attendanceApprovalType,
    Map<String, dynamic>? contents,
    String? announcementId,
    String? deliveryId,
  }) {
    return NotificationData(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      senderId: senderId ?? this.senderId,
      sosId: sosId ?? this.sosId,
      taskId: taskId ?? this.taskId,
      message: message ?? this.message,
      complainStatus: complainStatus ?? this.complainStatus,
      notificationType: notificationType ?? this.notificationType,
      senderType: senderType ?? this.senderType,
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
      incidentReportDetails: incidentReportDetails ?? this.incidentReportDetails,
      attendanceId: attendanceId ?? this.attendanceId,
      sosDetails: sosDetails ?? this.sosDetails,
      siteDetails: siteDetails ?? this.siteDetails,
      guardDetails: guardDetails ?? this.guardDetails,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      selfieReminderId: selfieReminderId ?? this.selfieReminderId,
      policyId: policyId ?? this.policyId,
      penaltyId: penaltyId ?? this.penaltyId,
      profileRequestId: profileRequestId ?? this.profileRequestId,
      attendanceApprovalType: attendanceApprovalType ?? this.attendanceApprovalType,
      contents: contents ?? this.contents,
      announcementId: announcementId ?? this.announcementId,
      deliveryId: deliveryId ?? this.deliveryId,
    );
  }
}

Object? _readAttendanceApprovalType(Map<dynamic, dynamic> json, String key) {
  final nested = json['attendanceApproval'];
  if (nested is Map && nested['type'] != null) return nested['type'];
  return json['approvalType'] ?? json[key];
}

String? _readDeliveryId(Object? value) {
  if (value == null) return null;
  if (value is String) return value;
  if (value is Map<dynamic, dynamic>) return value['_id']?.toString();
  return value.toString();
}

@JsonSerializable()
class SosDetails {
  @JsonKey(name: '_id')
  final String? id;
  final String? message;

  SosDetails({this.id, this.message});

  factory SosDetails.fromJson(Map<String, dynamic> json) => _$SosDetailsFromJson(json);

  Map<String, dynamic> toJson() => _$SosDetailsToJson(this);
}

@JsonSerializable()
class Sender {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? profileImage;
  final int? userType;
  final String? guardTypeTitle;

  Sender({this.id, this.name, this.profileImage, this.userType, this.guardTypeTitle});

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
  final Sender? guard;

  NotificationLeaveData({
    required super.id,
    this.title,
    this.userId,
    this.totalDays,
    this.reason,
    this.approvedBy,
    this.guard,
  });

  factory NotificationLeaveData.fromJson(Map<String, dynamic> json) => _$NotificationLeaveDataFromJson(json);

  Map<String, dynamic> toJson() => _$NotificationLeaveDataToJson(this);
}

Object? _readProfileRequestId(Map<dynamic, dynamic> json, String key) {
  return json['profileRequestId'] ?? json['profileUpdateRequest'] ?? json['requestId'];
}
