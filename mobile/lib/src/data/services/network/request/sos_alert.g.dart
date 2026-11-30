// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sos_alert.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SosAlertRequest _$SosAlertRequestFromJson(Map<String, dynamic> json) =>
    SosAlertRequest(
      address: json['address'] as String?,
      street: json['street'] as String?,
      city: json['city'] as String?,
      state: json['state'] as String?,
      country: json['country'] as String?,
      zipcode: json['zipcode'] as String?,
      countryId: json['countryId'] as String?,
      stateId: json['stateId'] as String?,
      cityId: json['cityId'] as String?,
      coordinates: (json['coordinates'] as List<dynamic>?)
          ?.map((e) => (e as num).toDouble())
          .toList(),
      message: json['message'] as String?,
    );

Map<String, dynamic> _$SosAlertRequestToJson(SosAlertRequest instance) =>
    <String, dynamic>{
      'address': ?instance.address,
      'street': ?instance.street,
      'city': ?instance.city,
      'state': ?instance.state,
      'country': ?instance.country,
      'zipcode': ?instance.zipcode,
      'countryId': ?instance.countryId,
      'stateId': ?instance.stateId,
      'cityId': ?instance.cityId,
      'coordinates': ?instance.coordinates,
      'message': ?instance.message,
    };
