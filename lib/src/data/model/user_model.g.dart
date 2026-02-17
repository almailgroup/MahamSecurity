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
  isActive: (json['isActive'] as num?)?.toInt(),
  google2faStatus: (json['google2faStatus'] as num?)?.toInt(),
  google2faSecret: json['google2faSecret'],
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
      : AddressModel.fromJson(json['address'] as Map<String, dynamic>),
  countryId: json['countryId'] as String?,
  stateId: json['stateId'] as String?,
  notificationCount: (json['notificationCount'] as num?)?.toInt(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  companyDetails: json['companyDetails'] == null
      ? null
      : CompanyDetails.fromJson(json['companyDetails'] as Map<String, dynamic>),
);

Map<String, dynamic> _$UserDataToJson(UserData instance) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'companyName': instance.companyName,
  'email': instance.email,
  'mobile': instance.mobile,
  'profileImage': instance.profileImage,
  'gender': instance.gender,
  'dateOfBirth': instance.dateOfBirth?.toIso8601String(),
  'height': instance.height,
  'weight': instance.weight,
  'language': instance.language,
  'guardType': instance.guardType,
  'joinDate': instance.joinDate?.toIso8601String(),
  'guardDetails': instance.guardDetails,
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
};

AddressModel _$AddressModelFromJson(Map<String, dynamic> json) => AddressModel(
  fullAddress: json['fullAddress'] as String?,
  country: json['country'] as String?,
  state: json['state'] as String?,
  street: json['street'] as String?,
  zipCode: json['zipCode'] as String?,
  city: json['city'] as String?,
);

Map<String, dynamic> _$AddressModelToJson(AddressModel instance) =>
    <String, dynamic>{
      'fullAddress': instance.fullAddress,
      'country': instance.country,
      'state': instance.state,
      'city': instance.city,
      'street': instance.street,
      'zipCode': instance.zipCode,
    };

CompanyDetails _$CompanyDetailsFromJson(Map<String, dynamic> json) =>
    CompanyDetails(
      address: json['address'] == null
          ? null
          : AddressModel.fromJson(json['address'] as Map<String, dynamic>),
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
    };
