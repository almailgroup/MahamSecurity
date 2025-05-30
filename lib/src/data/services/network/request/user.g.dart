// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateProfileRequest _$UpdateProfileRequestFromJson(
        Map<String, dynamic> json) =>
    UpdateProfileRequest(
      profileImage: json['profileImage'] as String?,
    );

Map<String, dynamic> _$UpdateProfileRequestToJson(
        UpdateProfileRequest instance) =>
    <String, dynamic>{
      'profileImage': instance.profileImage,
    };

ChangePasswordRequest _$ChangePasswordRequestFromJson(
        Map<String, dynamic> json) =>
    ChangePasswordRequest(
      currentPassword: json['currentPassword'] as String,
      newPassword: json['newPassword'] as String,
      confirmPassword: json['confirmPassword'] as String,
    );

Map<String, dynamic> _$ChangePasswordRequestToJson(
        ChangePasswordRequest instance) =>
    <String, dynamic>{
      'newPassword': instance.newPassword,
      'confirmPassword': instance.confirmPassword,
      'currentPassword': instance.currentPassword,
    };

SetPasswordRequest _$SetPasswordRequestFromJson(Map<String, dynamic> json) =>
    SetPasswordRequest(
      newPassword: json['newPassword'] as String,
      confirmPassword: json['confirmPassword'] as String,
    );

Map<String, dynamic> _$SetPasswordRequestToJson(SetPasswordRequest instance) =>
    <String, dynamic>{
      'newPassword': instance.newPassword,
      'confirmPassword': instance.confirmPassword,
    };

CityListRequest _$CityListRequestFromJson(Map<String, dynamic> json) =>
    CityListRequest(
      stateId: json['state_id'] as String?,
    );

Map<String, dynamic> _$CityListRequestToJson(CityListRequest instance) =>
    <String, dynamic>{
      'state_id': instance.stateId,
    };

StateListRequest _$StateListRequestFromJson(Map<String, dynamic> json) =>
    StateListRequest(
      countryId: json['country_id'] as String?,
    );

Map<String, dynamic> _$StateListRequestToJson(StateListRequest instance) =>
    <String, dynamic>{
      'country_id': instance.countryId,
    };
