// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'auth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LoginRequest _$LoginRequestFromJson(Map<String, dynamic> json) => LoginRequest(
      type: (json['type'] as num).toInt(),
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      password: json['password'] as String,
      pushToken: json['pushToken'] as String?,
      deviceId: json['deviceId'] as String?,
      deviceType: json['deviceType'] as String,
    );

Map<String, dynamic> _$LoginRequestToJson(LoginRequest instance) =>
    <String, dynamic>{
      if (instance.pushToken case final value?) 'pushToken': value,
      if (instance.deviceId case final value?) 'deviceId': value,
      'type': instance.type,
      if (instance.email case final value?) 'email': value,
      if (instance.mobile case final value?) 'mobile': value,
      'password': instance.password,
      'deviceType': instance.deviceType,
    };

ForgotPasswordRequest _$ForgotPasswordRequestFromJson(
        Map<String, dynamic> json) =>
    ForgotPasswordRequest(
      email: json['email'] as String?,
      type: (json['type'] as num?)?.toInt() ?? 1,
      mobile: json['mobile'] as String?,
    );

Map<String, dynamic> _$ForgotPasswordRequestToJson(
        ForgotPasswordRequest instance) =>
    <String, dynamic>{
      'email': instance.email,
      'mobile': instance.mobile,
      'type': instance.type,
    };

RemoveProfilePictureRequest _$RemoveProfilePictureRequestFromJson(
        Map<String, dynamic> json) =>
    RemoveProfilePictureRequest(
      filepath: json['filepath'] as String,
    );

Map<String, dynamic> _$RemoveProfilePictureRequestToJson(
        RemoveProfilePictureRequest instance) =>
    <String, dynamic>{
      'filepath': instance.filepath,
    };

DeleteGuard _$DeleteGuardFromJson(Map<String, dynamic> json) => DeleteGuard(
      guardId: json['guardId'] as String,
    );

Map<String, dynamic> _$DeleteGuardToJson(DeleteGuard instance) =>
    <String, dynamic>{
      'guardId': instance.guardId,
    };
