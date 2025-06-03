// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'holiday_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HolidayResponseData _$HolidayResponseDataFromJson(Map<String, dynamic> json) =>
    HolidayResponseData(
      id: json['_id'] as String?,
      title: json['title'] as String?,
      moduleType: json['moduleType'] as String?,
      unavailableDates: (json['unavailableDates'] as List<dynamic>?)
          ?.map((e) => DateTime.parse(e as String))
          .toList(),
      date:
          json['date'] == null ? null : DateTime.parse(json['date'] as String),
    );

Map<String, dynamic> _$HolidayResponseDataToJson(
        HolidayResponseData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'moduleType': instance.moduleType,
      'title': instance.title,
      'date': instance.date?.toIso8601String(),
      'unavailableDates':
          instance.unavailableDates?.map((e) => e.toIso8601String()).toList(),
    };
