// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'news_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NewsData _$NewsDataFromJson(Map<String, dynamic> json) => NewsData(
  id: json['_id'] as String?,
  title:
      (json['title'] as Map<String, dynamic>?)?.map(
        (k, e) => MapEntry(k, e as String),
      ) ??
      const {},
  description:
      (json['description'] as Map<String, dynamic>?)?.map(
        (k, e) => MapEntry(k, e as String),
      ) ??
      const {},
  targetType: (json['targetType'] as num?)?.toInt(),
  roleCodes:
      (json['roleCodes'] as List<dynamic>?)?.map((e) => e as String).toList() ??
      const [],
  document:
      (json['document'] as List<dynamic>?)
          ?.map(
            (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>),
          )
          .toList() ??
      const [],
  status: (json['status'] as num?)?.toInt() ?? 1,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  createdBy: json['createdBy'] == null
      ? null
      : UserData.fromJson(json['createdBy'] as Map<String, dynamic>),
);

Map<String, dynamic> _$NewsDataToJson(NewsData instance) => <String, dynamic>{
  '_id': instance.id,
  'title': instance.title,
  'description': instance.description,
  'targetType': instance.targetType,
  'roleCodes': instance.roleCodes,
  'document': instance.document,
  'status': instance.status,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'createdBy': instance.createdBy,
};
