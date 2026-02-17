// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'instruction.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

InstructionRequest _$InstructionRequestFromJson(Map<String, dynamic> json) =>
    InstructionRequest(
      id: json['_id'] as String?,
      site: json['site'] as String?,
      title: json['title'] as String?,
      description: json['description'] as String?,
    );

Map<String, dynamic> _$InstructionRequestToJson(InstructionRequest instance) =>
    <String, dynamic>{
      '_id': ?instance.id,
      'site': ?instance.site,
      'title': ?instance.title,
      'description': ?instance.description,
    };

DeleteInstructionRequest _$DeleteInstructionRequestFromJson(
  Map<String, dynamic> json,
) => DeleteInstructionRequest(instructionId: json['instructionId'] as String);

Map<String, dynamic> _$DeleteInstructionRequestToJson(
  DeleteInstructionRequest instance,
) => <String, dynamic>{'instructionId': instance.instructionId};
