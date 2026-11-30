// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'complaint_details_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ComplaintDetailsResponse _$ComplaintDetailsResponseFromJson(
  Map<String, dynamic> json,
) => ComplaintDetailsResponse(
  id: json['id'] as String?,
  complainNumber: json['complainNumber'] as String?,
  complainType: (json['complainType'] as num?)?.toInt(),
  subject: json['subject'] as String?,
  description: json['description'] as String?,
  status: (json['status'] as num?)?.toInt(),
  reply: json['reply'],
  assignTo: json['assignTo'],
  assignType: json['assignType'],
  resolvedAt: json['resolvedAt'],
  resolvedBy: json['resolvedBy'],
  escalatedAt: json['escalatedAt'],
  user: json['user'] == null
      ? null
      : UserData.fromJson(json['user'] as Map<String, dynamic>),
  documents: (json['documents'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  replyDocuments: (json['replyDocuments'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  history: (json['history'] as List<dynamic>?)
      ?.map((e) => History.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$ComplaintDetailsResponseToJson(
  ComplaintDetailsResponse instance,
) => <String, dynamic>{
  'id': instance.id,
  'complainNumber': instance.complainNumber,
  'complainType': instance.complainType,
  'subject': instance.subject,
  'description': instance.description,
  'status': instance.status,
  'reply': instance.reply,
  'assignTo': instance.assignTo,
  'assignType': instance.assignType,
  'resolvedAt': instance.resolvedAt,
  'resolvedBy': instance.resolvedBy,
  'escalatedAt': instance.escalatedAt,
  'user': instance.user,
  'documents': instance.documents,
  'replyDocuments': instance.replyDocuments,
  'history': instance.history,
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
