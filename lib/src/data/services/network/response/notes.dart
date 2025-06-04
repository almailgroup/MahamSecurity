import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'notes.g.dart';

@JsonSerializable(includeIfNull: false)
base class NoteResponse extends BaseEntity {
  NoteResponse({required super.id, required this.title, required this.description, required this.date});

  final String? title;
  final String? description;
  final DateTime? date;

  @override
  List<Object?> get props => [id, title, description, date];

  factory NoteResponse.fromJson(Map<String, dynamic> json) => _$NoteResponseFromJson(json);

  Map<String, dynamic> toJson() => _$NoteResponseToJson(this);
}
