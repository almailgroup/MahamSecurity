// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'add_role_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AddRoleRequest _$AddRoleRequestFromJson(Map<String, dynamic> json) =>
    AddRoleRequest(
      roleId: json['roleId'] as String?,
      roleName: json['roleName'] as String?,
      permissionIds: (json['permissionIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$AddRoleRequestToJson(AddRoleRequest instance) =>
    <String, dynamic>{
      if (instance.roleId case final value?) 'roleId': value,
      if (instance.roleName case final value?) 'roleName': value,
      if (instance.permissionIds case final value?) 'permissionIds': value,
    };
