import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';

part 'complaint_request.g.dart';

@JsonSerializable(includeIfNull: false)
class ComplaintRequest extends Equatable {
  const ComplaintRequest({
    this.complainId,
    this.subject,
    this.description,
    this.complainDocument,
    this.removecomplainDocument,
    this.status,
    this.reply,
    this.replyDocument,
    this.removereplyDocument,
    this.assignToRoleId,
    this.priority,
  });

  final String? subject;
  final String? description;
  final List<UploadFileResponse>? complainDocument;
  final List<dynamic>? removecomplainDocument;
  final int? status;
  final String? complainId;
  final String? reply;
  final List<UploadFileResponse>? replyDocument;
  final List<dynamic>? removereplyDocument;
  final String? assignToRoleId;
  final int? priority;

  factory ComplaintRequest.fromJson(Map<String, dynamic> json) => _$ComplaintRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ComplaintRequestToJson(this);

  @override
  List<Object?> get props => [
    subject,
    description,
    complainDocument,
    removecomplainDocument,
    status,
    reply,
    complainId,
    replyDocument,
    removereplyDocument,
    assignToRoleId,
    priority,
  ];
}

class ApproveComplaintRequest extends Equatable {
  const ApproveComplaintRequest({
    required this.complainId,
    required this.assignType,
    required this.assignTo,
    required this.assignmentNotes,
    this.assignToUserIds,
  });

  final String complainId;
  final int assignType;
  final String assignTo;
  final String assignmentNotes;
  final List<String>? assignToUserIds;

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{
      'complainId': complainId,
      'assignType': assignType,
      if (assignTo.isNotEmpty) 'assignTo': assignTo,
      if (assignmentNotes.isNotEmpty) 'assignmentNotes': assignmentNotes,
    };
    if (assignToUserIds != null && assignToUserIds!.isNotEmpty) {
      json['assignToUserIds'] = assignToUserIds;
    }
    return json;
  }

  @override
  List<Object?> get props => [complainId, assignType, assignTo, assignmentNotes, assignToUserIds];
}
