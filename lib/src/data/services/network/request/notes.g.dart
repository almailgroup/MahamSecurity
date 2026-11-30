// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'notes.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

NotesRequest _$NotesRequestFromJson(Map<String, dynamic> json) => NotesRequest(
  noteId: json['noteId'] as String?,
  title: json['title'] as String?,
  description: json['description'] as String?,
  date: json['date'] as String?,
  document:
      (json['document'] as List<dynamic>?)
          ?.map((e) => UploadFileResponse.fromJson(e as Map<String, dynamic>))
          .toList() ??
      const [],
);

Map<String, dynamic> _$NotesRequestToJson(NotesRequest instance) =>
    <String, dynamic>{
      'noteId': ?instance.noteId,
      'title': ?instance.title,
      'description': ?instance.description,
      'date': ?instance.date,
      'document': ?instance.document,
    };
