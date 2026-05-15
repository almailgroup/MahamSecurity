import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';

part 'complaint_details_response.g.dart';

@JsonSerializable()
class ComplaintDetailsResponse extends Equatable {
  final String? id;
  final String? complainNumber;
  final int? complainType;
  final String? subject;
  final String? description;
  final int? status;
  final dynamic reply;
  final dynamic assignTo;
  final dynamic assignType;
  final dynamic resolvedAt;
  final dynamic resolvedBy;
  final dynamic escalatedAt;
  final UserData? user;
  final List<DocumentResponseModel>? documents;
  final List<DocumentResponseModel>? replyDocuments;
  final List<History>? history;

  const ComplaintDetailsResponse({
    this.id,
    this.complainNumber,
    this.complainType,
    this.subject,
    this.description,
    this.status,
    this.reply,
    this.assignTo,
    this.assignType,
    this.resolvedAt,
    this.resolvedBy,
    this.escalatedAt,
    this.user,
    this.documents,
    this.replyDocuments,
    this.history,
  });

  factory ComplaintDetailsResponse.fromJson(Map<String, dynamic> json) => _$ComplaintDetailsResponseFromJson(json);

  Map<String, dynamic> toJson() => _$ComplaintDetailsResponseToJson(this);

  @override
  List<Object?> get props => [
    id,
    complainNumber,
    complainType,
    subject,
    description,
    status,
    reply,
    assignTo,
    assignType,
    resolvedAt,
    resolvedBy,
    escalatedAt,
    user,
    documents,
    replyDocuments,
    history,
  ];
}

@JsonSerializable()
class History extends Equatable {
  final Action? actionBy;
  final Action? actionAssign;
  final int? fromStatus;
  final int? toStatus;
  final String? action;
  final dynamic reply;
  final DateTime? createdAt;

  const History({
    this.actionBy,
    this.actionAssign,
    this.fromStatus,
    this.toStatus,
    this.action,
    this.reply,
    this.createdAt,
  });

  factory History.fromJson(Map<String, dynamic> json) => _$HistoryFromJson(json);

  Map<String, dynamic> toJson() => _$HistoryToJson(this);

  @override
  List<Object?> get props => [actionBy, actionAssign, fromStatus, toStatus, action, reply, createdAt];
}

@JsonSerializable()
class Action extends Equatable {
  final String? user;
  final int? userType;
  final String? name;

  const Action({this.user, this.userType, this.name});

  factory Action.fromJson(Map<String, dynamic> json) => _$ActionFromJson(json);

  Map<String, dynamic> toJson() => _$ActionToJson(this);

  @override
  List<Object?> get props => [user, userType, name];
}
