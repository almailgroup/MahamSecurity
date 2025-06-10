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
      if (instance.address case final value?) 'address': value,
      if (instance.street case final value?) 'street': value,
      if (instance.city case final value?) 'city': value,
      if (instance.state case final value?) 'state': value,
      if (instance.country case final value?) 'country': value,
      if (instance.zipcode case final value?) 'zipcode': value,
      if (instance.countryId case final value?) 'countryId': value,
      if (instance.stateId case final value?) 'stateId': value,
      if (instance.cityId case final value?) 'cityId': value,
      if (instance.coordinates case final value?) 'coordinates': value,
      if (instance.message case final value?) 'message': value,
    };
