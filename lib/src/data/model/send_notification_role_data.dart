import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'send_notification_role_data.g.dart';

@JsonSerializable()
final class SendNotificationRoleData extends Equatable {
  const SendNotificationRoleData({required this.id, this.roleName, this.roleCode});

  @JsonKey(name: '_id')
  final String id;

  /// Some endpoints (e.g. `role/role-templates`) return this as `defaultName` instead of `roleName`.
  @JsonKey(readValue: _readRoleName)
  final String? roleName;
  final String? roleCode;

  static Object? _readRoleName(Map<dynamic, dynamic> json, String key) => json[key] ?? json['defaultName'];

  @override
  List<Object?> get props => [id, roleName, roleCode];


  factory SendNotificationRoleData.fromJson(Map<String, dynamic> json) => _$SendNotificationRoleDataFromJson(json);
  Map<String, dynamic> toJson() => _$SendNotificationRoleDataToJson(this);
}
