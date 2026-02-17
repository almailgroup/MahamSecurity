// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveResponseData _$LeaveResponseDataFromJson(
  Map<String, dynamic> json,
) => LeaveResponseData(
  id: json['_id'] as String?,
  userId: json['userId'] == null
      ? null
      : CommonUserData.fromJson(json['userId'] as Map<String, dynamic>),
  leaveType: $enumDecodeNullable(_$LeaveRequestTypeEnumMap, json['leaveType']),
  leaveDate: (json['leaveDate'] as List<dynamic>?)
      ?.map((e) => LeaveDate.fromJson(e as Map<String, dynamic>))
      .toList(),
  totalDays: (json['totalDays'] as num?)?.toDouble(),
  reason: json['reason'] as String?,
  moduleType: json['moduleType'] as String?,
  status: $enumDecodeNullable(_$LeaveRequestStatusEnumMap, json['status']),
  approvedBy: json['approvedBy'] == null
      ? null
      : CommonUserData.fromJson(json['approvedBy'] as Map<String, dynamic>),
  approvedAt: json['approvedAt'] as String?,
  rejectionReason: json['rejectionReason'] as String?,
  isDeleted: (json['isDeleted'] as num?)?.toInt(),
  createdAt: json['createdAt'] == null
      ? null
      : DateTime.parse(json['createdAt'] as String),
  updatedAt: json['updatedAt'] == null
      ? null
      : DateTime.parse(json['updatedAt'] as String),
  document: (json['document'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  documents: (json['documents'] as List<dynamic>?)
      ?.map((e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
      .toList(),
  v: (json['__v'] as num?)?.toInt(),
);

Map<String, dynamic> _$LeaveResponseDataToJson(LeaveResponseData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'userId': instance.userId,
      'leaveType': _$LeaveRequestTypeEnumMap[instance.leaveType],
      'leaveDate': instance.leaveDate,
      'totalDays': instance.totalDays,
      'reason': instance.reason,
      'moduleType': instance.moduleType,
      'status': _$LeaveRequestStatusEnumMap[instance.status],
      'approvedBy': instance.approvedBy,
      'approvedAt': instance.approvedAt,
      'rejectionReason': instance.rejectionReason,
      'isDeleted': instance.isDeleted,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'document': instance.document,
      'documents': instance.documents,
      '__v': instance.v,
    };

const _$LeaveRequestTypeEnumMap = {
  LeaveRequestType.paid: 1,
  LeaveRequestType.unpaid: 2,
  LeaveRequestType.compOff: 3,
  LeaveRequestType.floater: 4,
};

const _$LeaveRequestStatusEnumMap = {
  LeaveRequestStatus.all: null,
  LeaveRequestStatus.pending: 1,
  LeaveRequestStatus.approved: 2,
  LeaveRequestStatus.rejected: 3,
  LeaveRequestStatus.cancelled: 4,
};

CommonUserData _$CommonUserDataFromJson(Map<String, dynamic> json) =>
    CommonUserData(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      companyId: json['companyId'] as String?,
      profileImage: json['profileImage'] as String?,
    );

Map<String, dynamic> _$CommonUserDataToJson(CommonUserData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'companyId': instance.companyId,
      'profileImage': instance.profileImage,
    };
