// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'leave_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LeaveResponseData _$LeaveResponseDataFromJson(Map<String, dynamic> json) =>
    LeaveResponseData(
      id: json['_id'] as String?,
      userId: json['userId'] == null
          ? null
          : UserId.fromJson(json['userId'] as Map<String, dynamic>),
      leaveType:
          $enumDecodeNullable(_$LeaveRequestTypeEnumMap, json['leaveType']),
      leaveDate: (json['leaveDate'] as List<dynamic>?)
          ?.map((e) => LeaveDate.fromJson(e as Map<String, dynamic>))
          .toList(),
      totalDays: (json['totalDays'] as num?)?.toDouble(),
      reason: json['reason'] as String?,
      status: $enumDecodeNullable(_$LeaveRequestStatusEnumMap, json['status']),
      approvedBy: json['approvedBy'],
      approvedAt: json['approvedAt'],
      rejectionReason: json['rejectionReason'],
      isDeleted: (json['isDeleted'] as num?)?.toInt(),
      createdAt: json['createdAt'] == null
          ? null
          : DateTime.parse(json['createdAt'] as String),
      updatedAt: json['updatedAt'] == null
          ? null
          : DateTime.parse(json['updatedAt'] as String),
      document: (json['document'] as List<dynamic>?)
          ?.map(
              (e) => DocumentResponseModel.fromJson(e as Map<String, dynamic>))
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
      'status': _$LeaveRequestStatusEnumMap[instance.status],
      'approvedBy': instance.approvedBy,
      'approvedAt': instance.approvedAt,
      'rejectionReason': instance.rejectionReason,
      'isDeleted': instance.isDeleted,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'document': instance.document,
      '__v': instance.v,
    };

const _$LeaveRequestTypeEnumMap = {
  LeaveRequestType.paid: 1,
  LeaveRequestType.unpaid: 2,
  LeaveRequestType.compOff: 3,
  LeaveRequestType.floater: 4,
};

const _$LeaveRequestStatusEnumMap = {
  LeaveRequestStatus.pending: 1,
  LeaveRequestStatus.approved: 2,
  LeaveRequestStatus.rejected: 3,
  LeaveRequestStatus.cancelled: 4,
};

UserId _$UserIdFromJson(Map<String, dynamic> json) => UserId(
      id: json['_id'] as String?,
      name: json['name'] as String?,
      email: json['email'] as String?,
      companyId: json['companyId'] as String?,
    );

Map<String, dynamic> _$UserIdToJson(UserId instance) => <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'companyId': instance.companyId,
    };
