// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'device_media_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeviceMediaModel _$DeviceMediaModelFromJson(Map<String, dynamic> json) =>
    DeviceMediaModel(
      data: (json['data'] as List<dynamic>?)
          ?.map((e) => DeviceMediaData.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$DeviceMediaModelToJson(DeviceMediaModel instance) =>
    <String, dynamic>{'data': instance.data};

DeviceMediaData _$DeviceMediaDataFromJson(Map<String, dynamic> json) =>
    DeviceMediaData(
      name: json['name'] as String?,
      path: json['path'] as String?,
      thumbnail: json['thumbnail'] as String?,
      type: $enumDecodeNullable(
        _$DeviceMediaTypeEnumMap,
        json['type'],
        unknownValue: DeviceMediaType.image,
      ),
      date: json['date'] as String?,
      isSelected: json['isSelected'] as bool? ?? false,
      isFromNetwork: json['isFromNetwork'] as bool? ?? false,
    );

Map<String, dynamic> _$DeviceMediaDataToJson(DeviceMediaData instance) =>
    <String, dynamic>{
      'name': instance.name,
      'path': instance.path,
      'thumbnail': instance.thumbnail,
      'type': _$DeviceMediaTypeEnumMap[instance.type],
      'date': instance.date,
      'isSelected': instance.isSelected,
      'isFromNetwork': instance.isFromNetwork,
    };

const _$DeviceMediaTypeEnumMap = {
  DeviceMediaType.image: 'image/png',
  DeviceMediaType.video: 'video/mp4',
};
