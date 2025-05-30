// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'state_list_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StateModel _$StateModelFromJson(Map<String, dynamic> json) => StateModel(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      isActive: (json['isActive'] as num?)?.toInt(),
    );

Map<String, dynamic> _$StateModelToJson(StateModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'isActive': instance.isActive,
    };
