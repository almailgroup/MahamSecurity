// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'company.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeleteSiteRequest _$DeleteSiteRequestFromJson(Map<String, dynamic> json) =>
    DeleteSiteRequest(
      siteId: json['siteId'] as String,
    );

Map<String, dynamic> _$DeleteSiteRequestToJson(DeleteSiteRequest instance) =>
    <String, dynamic>{
      'siteId': instance.siteId,
    };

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
    );

Map<String, dynamic> _$AddSiteRequestToJson(AddSiteRequest instance) =>
    <String, dynamic>{
      if (instance.siteId case final value?) 'siteId': value,
      'name': instance.name,
      'email': instance.email,
      if (instance.password case final value?) 'password': value,
      'mobile': instance.mobile,
      if (instance.city case final value?) 'city': value,
      if (instance.state case final value?) 'state': value,
      'country': instance.country,
      'address': instance.address,
      'countryId': instance.countryId,
      if (instance.stateId case final value?) 'stateId': value,
      if (instance.cityId case final value?) 'cityId': value,
    };
