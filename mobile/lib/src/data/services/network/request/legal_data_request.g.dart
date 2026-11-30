// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'legal_data_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LegalDataRequest _$LegalDataRequestFromJson(Map<String, dynamic> json) =>
    LegalDataRequest(
      type: (json['type'] as num).toInt(),
      description: json['description'] as String?,
      lang: json['lang'] as String?,
    );

Map<String, dynamic> _$LegalDataRequestToJson(LegalDataRequest instance) =>
    <String, dynamic>{
      'type': instance.type,
      'description': ?instance.description,
      'lang': ?instance.lang,
    };
