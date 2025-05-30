// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'city_list_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

CityModel _$CityModelFromJson(Map<String, dynamic> json) => CityModel(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      stateCode: json['stateCode'] as String?,
      countryCode: json['countryCode'] as String?,
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
      flag: (json['flag'] as num?)?.toInt(),
    );

Map<String, dynamic> _$CityModelToJson(CityModel instance) => <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'stateCode': instance.stateCode,
      'countryCode': instance.countryCode,
      'latitude': instance.latitude,
      'longitude': instance.longitude,
      'flag': instance.flag,
    };
