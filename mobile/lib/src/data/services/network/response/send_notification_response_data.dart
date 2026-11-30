import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/request/send_notification_request.dart';

part 'send_notification_response_data.g.dart';

/// A role or site that a broadcast notification was sent to.
@JsonSerializable()
final class SendNotificationTargetData extends Equatable {
  const SendNotificationTargetData({this.id, this.name});

  factory SendNotificationTargetData.fromJson(Map<String, dynamic> json) =>
      _$SendNotificationTargetDataFromJson(json);

  final String? id;
  final String? name;

  Map<String, dynamic> toJson() => _$SendNotificationTargetDataToJson(this);

  @override
  List<Object?> get props => [id, name];
}

/// A user who received a broadcast notification.
@JsonSerializable()
final class SendNotificationRecipientData extends Equatable {
  const SendNotificationRecipientData({this.id, this.name, this.email, this.userType});

  factory SendNotificationRecipientData.fromJson(Map<String, dynamic> json) =>
      _$SendNotificationRecipientDataFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final int? userType;

  Map<String, dynamic> toJson() => _$SendNotificationRecipientDataToJson(this);

  @override
  List<Object?> get props => [id, name, email, userType];
}

@JsonSerializable()
class SendNotificationData extends Equatable {
  const SendNotificationData({
    this.id,
    this.message,
    this.targetType,
    this.title,
    this.description,
    this.selectedTargets = const [],
    this.recipients = const [],
    this.recipientCount = 0,
    this.contents,
    this.createdAt,
  });

  factory SendNotificationData.fromJson(Map<String, dynamic> json) => _$SendNotificationDataFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? message;
  final String? targetType;
  final String? title;
  final String? description;
  final List<SendNotificationTargetData> selectedTargets;
  final List<SendNotificationRecipientData> recipients;
  final int recipientCount;
  final Map<String, SendNotificationContentData>? contents;
  final DateTime? createdAt;

  bool get isCompanyTarget => targetType == SendTargetType.company.value;

  String get selectedTargetNames =>
      selectedTargets.map((target) => target.name ?? target.id ?? '').where((name) => name.isNotEmpty).join(', ');

  String resolvedTitle(String languageCode) => contents?[languageCode]?.title ?? title ?? '';

  String resolvedDescription(String languageCode) => contents?[languageCode]?.description ?? description ?? '';

  Map<String, dynamic> toJson() => _$SendNotificationDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    message,
    targetType,
    title,
    description,
    selectedTargets,
    recipients,
    recipientCount,
    contents,
    createdAt,
  ];
}
