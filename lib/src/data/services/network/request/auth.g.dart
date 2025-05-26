// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'auth.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LoginRequest _$LoginRequestFromJson(Map<String, dynamic> json) => LoginRequest(
  type: (json['type'] as num).toInt(),
  email: json['email'] as String,
  password: json['password'] as String,
  pushToken: json['pushToken'] as String?,
  deviceId: json['deviceId'] as String?,
);

Map<String, dynamic> _$LoginRequestToJson(LoginRequest instance) =>
    <String, dynamic>{
      'pushToken': instance.pushToken,
      'deviceId': instance.deviceId,
      'type': instance.type,
      'email': instance.email,
      'password': instance.password,
    };

ForgotPasswordRequest _$ForgotPasswordRequestFromJson(
  Map<String, dynamic> json,
) => ForgotPasswordRequest(
  email: json['email'] as String?,
  type: (json['type'] as num?)?.toInt() ?? 1,
  mobile: json['mobile'] as String?,
);

Map<String, dynamic> _$ForgotPasswordRequestToJson(
  ForgotPasswordRequest instance,
) => <String, dynamic>{
  'email': instance.email,
  'mobile': instance.mobile,
  'type': instance.type,
};

RemoveProfilePictureRequest _$RemoveProfilePictureRequestFromJson(
  Map<String, dynamic> json,
) => RemoveProfilePictureRequest(filepath: json['filepath'] as String);

Map<String, dynamic> _$RemoveProfilePictureRequestToJson(
  RemoveProfilePictureRequest instance,
) => <String, dynamic>{'filepath': instance.filepath};

DeleteSite _$DeleteSiteFromJson(Map<String, dynamic> json) =>
    DeleteSite(siteId: json['siteId'] as String);

Map<String, dynamic> _$DeleteSiteToJson(DeleteSite instance) =>
    <String, dynamic>{'siteId': instance.siteId};

DeleteGuard _$DeleteGuardFromJson(Map<String, dynamic> json) =>
    DeleteGuard(guardId: json['guardId'] as String);

Map<String, dynamic> _$DeleteGuardToJson(DeleteGuard instance) =>
    <String, dynamic>{'guardId': instance.guardId};
