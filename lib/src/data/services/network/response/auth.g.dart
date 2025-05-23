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
  AuthSuccessResponse instance,
) => <String, dynamic>{
  'accessToken': instance.accessToken,
  'refreshToken': instance.refreshToken,
  'user': instance.user,
};

ForgotPasswordResponse _$ForgotPasswordResponseFromJson(
  Map<String, dynamic> json,
) => ForgotPasswordResponse(
  token: json['token'] as String,
  verifyType: (json['verifyType'] as num).toInt(),
  type: (json['type'] as num).toInt(),
);

Map<String, dynamic> _$ForgotPasswordResponseToJson(
  ForgotPasswordResponse instance,
) => <String, dynamic>{
  'token': instance.token,
  'verifyType': instance.verifyType,
  'type': instance.type,
};

ForgotPasswordVerifyResponse _$ForgotPasswordVerifyResponseFromJson(
  Map<String, dynamic> json,
) => ForgotPasswordVerifyResponse(token: json['token'] as String);

Map<String, dynamic> _$ForgotPasswordVerifyResponseToJson(
  ForgotPasswordVerifyResponse instance,
) => <String, dynamic>{'token': instance.token};

VerifyOtpRequest _$VerifyOtpRequestFromJson(Map<String, dynamic> json) =>
    VerifyOtpRequest(
      otp: json['otp'] as String,
      token: json['token'] as String,
      verifyType: (json['verifyType'] as num).toInt(),
      type: (json['type'] as num).toInt(),
    );

Map<String, dynamic> _$VerifyOtpRequestToJson(VerifyOtpRequest instance) =>
    <String, dynamic>{
      'otp': instance.otp,
      'token': instance.token,
      'verifyType': instance.verifyType,
      'type': instance.type,
    };

ResetPasswordRequest _$ResetPasswordRequestFromJson(
  Map<String, dynamic> json,
) => ResetPasswordRequest(
  type: (json['type'] as num?)?.toInt() ?? 1,
  token: json['token'] as String,
  password: json['password'] as String,
  confirmPassword: json['confirmPassword'] as String,
);

Map<String, dynamic> _$ResetPasswordRequestToJson(
  ResetPasswordRequest instance,
) => <String, dynamic>{
  'type': instance.type,
  'token': instance.token,
  'password': instance.password,
  'confirmPassword': instance.confirmPassword,
};

UploadFileResponse _$UploadFileResponseFromJson(Map<String, dynamic> json) =>
    UploadFileResponse(
      path: json['path'] as String,
      name: json['name'] as String,
    );

Map<String, dynamic> _$UploadFileResponseToJson(UploadFileResponse instance) =>
    <String, dynamic>{'path': instance.path, 'name': instance.name};

AddSiteRequest _$AddSiteRequestFromJson(Map<String, dynamic> json) =>
    AddSiteRequest(
      siteId: json['siteId'] as String?,
      name: json['name'] as String,
      email: json['email'] as String,
      password: json['password'] as String,
      mobile: json['mobile'] as String,
      street: json['street'] as String,
      city: json['city'] as String,
      state: json['state'] as String,
      country: json['country'] as String,
      zipcode: json['zipcode'] as String,
      countryId: json['countryId'] as String,
      coordinates:
          (json['coordinates'] as List<dynamic>)
              .map((e) => (e as num).toDouble())
              .toList(),
      address: json['address'] as String,
    );

Map<String, dynamic> _$AddSiteRequestToJson(AddSiteRequest instance) =>
    <String, dynamic>{
      'siteId': instance.siteId,
      'name': instance.name,
      'email': instance.email,
      'password': instance.password,
      'mobile': instance.mobile,
      'street': instance.street,
      'city': instance.city,
      'state': instance.state,
      'country': instance.country,
      'zipcode': instance.zipcode,
      'address': instance.address,
      'countryId': instance.countryId,
      'coordinates': instance.coordinates,
    };
