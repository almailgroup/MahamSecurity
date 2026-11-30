import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'send_notification_request.g.dart';

/// Target audience of a broadcast notification.
enum SendTargetType {
  company('company'),
  siteManagement('site_management'),
  siteSupervisor('site_supervisor'),
  guard('guard');

  const SendTargetType(this.value);

  final String value;

  bool get usesSiteIds => this == SendTargetType.siteManagement || this == SendTargetType.siteSupervisor;
}

@JsonSerializable()
class SendNotificationContentData extends Equatable {
  const SendNotificationContentData({this.title, this.description});

  factory SendNotificationContentData.fromJson(Map<String, dynamic> json) =>
      _$SendNotificationContentDataFromJson(json);

  final String? title;
  final String? description;

  Map<String, dynamic> toJson() => _$SendNotificationContentDataToJson(this);

  SendNotificationContentData copyWith({String? title, String? description}) {
    return SendNotificationContentData(title: title ?? this.title, description: description ?? this.description);
  }

  @override
  List<Object?> get props => [title, description];
}

@JsonSerializable(includeIfNull: false)
class SendNotificationRequest extends Equatable {
  const SendNotificationRequest({
    required this.targetType,
    this.roleIds,
    this.siteIds,
    this.guardIds,
    required this.contents,
  });

  factory SendNotificationRequest.fromJson(Map<String, dynamic> json) => _$SendNotificationRequestFromJson(json);

  final String targetType;
  final List<String>? roleIds;
  final List<String>? siteIds;
  final List<String>? guardIds;
  final Map<String, SendNotificationContentData> contents;

  Map<String, dynamic> toJson() => _$SendNotificationRequestToJson(this);

  @override
  List<Object?> get props => [targetType, roleIds, siteIds, guardIds, contents];
}
