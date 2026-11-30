// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'user_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UserData _$UserDataFromJson(Map<String, dynamic> json) => UserData(
  id: json['_id'] as String?,
  name: json['name'] as String? ?? '',
  companyName: json['companyName'] as String? ?? '',
  email: json['email'] as String? ?? '',
  mobile: json['mobile'] as String?,
  profileImage: json['profileImage'] as String?,
  logo: json['logo'] as String?,
  gender: json['gender'] as String?,
  dateOfBirth: json['dateOfBirth'] == null
      ? null
      : DateTime.parse(json['dateOfBirth'] as String),
  height: json['height'] as String?,
  weight: json['weight'] as String?,
  language: json['language'] as String?,
  guardType: json['guardType'] as String?,
  joinDate: json['joinDate'] == null
      ? null
      : DateTime.parse(json['joinDate'] as String),
  guardDetails: json['guardDetails'] == null
      ? null
      : GuardData.fromJson(json['guardDetails'] as Map<String, dynamic>),
  guardLeavePolicyVisible: _boolFromJson(json['guardLeavePolicyVisible']),
  isActive: (json['isActive'] as num?)?.toInt(),
  google2faStatus: (json['google2faStatus'] as num?)?.toInt(),
  google2faSecret: json['google2faSecret'] as String?,
  companyId: json['companyId'] as String?,
  packageId: json['packageId'] as String?,
  roleId: json['roleId'] as String?,
  userType: (json['userType'] as num?)?.toInt(),
  lastLogin: json['lastLogin'] == null
      ? null
      : DateTime.parse(json['lastLogin'] as String),
  walletBalance: (json['walletBalance'] as num?)?.toDouble(),
  address: json['address'] == null
      ? null
      : Address.fromJson(json['address'] as Map<String, dynamic>),
  countryId: json['countryId'] as String?,
  stateId: json['stateId'] as String?,
  notificationCount: (json['notificationCount'] as num?)?.toInt(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  companyDetails: json['companyDetails'] == null
      ? null
      : CompanyDetails.fromJson(json['companyDetails'] as Map<String, dynamic>),
  attendanceTimezone: json['attendanceTimezone'] as String?,
  qrKey: json['qrKey'] as String?,
  qrGeneratedAt: json['qrGeneratedAt'] as String?,
  qrGeneratedBy: json['qrGeneratedBy'] as String?,
);

Map<String, dynamic> _$UserDataToJson(UserData instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'companyName': instance.companyName,
  'email': instance.email,
  'mobile': instance.mobile,
  'profileImage': instance.profileImage,
  'logo': instance.logo,
  'gender': instance.gender,
  'dateOfBirth': instance.dateOfBirth?.toIso8601String(),
  'height': instance.height,
  'weight': instance.weight,
  'language': instance.language,
  'guardType': instance.guardType,
  'joinDate': instance.joinDate?.toIso8601String(),
  'guardDetails': instance.guardDetails,
  'guardLeavePolicyVisible': instance.guardLeavePolicyVisible,
  'isActive': instance.isActive,
  'google2faStatus': instance.google2faStatus,
  'google2faSecret': instance.google2faSecret,
  'companyId': instance.companyId,
  'packageId': instance.packageId,
  'roleId': instance.roleId,
  'userType': instance.userType,
  'lastLogin': instance.lastLogin?.toIso8601String(),
  'walletBalance': instance.walletBalance,
  'address': instance.address,
  'countryId': instance.countryId,
  'stateId': instance.stateId,
  'notificationCount': instance.notificationCount,
  'createdAt': instance.createdAt?.toIso8601String(),
  'companyDetails': instance.companyDetails,
  'attendanceTimezone': instance.attendanceTimezone,
  'qrKey': instance.qrKey,
  'qrGeneratedAt': instance.qrGeneratedAt,
  'qrGeneratedBy': instance.qrGeneratedBy,
};

CompanyDetails _$CompanyDetailsFromJson(Map<String, dynamic> json) =>
    CompanyDetails(
      address: json['address'] == null
          ? null
          : Address.fromJson(json['address'] as Map<String, dynamic>),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      logo: json['logo'] as String?,
      company: json['company'] as String?,
      id: json['_id'] as String?,
      countryId: json['countryId'] as String?,
      cityId: json['cityId'] as String?,
      companyName: json['companyName'] as String?,
      stateId: json['stateId'] as String?,
      salaryUpdateAt: json['salaryUpdateAt'] == null
          ? null
          : DateTime.parse(json['salaryUpdateAt'] as String),
      attendanceTimezone: json['attendanceTimezone'] as String?,
    );

Map<String, dynamic> _$CompanyDetailsToJson(CompanyDetails instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'company': instance.company,
      'address': instance.address,
      'createdAt': instance.createdAt?.toIso8601String(),
      'companyName': instance.companyName,
      'countryId': instance.countryId,
      'stateId': instance.stateId,
      'cityId': instance.cityId,
      'logo': instance.logo,
      'salaryUpdateAt': instance.salaryUpdateAt?.toIso8601String(),
      'attendanceTimezone': instance.attendanceTimezone,
    };

GenerateAuthModel _$GenerateAuthModelFromJson(Map<String, dynamic> json) =>
    GenerateAuthModel(
      dataUrl: json['data_url'] as String?,
      secret: json['secret'] as String?,
    );

Map<String, dynamic> _$GenerateAuthModelToJson(GenerateAuthModel instance) =>
    <String, dynamic>{'data_url': instance.dataUrl, 'secret': instance.secret};
