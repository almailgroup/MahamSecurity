// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'send_notification_role_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SendNotificationRoleData _$SendNotificationRoleDataFromJson(
  Map<String, dynamic> json,
) => SendNotificationRoleData(
  id: json['_id'] as String,
  roleName: SendNotificationRoleData._readRoleName(json, 'roleName') as String?,
  roleCode: json['roleCode'] as String?,
);

Map<String, dynamic> _$SendNotificationRoleDataToJson(
  SendNotificationRoleData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'roleName': instance.roleName,
  'roleCode': instance.roleCode,
};
