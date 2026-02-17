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
      'id': ?instance.id,
      'name': ?instance.name,
      'email': ?instance.email,
      'mobile': ?instance.mobile,
      'password': ?instance.password,
      'roleId': ?instance.roleId,
    };
