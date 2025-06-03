// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'document_response_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DocumentResponseModel _$DocumentResponseModelFromJson(
        Map<String, dynamic> json) =>
    DocumentResponseModel(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      type: (json['type'] as num?)?.toInt(),
      fileUrl: json['fileUrl'] as String?,
      fileType: json['fileType'] as String?,
      fileSize: (json['fileSize'] as num?)?.toInt(),
      thumbnail: json['thumbnail'],
      user: json['user'] as String?,
      isDeleted: (json['isDeleted'] as num?)?.toInt(),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      v: (json['__v'] as num?)?.toInt(),
    );

Map<String, dynamic> _$DocumentResponseModelToJson(
        DocumentResponseModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'type': instance.type,
      'fileUrl': instance.fileUrl,
      'fileType': instance.fileType,
      'fileSize': instance.fileSize,
      'thumbnail': instance.thumbnail,
      'user': instance.user,
      'isDeleted': instance.isDeleted,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      '__v': instance.v,
    };
