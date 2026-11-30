import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';

part 'task_note_model.g.dart';

@JsonSerializable()
class TaskNoteModel extends Equatable {
  const TaskNoteModel({
    this.id,
    this.text,
    this.addedAt,
    this.type,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? text;
  final DateTime? addedAt;
  final int? type;

  factory TaskNoteModel.fromJson(Map<String, dynamic> json) => _$TaskNoteModelFromJson(json);

  Map<String, dynamic> toJson() => _$TaskNoteModelToJson(this);

  @override
  List<Object?> get props => [id, text, addedAt, type];

  TaskNoteModel copyWith({
    String? id,
    String? text,
    DateTime? addedAt,
    int? type,
  }) {
    return TaskNoteModel(
      id: id ?? this.id,
      text: text ?? this.text,
      addedAt: addedAt ?? this.addedAt,
      type: type ?? this.type,
    );
  }
}
