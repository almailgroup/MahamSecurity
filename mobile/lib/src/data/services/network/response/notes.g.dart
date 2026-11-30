// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NoteResponse _$NoteResponseFromJson(Map<String, dynamic> json) => NoteResponse(
  id: json['_id'] as String,
  title: json['title'] as String?,
  description: json['description'] as String?,
  date: json['date'] == null ? null : DateTime.parse(json['date'] as String),
);

Map<String, dynamic> _$NoteResponseToJson(NoteResponse instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'title': ?instance.title,
      'description': ?instance.description,
      'date': ?instance.date?.toIso8601String(),
    };
