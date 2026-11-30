// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'complaint_response_data.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ComplaintResponseData _$ComplaintResponseDataFromJson(
  Map<String, dynamic> json,
) => ComplaintResponseData(
  id: json['_id'] as String?,
  userId: json['userId'] as String?,
  companyId: json['companyId'] as String?,
  assignType: (json['assignType'] as num?)?.toInt(),
  subject: json['subject'] as String?,
  assignToRoleId: json['assignToRoleId'] as String?,
  assignToSiteId: json['assignToSiteId'] as String?,
  assignToSiteManagementId: json['assignToSiteManagementId'] as String?,
  assignToSiteSupervisorId: json['assignToSiteSupervisorId'] as String?,
  assignToUserIds: (json['assignToUserIds'] as List<dynamic>?)
      ?.map((e) => e as String)
      .toList(),
  complainNumber: json['complainNumber'] as String?,
  complainType: (json['complainType'] as num?)?.toInt(),
  resolvedAt: json['resolvedAt'] == null
      ? null
      : DateTime.parse(json['resolvedAt'] as String),
  resolvedBy: json['resolvedBy'],
  escalatedAt: json['escalatedAt'] == null
      ? null
      : DateTime.parse(json['escalatedAt'] as String),
  approvedAt: json['approvedAt'] == null
      ? null
      : DateTime.parse(json['approvedAt'] as String),
  assignedAt: json['assignedAt'] == null
      ? null
      : DateTime.parse(json['assignedAt'] as String),
  lastReminderAt: json['lastReminderAt'] == null
      ? null
      : DateTime.parse(json['lastReminderAt'] as String),
  description: json['description'] as String?,
  status: _complaintStatusFromJson(json['status']),
  reviewStatus: _complainReviewStatusFromJson(json['reviewStatus']),
  reply: json['reply'] as String?,
  assignmentNotes: json['assignmentNotes'] as String?,
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  assignToUsersData: (json['assignToUsersData'] as List<dynamic>?)
      ?.map((e) => AssignToRoleData.fromJson(e as Map<String, dynamic>))
      .toList(),
  assignedTo: json['assignedTo'] as String?,
  user: json['user'] == null
      ? null
      : UserData.fromJson(json['user'] as Map<String, dynamic>),
  documents: (json['documents'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  replyDocuments: (json['replyDocuments'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  assignToRoleData: json['assignToRoleData'] == null
      ? null
      : AssignToRoleData.fromJson(
          json['assignToRoleData'] as Map<String, dynamic>,
        ),
  assignToSiteData: json['assignToSiteData'] == null
      ? null
      : AssignToRoleData.fromJson(
          json['assignToSiteData'] as Map<String, dynamic>,
        ),
  assignToSiteManagementData: json['assignToSiteManagementData'] == null
      ? null
      : AssignToRoleData.fromJson(
          json['assignToSiteManagementData'] as Map<String, dynamic>,
        ),
  assignToSiteSupervisorData: json['assignToSiteSupervisorData'] == null
      ? null
      : AssignToRoleData.fromJson(
          json['assignToSiteSupervisorData'] as Map<String, dynamic>,
        ),
  canReply: json['canReply'] as bool? ?? false,
  canReassign: json['canReassign'] as bool? ?? false,
  companyViewOnly: json['companyViewOnly'] as bool? ?? false,
  canApprove: json['canApprove'] as bool? ?? false,
  history: (json['history'] as List<dynamic>?)
      ?.map((e) => History.fromJson(e as Map<String, dynamic>))
      .toList(),
  priority: (json['priority'] as num?)?.toInt(),
);

Map<String, dynamic> _$ComplaintResponseDataToJson(
  ComplaintResponseData instance,
) => <String, dynamic>{
  '_id': instance.id,
  'userId': instance.userId,
  'companyId': instance.companyId,
  'assignType': instance.assignType,
  'assignToRoleId': instance.assignToRoleId,
  'assignToSiteId': instance.assignToSiteId,
  'assignToSiteManagementId': instance.assignToSiteManagementId,
  'assignToSiteSupervisorId': instance.assignToSiteSupervisorId,
  'assignToUserIds': instance.assignToUserIds,
  'complainNumber': instance.complainNumber,
  'complainType': instance.complainType,
  'resolvedAt': instance.resolvedAt?.toIso8601String(),
  'resolvedBy': instance.resolvedBy,
  'escalatedAt': instance.escalatedAt?.toIso8601String(),
  'approvedAt': instance.approvedAt?.toIso8601String(),
  'assignedAt': instance.assignedAt?.toIso8601String(),
  'lastReminderAt': instance.lastReminderAt?.toIso8601String(),
  'subject': instance.subject,
  'description': instance.description,
  'status': _$ComplaintStatusEnumMap[instance.status],
  'reviewStatus': _$ComplainReviewStatusEnumMap[instance.reviewStatus],
  'reply': instance.reply,
  'assignmentNotes': instance.assignmentNotes,
  'createdAt': instance.createdAt?.toIso8601String(),
  'updatedAt': instance.updatedAt?.toIso8601String(),
  'assignToUsersData': instance.assignToUsersData,
  'assignedTo': instance.assignedTo,
  'user': instance.user,
  'documents': instance.documents,
  'replyDocuments': instance.replyDocuments,
  'assignToRoleData': instance.assignToRoleData,
  'assignToSiteData': instance.assignToSiteData,
  'assignToSiteManagementData': instance.assignToSiteManagementData,
  'assignToSiteSupervisorData': instance.assignToSiteSupervisorData,
  'canReply': instance.canReply,
  'canReassign': instance.canReassign,
  'companyViewOnly': instance.companyViewOnly,
  'canApprove': instance.canApprove,
  'history': instance.history,
  'priority': instance.priority,
};

const _$ComplaintStatusEnumMap = {
  ComplaintStatus.pending: 'pending',
  ComplaintStatus.inProgress: 'inProgress',
  ComplaintStatus.resolved: 'resolved',
  ComplaintStatus.closed: 'closed',
};

const _$ComplainReviewStatusEnumMap = {
  ComplainReviewStatus.pendingReview: 0,
  ComplainReviewStatus.approved: 1,
  ComplainReviewStatus.escalated: 2,
};

History _$HistoryFromJson(Map<String, dynamic> json) => History(
  actionBy: json['actionBy'] == null
      ? null
      : Action.fromJson(json['actionBy'] as Map<String, dynamic>),
  actionAssign: json['actionAssign'] == null
      ? null
      : Action.fromJson(json['actionAssign'] as Map<String, dynamic>),
  fromStatus: (json['fromStatus'] as num?)?.toInt(),
  toStatus: (json['toStatus'] as num?)?.toInt(),
  action: json['action'] as String?,
  reply: json['reply'],
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$HistoryToJson(History instance) => <String, dynamic>{
  'actionBy': instance.actionBy,
  'actionAssign': instance.actionAssign,
  'fromStatus': instance.fromStatus,
  'toStatus': instance.toStatus,
  'action': instance.action,
  'reply': instance.reply,
  'createdAt': instance.createdAt?.toIso8601String(),
};

Action _$ActionFromJson(Map<String, dynamic> json) => Action(
  user: json['user'] as String?,
  userType: (json['userType'] as num?)?.toInt(),
  name: json['name'] as String?,
);

Map<String, dynamic> _$ActionToJson(Action instance) => <String, dynamic>{
  'user': instance.user,
  'userType': instance.userType,
  'name': instance.name,
};
