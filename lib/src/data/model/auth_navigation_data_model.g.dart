// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'auth_navigation_data_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AuthNavigationDataModel _$AuthNavigationDataModelFromJson(
        Map<String, dynamic> json) =>
    AuthNavigationDataModel(
      resetByMobile: json['resetByMobile'] as bool?,
      emailMobileInput: json['emailMobileInput'] as String?,
      token: json['token'] as String?,
      isFromEditProfile: json['isFromEditProfile'] as bool?,
      verifyType: (json['verifyType'] as num?)?.toInt(),
      type: (json['type'] as num?)?.toInt(),
    );

Map<String, dynamic> _$AuthNavigationDataModelToJson(
        AuthNavigationDataModel instance) =>
    <String, dynamic>{
      'token': instance.token,
      'resetByMobile': instance.resetByMobile,
      'emailMobileInput': instance.emailMobileInput,
      'isFromEditProfile': instance.isFromEditProfile,
      'type': instance.type,
      'verifyType': instance.verifyType,
    };
