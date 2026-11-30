// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateProfileRequest _$UpdateProfileRequestFromJson(
  Map<String, dynamic> json,
) => UpdateProfileRequest(
  profileImage: json['profileImage'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  mobile: json['mobile'] as String?,
  gender: json['gender'] as String?,
  dateOfBirth: json['dateOfBirth'] as String?,
  height: json['height'] as String?,
  weight: json['weight'] as String?,
  language: json['language'] as String?,
  nationalityId: json['nationalityId'] as String?,
  experience: (json['experience'] as num?)?.toInt(),
  qualification: json['qualification'] as String?,
  civilId: json['civilId'] as String?,
  civilIdExpiryDate: json['civilIdExpiryDate'] as String?,
  passportNumber: json['passportNumber'] as String?,
  passportExpiryDate: json['passportExpiryDate'] as String?,
  drivingLicence: json['drivingLicence'] as String?,
  drivingLicenceExpiryDate: json['drivingLicenceExpiryDate'] as String?,
  emailToken: json['emailToken'] as String?,
  mobileToken: json['mobileToken'] as String?,
);

Map<String, dynamic> _$UpdateProfileRequestToJson(
  UpdateProfileRequest instance,
) => <String, dynamic>{
  'profileImage': ?instance.profileImage,
  'name': ?instance.name,
  'email': ?instance.email,
  'mobile': ?instance.mobile,
  'gender': ?instance.gender,
  'dateOfBirth': ?instance.dateOfBirth,
  'height': ?instance.height,
  'weight': ?instance.weight,
  'language': ?instance.language,
  'nationalityId': ?instance.nationalityId,
  'experience': ?instance.experience,
  'qualification': ?instance.qualification,
  'civilId': ?instance.civilId,
  'civilIdExpiryDate': ?instance.civilIdExpiryDate,
  'passportNumber': ?instance.passportNumber,
  'passportExpiryDate': ?instance.passportExpiryDate,
  'drivingLicence': ?instance.drivingLicence,
  'drivingLicenceExpiryDate': ?instance.drivingLicenceExpiryDate,
  'emailToken': ?instance.emailToken,
  'mobileToken': ?instance.mobileToken,
};

ChangePasswordRequest _$ChangePasswordRequestFromJson(
  Map<String, dynamic> json,
) => ChangePasswordRequest(
  currentPassword: json['currentPassword'] as String,
  newPassword: json['newPassword'] as String,
  confirmPassword: json['confirmPassword'] as String,
);

Map<String, dynamic> _$ChangePasswordRequestToJson(
  ChangePasswordRequest instance,
) => <String, dynamic>{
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

ResetUserPasswordRequest _$ResetUserPasswordRequestFromJson(
  Map<String, dynamic> json,
) => ResetUserPasswordRequest(
  userId: json['userId'] as String,
  newPassword: json['newPassword'] as String,
  confirmPassword: json['confirmPassword'] as String,
);

Map<String, dynamic> _$ResetUserPasswordRequestToJson(
  ResetUserPasswordRequest instance,
) => <String, dynamic>{
  'userId': instance.userId,
  'newPassword': instance.newPassword,
  'confirmPassword': instance.confirmPassword,
};

CityListRequest _$CityListRequestFromJson(Map<String, dynamic> json) =>
    CityListRequest(stateId: json['state_id'] as String?);

Map<String, dynamic> _$CityListRequestToJson(CityListRequest instance) =>
    <String, dynamic>{'state_id': instance.stateId};

StateListRequest _$StateListRequestFromJson(Map<String, dynamic> json) =>
    StateListRequest(countryId: json['country_id'] as String?);

Map<String, dynamic> _$StateListRequestToJson(StateListRequest instance) =>
    <String, dynamic>{'country_id': instance.countryId};
