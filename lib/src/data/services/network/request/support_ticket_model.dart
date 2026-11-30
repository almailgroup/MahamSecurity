import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/json_fields.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'support_ticket_model.g.dart';

@JsonSerializable()
base class TicketListModel extends Equatable {
  final String? userId;
  final int? userType;
  final String? subject;
  final String? message;
  final List<String>? mediaMessage;
  final int? status;
  final String? ticketNo;
  final int? msgType;
  final int? reviewStatus;
  final int? assignType;
  final String? assignToRoleId;
  final List<String>? assignToUserIds;
  final String? assignToSiteId;
  final String? assignToSiteManagementId;
  final String? assignToSiteSupervisorId;
  final String? assignmentNotes;
  final DateTime? escalatedAt;
  final DateTime? approvedAt;
  final DateTime? createdAt;
  final AssignToRoleData? assignToRoleData;
  final AssignToRoleData? assignToSiteManagementData;
  final AssignToRoleData? assignToSiteSupervisorData;
  final String? assignedTo;
  final String? ticketId;
  final SendMessageUserData? userData;
  final AssignToRoleData? assignToSiteData;
  final bool? canApprove;

  const TicketListModel({
    this.userId,
    this.userType,
    this.subject,
    this.message,
    this.mediaMessage,
    this.status,
    this.ticketNo,
    this.msgType,
    this.reviewStatus,
    this.assignType,
    this.assignToRoleId,
    this.assignToUserIds,
    this.assignToSiteId,
    this.assignToSiteManagementId,
    this.assignToSiteSupervisorId,
    this.assignmentNotes,
    this.escalatedAt,
    this.approvedAt,
    this.createdAt,
    this.assignToRoleData,
    this.assignToSiteManagementData,
    this.assignToSiteSupervisorData,
    this.assignedTo,
    this.ticketId,
    this.userData,
    this.assignToSiteData,
    this.canApprove,
  });

  Map<String, dynamic> toJson() => _$TicketListModelToJson(this);

  factory TicketListModel.fromJson(Map<String, dynamic> json) => _$TicketListModelFromJson(json);

  @override
  List<Object?> get props => [
    userId,
    userType,
    subject,
    message,
    mediaMessage,
    status,
    ticketNo,
    msgType,
    reviewStatus,
    assignType,
    assignToRoleId,
    assignToUserIds,
    assignToSiteId,
    assignToSiteManagementId,
    assignToSiteSupervisorId,
    assignmentNotes,
    escalatedAt,
    approvedAt,
    createdAt,
    assignToRoleData,
    assignToSiteManagementData,
    assignToSiteSupervisorData,
    assignedTo,
    ticketId,
    userData,
    assignToSiteData,
    canApprove,
  ];

  TicketListModel copyWith({
    String? userId,
    int? userType,
    String? subject,
    String? message,
    List<String>? mediaMessage,
    int? status,
    String? ticketNo,
    int? msgType,
    int? reviewStatus,
    int? assignType,
    String? assignToRoleId,
    List<String>? assignToUserIds,
    String? assignToSiteId,
    String? assignToSiteManagementId,
    String? assignToSiteSupervisorId,
    String? assignmentNotes,
    DateTime? escalatedAt,
    DateTime? approvedAt,
    DateTime? createdAt,
    AssignToRoleData? assignToRoleData,
    AssignToRoleData? assignToSiteManagementData,
    AssignToRoleData? assignToSiteSupervisorData,
    String? assignedTo,
    String? ticketId,
    SendMessageUserData? userData,
    AssignToRoleData? assignToSiteData,
    bool? canApprove,
  }) {
    return TicketListModel(
      userId: userId ?? this.userId,
      userType: userType ?? this.userType,
      subject: subject ?? this.subject,
      message: message ?? this.message,
      mediaMessage: mediaMessage ?? this.mediaMessage,
      status: status ?? this.status,
      ticketNo: ticketNo ?? this.ticketNo,
      msgType: msgType ?? this.msgType,
      reviewStatus: reviewStatus ?? this.reviewStatus,
      assignType: assignType ?? this.assignType,
      assignToRoleId: assignToRoleId ?? this.assignToRoleId,
      assignToUserIds: assignToUserIds ?? this.assignToUserIds,
      assignToSiteId: assignToSiteId ?? this.assignToSiteId,
      assignToSiteManagementId: assignToSiteManagementId ?? this.assignToSiteManagementId,
      assignToSiteSupervisorId: assignToSiteSupervisorId ?? this.assignToSiteSupervisorId,
      assignmentNotes: assignmentNotes ?? this.assignmentNotes,
      escalatedAt: escalatedAt ?? this.escalatedAt,
      approvedAt: approvedAt ?? this.approvedAt,
      createdAt: createdAt ?? this.createdAt,
      assignToRoleData: assignToRoleData ?? this.assignToRoleData,
      assignToSiteManagementData: assignToSiteManagementData ?? this.assignToSiteManagementData,
      assignToSiteSupervisorData: assignToSiteSupervisorData ?? this.assignToSiteSupervisorData,
      assignedTo: assignedTo ?? this.assignedTo,
      ticketId: ticketId ?? this.ticketId,
      userData: userData ?? this.userData,
      assignToSiteData: assignToSiteData ?? this.assignToSiteData,
      canApprove: canApprove ?? this.canApprove,
    );
  }
}

@JsonSerializable()
class AssignToRoleData extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final String? roleName;
  final String? name;
  final String? type;
  final String? profileImage;

  const AssignToRoleData(this.id, this.roleName, this.name, this.type, this.profileImage);

  factory AssignToRoleData.fromJson(Map<String, dynamic> json) => _$AssignToRoleDataFromJson(json);

  @override
  List<Object?> get props => [id, roleName, name, type, profileImage];

  Map<String, dynamic> toJson() => _$AssignToRoleDataToJson(this);
}

@JsonSerializable()
class SupportRoleModel extends Equatable {
  const SupportRoleModel({
    this.id,
    this.roleName,
    this.roleCode,
    this.code,
    this.hasSupportPermission = true,
    this.hasComplainPermission = true,
    this.hasIncidentPermission = true,
  });

  factory SupportRoleModel.fromJson(Map<String, dynamic> json) => _$SupportRoleModelFromJson(json);

  @JsonKey(name: '_id')
  final String? id;
  final String? roleName;
  final String? roleCode;
  final String? code;
  final bool hasSupportPermission;
  final bool hasComplainPermission;
  @JsonKey(readValue: _readHasIncidentPermission)
  final bool hasIncidentPermission;

  static Object? _readHasIncidentPermission(Map<dynamic, dynamic> map, String key) {
    return map['hasIncidentReportPermission'] ?? map['hasIncidentPermission'];
  }

  @override
  List<Object?> get props => [id, roleName, roleCode, code, hasSupportPermission, hasComplainPermission, hasIncidentPermission];

  Map<String, dynamic> toJson() => _$SupportRoleModelToJson(this);
}

@JsonSerializable()
class CreateTicketRequest extends Equatable {
  factory CreateTicketRequest.fromJson(Map<String, dynamic> json) => _$CreateTicketRequestFromJson(json);

  final String? subject;
  final int? msgType;
  final String? message;
  final List<String>? mediaMessage;
  final String? assignToRoleId;

  @override
  List<Object?> get props => [subject, msgType, message, mediaMessage, assignToRoleId];

  Map<String, dynamic> toJson() => _$CreateTicketRequestToJson(this);

  const CreateTicketRequest({this.subject, this.msgType, this.message, this.mediaMessage, this.assignToRoleId});
}

class SupportTicketListRequest extends Equatable {
  const SupportTicketListRequest({
    required this.page,
    this.limit = AppConstants.pageSize,
    this.userType,
    this.search,
    this.status,
    this.reviewStatus,
    this.listScope,
  });

  final int page;
  final int limit;
  final String? userType;
  final String? search;
  final int? status;
  final int? reviewStatus;
  final String? listScope;

  @override
  List<Object?> get props => [page, limit, userType, search, status, reviewStatus, listScope];

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{'page': page, 'limit': limit};
    if (userType != null) {
      json['userType'] = userType;
    }
    if (search != null && search!.isNotEmpty) {
      json['search'] = search;
    }
    if (status != null) {
      json['status'] = status;
    }
    if (reviewStatus != null) {
      json['reviewStatus'] = reviewStatus;
    }
    if (listScope != null && listScope!.isNotEmpty) {
      json['listScope'] = listScope;
    }
    return json;
  }
}

@JsonSerializable()
class ChatListRequest extends Equatable {
  const ChatListRequest({required this.page, this.limit = AppConstants.pageSize, required this.ticketId});

  factory ChatListRequest.fromJson(Map<String, dynamic> json) => _$ChatListRequestFromJson(json);
  final String ticketId;
  final int page;
  final int limit;

  @override
  List<Object?> get props => [page, limit, ticketId];

  Map<String, dynamic> toJson() => _$ChatListRequestToJson(this);
}

@JsonSerializable()
class ChatListDataRequest extends Equatable {
  final int? msgType;
  @JsonKey(includeIfNull: false)
  final String? message;
  final List<String>? mediaMessage;
  final String? ticketId;

  const ChatListDataRequest({this.msgType, this.message, this.mediaMessage, this.ticketId});

  @override
  List<Object?> get props => [msgType, message, mediaMessage, ticketId];

  factory ChatListDataRequest.fromJson(Map<String, dynamic> json) => _$ChatListDataRequestFromJson(json);

  Map<String, dynamic> toJson() => _$ChatListDataRequestToJson(this);
}

class ApproveTicketRequest extends Equatable {
  const ApproveTicketRequest({
    required this.ticketId,
    required this.assignType,
    required this.assignTo,
    required this.assignmentNotes,
    this.assignToUserIds,
  });

  final String ticketId;
  final int assignType;
  final String assignTo;
  final String assignmentNotes;
  final List<String>? assignToUserIds;

  Map<String, dynamic> toJson() {
    final json = <String, dynamic>{
      'ticketId': ticketId,
      'assignType': assignType,
      'assignmentNotes': assignmentNotes,
    };
    if (assignTo.isNotEmpty) {
      json['assignTo'] = assignTo;
    }
    if (assignToUserIds != null && assignToUserIds!.isNotEmpty) {
      json['assignToUserIds'] = assignToUserIds;
    }
    return json;
  }

  @override
  List<Object?> get props => [ticketId, assignType, assignTo, assignmentNotes, assignToUserIds];
}

@JsonSerializable()
class SupportRoleUserModel extends Equatable {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? profileImage;

  const SupportRoleUserModel({this.id, this.name, this.email, this.mobile, this.profileImage});

  @override
  List<Object?> get props => [id, name, email, mobile, profileImage];

  factory SupportRoleUserModel.fromJson(Map<String, dynamic> json) => _$SupportRoleUserModelFromJson(json);

  Map<String, dynamic> toJson() => _$SupportRoleUserModelToJson(this);
}

class GuardDefaultSiteModel extends Equatable {
  const GuardDefaultSiteModel({this.id, this.name, this.sites = const [], this.supervisors = const []});

  factory GuardDefaultSiteModel.fromJson(Map<String, dynamic> json) {
    List<AssignToRoleData> parseOptions(dynamic raw) {
      if (raw is! List) return const [];
      return raw.whereType<Map<dynamic, dynamic>>().map((item) {
        final map = Map<String, dynamic>.from(item);
        return AssignToRoleData(readApiId(map['_id'] ?? map['id']), null, map['name'] as String?, null, null);
      }).toList();
    }

    final sites = parseOptions(json['sites']);
    final id = readApiId(json['_id']);
    final name = json['name'] as String?;
    return GuardDefaultSiteModel(
      id: id,
      name: name,
      sites: sites.isNotEmpty ? sites : [if (id != null) AssignToRoleData(id, null, name, null, null)],
      supervisors: parseOptions(json['supervisors']),
    );
  }

  final String? id;
  final String? name;
  final List<AssignToRoleData> sites;
  final List<AssignToRoleData> supervisors;

  @override
  List<Object?> get props => [id, name, sites, supervisors];
}

@JsonSerializable()
class TicketEscalationHistoryItem extends Equatable {
  const TicketEscalationHistoryItem({
    this.action,
    this.description,
    this.notes,
    this.actionBy,
    this.actionAssign,
    this.createdAt,
  });

  final String? action;
  final String? description;
  final String? notes;
  final SendMessageUserData? actionBy;
  final AssignToRoleData? actionAssign;
  final DateTime? createdAt;

  @override
  List<Object?> get props => [action, description, notes, actionBy, actionAssign, createdAt];

  factory TicketEscalationHistoryItem.fromJson(Map<String, dynamic> json) =>
      _$TicketEscalationHistoryItemFromJson(json);

  Map<String, dynamic> toJson() => _$TicketEscalationHistoryItemToJson(this);
}

@JsonSerializable()
class SendMessageUserData extends Equatable {
  factory SendMessageUserData.fromJson(Map<String, dynamic> json) => _$SendMessageUserDataFromJson(json);

  final String? profileImage;
  final String? name;
  final int? userType;

  @override
  List<Object?> get props => [profileImage, name, userType];

  const SendMessageUserData({this.profileImage, this.name, this.userType});

  Map<String, dynamic> toJson() => _$SendMessageUserDataToJson(this);
}
