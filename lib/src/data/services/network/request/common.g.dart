// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'common.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaginationRequest _$PaginationRequestFromJson(Map<String, dynamic> json) =>
    PaginationRequest(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      startDate: json['startDate'] as String?,
      endDate: json['endDate'] as String?,
    );

Map<String, dynamic> _$PaginationRequestToJson(PaginationRequest instance) =>
    <String, dynamic>{
      'page': instance.page,
      'limit': instance.limit,
      'startDate': ?instance.startDate,
      'endDate': ?instance.endDate,
    };

CommonQueryParams _$CommonQueryParamsFromJson(Map<String, dynamic> json) =>
    CommonQueryParams(
      page: (json['page'] as num).toInt(),
      limit: (json['limit'] as num?)?.toInt() ?? AppConstants.pageSize,
      startDate: json['startDate'] as String?,
      endDate: json['endDate'] as String?,
      search: json['search'] as String?,
      companyId: json['companyId'] as String?,
      siteId: json['siteId'] as String?,
      guardId: json['guardId'] as String?,
      isActive: (json['isActive'] as num?)?.toInt(),
      isCancel: (json['isCancel'] as num?)?.toInt(),
      status: (json['status'] as num?)?.toInt(),
      fromDate: json['fromDate'] as String?,
      toDate: json['toDate'] as String?,
      leaveType: (json['leaveType'] as num?)?.toInt(),
      type: (json['type'] as num?)?.toInt(),
      guardTypeId: json['guardTypeId'] as String?,
      complainType: (json['complainType'] as num?)?.toInt(),
      creatorUserType: (json['creatorUserType'] as num?)?.toInt(),
      listScope: json['listScope'] as String?,
      userType: (json['userType'] as num?)?.toInt(),
      checkInTiming: json['checkInTiming'] as String?,
      isExpire: (json['isExpire'] as num?)?.toInt(),
      targetType: json['targetType'] as String?,
      pendingApproval: (json['pendingApproval'] as num?)?.toInt(),
      assigneeUserType: (json['assigneeUserType'] as num?)?.toInt(),
    );

Map<String, dynamic> _$CommonQueryParamsToJson(CommonQueryParams instance) =>
    <String, dynamic>{
      'page': instance.page,
      'limit': instance.limit,
      'startDate': ?instance.startDate,
      'endDate': ?instance.endDate,
      'search': ?instance.search,
      'companyId': ?instance.companyId,
      'siteId': ?instance.siteId,
      'isCancel': ?instance.isCancel,
      'isActive': ?instance.isActive,
      'status': ?instance.status,
      'leaveType': ?instance.leaveType,
      'type': ?instance.type,
      'fromDate': ?instance.fromDate,
      'toDate': ?instance.toDate,
      'guardId': ?instance.guardId,
      'guardTypeId': ?instance.guardTypeId,
      'complainType': ?instance.complainType,
      'creatorUserType': ?instance.creatorUserType,
      'listScope': ?instance.listScope,
      'userType': ?instance.userType,
      'checkInTiming': ?instance.checkInTiming,
      'isExpire': ?instance.isExpire,
      'targetType': ?instance.targetType,
      'pendingApproval': ?instance.pendingApproval,
      'assigneeUserType': ?instance.assigneeUserType,
    };
