import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';

part 'notes.g.dart';

@JsonSerializable(includeIfNull: false)
class NotesRequest extends Equatable {
  final String? noteId;
  final String? title;
  final String? description;
  final String? date;

  final List<UploadFileResponse>? document;

  const NotesRequest({
    this.noteId,
    this.title,
    this.description,
    this.date,
    this.document = const [],
  });

  @override
  List<Object?> get props => [noteId, title, description, date, document];

  factory NotesRequest.fromJson(Map<String, dynamic> json) =>
      _$NotesRequestFromJson(json);

  Map<String, dynamic> toJson() => _$NotesRequestToJson(this);
}
