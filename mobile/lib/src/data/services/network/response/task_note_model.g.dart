// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'task_note_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TaskNoteModel _$TaskNoteModelFromJson(Map<String, dynamic> json) =>
    TaskNoteModel(
      id: json['_id'] as String?,
      text: json['text'] as String?,
      addedAt: json['addedAt'] == null
          ? null
          : DateTime.parse(json['addedAt'] as String),
      type: (json['type'] as num?)?.toInt(),
    );

Map<String, dynamic> _$TaskNoteModelToJson(TaskNoteModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'text': instance.text,
      'addedAt': instance.addedAt?.toIso8601String(),
      'type': instance.type,
    };
