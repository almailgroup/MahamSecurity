// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'supervisor_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SupervisorResponseData _$SupervisorResponseDataFromJson(
        Map<String, dynamic> json) =>
    SupervisorResponseData(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      moduleType: json['moduleType'] as String?,
      profileImage: json['profileImage'] as String?,
      isActive: (json['isActive'] as num?)?.toInt(),
      companyId: json['companyId'] as String?,
      packageId: json['packageId'],
      roleId: json['roleId'] == null
          ? null
          : RoleListResponse.fromJson(json['roleId'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$SupervisorResponseDataToJson(
        SupervisorResponseData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'mobile': instance.mobile,
      'moduleType': instance.moduleType,
      'profileImage': instance.profileImage,
      'isActive': instance.isActive,
      'companyId': instance.companyId,
      'packageId': instance.packageId,
      'roleId': instance.roleId,
    };
