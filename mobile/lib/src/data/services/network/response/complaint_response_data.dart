import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/utils/enum.dart';

part 'complaint_response_data.g.dart';

@JsonSerializable()
class ComplaintResponseData extends Equatable {
  const ComplaintResponseData({
    this.id,
    this.userId,
    this.companyId,
    this.assignType,
    this.subject,
    this.assignToRoleId,
    this.assignToSiteId,
    this.assignToSiteManagementId,
    this.assignToSiteSupervisorId,
    this.assignToUserIds,
    this.complainNumber,
    this.complainType,
    this.resolvedAt,
    this.resolvedBy,
    this.escalatedAt,
    this.approvedAt,
    this.assignedAt,
    this.lastReminderAt,
    this.description,
    this.status,
    this.reviewStatus,
    this.reply,
    this.assignmentNotes,
    this.createdAt,
    this.updatedAt,
    this.assignToUsersData,
    this.assignedTo,
    this.user,
    this.documents,
    this.replyDocuments,
    this.assignToRoleData,
    this.assignToSiteData,
    this.assignToSiteManagementData,
    this.assignToSiteSupervisorData,
    this.canReply = false,
    this.canReassign = false,
    this.companyViewOnly = false,
    this.canApprove = false,
    this.history,
    this.priority,
  });

  @JsonKey(name: '_id')
  final String? id;
  final String? userId;
  final String? companyId;
  final int? assignType;
  final String? assignToRoleId;
  final String? assignToSiteId;
  final String? assignToSiteManagementId;
  final String? assignToSiteSupervisorId;
  final List<String>? assignToUserIds;
  final String? complainNumber;
  final int? complainType;
  final DateTime? resolvedAt;
  final dynamic resolvedBy;
  final DateTime? escalatedAt;
  final DateTime? approvedAt;
  final DateTime? assignedAt;
  final DateTime? lastReminderAt;
  final String? subject;
  final String? description;
  @JsonKey(fromJson: _complaintStatusFromJson)
  final ComplaintStatus? status;
  @JsonKey(fromJson: _complainReviewStatusFromJson)
  final ComplainReviewStatus? reviewStatus;
  final String? reply;
  final String? assignmentNotes;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<AssignToRoleData>? assignToUsersData;
  final String? assignedTo;
  final UserData? user;
  final List<DocumentResponseModel>? documents;
  final List<DocumentResponseModel>? replyDocuments;
  final AssignToRoleData? assignToRoleData;
  final AssignToRoleData? assignToSiteData;
  final AssignToRoleData? assignToSiteManagementData;
  final AssignToRoleData? assignToSiteSupervisorData;
  final bool canReply;
  final bool canReassign;
  final bool companyViewOnly;
  final bool canApprove;
  final List<History>? history;
  final int? priority;

  factory ComplaintResponseData.fromJson(Map<String, dynamic> json) => _$ComplaintResponseDataFromJson(json);

  Map<String, dynamic> toJson() => _$ComplaintResponseDataToJson(this);

  @override
  List<Object?> get props => [
    id,
    userId,
    companyId,
    assignType,
    assignToRoleId,
    assignToSiteId,
    assignToSiteManagementId,
    assignToSiteSupervisorId,
    assignToUserIds,
    complainNumber,
    complainType,
    resolvedAt,
    resolvedBy,
    escalatedAt,
    approvedAt,
    assignedAt,
    lastReminderAt,
    subject,
    description,
    status,
    reviewStatus,
    reply,
    assignmentNotes,
    createdAt,
    updatedAt,
    assignToUsersData,
    assignedTo,
    user,
    documents,
    replyDocuments,
    assignToRoleData,
    assignToSiteData,
    assignToSiteManagementData,
    assignToSiteSupervisorData,
    canReply,
    canReassign,
    companyViewOnly,
    canApprove,
    history,
    priority,
  ];

  ComplaintResponseData copyWith({
    String? id,
    String? userId,
    String? companyId,
    int? assignType,
    String? assignToRoleId,
    String? assignToSiteId,
    String? assignToSiteManagementId,
    String? assignToSiteSupervisorId,
    List<String>? assignToUserIds,
    String? complainNumber,
    int? complainType,
    DateTime? resolvedAt,
    dynamic resolvedBy,
    DateTime? escalatedAt,
    DateTime? approvedAt,
    DateTime? assignedAt,
    DateTime? lastReminderAt,
    String? subject,
    String? description,
    ComplaintStatus? status,
    ComplainReviewStatus? reviewStatus,
    String? reply,
    String? assignmentNotes,
    DateTime? createdAt,
    DateTime? updatedAt,
    List<AssignToRoleData>? assignToUsersData,
    String? assignedTo,
    UserData? user,
    List<DocumentResponseModel>? documents,
    List<DocumentResponseModel>? replyDocuments,
    AssignToRoleData? assignToRoleData,
    AssignToRoleData? assignToSiteData,
    AssignToRoleData? assignToSiteManagementData,
    AssignToRoleData? assignToSiteSupervisorData,
    bool? canReply,
    bool? canReassign,
    bool? companyViewOnly,
    bool? canApprove,
    List<History>? history,
    int? priority,
  }) {
    return ComplaintResponseData(
      id: id ?? this.id,
      userId: userId ?? this.userId,
      companyId: companyId ?? this.companyId,
      assignType: assignType ?? this.assignType,
      assignToRoleId: assignToRoleId ?? this.assignToRoleId,
      assignToSiteId: assignToSiteId ?? this.assignToSiteId,
      assignToSiteManagementId: assignToSiteManagementId ?? this.assignToSiteManagementId,
      assignToSiteSupervisorId: assignToSiteSupervisorId ?? this.assignToSiteSupervisorId,
      assignToUserIds: assignToUserIds ?? this.assignToUserIds,
      complainNumber: complainNumber ?? this.complainNumber,
      complainType: complainType ?? this.complainType,
      resolvedAt: resolvedAt ?? this.resolvedAt,
      resolvedBy: resolvedBy ?? this.resolvedBy,
      escalatedAt: escalatedAt ?? this.escalatedAt,
      approvedAt: approvedAt ?? this.approvedAt,
      assignedAt: assignedAt ?? this.assignedAt,
      lastReminderAt: lastReminderAt ?? this.lastReminderAt,
      subject: subject ?? this.subject,
      description: description ?? this.description,
      status: status ?? this.status,
      reviewStatus: reviewStatus ?? this.reviewStatus,
      reply: reply ?? this.reply,
      assignmentNotes: assignmentNotes ?? this.assignmentNotes,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
      assignToUsersData: assignToUsersData ?? this.assignToUsersData,
      assignedTo: assignedTo ?? this.assignedTo,
      user: user ?? this.user,
      documents: documents ?? this.documents,
      replyDocuments: replyDocuments ?? this.replyDocuments,
      assignToRoleData: assignToRoleData ?? this.assignToRoleData,
      assignToSiteData: assignToSiteData ?? this.assignToSiteData,
      assignToSiteManagementData: assignToSiteManagementData ?? this.assignToSiteManagementData,
      assignToSiteSupervisorData: assignToSiteSupervisorData ?? this.assignToSiteSupervisorData,
      canReply: canReply ?? this.canReply,
      canReassign: canReassign ?? this.canReassign,
      companyViewOnly: companyViewOnly ?? this.companyViewOnly,
      canApprove: canApprove ?? this.canApprove,
      history: history ?? this.history,
      priority: priority ?? this.priority,
    );
  }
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

ComplaintStatus? _complaintStatusFromJson(dynamic json) {
  if (json == null) return null;
  if (json is int) {
    return ComplaintStatus.values.firstWhereOrNull((e) => e.value == json);
  }
  final str = json.toString().trim().toLowerCase();
  final intValue = int.tryParse(str);
  if (intValue != null) {
    return ComplaintStatus.values.firstWhereOrNull((e) => e.value == intValue);
  }
  if (str == 'pending') return ComplaintStatus.pending;
  if (str == 'in_progress' || str == 'inprogress' || str == 'in progress') return ComplaintStatus.inProgress;
  if (str == 'resolved') return ComplaintStatus.resolved;
  if (str == 'closed') return ComplaintStatus.closed;
  return ComplaintStatus.values.firstWhereOrNull((e) => e.getLocalizedValue().toLowerCase() == str || e.name.toLowerCase() == str);
}

ComplainReviewStatus? _complainReviewStatusFromJson(dynamic json) {
  if (json == null) return null;
  if (json is int) {
    return ComplainReviewStatus.values.firstWhereOrNull((e) => e.value == json);
  }
  final str = json.toString().trim().toLowerCase();
  final intValue = int.tryParse(str);
  if (intValue != null) {
    return ComplainReviewStatus.values.firstWhereOrNull((e) => e.value == intValue);
  }
  if (str == 'pendingreview' || str == 'pending_review' || str == 'pending review' || str == 'pending') {
    return ComplainReviewStatus.pendingReview;
  }
  if (str == 'approved') return ComplainReviewStatus.approved;
  if (str == 'escalated') return ComplainReviewStatus.escalated;
  return ComplainReviewStatus.values.firstWhereOrNull((e) => e.getLocalizedValue().toLowerCase() == str || e.name.toLowerCase() == str);
}
