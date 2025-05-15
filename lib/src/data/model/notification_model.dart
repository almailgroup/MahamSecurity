import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/core.dart';

part 'notification_model.g.dart';

@JsonSerializable()
final class NotificationData extends BaseEntity {
  const NotificationData({
    required super.id,
    required this.message,
    required this.title,
    required this.notificationType,
    required this.isRead,
    required this.data,
    required this.createdAt,
    required this.updatedAt,
  });

  factory NotificationData.fromJson(Map<String, dynamic> json) => _$NotificationDataFromJson(json);

  final String message;
  final String title;
  final int notificationType;
  final bool isRead;
  final String? data;
  @createdAtField
  final DateTime createdAt;
  @updatedAtField
  final DateTime updatedAt;

  @override
  List<Object?> get props => [id, message, title, notificationType, isRead, data, createdAt, updatedAt];

  Map<String, dynamic> toJson() => _$NotificationDataToJson(this);
}
