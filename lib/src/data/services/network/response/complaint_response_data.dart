import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'complaint_response_data.g.dart';

@JsonSerializable()
class ComplaintResponseData extends Equatable {
  const ComplaintResponseData({
    this.id,
    this.subject,
    this.description,
    this.status,
    this.reply,
    this.createdAt,
    this.updatedAt,
    this.user,
    this.documents,
    this.replyDocuments,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? subject;
  final String? description;
  final ComplaintStatus? status;
  final String? reply;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final UserData? user;
  final List<DocumentResponseModel>? documents;
  final List<DocumentResponseModel>? replyDocuments;

  ComplaintResponseData copyWith({
    String? id,
    String? subject,
    String? description,
    ComplaintStatus? status,
    String? reply,
    DateTime? createdAt,
    DateTime? updatedAt,
    UserData? user,
    List<DocumentResponseModel>? documents,
    List<DocumentResponseModel>? replyDocuments,
  }) {
    return ComplaintResponseData(
      id: id ?? this.id,
      subject: subject ?? this.subject,
      description: description ?? this.description,
      status: status ?? this.status,
      reply: reply ?? this.reply,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      user: user ?? this.user,
      documents: documents ?? this.documents,
      replyDocuments: replyDocuments ?? this.replyDocuments,
    );
  }

  factory ComplaintResponseData.fromJson(Map<String, dynamic> json) => _$ComplaintResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$ComplaintResponseDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    subject,
    description,
    status,
    reply,
    createdAt,
    updatedAt,
    user,
    documents,
    replyDocuments,
  ];
}
