// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'permission_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PermissionListResponse _$PermissionListResponseFromJson(
        Map<String, dynamic> json) =>
    PermissionListResponse(
      guardType: (json['Guard Type'] as List<dynamic>?)
          ?.map((e) => PermissionData.fromJson(e as Map<String, dynamic>))
          .toList(),
      guard: (json['Guard'] as List<dynamic>?)
          ?.map((e) => PermissionData.fromJson(e as Map<String, dynamic>))
          .toList(),
      site: (json['Site'] as List<dynamic>?)
          ?.map((e) => PermissionData.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PermissionListResponseToJson(
        PermissionListResponse instance) =>
    <String, dynamic>{
      'Guard Type': instance.guardType,
      'Guard': instance.guard,
      'Site': instance.site,
    };

PermissionData _$PermissionDataFromJson(Map<String, dynamic> json) =>
    PermissionData(
      id: json['_id'] as String,
      permissionName: json['permissionName'] as String?,
      showName: json['showName'] as String?,
      moduleName: json['moduleName'] as String?,
    );

Map<String, dynamic> _$PermissionDataToJson(PermissionData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'permissionName': instance.permissionName,
      'showName': instance.showName,
      'moduleName': instance.moduleName,
    };
