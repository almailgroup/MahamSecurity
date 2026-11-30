// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'aws_media_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Files _$FilesFromJson(Map<String, dynamic> json) => Files(
  filename: json['fileKey'] as String?,
  preSignedUrl: json['url'] as String?,
  type: json['type'] as String?,
  thumbnail: json['thumbnail'] as String?,
);

Map<String, dynamic> _$FilesToJson(Files instance) => <String, dynamic>{
  'fileKey': instance.filename,
  'url': instance.preSignedUrl,
  'type': instance.type,
  'thumbnail': instance.thumbnail,
};
