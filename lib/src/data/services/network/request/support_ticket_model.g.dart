// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'support_ticket_model.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

TicketListModel _$TicketListModelFromJson(Map<String, dynamic> json) =>
    TicketListModel(
      userId: json['userId'] as String?,
      userType: (json['userType'] as num?)?.toInt(),
      subject: json['subject'] as String?,
      message: json['message'] as String?,
      mediaMessage: (json['mediaMessage'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      status: (json['status'] as num?)?.toInt(),
      ticketNo: json['ticketNo'] as String?,
      msgType: (json['msgType'] as num?)?.toInt(),
      reviewStatus: (json['reviewStatus'] as num?)?.toInt(),
      assignType: (json['assignType'] as num?)?.toInt(),
      assignToRoleId: json['assignToRoleId'] as String?,
      assignToUserIds: (json['assignToUserIds'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      assignToSiteId: json['assignToSiteId'] as String?,
      assignToSiteManagementId: json['assignToSiteManagementId'] as String?,
      assignToSiteSupervisorId: json['assignToSiteSupervisorId'] as String?,
      assignmentNotes: json['assignmentNotes'] as String?,
      escalatedAt: json['escalatedAt'] == null
          ? null
          : DateTime.parse(json['escalatedAt'] as String),
      approvedAt: json['approvedAt'] == null
          ? null
          : DateTime.parse(json['approvedAt'] as String),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      assignToRoleData: json['assignToRoleData'] == null
          ? null
          : AssignToRoleData.fromJson(
              json['assignToRoleData'] as Map<String, dynamic>,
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
      assignedTo: json['assignedTo'] as String?,
      ticketId: json['ticketId'] as String?,
      userData: json['userData'] == null
          ? null
          : SendMessageUserData.fromJson(
              json['userData'] as Map<String, dynamic>,
            ),
      assignToSiteData: json['assignToSiteData'] == null
          ? null
          : AssignToRoleData.fromJson(
              json['assignToSiteData'] as Map<String, dynamic>,
            ),
      canApprove: json['canApprove'] as bool?,
    );

Map<String, dynamic> _$TicketListModelToJson(TicketListModel instance) =>
    <String, dynamic>{
      'userId': instance.userId,
      'userType': instance.userType,
      'subject': instance.subject,
      'message': instance.message,
      'mediaMessage': instance.mediaMessage,
      'status': instance.status,
      'ticketNo': instance.ticketNo,
      'msgType': instance.msgType,
      'reviewStatus': instance.reviewStatus,
      'assignType': instance.assignType,
      'assignToRoleId': instance.assignToRoleId,
      'assignToUserIds': instance.assignToUserIds,
      'assignToSiteId': instance.assignToSiteId,
      'assignToSiteManagementId': instance.assignToSiteManagementId,
      'assignToSiteSupervisorId': instance.assignToSiteSupervisorId,
      'assignmentNotes': instance.assignmentNotes,
      'escalatedAt': instance.escalatedAt?.toIso8601String(),
      'approvedAt': instance.approvedAt?.toIso8601String(),
      'createdAt': instance.createdAt?.toIso8601String(),
      'assignToRoleData': instance.assignToRoleData,
      'assignToSiteManagementData': instance.assignToSiteManagementData,
      'assignToSiteSupervisorData': instance.assignToSiteSupervisorData,
      'assignedTo': instance.assignedTo,
      'ticketId': instance.ticketId,
      'userData': instance.userData,
      'assignToSiteData': instance.assignToSiteData,
      'canApprove': instance.canApprove,
    };

AssignToRoleData _$AssignToRoleDataFromJson(Map<String, dynamic> json) =>
    AssignToRoleData(
      json['_id'] as String?,
      json['roleName'] as String?,
      json['name'] as String?,
      json['type'] as String?,
      json['profileImage'] as String?,
    );

Map<String, dynamic> _$AssignToRoleDataToJson(AssignToRoleData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'roleName': instance.roleName,
      'name': instance.name,
      'type': instance.type,
      'profileImage': instance.profileImage,
    };

SupportRoleModel _$SupportRoleModelFromJson(Map<String, dynamic> json) =>
    SupportRoleModel(
      id: json['_id'] as String?,
      roleName: json['roleName'] as String?,
      roleCode: json['roleCode'] as String?,
      code: json['code'] as String?,
      hasSupportPermission: json['hasSupportPermission'] as bool? ?? true,
      hasComplainPermission: json['hasComplainPermission'] as bool? ?? true,
      hasIncidentPermission:
          SupportRoleModel._readHasIncidentPermission(
                json,
                'hasIncidentPermission',
              )
              as bool? ??
          true,
    );

Map<String, dynamic> _$SupportRoleModelToJson(SupportRoleModel instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'roleName': instance.roleName,
      'roleCode': instance.roleCode,
      'code': instance.code,
      'hasSupportPermission': instance.hasSupportPermission,
      'hasComplainPermission': instance.hasComplainPermission,
      'hasIncidentPermission': instance.hasIncidentPermission,
    };

CreateTicketRequest _$CreateTicketRequestFromJson(Map<String, dynamic> json) =>
    CreateTicketRequest(
      subject: json['subject'] as String?,
      msgType: (json['msgType'] as num?)?.toInt(),
      message: json['message'] as String?,
      mediaMessage: (json['mediaMessage'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      assignToRoleId: json['assignToRoleId'] as String?,
    );

Map<String, dynamic> _$CreateTicketRequestToJson(
  CreateTicketRequest instance,
) => <String, dynamic>{
  'subject': instance.subject,
  'msgType': instance.msgType,
  'message': instance.message,
  'mediaMessage': instance.mediaMessage,
  'assignToRoleId': instance.assignToRoleId,
};

ChatListRequest _$ChatListRequestFromJson(Map<String, dynamic> json) =>
    ChatListRequest(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      ticketId: json['ticketId'] as String,
    );

Map<String, dynamic> _$ChatListRequestToJson(ChatListRequest instance) =>
    <String, dynamic>{
      'ticketId': instance.ticketId,
      'page': instance.page,
      'limit': instance.limit,
    };

ChatListDataRequest _$ChatListDataRequestFromJson(Map<String, dynamic> json) =>
    ChatListDataRequest(
      msgType: (json['msgType'] as num?)?.toInt(),
      message: json['message'] as String?,
      mediaMessage: (json['mediaMessage'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
      ticketId: json['ticketId'] as String?,
    );

Map<String, dynamic> _$ChatListDataRequestToJson(
  ChatListDataRequest instance,
) => <String, dynamic>{
  'msgType': instance.msgType,
  'message': ?instance.message,
  'mediaMessage': instance.mediaMessage,
  'ticketId': instance.ticketId,
};

SupportRoleUserModel _$SupportRoleUserModelFromJson(
  Map<String, dynamic> json,
) => SupportRoleUserModel(
  id: json['_id'] as String?,
  name: json['name'] as String?,
  email: json['email'] as String?,
  mobile: json['mobile'] as String?,
  profileImage: json['profileImage'] as String?,
);

Map<String, dynamic> _$SupportRoleUserModelToJson(
  SupportRoleUserModel instance,
) => <String, dynamic>{
  '_id': instance.id,
  'name': instance.name,
  'email': instance.email,
  'mobile': instance.mobile,
  'profileImage': instance.profileImage,
};

TicketEscalationHistoryItem _$TicketEscalationHistoryItemFromJson(
  Map<String, dynamic> json,
) => TicketEscalationHistoryItem(
  action: json['action'] as String?,
  description: json['description'] as String?,
  notes: json['notes'] as String?,
  actionBy: json['actionBy'] == null
      ? null
      : SendMessageUserData.fromJson(json['actionBy'] as Map<String, dynamic>),
  actionAssign: json['actionAssign'] == null
      ? null
      : AssignToRoleData.fromJson(json['actionAssign'] as Map<String, dynamic>),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
);

Map<String, dynamic> _$TicketEscalationHistoryItemToJson(
  TicketEscalationHistoryItem instance,
) => <String, dynamic>{
  'action': instance.action,
  'description': instance.description,
  'notes': instance.notes,
  'actionBy': instance.actionBy,
  'actionAssign': instance.actionAssign,
  'createdAt': instance.createdAt?.toIso8601String(),
};

SendMessageUserData _$SendMessageUserDataFromJson(Map<String, dynamic> json) =>
    SendMessageUserData(
      profileImage: json['profileImage'] as String?,
      name: json['name'] as String?,
      userType: (json['userType'] as num?)?.toInt(),
    );

Map<String, dynamic> _$SendMessageUserDataToJson(
  SendMessageUserData instance,
) => <String, dynamic>{
  'profileImage': instance.profileImage,
  'name': instance.name,
  'userType': instance.userType,
};
