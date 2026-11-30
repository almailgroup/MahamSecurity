// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'company.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeleteSiteRequest _$DeleteSiteRequestFromJson(Map<String, dynamic> json) =>
    DeleteSiteRequest(siteId: json['siteId'] as String);

Map<String, dynamic> _$DeleteSiteRequestToJson(DeleteSiteRequest instance) =>
    <String, dynamic>{'siteId': instance.siteId};

AddSiteRequest _$AddSiteRequestFromJson(Map<String, dynamic> json) =>
    AddSiteRequest(
      siteId: json['siteId'] as String?,
      name: json['name'] as String,
      email: json['email'] as String,
      password: json['password'] as String?,
      mobile: json['mobile'] as String,
      city: json['city'] as String?,
      state: json['state'] as String?,
      country: json['country'] as String,
      countryId: json['countryId'] as String,
      stateId: json['stateId'] as String?,
      cityId: json['cityId'] as String?,
      address: json['address'] as String,
      allowedRadius: (json['allowedRadius'] as num?)?.toDouble(),
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
      displayAddress: json['displayAddress'] as String?,
    );

Map<String, dynamic> _$AddSiteRequestToJson(AddSiteRequest instance) =>
    <String, dynamic>{
      'siteId': ?instance.siteId,
      'name': instance.name,
      'email': instance.email,
      'password': ?instance.password,
      'mobile': instance.mobile,
      'city': ?instance.city,
      'state': ?instance.state,
      'country': instance.country,
      'address': instance.address,
      'countryId': instance.countryId,
      'stateId': ?instance.stateId,
      'cityId': ?instance.cityId,
      'allowedRadius': ?instance.allowedRadius,
      'latitude': ?instance.latitude,
      'longitude': ?instance.longitude,
      'displayAddress': ?instance.displayAddress,
    };

AddCompanyProfileRequest _$AddCompanyProfileRequestFromJson(
  Map<String, dynamic> json,
) => AddCompanyProfileRequest(
  companyName: json['companyName'] as String,
  address: json['address'] as String,
  country: json['country'] as String,
  countryId: json['countryId'] as String,
  city: json['city'] as String?,
  state: json['state'] as String?,
  stateId: json['stateId'] as String?,
  cityId: json['cityId'] as String?,
  zipcode: json['zipcode'] as String?,
  attendanceTimezone: json['attendanceTimezone'] as String?,
  logo: json['logo'] as String?,
);

Map<String, dynamic> _$AddCompanyProfileRequestToJson(
  AddCompanyProfileRequest instance,
) => <String, dynamic>{
  'companyName': instance.companyName,
  'address': instance.address,
  'countryId': instance.countryId,
  'stateId': ?instance.stateId,
  'cityId': ?instance.cityId,
  'city': ?instance.city,
  'state': ?instance.state,
  'country': instance.country,
  'zipcode': ?instance.zipcode,
  'attendanceTimezone': ?instance.attendanceTimezone,
  'logo': ?instance.logo,
};
