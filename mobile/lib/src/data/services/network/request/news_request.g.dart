// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'news_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewsDocumentRequest _$NewsDocumentRequestFromJson(Map<String, dynamic> json) =>
    NewsDocumentRequest(
      fileUrl: json['fileUrl'] as String,
      name: json['name'] as String?,
      fileType: json['fileType'] as String?,
      fileSize: (json['fileSize'] as num?)?.toInt(),
      thumbnail: json['thumbnail'] as String?,
    );

Map<String, dynamic> _$NewsDocumentRequestToJson(
  NewsDocumentRequest instance,
) => <String, dynamic>{
  'fileUrl': instance.fileUrl,
  'name': ?instance.name,
  'fileType': ?instance.fileType,
  'fileSize': ?instance.fileSize,
  'thumbnail': ?instance.thumbnail,
};

NewsRequest _$NewsRequestFromJson(Map<String, dynamic> json) => NewsRequest(
  newsId: json['_id'] as String?,
  title: Map<String, String>.from(json['title'] as Map),
  description: Map<String, String>.from(json['description'] as Map),
  targetType: (json['targetType'] as num).toInt(),
  roleCodes: (json['roleCodes'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  document:
      (json['document'] as List<dynamic>?)
          ?.map((e) => NewsDocumentRequest.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const [],
);

Map<String, dynamic> _$NewsRequestToJson(NewsRequest instance) =>
    <String, dynamic>{
      '_id': ?instance.newsId,
      'title': instance.title,
      'description': instance.description,
      'targetType': instance.targetType,
      'roleCodes': ?instance.roleCodes,
      'document': instance.document,
    };
