import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'instruction.g.dart';

@JsonSerializable(includeIfNull: false)
class InstructionRequest extends Equatable {
  const InstructionRequest({this.id, this.site, this.title, this.description});

  @idField
  final String? id;
  final String? site;
  final String? title;
  final String? description;

  @override
  List<Object?> get props => [id, site, title, description];

  factory InstructionRequest.fromJson(Map<String, dynamic> json) => _$InstructionRequestFromJson(json);

  Map<String, dynamic> toJson() => _$InstructionRequestToJson(this);
}

@JsonSerializable()
class DeleteInstructionRequest extends Equatable {
  const DeleteInstructionRequest({required this.instructionId});

  factory DeleteInstructionRequest.fromJson(Map<String, dynamic> json) => _$DeleteInstructionRequestFromJson(json);

  final String instructionId;

  @override
  List<Object?> get props => [instructionId];

  Map<String, dynamic> toJson() => _$DeleteInstructionRequestToJson(this);
}
