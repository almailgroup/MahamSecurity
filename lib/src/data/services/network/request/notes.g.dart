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
    );

Map<String, dynamic> _$NotesRequestToJson(NotesRequest instance) =>
    <String, dynamic>{
      if (instance.noteId case final value?) 'noteId': value,
      if (instance.title case final value?) 'title': value,
      if (instance.description case final value?) 'description': value,
      if (instance.date case final value?) 'date': value,
    };
