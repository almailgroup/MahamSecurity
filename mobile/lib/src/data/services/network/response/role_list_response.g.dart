// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'role_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

GetRoleDetails _$GetRoleDetailsFromJson(Map<String, dynamic> json) =>
    GetRoleDetails(
      allPermission: json['allPermission'] == null
          ? null
          : RoleListResponse.fromJson(
              json['allPermission'] as Map<String, dynamic>,
            ),
    );

Map<String, dynamic> _$GetRoleDetailsToJson(GetRoleDetails instance) =>
    <String, dynamic>{'allPermission': instance.allPermission};

RoleListResponse _$RoleListResponseFromJson(Map<String, dynamic> json) =>
    RoleListResponse(
      id: json['_id'] as String,
      roleName: json['roleName'] as String?,
      status: (json['status'] as num?)?.toInt(),
      permissions:
          (json['permissions'] as List<dynamic>?)
              ?.map(
                (e) => PermissionDataList.fromJson(e as Map<String, dynamic>),
              )
              .toList() ??
          const [],
    );

Map<String, dynamic> _$RoleListResponseToJson(RoleListResponse instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'roleName': instance.roleName,
      'status': instance.status,
      'permissions': instance.permissions,
    };

PermissionDataList _$PermissionDataListFromJson(Map<String, dynamic> json) =>
    PermissionDataList(
      id: json['_id'] as String,
      permissionName: json['permissionName'] as String?,
    );

Map<String, dynamic> _$PermissionDataListToJson(PermissionDataList instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'permissionName': instance.permissionName,
    };

RolePermissionResponse _$RolePermissionResponseFromJson(
  Map<String, dynamic> json,
) => RolePermissionResponse(
  data: (json['data'] as List<dynamic>).map((e) => e as String).toList(),
);

Map<String, dynamic> _$RolePermissionResponseToJson(
  RolePermissionResponse instance,
) => <String, dynamic>{'data': instance.data};
