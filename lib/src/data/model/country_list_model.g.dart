// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'country_list_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CountryModel _$CountryModelFromJson(Map<String, dynamic> json) => CountryModel(
  id: json['_id'] as String?,
  code: json['code'] as String?,
  name: json['name'] as String?,
  phonecode: (json['phonecode'] as num?)?.toInt(),
  isActive: (json['isActive'] as num?)?.toInt(),
  shippingCharge: (json['shippingCharge'] as num?)?.toDouble(),
  deliveryDays: (json['deliveryDays'] as num?)?.toInt(),
  nationality: json['nationality'] as String?,
);

Map<String, dynamic> _$CountryModelToJson(CountryModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'code': instance.code,
      'name': instance.name,
      'phonecode': instance.phonecode,
      'isActive': instance.isActive,
      'shippingCharge': instance.shippingCharge,
      'deliveryDays': instance.deliveryDays,
      'nationality': instance.nationality,
    };
