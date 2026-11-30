// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'announcement_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AnnouncementDocumentRequest _$AnnouncementDocumentRequestFromJson(
  Map<String, dynamic> json,
) => AnnouncementDocumentRequest(
  fileUrl: json['fileUrl'] as String,
  name: json['name'] as String?,
  fileType: json['fileType'] as String?,
  fileSize: (json['fileSize'] as num?)?.toInt(),
  thumbnail: json['thumbnail'] as String?,
);

Map<String, dynamic> _$AnnouncementDocumentRequestToJson(
  AnnouncementDocumentRequest instance,
) => <String, dynamic>{
  'fileUrl': instance.fileUrl,
  'name': ?instance.name,
  'fileType': ?instance.fileType,
  'fileSize': ?instance.fileSize,
  'thumbnail': ?instance.thumbnail,
};

AnnouncementRequest _$AnnouncementRequestFromJson(Map<String, dynamic> json) =>
    AnnouncementRequest(
      announcementId: json['_id'] as String?,
      title: Map<String, String>.from(json['title'] as Map),
      description: Map<String, String>.from(json['description'] as Map),
      targetType: (json['targetType'] as num).toInt(),
      roleCodes: (json['roleCodes'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      document:
          (json['document'] as List<dynamic>?)
              ?.map(
                (e) => AnnouncementDocumentRequest.fromJson(
                  e as Map<String, dynamic>,
                ),
              )
              .toList() ??
          const [],
    );

Map<String, dynamic> _$AnnouncementRequestToJson(
  AnnouncementRequest instance,
) => <String, dynamic>{
  '_id': ?instance.announcementId,
  'title': instance.title,
  'description': instance.description,
  'targetType': instance.targetType,
  'roleCodes': ?instance.roleCodes,
  'document': instance.document,
};
