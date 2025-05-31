// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'shifting_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ShiftingModel _$ShiftingModelFromJson(Map<String, dynamic> json) =>
    ShiftingModel(
      id: json['_id'] as String,
      shiftName: json['shiftName'] as String?,
      startTime: json['startTime'] as String?,
      endTime: json['endTime'] as String?,
      isActive: (json['isActive'] as num?)?.toInt(),
      site:
          json['site'] == null
              ? null
              : SiteData.fromJson(json['site'] as Map<String, dynamic>),
      createdAt:
          json['createdAt'] == null
              ? null
              : DateTime.parse(json['createdAt'] as String),
      updatedAt:
          json['updatedAt'] == null
              ? null
              : DateTime.parse(json['updatedAt'] as String),
    );

Map<String, dynamic> _$ShiftingModelToJson(ShiftingModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'shiftName': instance.shiftName,
      'startTime': instance.startTime,
      'endTime': instance.endTime,
      'isActive': instance.isActive,
      'site': instance.site,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
    };
