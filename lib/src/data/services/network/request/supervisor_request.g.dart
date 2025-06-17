// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'supervisor_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SupervisorRequest _$SupervisorRequestFromJson(Map<String, dynamic> json) =>
    SupervisorRequest(
      id: json['id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      password: json['password'] as String?,
      roleId: json['roleId'] as String?,
    );

Map<String, dynamic> _$SupervisorRequestToJson(SupervisorRequest instance) =>
    <String, dynamic>{
      if (instance.id case final value?) 'id': value,
      if (instance.name case final value?) 'name': value,
      if (instance.email case final value?) 'email': value,
      if (instance.mobile case final value?) 'mobile': value,
      if (instance.password case final value?) 'password': value,
      if (instance.roleId case final value?) 'roleId': value,
    };
