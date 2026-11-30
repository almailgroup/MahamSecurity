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
  siteStatus: $enumDecodeNullable(
    _$LeaveRequestStatusEnumMap,
    json['siteStatus'],
  ),
  companyStatus: $enumDecodeNullable(
    _$LeaveRequestStatusEnumMap,
    json['companyStatus'],
  ),
  appliedByType: (json['appliedByType'] as num?)?.toInt(),
  siteActionBy: json['siteActionBy'] == null
      ? null
      : CommonUserData.fromJson(json['siteActionBy'] as Map<String, dynamic>),
  siteActionAt: json['siteActionAt'] as String?,
  siteRejectionReason: json['siteRejectionReason'] as String?,
  approvedBy: json['approvedBy'] == null
      ? null
      : CommonUserData.fromJson(json['approvedBy'] as Map<String, dynamic>),
  approvedAt: json['approvedAt'] as String?,
  rejectionReason: json['rejectionReason'] as String?,
  leaveName: json['leaveName'] as String?,
  leaveCode: json['leaveCode'] as String?,
  companyLeaveTypeId: json['companyLeaveTypeId'] as String?,
  companyRejectionReason: json['companyRejectionReason'] as String?,
  appliedBy: json['appliedBy'] == null
      ? null
      : CommonUserData.fromJson(json['appliedBy'] as Map<String, dynamic>),
  companyActionBy: json['companyActionBy'] == null
      ? null
      : CommonUserData.fromJson(
          json['companyActionBy'] as Map<String, dynamic>,
        ),
  companyActionAt: json['companyActionAt'] as String?,
  isCancelled: json['isCancelled'] as bool?,
  isPolicyChanged: json['isPolicyChanged'] as bool?,
  isSalaryReleased: json['isSalaryReleased'] as bool?,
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
  assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
  siteName: json['siteName'] as String?,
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
      'assigneeUserType': instance.assigneeUserType,
      'status': _$LeaveRequestStatusEnumMap[instance.status],
      'siteStatus': _$LeaveRequestStatusEnumMap[instance.siteStatus],
      'companyStatus': _$LeaveRequestStatusEnumMap[instance.companyStatus],
      'appliedByType': instance.appliedByType,
      'siteActionBy': instance.siteActionBy,
      'siteActionAt': instance.siteActionAt,
      'siteRejectionReason': instance.siteRejectionReason,
      'approvedBy': instance.approvedBy,
      'approvedAt': instance.approvedAt,
      'rejectionReason': instance.rejectionReason,
      'leaveName': instance.leaveName,
      'leaveCode': instance.leaveCode,
      'companyLeaveTypeId': instance.companyLeaveTypeId,
      'companyRejectionReason': instance.companyRejectionReason,
      'appliedBy': instance.appliedBy,
      'companyActionBy': instance.companyActionBy,
      'isCancelled': instance.isCancelled,
      'isPolicyChanged': instance.isPolicyChanged,
      'isSalaryReleased': instance.isSalaryReleased,
      'companyActionAt': instance.companyActionAt,
      'isDeleted': instance.isDeleted,
      'createdAt': instance.createdAt?.toIso8601String(),
      'updatedAt': instance.updatedAt?.toIso8601String(),
      'document': instance.document,
      'documents': instance.documents,
      'siteName': instance.siteName,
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
      userType: (json['userType'] as num?)?.toInt(),
    );

Map<String, dynamic> _$CommonUserDataToJson(CommonUserData instance) =>
    <String, dynamic>{
      '_id': instance.id,
      'name': instance.name,
      'email': instance.email,
      'companyId': instance.companyId,
      'profileImage': instance.profileImage,
      'userType': instance.userType,
    };
