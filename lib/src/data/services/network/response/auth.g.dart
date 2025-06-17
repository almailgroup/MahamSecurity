// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'auth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AuthSuccessResponse _$AuthSuccessResponseFromJson(Map<String, dynamic> json) =>
    AuthSuccessResponse(
      accessToken: json['accessToken'] as String,
      refreshToken: json['refreshToken'] as String,
      user: UserData.fromJson(json['user'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$AuthSuccessResponseToJson(
        AuthSuccessResponse instance) =>
    <String, dynamic>{
      'accessToken': instance.accessToken,
      'refreshToken': instance.refreshToken,
      'user': instance.user,
    };

ForgotPasswordResponse _$ForgotPasswordResponseFromJson(
        Map<String, dynamic> json) =>
    ForgotPasswordResponse(
      token: json['token'] as String,
      verifyType: (json['verifyType'] as num).toInt(),
      type: (json['type'] as num).toInt(),
    );

Map<String, dynamic> _$ForgotPasswordResponseToJson(
        ForgotPasswordResponse instance) =>
    <String, dynamic>{
      'token': instance.token,
      'verifyType': instance.verifyType,
      'type': instance.type,
    };

ForgotPasswordVerifyResponse _$ForgotPasswordVerifyResponseFromJson(
        Map<String, dynamic> json) =>
    ForgotPasswordVerifyResponse(
      token: json['token'] as String,
    );

Map<String, dynamic> _$ForgotPasswordVerifyResponseToJson(
        ForgotPasswordVerifyResponse instance) =>
    <String, dynamic>{
      'token': instance.token,
    };

VerifyOtpRequest _$VerifyOtpRequestFromJson(Map<String, dynamic> json) =>
    VerifyOtpRequest(
      otp: json['otp'] as String?,
      token: json['token'] as String?,
      verifyType: (json['verifyType'] as num?)?.toInt(),
      type: (json['type'] as num?)?.toInt(),
      preToken: json['preToken'] as String?,
    );

Map<String, dynamic> _$VerifyOtpRequestToJson(VerifyOtpRequest instance) =>
    <String, dynamic>{
      if (instance.otp case final value?) 'otp': value,
      if (instance.token case final value?) 'token': value,
      if (instance.preToken case final value?) 'preToken': value,
      if (instance.verifyType case final value?) 'verifyType': value,
      if (instance.type case final value?) 'type': value,
    };

ResetPasswordRequest _$ResetPasswordRequestFromJson(
        Map<String, dynamic> json) =>
    ResetPasswordRequest(
      type: (json['type'] as num?)?.toInt() ?? 1,
      token: json['token'] as String,
      password: json['password'] as String,
      confirmPassword: json['confirmPassword'] as String,
    );

Map<String, dynamic> _$ResetPasswordRequestToJson(
        ResetPasswordRequest instance) =>
    <String, dynamic>{
      'type': instance.type,
      'token': instance.token,
      'password': instance.password,
      'confirmPassword': instance.confirmPassword,
    };

UploadFileResponse _$UploadFileResponseFromJson(Map<String, dynamic> json) =>
    UploadFileResponse(
      path: json['path'] as String,
      name: json['name'] as String,
      size: (json['size'] as num?)?.toInt(),
      type: json['type'] as String?,
      thumbnail: json['thumbnail'] as String?,
    );

Map<String, dynamic> _$UploadFileResponseToJson(UploadFileResponse instance) =>
    <String, dynamic>{
      'path': instance.path,
      'name': instance.name,
      'size': instance.size,
      'type': instance.type,
      'thumbnail': instance.thumbnail,
    };
