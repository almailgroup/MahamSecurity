// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'holiday.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HolidayRequest _$HolidayRequestFromJson(Map<String, dynamic> json) =>
    HolidayRequest(
      title: json['title'] as String?,
      date: json['date'] as String?,
      removeHolidays:
          (json['removeHolidays'] as List<dynamic>?)
              ?.map((e) => e as String)
              .toList(),
      holidays:
          (json['holidays'] as List<dynamic>?)
              ?.map((e) => HolidayRequest.fromJson(e as Map<String, dynamic>))
              .toList(),
    );

Map<String, dynamic> _$HolidayRequestToJson(HolidayRequest instance) =>
    <String, dynamic>{
      if (instance.title case final value?) 'title': value,
      if (instance.date case final value?) 'date': value,
      if (instance.removeHolidays case final value?) 'removeHolidays': value,
      if (instance.holidays case final value?) 'holidays': value,
    };
