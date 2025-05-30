// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'guard.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

VisitorRequest _$VisitorRequestFromJson(Map<String, dynamic> json) =>
    VisitorRequest(
      site: json['site'] as String?,
      visitorId: json['visitorId'] as String?,
      name: json['name'] as String?,
      mobile: json['mobile'] as String?,
      checkIn: json['checkIn'] as String?,
      checkOut: json['checkOut'] as String?,
      vehicleNo: json['vehicleNo'] as String?,
      purpose: (json['purpose'] as num?)?.toInt(),
      notes: json['notes'] as String?,
    );

Map<String, dynamic> _$VisitorRequestToJson(VisitorRequest instance) =>
    <String, dynamic>{
      if (instance.site case final value?) 'site': value,
      if (instance.visitorId case final value?) 'visitorId': value,
      if (instance.name case final value?) 'name': value,
      if (instance.mobile case final value?) 'mobile': value,
      if (instance.checkIn case final value?) 'checkIn': value,
      if (instance.checkOut case final value?) 'checkOut': value,
      if (instance.vehicleNo case final value?) 'vehicleNo': value,
      if (instance.purpose case final value?) 'purpose': value,
      if (instance.notes case final value?) 'notes': value,
    };

DeleteVisitorRequest _$DeleteVisitorRequestFromJson(
        Map<String, dynamic> json) =>
    DeleteVisitorRequest(
      visitorId: json['visitorId'] as String,
    );

Map<String, dynamic> _$DeleteVisitorRequestToJson(
        DeleteVisitorRequest instance) =>
    <String, dynamic>{
      'visitorId': instance.visitorId,
    };
